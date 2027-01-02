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
}

const (
	maxLeads = 50
	maxDays  = 1095
	baseID   = "base"
	closing  = 8 * time.Hour // 마지막 날 늦게 끝나는 행사 중에 끊기지 않게
)

// relay.json에 남는 것을 지킨다. 여러 휴대폰이 함께 물어도 어긋나지 않게 한 줄로 고친다
type book struct {
	mu sync.Mutex
	s  saved
	p  string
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
	lead                string
	until               int64
	over                bool // 맞는 번호지만 기간이 끝났다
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
			} else {
				r.boss, r.worker, r.lead, r.until = !l.Staff, l.Staff, l.ID, l.Until
			}
		}
	}
	return
}

func (b *book) list() []lead {
	b.mu.Lock()
	defer b.mu.Unlock()
	return append([]lead{}, b.s.Leads...)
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

func (b *book) add(name string, staff bool, days int, now time.Time) (lead, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	if len(b.s.Leads) >= maxLeads {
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
	l := lead{random(6), name, code, now.Add(time.Duration(days)*24*time.Hour + closing).UnixMilli(), staff}
	next := b.s
	next.Leads = append(append([]lead{}, b.s.Leads...), l)
	if err := write(b.p, next); err != nil {
		return lead{}, fmt.Errorf("컴퓨터에 저장하지 못했어요")
	}
	b.s = next
	return l, nil
}

func (b *book) drop(id string) error {
	b.mu.Lock()
	defer b.mu.Unlock()
	next := b.s
	if id == baseID { // 기간 없는 처음 근무자 번호
		next.Off = true
	}
	next.Leads = nil
	for _, l := range b.s.Leads {
		if l.ID != id {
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
			return l.Until > now.UnixMilli()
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
	for _, r := range rooms.Rooms {
		l, err := c.ListParticipants(ctx, &livekit.ListParticipantsRequest{Room: r.Name})
		if err != nil {
			continue
		}
		for _, p := range l.Participants {
			if !b.stays(p.Identity, time.Now()) {
				_, _ = c.RemoveParticipant(ctx, &livekit.RoomParticipantIdentity{Room: r.Name, Identity: p.Identity})
			}
		}
	}
}

// 번호 보기, 만들기, 지우기. 대표 총괄 번호를 아는 사람만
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
			Code, Do, Name, ID string
			Days               int
			Staff              bool
		}
		if json.NewDecoder(http.MaxBytesReader(w, r.Body, 2000)).Decode(&q) != nil {
			fail(400, "잘못된 요청이에요")
			return
		}
		if !b.who(q.Code, time.Now()).owner {
			g.miss(ip)
			fail(403, "대표 총괄만 할 수 있어요")
			return
		}
		made := ""
		switch q.Do {
		case "list":
		case "add":
			name := strings.Join(strings.Fields(q.Name), " ")
			if n := utf8.RuneCountInString(name); n < 1 || n > 20 {
				fail(400, "이름을 20자 안으로 적어 주세요")
				return
			}
			if q.Days < 1 || q.Days > maxDays {
				fail(400, "기간은 하루에서 3년까지예요")
				return
			}
			l, err := b.add(name, q.Staff, q.Days, time.Now())
			if err != nil {
				fail(500, err.Error())
				return
			}
			made = l.ID
		case "drop":
			if err := b.drop(q.ID); err != nil {
				fail(500, err.Error())
				return
			}
			go b.sweep()
		default:
			fail(400, "잘못된 요청이에요")
			return
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"leads": b.list(), "made": made, "base": b.base()})
	}
}
