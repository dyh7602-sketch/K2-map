package main

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"
	"sync"
	"time"

	"github.com/livekit/protocol/auth"
	"github.com/livekit/protocol/livekit"
	lksdk "github.com/livekit/server-sdk-go/v2"
	"github.com/pion/rtp"
	"github.com/pion/webrtc/v5"
)

// 말할 차례 정하기.
// 휴대폰마다 모두의 소리 길을 따로 이으면 200명일 때 길이 4만 개가 된다. 그래서 중계 안의 일꾼 하나가
// 모두의 길을 받아 두고, 지금 차례인 한 사람의 말만 자리에 옮겨 싣는다. 휴대폰은 그 자리만 듣는다.
//   - 먼저 누른 한 사람만 말한다
//   - 총괄은 근무자가 말하는 중에도 끼어든다. 총괄끼리는 먼저 누른 사람
//   - 못 말한 사람의 이름은 총괄에게만 알린다
const (
	hubID = "onjigi-hub"
	quiet = 3 * time.Second   // 말할 차례인데 아무 조각도 안 오면 끊긴 것으로 본다
	again = 2 * time.Second   // 차례를 다시 알려서, 놓친 휴대폰이 없게 한다
	limit = 320 * time.Second // 한 번에 가장 길게
)

func isBoss(id string) bool { return strings.HasPrefix(id, "b-") }

// 자리는 둘: 근무자, 총괄. 총괄이 끼어들어도 근무자의 남은 소리와 섞이지 않는다
type slot struct {
	track *lksdk.LocalTrack
	fresh bool // 새 말의 첫 조각을 기다린다
	sent  time.Time
	seq   uint16 // 마지막에 내보낸 번호와 시각
	ts    uint32
	inSeq uint16 // 이번 말의 첫 조각
	inTS  uint32
	toSeq uint16
	toTS  uint32
}

type early struct {
	p  *rtp.Packet
	at time.Time
}

type floor struct {
	Who  string `json:"who"`
	Name string `json:"name"`
	Boss bool   `json:"boss"`
}

type hub struct {
	mu    sync.Mutex
	slots [2]*slot
	now   floor
	alive time.Time
	since time.Time
	tried map[string]time.Time
	early map[string][]early
	write func(s *slot, p *rtp.Packet)
	all   func(topic string, v any)             // 모두에게
	one   func(who string, topic string, v any) // 한 사람에게
	boss  func(topic string, v any)             // 총괄들에게만
}

// 눌렀다
func (h *hub) press(who, name string, t time.Time) bool {
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.now.Who == who {
		h.all("floor", h.now) // 답을 못 들어서 다시 물은 것
		return true
	}
	if h.now.Who != "" && (!isBoss(who) || h.now.Boss) {
		h.one(who, "busy", h.now)
		h.miss(who, name, t)
		return false
	}
	h.hush()
	h.now = floor{who, name, isBoss(who)}
	h.alive, h.since = t, t
	h.slot().fresh = true
	h.all("floor", h.now)
	// 누름 알림보다 먼저 와 있던 앞말
	for _, e := range h.early[who] {
		if t.Sub(e.at) < 400*time.Millisecond {
			if s, out := h.carry(e.p, t); s != nil {
				h.write(s, out)
			}
		}
	}
	delete(h.early, who)
	return true
}

// 눌렀지만 못 말했다
func (h *hub) miss(who, name string, t time.Time) {
	if t.Sub(h.tried[who]) < 700*time.Millisecond {
		return
	}
	h.tried[who] = t
	h.boss("missed", floor{who, name, isBoss(who)})
}

func (h *hub) tryBusy(who, name string, t time.Time) {
	h.mu.Lock()
	defer h.mu.Unlock()
	h.miss(who, name, t)
}

// 손을 뗐거나 나갔다
func (h *hub) release(who string) {
	h.mu.Lock()
	defer h.mu.Unlock()
	delete(h.early, who)
	if who != "" && h.now.Who == who {
		h.hush()
		h.now = floor{}
		h.all("floor", h.now)
	}
}

// 가끔 불러 준다
func (h *hub) tick(t time.Time) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.now.Who == "" {
		return
	}
	if t.Sub(h.alive) > quiet || t.Sub(h.since) > limit {
		h.hush()
		h.now = floor{}
	}
	h.all("floor", h.now)
}

// 말이 끝나면 조용한 조각을 붙인다. 없으면 듣는 쪽이 마지막 소리를 길게 늘여 메운다
func (h *hub) hush() {
	s := h.slot()
	if h.now.Who == "" || s.fresh || s.sent.IsZero() {
		return
	}
	for i := 0; i < 5; i++ {
		s.seq++
		s.ts += 960
		h.write(s, &rtp.Packet{Header: rtp.Header{Version: 2, SequenceNumber: s.seq, Timestamp: s.ts}, Payload: []byte{0xf8, 0xff, 0xfe}})
	}
	s.sent = s.sent.Add(100 * time.Millisecond)
}

