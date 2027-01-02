// ON-지기 중계: 상황실 컴퓨터에서 켜 두면 휴대폰들의 목소리를 서로 나눠 준다. 목소리는 저장하지 않는다. 채팅은 정한 기간만 둔다.
// 안에 공개 프로그램 LiveKit(Apache 2.0)이 들어 있다.
package main

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"flag"
	"fmt"
	"log"
	"math/big"
	"net"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	"github.com/livekit/livekit-server/pkg/config"
	"github.com/livekit/livekit-server/pkg/routing"
	"github.com/livekit/livekit-server/pkg/service"
	"github.com/livekit/livekit-server/pkg/telemetry/prometheus"
	"github.com/livekit/protocol/auth"
	"github.com/livekit/protocol/livekit"
)

const (
	voicePort = 7880 // 휴대폰이 들어오는 문
	tcpPort   = 7881 // UDP가 막힌 곳에서 쓰는 목소리 길
	udpPort   = 7882 // 목소리 길
	joinPort  = 7883 // 이름과 번호를 확인하고 들어올 표를 준다
	findPort  = 7884 // 같은 와이파이의 휴대폰이 이 컴퓨터를 찾는다
	maxPeople = 300
	channels  = 25
)

// 이 컴퓨터에만 남는 것. 비밀 열쇠는 화면에도 휴대폰에도 보내지 않는다
type saved struct {
	Key    string  `json:"key"`
	Secret string  `json:"secret"`
	Code   string  `json:"code"`
	Boss   string  `json:"boss"` // 대표 총괄이 들어오는 번호
	Leads  []lead  `json:"leads,omitempty"`
	Off    bool    `json:"off,omitempty"` // 처음 근무자 번호를 지웠다
	Policy *policy `json:"policy,omitempty"`
}

func random(n int) string {
	b := make([]byte, n)
	if _, err := rand.Read(b); err != nil {
		log.Fatal(err)
	}
	return hex.EncodeToString(b)
}

func newCode() string {
	n, err := rand.Int(rand.Reader, big.NewInt(1000000))
	if err != nil {
		log.Fatal(err)
	}
	return fmt.Sprintf("%06d", n)
}

func load(dir string, renew bool) (saved, error) {
	p := filepath.Join(dir, "relay.json")
	var s saved
	if b, err := os.ReadFile(p); err == nil {
		_ = json.Unmarshal(b, &s)
	}
	if s.Secret == "" {
		s.Key, s.Secret = "onj"+random(6), random(32)
	}
	if s.Code == "" || renew {
		s.Code, s.Off = newCode(), false
	}
	for s.Boss == "" || s.Boss == s.Code || renew {
		s.Boss = newCode()
		renew = s.Boss == s.Code
	}
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return s, err
	}
	return s, write(p, s)
}

// 번호를 마구 넣어 보는 것을 막는다: 한 곳에서 10분에 10번 틀리면 쉬게 한다
type guard struct {
	mu  sync.Mutex
	bad map[string][]time.Time
}

func (g *guard) recent(ip string) []time.Time {
	l := g.bad[ip][:0]
	for _, t := range g.bad[ip] {
		if time.Since(t) < 10*time.Minute {
			l = append(l, t)
		}
	}
	if len(l) == 0 {
		delete(g.bad, ip)
	} else {
		g.bad[ip] = l
	}
	return l
}
func (g *guard) locked(ip string) bool {
	g.mu.Lock()
	defer g.mu.Unlock()
	return len(g.recent(ip)) >= 10
}
func (g *guard) miss(ip string) {
	g.mu.Lock()
	defer g.mu.Unlock()
	g.bad[ip] = append(g.recent(ip), time.Now())
}

// 회사마다 방이 따로다. 같은 1번 채널이어도 다른 회사 말은 가지 않는다
func roomName(group string, channel int) string {
	if group != "" {
		return fmt.Sprintf("onjigi-%s-%d", group, channel)
	}
	return fmt.Sprintf("onjigi-%d", channel)
}

// 들어온 사람의 이름표
func (r role) tag(device string) string {
	t := "d-"
	if r.boss {
		t = "b-"
	}
	if r.lead != "" {
		t += "L" + r.lead + "-"
	}
	return t + device
}

