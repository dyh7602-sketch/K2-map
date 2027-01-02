package main

import (
	"context"
	"crypto/subtle"
	"encoding/json"
	"fmt"
	"net"
	"net/http"
	"os"
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	"github.com/livekit/protocol/livekit"
	lksdk "github.com/livekit/server-sdk-go/v2"
)

// 대표 총괄이 앱에서 만들어 주는 번호. 정한 기간에만 쓴다.
// 총괄 번호는 사람마다, 근무자 번호는 행사마다 만든다
type lead struct {
	ID    string `json:"id"`
	Name  string `json:"name"`
	Code  string `json:"code"`
	Until int64  `json:"until"` // 밀리초
	Staff bool   `json:"staff"` // 근무자 번호
	// 무전망. 비었으면 대표의 것, 아니면 다른 회사의 것이고 그 회사 총괄 번호의 아이디와 같다
	Group string `json:"group,omitempty"`
	// 다른 회사 총괄이 처음 들어온 휴대폰. 번호를 만들어 준 대표도 이 번호로 그 회사에 들어갈 수 없다
	Phone string `json:"phone,omitempty"`
	Seats int    `json:"seats,omitempty"` // 그 회사에서 함께 쓸 수 있는 사람 수(총괄 포함). 0이면 정하지 않음
	Who   string `json:"who,omitempty"`   // 총괄 번호로 마지막에 들어온 사람의 이름
	Terms *terms `json:"terms,omitempty"` // 계약할 때의 요금과 안내. 나중에 요금을 고쳐도 이 회사는 그대로다
	Stop  bool   `json:"stop,omitempty"`  // 끊어 둔 번호. 회사 총괄 번호면 그 회사 모두가 못 쓴다
}

// 끊겼는지. 회사가 끊기면 그 회사의 근무자 번호도 모두 끊긴다
func stopped(all []lead, l lead) bool {
	if l.Stop {
		return true
	}
	for _, h := range all {
		if l.Group != "" && h.ID == l.Group {
			return h.Stop
		}
	}
	return false
}

func (l lead) head() bool { return l.Group != "" && l.Group == l.ID }

const (
	maxLeads = 500
	maxDays  = 1095
	baseID   = "base"
	closing  = 8 * time.Hour // 마지막 날 늦게 끝나는 행사 중에 끊기지 않게
)

// relay.json에 남는 것을 지킨다. 여러 휴대폰이 함께 물어도 어긋나지 않게 한 줄로 고친다
type book struct {
	mu sync.Mutex
	s  saved
	p  string
	in map[string]map[string]time.Time // 회사마다 지금 들어와 있는 휴대폰
}

const settle = 30 * time.Second // 표를 받고 아직 들어오는 중인 사람도 센다

// 회사 자리에 앉힌다. 이미 앉은 휴대폰과 총괄은 늘 된다
func (b *book) sit(group, phone string, boss bool, now time.Time) bool {
	b.mu.Lock()
	defer b.mu.Unlock()
	if b.in == nil {
		b.in = map[string]map[string]time.Time{}
	}
	m := b.in[group]
	if m == nil {
		m = map[string]time.Time{}
		b.in[group] = m
	}
	if _, here := m[phone]; !here && !boss {
		for _, l := range b.s.Leads {
			if l.ID != group || l.Seats == 0 {
				continue
			}
			n := len(m)
			if _, x := m[l.Phone]; !x {
				n++ // 총괄 자리는 비워 둔다
			}
			if n >= l.Seats {
				return false
			}
		}
	}
	m[phone] = now
	return true
}

// 나간 사람의 자리를 비운다. live: 회사마다 지금 이어져 있는 휴대폰
func (b *book) seats(live map[string]map[string]bool, now time.Time) {
	b.mu.Lock()
	defer b.mu.Unlock()
	for g, m := range b.in {
		for p, t := range m {
			if live[g][p] {
				m[p] = now
			} else if now.Sub(t) > settle {
				delete(m, p)
			}
		}
	}
	for g, l := range live {
		if b.in == nil {
			b.in = map[string]map[string]time.Time{}
		}
		if b.in[g] == nil {
			b.in[g] = map[string]time.Time{}
		}
		for p := range l {
			b.in[g][p] = now
		}
	}
}