func (h *hub) slot() *slot {
	if h.now.Boss {
		return h.slots[1]
	}
	return h.slots[0]
}

// 마이크를 끈 뒤 LiveKit이 5초 동안 채워 보내는 빈 소리(뒤가 모두 0)는 말이 아니다
func speech(p *rtp.Packet) bool {
	b := p.Payload
	if len(b) <= 3 {
		return true // 말하다 쉴 때 휴대폰이 보내는 작은 조각
	}
	if b[0] != 0xf8 || b[1] != 0xff || b[2] != 0xfe {
		return true
	}
	for _, x := range b[3:] {
		if x != 0 {
			return true
		}
	}
	return false
}

// 차례인 사람의 조각이면 내보낼 자리와 번호를 정한다. 아니면 nil
func (h *hub) place(who string, p *rtp.Packet, t time.Time) (*slot, *rtp.Packet) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if !speech(p) {
		return nil, nil
	}
	if h.now.Who != who {
		l := append(h.early[who], early{p, t})
		if len(l) > 20 {
			l = l[1:]
		}
		h.early[who] = l
		return nil, nil
	}
	return h.carry(p, t)
}

func (h *hub) carry(p *rtp.Packet, t time.Time) (*slot, *rtp.Packet) {
	h.alive = t
	s := h.slot()
	// 번호가 크게 튀면 다른 소리 길이다. 이어 붙이지 않고 새 말로 센다
	if d := p.SequenceNumber - s.inSeq + s.toSeq - s.seq; !s.fresh && d > 500 && d < 0xffff-500 {
		s.fresh = true
	}
	first := s.fresh
	if first {
		// 앞 말과 이어지는 번호로 바꾼다. 쉰 시간만큼 시각도 민다
		gap := uint32(960)
		if !s.sent.IsZero() {
			if d := t.Sub(s.sent).Milliseconds() * 48; d > int64(gap) {
				gap = uint32(d)
			}
		}
		s.fresh = false
		s.inSeq, s.inTS, s.toSeq, s.toTS = p.SequenceNumber, p.Timestamp, s.seq+1, s.ts+gap
	}
	d := p.SequenceNumber - s.inSeq
	if d > 0x8000 { // 이번 말보다 앞선 늦은 조각
		return nil, nil
	}
	out := &rtp.Packet{Header: rtp.Header{Version: 2, Marker: first, SequenceNumber: s.toSeq + d, Timestamp: s.toTS + p.Timestamp - s.inTS}, Payload: p.Payload}
	if first || out.SequenceNumber-s.seq < 0x8000 {
		s.seq, s.ts, s.sent = out.SequenceNumber, out.Timestamp, t
	}
	return s, out
}

