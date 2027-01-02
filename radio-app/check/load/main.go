// 많은 사람이 들어온 것처럼 해서 중계를 시험한다: 모두 마이크를 끈 채로 있고 몇 명만 말한다
package main

import (
	"bytes"
	"encoding/json"
	"flag"
	"fmt"
	"net/http"
	"sort"
	"sync"
	"sync/atomic"
	"time"

	"github.com/livekit/protocol/livekit"
	lksdk "github.com/livekit/server-sdk-go/v2"
	"github.com/pion/webrtc/v4"
	"github.com/pion/webrtc/v4/pkg/media"
)

func main() {
	n := flag.Int("n", 100, "사람")
	talkers := flag.Int("t", 1, "함께 말하는 사람")
	secs := flag.Int("s", 10, "말하는 초")
	code := flag.String("code", "", "번호")
	settle := flag.Int("w", 6, "자리 잡기를 기다리는 초")
	flag.Parse()
	var got, lost, joined atomic.Int64
	var mu sync.Mutex
	first := map[string]time.Duration{}
	var t0 atomic.Int64
	type one struct {
		room *lksdk.Room
		tr   *lksdk.LocalSampleTrack
		pub  *lksdk.LocalTrackPublication
	}
	all := make([]*one, *n)
	var wg sync.WaitGroup
	gate := make(chan struct{}, 10)
	start := time.Now()
	for i := range all {
		wg.Add(1)
		gate <- struct{}{}
		go func(i int) {
			defer func() { <-gate; wg.Done() }()
			b, _ := json.Marshal(map[string]any{"name": fmt.Sprint("사람", i), "code": *code, "channel": 1, "device": fmt.Sprintf("load-device-%d", i)})
			r, err := http.Post("http://127.0.0.1:7883/join", "application/json", bytes.NewReader(b))
			if err != nil {
				fmt.Println("join", err)
				return
			}
			var p struct{ Token string }
			_ = json.NewDecoder(r.Body).Decode(&p)
			r.Body.Close()
			cb := lksdk.NewRoomCallback()
			cb.OnTrackSubscribed = func(t *webrtc.TrackRemote, _ *lksdk.RemoteTrackPublication, _ *lksdk.RemoteParticipant) {
				go func() {
					last := -1
					for {
						pk, _, err := t.ReadRTP()
						if err != nil {
							return
						}
						if t0.Load() == 0 {
							continue
						}
						if len(pk.Payload) < 20 {
							continue
						}
						got.Add(1)
						mu.Lock()
						k := fmt.Sprint(i)
						if _, ok := first[k]; !ok {
							first[k] = time.Since(time.Unix(0, t0.Load()))
						}
						mu.Unlock()
						if last >= 0 {
							if d := int(pk.SequenceNumber) - last; d > 1 && d < 1000 {
								lost.Add(int64(d - 1))
							}
						}
						last = int(pk.SequenceNumber)
					}
				}()
			}
			room, err := lksdk.ConnectToRoomWithToken("ws://127.0.0.1:7880", p.Token, cb, lksdk.WithAutoSubscribe(false))
			if err != nil {
				fmt.Println("connect", err)
				return
			}
			for _, h := range room.GetRemoteParticipants() {
				if h.Identity() == "onjigi-hub" {
					for _, t := range h.TrackPublications() {
						_ = t.(*lksdk.RemoteTrackPublication).SetSubscribed(true)
					}
				}
			}
			tr, _ := lksdk.NewLocalSampleTrack(webrtc.RTPCodecCapability{MimeType: webrtc.MimeTypeOpus, ClockRate: 48000, Channels: 2})
			pub, err := room.LocalParticipant.PublishTrack(tr, &lksdk.TrackPublicationOptions{Name: "ptt", Source: livekit.TrackSource_MICROPHONE})
			if err != nil {
				fmt.Println("publish", err)
				return
			}
			pub.SetMuted(true)
			all[i] = &one{room, tr, pub}
			joined.Add(1)
		}(i)
	}
	wg.Wait()
	fmt.Printf("들어온 사람 %d / %d, %.1f초\n", joined.Load(), *n, time.Since(start).Seconds())
	time.Sleep(time.Duration(*settle) * time.Second)
	t0.Store(time.Now().UnixNano())
	end := time.Now().Add(time.Duration(*secs) * time.Second)
	var sent atomic.Int64
	var tw sync.WaitGroup
	for k := 0; k < *talkers; k++ {
		if all[k] == nil {
			continue
		}
		tw.Add(1)
		go func(o *one) {
			defer tw.Done()
			o.pub.SetMuted(false)
			tell(o.room, "on")
			d := bytes.Repeat([]byte{0x55}, 80) // 32kbps, 20ms
			d[0] = 0x78
			tk := time.NewTicker(20 * time.Millisecond)
			for time.Now().Before(end) {
				<-tk.C
				if o.tr.WriteSample(media.Sample{Data: d, Duration: 20 * time.Millisecond}, nil) == nil {
					sent.Add(1)
				}
			}
			o.pub.SetMuted(true)
			tell(o.room, "off")
		}(all[k])
	}
	tw.Wait()
	time.Sleep(time.Second)
	var f []time.Duration
	for _, d := range first {
		f = append(f, d)
	}
	sort.Slice(f, func(i, j int) bool { return f[i] < f[j] })
	want := sent.Load() * (joined.Load() - 1)
	fmt.Printf("보낸 조각 %d, 받아야 할 것 %d, 받은 것 %d (%.2f%%), 빠진 것 %d\n", sent.Load(), want, got.Load(), 100*float64(got.Load())/float64(max(want, 1)), lost.Load())
	if len(f) > 0 {
		fmt.Printf("첫소리까지: 들은 사람 %d, 가운데 %v, 95%% %v, 가장 늦게 %v\n", len(f), f[len(f)/2].Round(time.Millisecond), f[len(f)*95/100].Round(time.Millisecond), f[len(f)-1].Round(time.Millisecond))
	}
	for _, o := range all {
		if o != nil {
			go o.room.Disconnect()
		}
	}
	time.Sleep(time.Second)
}

func tell(r *lksdk.Room, topic string) {
	_ = r.LocalParticipant.PublishDataPacket(lksdk.UserData([]byte{1}), lksdk.WithDataPublishReliable(true), lksdk.WithDataPublishTopic(topic), lksdk.WithDataPublishDestination([]string{"onjigi-hub"}))
}