func same(a, b string) bool { return subtle.ConstantTimeCompare([]byte(a), []byte(b)) == 1 }

// 온전히 쓴 뒤에 바꿔치기한다. 쓰다가 꺼져도 번호를 잃지 않는다
func write(p string, s saved) error {
	b, err := json.MarshalIndent(s, "", "  ")
	if err != nil {
		return err
	}
	if err = os.WriteFile(p+".new", b, 0o600); err != nil {
		return err
	}
	return os.Rename(p+".new", p)
}

type role struct {
	worker, boss, owner bool
	lead, group, phone  string
	until               int64
	over                bool // 맞는 번호지만 기간이 끝났다
	stop                bool // 맞는 번호지만 끊어 두었다
}

func (b *book) who(code string, now time.Time) (r role) {
	b.mu.Lock()
	defer b.mu.Unlock()
	code = strings.TrimSpace(code)
	r.worker = !b.s.Off && same(code, b.s.Code)
	r.owner = same(code, b.s.Boss)
	r.boss = r.owner
	for _, l := range b.s.Leads {
		if same(code, l.Code) {
			if l.Until <= now.UnixMilli() {
				r.over = true
			} else if stopped(b.s.Leads, l) {
				r.stop = true
			} else {
				r.boss, r.worker, r.lead, r.until, r.group, r.phone = !l.Staff, l.Staff, l.ID, l.Until, l.Group, l.Phone
			}
		}
	}
	return
}

// 대표는 자기 번호와 회사별 총괄 번호만, 회사 총괄은 자기 근무자 번호만 본다
func (l lead) seen(group string) bool {
	if group == "" {
		return l.Group == "" || l.head()
	}
	return l.Group == group && l.Staff
}

func (b *book) list(group string) []map[string]any {
	b.mu.Lock()
	defer b.mu.Unlock()
	out := []map[string]any{}
	for _, l := range b.s.Leads {
		if l.seen(group) {
			out = append(out, map[string]any{"id": l.ID, "name": l.Name, "code": l.Code, "until": l.Until, "staff": l.Staff, "company": l.head(), "used": l.Phone != "", "who": l.Who, "stop": l.Stop, "seats": l.Seats, "now": len(b.in[l.ID]), "terms": l.Terms})
		}
	}
	return out
}

// 다른 회사 총괄 번호는 처음 들어온 휴대폰 하나에서만 쓴다
func (b *book) bind(id, phone, name string) bool {
	b.mu.Lock()
	defer b.mu.Unlock()
	for i, l := range b.s.Leads {
		if l.ID != id {
			continue
		}
		if l.head() && l.Phone != "" && !same(l.Phone, phone) {
			return false
		}
		if l.Who == name && (!l.head() || l.Phone != "") {
			return true
		}
		next := b.s
		next.Leads = append([]lead{}, b.s.Leads...)
		next.Leads[i].Who = name
		if l.head() {
			next.Leads[i].Phone = phone
		}
		if write(b.p, next) != nil {
			return false
		}
		b.s = next
		return true
	}
	return true
}

// 컴퓨터에 처음부터 있던 근무자 번호. 지웠으면 빈 글자
func (b *book) base() string {
	b.mu.Lock()
	defer b.mu.Unlock()
	if b.s.Off {
		return ""
	}
	return b.s.Code
}