// 채널 하나의 일꾼을 잇는다. 끊기면 gone이 닫힌다
func openHub(s saved, room string) (gone chan struct{}, tell func(string, any), err error) {
	yes := true
	t, err := auth.NewAccessToken(s.Key, s.Secret).SetIdentity(hubID).SetName("중계").SetValidFor(time.Hour).
		SetVideoGrant(&auth.VideoGrant{RoomJoin: true, Room: room, CanPublish: &yes, CanSubscribe: &yes, CanPublishData: &yes}).ToJWT()
	if err != nil {
		return nil, nil, err
	}
	gone = make(chan struct{})
	var once sync.Once
	h := &hub{tried: map[string]time.Time{}, early: map[string][]early{}, write: func(s *slot, p *rtp.Packet) { _ = s.track.WriteRTP(p, nil) }}
	for i := range h.slots {
		tr, err := lksdk.NewLocalTrack(webrtc.RTPCodecCapability{MimeType: webrtc.MimeTypeOpus, ClockRate: 48000, Channels: 2, SDPFmtpLine: "minptime=10;useinbandfec=1"})
		if err != nil {
			return nil, nil, err
		}
		h.slots[i] = &slot{track: tr}
	}
	cb := lksdk.NewRoomCallback()
	cb.OnDisconnected = func() { once.Do(func() { close(gone) }) }
	cb.OnParticipantDisconnected = func(p *lksdk.RemoteParticipant) { h.release(p.Identity()) }
	cb.OnDataPacket = func(d lksdk.DataPacket, from lksdk.DataReceiveParams) {
		u, ok := d.(*lksdk.UserDataPacket)
		if !ok || from.Sender == nil {
			return
		}
		// 누름과 뗌은 휴대폰이 직접 알린다. LiveKit의 마이크 켜짐 알림은 막 다시 들어온 사람 것이 가끔 안 온다
		switch u.Topic {
		case "on":
			h.press(from.SenderIdentity, from.Sender.Name(), time.Now())
		case "off":
			h.release(from.SenderIdentity)
		case "try": // 이미 남이 말하는 중이라 휴대폰이 아예 안 켠 경우
			h.tryBusy(from.SenderIdentity, from.Sender.Name(), time.Now())
		}
	}
	cb.OnTrackSubscribed = func(t *webrtc.TrackRemote, _ *lksdk.RemoteTrackPublication, p *lksdk.RemoteParticipant) {
		who := p.Identity()
		h.release(who) // 끊겼다 다시 들어온 사람: 옛 차례를 치운다
		go func() {
			for {
				pk, _, err := t.ReadRTP()
				if err != nil {
					return
				}
				if x, out := h.place(who, pk, time.Now()); x != nil {
					h.write(x, out)
				}
			}
		}()
	}
	// 알림은 생긴 차례대로 한 줄로 보낸다. 보내느라 목소리가 기다리지 않게 따로 돈다
	type note struct {
		topic string
		v     any
		to    []string
	}
	out := make(chan note, 1000)
	say := func(n note) {
		select {
		case out <- n:
		default:
		}
	}
	h.all = func(topic string, v any) { say(note{topic, v, nil}) }
	h.one = func(who, topic string, v any) { say(note{topic, v, []string{who}}) }
	h.boss = func(topic string, v any) { say(note{topic, v, []string{"b-"}}) }
	r, err := lksdk.ConnectToRoomWithToken(fmt.Sprintf("ws://127.0.0.1:%d", voicePort), t, cb, lksdk.WithDisableRegionDiscovery())
	if err != nil {
		return nil, nil, err
	}
	go func() {
		tk := time.NewTicker(again)
		defer tk.Stop()
		for {
			select {
			case <-gone:
				return
			case now := <-tk.C:
				h.tick(now)
			case n := <-out:
				opt := []lksdk.DataPublishOption{lksdk.WithDataPublishReliable(true), lksdk.WithDataPublishTopic(n.topic)}
				if len(n.to) == 1 && n.to[0] == "b-" {
					n.to = nil
					for _, p := range r.GetRemoteParticipants() {
						if isBoss(p.Identity()) {
							n.to = append(n.to, p.Identity())
						}
					}
					if len(n.to) == 0 { // 받을 총괄이 없다. 빈 목록은 모두에게 가므로 보내지 않는다
						continue
					}
				}
				if n.to != nil {
					opt = append(opt, lksdk.WithDataPublishDestination(n.to))
				}
				b, _ := json.Marshal(n.v)
				_ = r.LocalParticipant.PublishDataPacket(lksdk.UserData(b), opt...)
			}
		}
	}()
	for i, x := range h.slots {
		if _, err = r.LocalParticipant.PublishTrack(x.track, &lksdk.TrackPublicationOptions{Name: fmt.Sprintf("slot-%d", i), Source: livekit.TrackSource_MICROPHONE}); err != nil {
			r.Disconnect()
			return nil, nil, err
		}
	}
	return gone, h.all, nil
}

// 채널마다 일꾼 하나. 처음 들어오는 사람이 있을 때 켜고, 끊기면 다시 켠다
type hubs struct {
	mu  sync.Mutex
	on  map[string]chan struct{} // 준비되면 닫힌다
	say map[string]func(string, any)
}

// 방 사람 모두에게 알린다. 아무도 없으면 그냥 지나간다
func (hs *hubs) tell(room, topic string, v any) {
	hs.mu.Lock()
	f := hs.say[room]
	hs.mu.Unlock()
	if f != nil {
		f(topic, v)
	}
}

// 중계를 껐다 켜면 휴대폰들은 /join을 거치지 않고 옛 표로 바로 방에 돌아온다.
// 그 방에도 일꾼을 들여보낸다. 안 그러면 "연결됨"인데 아무 소리도 안 들린다
func (hs *hubs) watch(s saved) {
	c := lksdk.NewRoomServiceClient(fmt.Sprintf("http://127.0.0.1:%d", voicePort), s.Key, s.Secret)
	for range time.Tick(time.Second) {
		ctx, off := context.WithTimeout(context.Background(), 3*time.Second)
		l, err := c.ListRooms(ctx, &livekit.ListRoomsRequest{})
		off()
		if err != nil {
			continue
		}
		for _, r := range l.Rooms {
			hs.mu.Lock()
			_, ok := hs.on[r.Name]
			hs.mu.Unlock()
			if !ok && r.NumParticipants > 0 && strings.HasPrefix(r.Name, "onjigi-") {
				go hs.ready(s, r.Name)
			}
		}
	}
}

func (hs *hubs) ready(s saved, room string) bool {
	hs.mu.Lock()
	c, ok := hs.on[room]
	if !ok {
		c = make(chan struct{})
		hs.on[room] = c
		go func() {
			var once sync.Once
			for {
				gone, tell, err := openHub(s, room)
				if err != nil {
					fmt.Println("  채널을 여는 중이에요:", err)
					time.Sleep(500 * time.Millisecond)
					continue
				}
				hs.mu.Lock()
				hs.say[room] = tell
				hs.mu.Unlock()
				once.Do(func() { close(c) })
				<-gone
			}
		}()
	}
	hs.mu.Unlock()
	select {
	case <-c:
		return true
	case <-time.After(4 * time.Second):
		return false
	}
}