func joinHandler(bk *book, g *guard, hs *hubs) http.HandlerFunc {
	s := bk.s
	fail := func(w http.ResponseWriter, code int, msg string) {
		w.WriteHeader(code)
		_ = json.NewEncoder(w).Encode(map[string]string{"error": msg})
	}
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json; charset=utf-8")
		if r.Method != http.MethodPost {
			fail(w, 405, "잘못된 요청이에요")
			return
		}
		ip, _, _ := net.SplitHostPort(r.RemoteAddr)
		if g.locked(ip) {
			fail(w, 429, "번호를 여러 번 틀렸어요. 10분 뒤에 다시 해 주세요")
			return
		}
		var q struct {
			Name, Code, Device string
			Channel            int
		}
		if json.NewDecoder(http.MaxBytesReader(w, r.Body, 2000)).Decode(&q) != nil {
			fail(w, 400, "잘못된 요청이에요")
			return
		}
		in := bk.who(q.Code, time.Now())
		if in.over {
			fail(w, 403, "이 번호는 쓸 수 있는 기간이 끝났어요")
			return
		}
		if in.stop {
			fail(w, 403, "이 번호는 지금 쓸 수 없어요. 번호를 준 사람에게 물어봐 주세요")
			return
		}
		if !in.worker && !in.boss {
			g.miss(ip)
			fail(w, 403, "들어오는 번호가 달라요")
			return
		}
		name := strings.Join(strings.Fields(q.Name), " ")
		if n := utf8.RuneCountInString(name); n < 1 || n > 20 {
			fail(w, 400, "이름을 20자 안으로 적어 주세요")
			return
		}
		if len(q.Device) < 8 || len(q.Device) > 64 {
			fail(w, 400, "앱을 다시 설치해 주세요")
			return
		}
		// 무전기 채널: 번호를 맞춘 사람끼리만 듣는다. 다른 채널의 말은 아예 보내지 않는다
		if q.Channel < 1 || q.Channel > channels {
			fail(w, 400, "없는 채널이에요")
			return
		}
		if in.boss && in.lead != "" && !bk.bind(in.lead, q.Device, name) {
			g.miss(ip)
			fail(w, 403, "이미 다른 휴대폰에서 쓰는 번호예요. 새 번호를 받아 주세요")
			return
		}
		if in.group != "" && !bk.sit(in.group, q.Device, in.boss, time.Now()) {
			fail(w, 403, "자리가 다 찼어요. 총괄에게 알려 주세요")
			return
		}
		room := roomName(in.group, q.Channel)
		if !hs.ready(s, room) {
			fail(w, 503, "중계가 준비하는 중이에요")
			return
		}
		yes, no := true, false
		grant := &auth.VideoGrant{RoomJoin: true, Room: room, CanPublish: &yes, CanSubscribe: &yes, CanPublishData: &yes, CanUpdateOwnMetadata: &no}
		grant.SetCanPublishSources([]livekit.TrackSource{livekit.TrackSource_MICROPHONE})
		// 총괄인지는 번호로 중계가 정한다. 휴대폰이 스스로 총괄이라고 할 수 없다
		id := in.tag(q.Device)
		valid := 18 * time.Hour
		if in.lead != "" {
			if left := time.Until(time.UnixMilli(in.until)); left < valid {
				valid = left
			}
		}
		t, err := auth.NewAccessToken(s.Key, s.Secret).SetIdentity(id).SetName(name).SetVideoGrant(grant).SetValidFor(valid).ToJWT()
		if err != nil {
			fail(w, 500, "잠깐 뒤에 다시 해 주세요")
			return
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"token": t, "port": voicePort, "channels": channels, "me": id, "boss": in.boss, "owner": in.owner, "makes": in.owner || in.boss && in.group != "", "until": in.until, "hub": hubID})
	}
}

// 같은 와이파이에서 휴대폰이 "ONJIGI?" 하고 부르면 여기 있다고 답한다. 번호는 알려 주지 않는다
func answerFind() error {
	c, err := net.ListenUDP("udp4", &net.UDPAddr{Port: findPort})
	if err != nil {
		return err
	}
	go func() {
		b := make([]byte, 64)
		for {
			n, from, err := c.ReadFromUDP(b)
			if err != nil {
				return
			}
			if string(b[:n]) == "ONJIGI?" {
				_, _ = c.WriteToUDP([]byte(fmt.Sprintf("ONJIGI!%d", joinPort)), from)
			}
		}
	}()
	return nil
}

// 같은 와이파이에 중계가 이미 켜진 다른 컴퓨터. 둘이 함께 켜지면 사람들이 두 쪽으로 갈라진다
func other() string {
	c, err := net.ListenUDP("udp4", nil)
	if err != nil {
		return ""
	}
	defer c.Close()
	ask, b := []byte("ONJIGI?"), make([]byte, 64)
	for i := 0; i < 2; i++ {
		_, _ = c.WriteToUDP(ask, &net.UDPAddr{IP: net.IPv4bcast, Port: findPort})
		_ = c.SetReadDeadline(time.Now().Add(700 * time.Millisecond))
		if n, from, err := c.ReadFromUDP(b); err == nil && strings.HasPrefix(string(b[:n]), "ONJIGI!") {
			return from.IP.String()
		}
	}
	return ""
}

func myIPs() (out []string) {
	l, _ := net.Interfaces()
	for _, i := range l {
		if i.Flags&net.FlagUp == 0 || i.Flags&net.FlagLoopback != 0 {
			continue
		}
		a, _ := i.Addrs()
		for _, x := range a {
			if n, ok := x.(*net.IPNet); ok && n.IP.To4() != nil && n.IP.IsPrivate() {
				out = append(out, n.IP.String())
			}
		}
	}
	return
}