// group: 누구의 무전망에 만드는지. company: 따로 쓰는 무전망을 새로 여는 총괄 번호
func (b *book) add(name string, staff, company, mapped bool, group string, days, seats int, now time.Time) (lead, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	n, end := 0, now.Add(time.Duration(days)*24*time.Hour+closing).UnixMilli()
	for _, l := range b.s.Leads {
		if l.seen(group) {
			n++
		}
		if group != "" && l.ID == group && l.Until < end {
			end = l.Until // 회사 총괄 번호보다 오래 쓸 수 없다
		}
	}
	if n >= maxLeads {
		return lead{}, fmt.Errorf("번호는 %d개까지예요. 안 쓰는 번호를 지워 주세요", maxLeads)
	}
	code := newCode()
	for used := true; used; {
		used = code == b.s.Code || code == b.s.Boss
		for _, l := range b.s.Leads {
			used = used || l.Code == code
		}
		if used {
			code = newCode()
		}
	}
	l := lead{ID: random(6), Name: name, Code: code, Until: end, Staff: staff, Group: group}
	if company && !staff && group == "" {
		l.Group, l.Seats = l.ID, seats
		p := b.s.rules()
		l.Terms = &terms{Map: mapped, Price: p.Radio, Text: p.Text}
		if mapped {
			l.Terms.Price = p.Map
		}
	}
	next := b.s
	next.Leads = append(append([]lead{}, b.s.Leads...), l)
	if err := write(b.p, next); err != nil {
		return lead{}, fmt.Errorf("컴퓨터에 저장하지 못했어요")
	}
	b.s = next
	return l, nil
}

// 이 회사 번호가 아직 있고 기간이 남았는지. 끊어 둔 동안에도 채팅은 남긴다
func (b *book) alive(group string, now time.Time) bool {
	b.mu.Lock()
	defer b.mu.Unlock()
	for _, l := range b.s.Leads {
		if l.ID == group {
			return l.Until > now.UnixMilli()
		}
	}
	return false
}

// 끊기와 다시 쓰게 하기
func (b *book) pause(id, group string, stop bool) error {
	b.mu.Lock()
	defer b.mu.Unlock()
	next := b.s
	next.Leads = append([]lead{}, b.s.Leads...)
	for i, l := range next.Leads {
		if l.ID == id && l.seen(group) {
			next.Leads[i].Stop = stop
		}
	}
	if err := write(b.p, next); err != nil {
		return fmt.Errorf("컴퓨터에 저장하지 못했어요")
	}
	b.s = next
	return nil
}

func (b *book) drop(id, group string) error {
	b.mu.Lock()
	defer b.mu.Unlock()
	next := b.s
	if id == baseID && group == "" { // 기간 없는 처음 근무자 번호
		next.Off = true
	}
	next.Leads = nil
	for _, l := range b.s.Leads {
		// 회사 총괄 번호를 지우면 그 회사가 만든 근무자 번호도 함께 지운다
		if gone := l.ID == id && l.seen(group) || group == "" && l.Group == id; !gone {
			next.Leads = append(next.Leads, l)
		}
	}
	if err := write(b.p, next); err != nil {
		return fmt.Errorf("컴퓨터에 저장하지 못했어요")
	}
	b.s = next
	return nil
}

// 만든 번호로 들어온 사람의 이름표: b-L<번호 아이디>-<휴대폰>, 근무자는 d-L…. 지금도 들어와 있어도 되는지
func (b *book) stays(identity string, now time.Time) bool {
	b.mu.Lock()
	defer b.mu.Unlock()
	rest, ok := strings.CutPrefix(identity, "b-L")
	if !ok {
		rest, ok = strings.CutPrefix(identity, "d-L")
	}
	if !ok {
		return !b.s.Off || !strings.HasPrefix(identity, "d-")
	}
	id, _, _ := strings.Cut(rest, "-")
	for _, l := range b.s.Leads {
		if l.ID == id {
			return l.Until > now.UnixMilli() && !stopped(b.s.Leads, l)
		}
	}
	return false
}

