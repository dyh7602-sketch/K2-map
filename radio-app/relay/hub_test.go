package main

import (
	"fmt"
	"strings"
	"testing"
	"time"

	"github.com/pion/rtp"
)

func newHub() (*hub, *[]string) {
	h, l := &hub{tried: map[string]time.Time{}, early: map[string][]early{}}, &[]string{}
	h.slots = [2]*slot{{}, {}}
	h.write = func(*slot, *rtp.Packet) {}
	add := func(to, topic string, v any) { *l = append(*l, fmt.Sprintf("%s %s %s", to, topic, v.(floor).Name)) }
	h.all = func(t string, v any) { add("모두", t, v) }
	h.one = func(w, t string, v any) { add(w, t, v) }
	h.boss = func(t string, v any) { add("총괄", t, v) }
	return h, l
}
func pk(seq uint16, ts uint32) *rtp.Packet {
	b := make([]byte, 80)
	b[79] = 7
	return &rtp.Packet{Header: rtp.Header{SequenceNumber: seq, Timestamp: ts}, Payload: b}
}
func want(t *testing.T, l *[]string, s ...string) {
	t.Helper()
	if strings.Join(*l, "|") != strings.Join(s, "|") {
		t.Fatalf("\n받음 %v\n바람 %v", *l, s)
	}
	*l = nil
}

func TestOneAtATime(t *testing.T) {
	h, l := newHub()
	now := time.Now()
	h.press("d-1", "가", now)
	if h.press("d-2", "나", now) {
		t.Fatal("둘이 함께 말한다")
	}
	want(t, l, "모두 floor 가", "d-2 busy 가", "총괄 missed 나")
	if s, _ := h.place("d-2", pk(1, 1), now); s != nil {
		t.Fatal("차례가 아닌 사람의 소리가 나갔다")
	}
	h.release("d-2") // 못 말한 사람이 손을 떼도 차례는 그대로
	if s, _ := h.place("d-1", pk(1, 1), now); s != h.slots[0] {
		t.Fatal("말하던 사람이 끊겼다")
	}
	h.release("d-1")
	if !h.press("d-2", "나", now) {
		t.Fatal("끝난 뒤에도 못 말한다")
	}
	want(t, l, "모두 floor ", "모두 floor 나")
}

func TestBossCutsIn(t *testing.T) {
	h, l := newHub()
	now := time.Now()
	h.press("d-1", "가", now)
	if !h.press("b-1", "총괄A", now) {
		t.Fatal("총괄이 못 끼어든다")
	}
	if s, _ := h.place("d-1", pk(1, 1), now); s != nil {
		t.Fatal("밀려난 사람의 소리가 나간다")
	}
	if s, _ := h.place("b-1", pk(1, 1), now); s != h.slots[1] {
		t.Fatal("총괄 소리가 안 나간다")
	}
	h.release("d-1") // 밀려난 사람이 늦게 손을 뗀 것이 총괄을 끊으면 안 된다
	if h.now.Who != "b-1" || h.press("b-2", "총괄B", now) || h.press("d-1", "가", now) {
		t.Fatal("총괄의 차례를 빼앗았다")
	}
	want(t, l, "모두 floor 가", "모두 floor 총괄A", "b-2 busy 총괄A", "총괄 missed 총괄B", "d-1 busy 총괄A", "총괄 missed 가")
}

func TestLostPhoneFreesFloor(t *testing.T) {
	h, _ := newHub()
	now := time.Now()
	h.press("d-1", "가", now)
	h.place("d-1", pk(1, 1), now.Add(2*time.Second))
	h.tick(now.Add(4 * time.Second))
	if h.now.Who != "d-1" {
		t.Fatal("말하는 중인데 끊었다")
	}
	h.tick(now.Add(6 * time.Second))
	if !h.press("d-2", "나", now.Add(6*time.Second)) {
		t.Fatal("끊긴 휴대폰이 차례를 붙잡고 있다")
	}
}

func TestMissedOnce(t *testing.T) {
	h, l := newHub()
	now := time.Now()
	h.tryBusy("d-1", "가", now)
	h.tryBusy("d-1", "가", now.Add(100*time.Millisecond))
	want(t, l, "총괄 missed 가")
}

func TestTalkKeepsOrder(t *testing.T) {
	h, _ := newHub()
	now := time.Now()
	h.press("가", "", now)
	_, a := h.place("가", pk(65535, 100), now)
	_, b := h.place("가", pk(0, 1060), now.Add(20*time.Millisecond))
	_, c := h.place("가", pk(2, 2980), now.Add(60*time.Millisecond)) // 하나 잃음
	_, d := h.place("가", pk(1, 2020), now.Add(61*time.Millisecond)) // 늦게 온 조각
	if b.SequenceNumber != a.SequenceNumber+1 || c.SequenceNumber != a.SequenceNumber+3 || d.SequenceNumber != a.SequenceNumber+2 || b.Timestamp != a.Timestamp+960 {
		t.Fatal(a, b, c, d)
	}
	h.release("가")
	// 다른 사람이 이어 말해도 번호는 이어지고 시각은 쉰 만큼 간다
	h.press("나", "", now.Add(3*time.Second))
	_, e := h.place("나", pk(900, 9), now.Add(3*time.Second))
	if e.SequenceNumber != c.SequenceNumber+6 || e.Timestamp-c.Timestamp < 48*2900 || !e.Marker {
		t.Fatal(e)
	}
}

func TestBlankIsNotSpeech(t *testing.T) {
	h, _ := newHub()
	h.press("가", "", time.Now())
	p := pk(1, 1)
	copy(p.Payload, []byte{0xf8, 0xff, 0xfe})
	p.Payload[79] = 0
	if s, _ := h.place("가", p, time.Now()); s != nil {
		t.Fatal("빈 소리가 나갔다")
	}
}

func TestEarlyVoiceIsKept(t *testing.T) {
	h, _ := newHub()
	now := time.Now()
	var sent []uint32
	h.write = func(_ *slot, p *rtp.Packet) { sent = append(sent, p.Timestamp) }
	h.place("가", pk(1, 0), now.Add(-time.Second)) // 너무 옛날 것은 버린다
	h.place("가", pk(5, 960), now)
	h.place("가", pk(6, 1920), now)
	h.press("가", "", now.Add(30*time.Millisecond))
	if len(sent) != 2 || sent[1]-sent[0] != 960 {
		t.Fatal(sent)
	}
	_, p := h.place("가", pk(7, 2880), now.Add(40*time.Millisecond))
	if p.Timestamp-sent[1] != 960 || p.Marker {
		t.Fatal(p)
	}
}

func TestNewStreamAfterRejoin(t *testing.T) {
	h, _ := newHub()
	now := time.Now()
	h.press("가", "", now)
	_, a := h.place("가", pk(40000, 960), now)
	for i, seq := range []uint16{100, 30000, 50000} { // 다시 들어와 번호가 아무렇게나 바뀌었다
		_, b := h.place("가", pk(seq, 5), now.Add(time.Duration(i+1)*time.Second))
		if b == nil || b.SequenceNumber != a.SequenceNumber+1 || b.Timestamp-a.Timestamp > 48*1100 {
			t.Fatal(seq, a, b)
		}
		a = b
	}
}