func settings(s saved, loop bool) string {
	return fmt.Sprintf(`port: %d
log_level: warn
rtc:
  tcp_port: %d
  udp_port: %d
  use_external_ip: false
  enable_loopback_candidate: %v
room:
  max_participants: %d
  empty_timeout: 3600
  enabled_codecs:
    - mime: audio/opus
    - mime: audio/red
keys:
  %s: %s
`, voicePort, tcpPort, udpPort, loop, maxPeople+1, s.Key, s.Secret)
}

func run() error {
	base, err := os.UserConfigDir()
	if err != nil {
		base = "."
	}
	dir := flag.String("dir", filepath.Join(base, "ON-jigi-relay"), "설정을 둘 곳")
	renew := flag.Bool("new-code", false, "들어오는 번호를 새로 만든다")
	loop := flag.Bool("loopback", false, "이 컴퓨터 안에서만 시험할 때")
	flag.Parse()
	if at := other(); at != "" && !*loop {
		return fmt.Errorf("중계가 이미 켜져 있어요 (%s). 두 대를 함께 켜면 무전이 갈라져요. 그쪽을 끈 뒤에 켜 주세요", at)
	}
	s, err := load(*dir, *renew)
	if err != nil {
		return err
	}
	conf, err := config.NewConfig(settings(s, *loop), true, nil, nil)
	if err != nil {
		return err
	}
	config.InitLoggerFromConfig(&conf.Logging)
	if err = conf.ValidateKeys(); err != nil {
		return err
	}
	node, err := routing.NewLocalNode(conf)
	if err != nil {
		return err
	}
	if err = prometheus.Init(string(node.NodeID()), node.NodeType()); err != nil {
		return err
	}
	if err = prometheus.InitRoomIncludedStats(string(node.NodeID()), node.NodeType(), ""); err != nil {
		return err
	}
	lk, err := service.InitializeServer(conf, node)
	if err != nil {
		return err
	}
	if err = answerFind(); err != nil {
		return fmt.Errorf("이미 켜져 있는 것 같아요: %w", err)
	}
	mux := http.NewServeMux()
	bk, g := &book{s: s, p: filepath.Join(*dir, "relay.json")}, &guard{bad: map[string][]time.Time{}}
	mux.Handle("/leads", leadsHandler(bk, g))
	go func() {
		for range time.Tick(10 * time.Second) {
			bk.sweep()
		}
	}()
	hs := &hubs{on: map[string]chan struct{}{}, say: map[string]func(string, any){}}
	mux.Handle("/join", joinHandler(bk, g, hs))
	go hs.watch(s)
	talk := openChat(*dir, bk, func(room string, l line) {
		if l.Gone {
			hs.tell(room, "gone", l) // 지운 것은 새 글로 세지 않는다
		} else {
			hs.tell(room, "chat", l)
		}
	})
	mux.Handle("/chat/drop", chatHandler(talk, bk, g))
	go func() {
		for range time.Tick(5 * time.Second) {
			talk.keep()
		}
	}()
	mux.Handle("/chat", chatHandler(talk, bk, g))
	mux.Handle("/chat/file", chatHandler(talk, bk, g))
	mux.Handle("/", pageHandler())
	go func() {
		for now := range time.Tick(10 * time.Minute) {
			talk.clean(now)
		}
	}()
	web := &http.Server{Addr: fmt.Sprintf(":%d", joinPort), Handler: mux, ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 5 * time.Minute, WriteTimeout: 5 * time.Minute}
	bad := make(chan error, 2)
	go func() { bad <- web.ListenAndServe() }()
	go func() { bad <- lk.Start() }()
	fmt.Println("\n  ON-지기 중계가 켜졌어요. 이 창을 닫으면 무전이 끊겨요.")
	if s.Off {
		fmt.Println("\n  근무자가 넣을 번호:   앱 [설정]에서 만든 번호")
	} else {
		fmt.Println("\n  근무자가 넣을 번호:  ", s.Code)
	}
	fmt.Println("  대표 총괄 번호:      ", s.Boss, "  (혼자만 쓰세요. 다른 번호는 앱 [설정]에서 만들어요)")
	fmt.Println("  이 컴퓨터 주소:      ", strings.Join(myIPs(), "  또는  "))
	fmt.Printf("\n  이 컴퓨터에서 무전하기: 엔터를 누르면 무전 창이 열려요  (http://localhost:%d)\n", joinPort)
	go openOnEnter()
	stayAwake()
	stop := make(chan os.Signal, 1)
	signal.Notify(stop, os.Interrupt)
	select {
	case err = <-bad:
	case <-stop:
		err = nil
	}
	c, off := context.WithTimeout(context.Background(), 2*time.Second)
	defer off()
	_ = web.Shutdown(c)
	lk.Stop(true)
	talk.keep()
	return err
}

func main() {
	if err := run(); err != nil {
		fmt.Println("\n  켜지 못했어요:", err, "\n  엔터를 누르면 닫혀요.")
		_, _ = fmt.Scanln()
		os.Exit(1)
	}
}