// 번호가 지워졌거나 기간이 끝난 사람을 내보낸다
func (b *book) sweep() {
	c := lksdk.NewRoomServiceClient(fmt.Sprintf("http://127.0.0.1:%d", voicePort), b.s.Key, b.s.Secret)
	ctx, off := context.WithTimeout(context.Background(), 5*time.Second)
	defer off()
	rooms, err := c.ListRooms(ctx, &livekit.ListRoomsRequest{})
	if err != nil {
		return
	}
	live := map[string]map[string]bool{}
	for _, r := range rooms.Rooms {
		l, err := c.ListParticipants(ctx, &livekit.ListParticipantsRequest{Room: r.Name})
		if err != nil {
			continue
		}
		for _, p := range l.Participants {
			// 방 이름 onjigi-<회사>-<채널>, 이름표 d-L<번호>-<휴대폰>
			if room := strings.Split(r.Name, "-"); len(room) == 3 && p.Identity != hubID {
				if x := strings.SplitN(p.Identity, "-", 3); len(x) == 3 {
					if live[room[1]] == nil {
						live[room[1]] = map[string]bool{}
					}
					live[room[1]][x[2]] = true
				}
			}
			if !b.stays(p.Identity, time.Now()) {
				_, _ = c.RemoveParticipant(ctx, &livekit.RoomParticipantIdentity{Room: r.Name, Identity: p.Identity})
			}
		}
	}
	b.seats(live, time.Now())
}

// 번호 보기, 만들기, 지우기. 대표 총괄은 모두, 다른 회사 총괄은 자기 휴대폰에서 자기 근무자 번호만
func leadsHandler(b *book, g *guard) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json; charset=utf-8")
		fail := func(code int, msg string) {
			w.WriteHeader(code)
			_ = json.NewEncoder(w).Encode(map[string]string{"error": msg})
		}
		if r.Method != http.MethodPost {
			fail(405, "잘못된 요청이에요")
			return
		}
		ip, _, _ := net.SplitHostPort(r.RemoteAddr)
		if g.locked(ip) {
			fail(429, "번호를 여러 번 틀렸어요. 10분 뒤에 다시 해 주세요")
			return
		}
		var q struct {
			Code, Do, Name, ID, Device string
			Days, Seats                int
			Staff, Company, Map        bool
			Policy                     policy
		}
		if json.NewDecoder(http.MaxBytesReader(w, r.Body, 20000)).Decode(&q) != nil {
			fail(400, "잘못된 요청이에요")
			return
		}
		in := b.who(q.Code, time.Now())
		firm := in.boss && in.group != "" && in.phone != "" && same(in.phone, q.Device)
		if in.stop || in.over {
			fail(403, "이 번호는 지금 쓸 수 없어요. 번호를 준 사람에게 물어봐 주세요")
			return
		}
		if !in.owner && !firm {
			g.miss(ip)
			fail(403, "총괄만 할 수 있어요")
			return
		}
		made := ""
		switch q.Do {
		case "list":
		case "add":
			if firm && !q.Staff {
				fail(403, "근무자 번호만 만들 수 있어요")
				return
			}
			name := strings.Join(strings.Fields(q.Name), " ")
			if n := utf8.RuneCountInString(name); n < 1 || n > 20 {
				fail(400, "이름을 20자 안으로 적어 주세요")
				return
			}
			if q.Days < 1 || q.Days > maxDays {
				fail(400, "기간은 하루에서 3년까지예요")
				return
			}
			if q.Seats < 0 || q.Seats > maxPeople {
				fail(400, fmt.Sprintf("사람 수는 %d명까지예요", maxPeople))
				return
			}
			l, err := b.add(name, q.Staff, q.Company, q.Map, in.group, q.Days, q.Seats, time.Now())
			if err != nil {
				fail(500, err.Error())
				return
			}
			made = l.ID
		case "policy":
			if !in.owner {
				fail(403, "대표 총괄만 고칠 수 있어요")
				return
			}
			if err := b.change(q.Policy, time.Now()); err != nil {
				fail(400, err.Error())
				return
			}
		case "stop", "start":
			if err := b.pause(q.ID, in.group, q.Do == "stop"); err != nil {
				fail(500, err.Error())
				return
			}
			go b.sweep()
		case "drop":
			if err := b.drop(q.ID, in.group); err != nil {
				fail(500, err.Error())
				return
			}
			go b.sweep()
		default:
			fail(400, "잘못된 요청이에요")
			return
		}
		base := ""
		if in.owner {
			base = b.base()
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"leads": b.list(in.group), "made": made, "base": base, "policy": b.policy(in.owner, in.group)})
	}
}
