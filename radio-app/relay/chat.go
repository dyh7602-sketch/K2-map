package main

import (
	"encoding/json"
	"fmt"
	"io"
	"mime"
	"net"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
	"unicode/utf8"
)

// 채팅: 같은 회사, 같은 채널 사람끼리 글과 사진, 파일을 주고받는다.
// 다른 회사 것은 그 회사 번호의 기간이 끝나거나 번호를 지우면 지우고, 대표의 것은 30일 둔다.
// 방마다 폴더 하나, 말마다 파일 하나
const (
	chatKeep  = 30 * 24 * time.Hour
	chatText  = 1000
	chatFile  = 30 << 20
	chatTotal = 20 << 30 // 이 컴퓨터를 꽉 채우지 않게
	chatShow  = 200
)

type line struct {
	ID   int64  `json:"id"` // 보낸 때(밀리초). 같은 방에서 겹치지 않는다
	Who  string `json:"who"`
	Name string `json:"name"`
	Boss bool   `json:"boss"`
	Text string `json:"text,omitempty"`
	File string `json:"file,omitempty"` // 보낸 파일의 이름
	Type string `json:"type,omitempty"`
	Size int64  `json:"size,omitempty"`
}

type chat struct {
	mu   sync.Mutex
	dir  string
	last int64
	used int64
	tell func(room string, l line)
	bk   *book
}

// 이 방의 채팅을 언제부터 남겨 두는지. 회사가 없어졌거나 기간이 끝났으면 모두 지운다
func (c *chat) since(room string, now time.Time) int64 {
	x := strings.Split(room, "-")
	if len(x) < 3 {
		return now.Add(-chatKeep).UnixMilli()
	}
	if c.bk.alive(x[1], now) {
		return 0
	}
	return now.UnixMilli() + 1
}

func openChat(dir string, bk *book, tell func(string, line)) *chat {
	c := &chat{dir: filepath.Join(dir, "chat"), tell: tell, bk: bk}
	c.clean(time.Now())
	return c
}

func (c *chat) room(r string) string { return filepath.Join(c.dir, r) }

func (c *chat) id(now time.Time) int64 {
	c.mu.Lock()
	defer c.mu.Unlock()
	n := now.UnixMilli()
	if n <= c.last {
		n = c.last + 1
	}
	c.last = n
	return n
}

// 온전히 적은 뒤에 이름을 바꾼다. 쓰다 만 것은 보이지 않는다
func (c *chat) save(room string, l line) error {
	b, err := json.Marshal(l)
	if err != nil {
		return err
	}
	if err = os.MkdirAll(c.room(room), 0o700); err != nil {
		return err
	}
	p := filepath.Join(c.room(room), fmt.Sprintf("%d.json", l.ID))
	if err = os.WriteFile(p+".new", b, 0o600); err != nil {
		return err
	}
	return os.Rename(p+".new", p)
}

// after 뒤의 말, 또는 before 앞의 말을 최근 것부터 200개까지
func (c *chat) list(room string, after, before int64, now time.Time) []line {
	out, ids, old := []line{}, []int64{}, c.since(room, now)
	es, _ := os.ReadDir(c.room(room))
	for _, e := range es {
		n, ok := strings.CutSuffix(e.Name(), ".json")
		id, err := strconv.ParseInt(n, 10, 64)
		if !ok || err != nil || id <= after || id < old || before > 0 && id >= before {
			continue
		}
		ids = append(ids, id)
	}
	sort.Slice(ids, func(i, j int) bool { return ids[i] < ids[j] })
	if len(ids) > chatShow {
		ids = ids[len(ids)-chatShow:]
	}
	for _, id := range ids {
		var l line
		if b, err := os.ReadFile(filepath.Join(c.room(room), fmt.Sprintf("%d.json", id))); err == nil && json.Unmarshal(b, &l) == nil {
			out = append(out, l)
		}
	}
	return out
}

func (c *chat) clean(now time.Time) {
	used := int64(0)
	rs, _ := os.ReadDir(c.dir)
	for _, r := range rs {
		es, _ := os.ReadDir(c.room(r.Name()))
		left, old := 0, c.since(r.Name(), now)
		for _, e := range es {
			n, _, _ := strings.Cut(e.Name(), ".")
			id, err := strconv.ParseInt(n, 10, 64)
			if err != nil || id < old {
				_ = os.Remove(filepath.Join(c.room(r.Name()), e.Name()))
				continue
			}
			left++
			if i, err := e.Info(); err == nil {
				used += i.Size()
			}
		}
		if left == 0 {
			_ = os.Remove(c.room(r.Name()))
		}
	}
	c.mu.Lock()
	c.used = used
	c.mu.Unlock()
}

// 쓸 수 없는 글자를 뺀 파일 이름. 길도 섞이지 않게 마지막 이름만 쓴다
func plain(s string) string {
	s = strings.Map(func(r rune) rune {
		if r < 32 || strings.ContainsRune(`/\:*?"<>|`, r) {
			return '_'
		}
		return r
	}, strings.TrimSpace(s))
	if r := []rune(s); len(r) > 80 {
		s = string(r[len(r)-80:])
	}
	if strings.Trim(s, ". _") == "" {
		return "파일"
	}
	return s
}

// 들어와 있어도 되는 사람인지 번호로 다시 본다. 주소를 안다고 남의 사진을 볼 수는 없다
func chatHandler(c *chat, bk *book, g *guard) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json; charset=utf-8")
		fail := func(code int, msg string) {
			w.WriteHeader(code)
			_ = json.NewEncoder(w).Encode(map[string]string{"error": msg})
		}
		ip, _, _ := net.SplitHostPort(r.RemoteAddr)
		if g.locked(ip) {
			fail(429, "번호를 여러 번 틀렸어요. 10분 뒤에 다시 해 주세요")
			return
		}
		get := func(k string) string { s, _ := url.QueryUnescape(r.Header.Get("X-" + k)); return s }
		code, dev := get("Code"), get("Device")
		in := bk.who(code, time.Now())
		if !in.worker && !in.boss {
			if !in.stop && !in.over {
				g.miss(ip)
			}
			fail(403, "지금은 채팅을 쓸 수 없어요")
			return
		}
		ch, err := strconv.Atoi(get("Channel"))
		if err != nil || ch < 1 || ch > channels || len(dev) < 8 || len(dev) > 64 {
			fail(400, "잘못된 요청이에요")
			return
		}
		if in.boss && in.group != "" && !same(in.phone, dev) {
			fail(403, "지금은 채팅을 쓸 수 없어요")
			return
		}
		room := roomName(in.group, ch)
		id, err := strconv.ParseInt(r.URL.Query().Get("id"), 10, 64)
		if err != nil {
			id = 0
		}
		before, _ := strconv.ParseInt(r.URL.Query().Get("before"), 10, 64)
		switch r.Method + " " + r.URL.Path {
		case "GET /chat":
			_ = json.NewEncoder(w).Encode(map[string]any{"lines": c.list(room, id, before, time.Now())})
		case "GET /chat/file":
			for _, l := range c.list(room, id-1, id+1, time.Now()) {
				if l.ID == id && l.File != "" {
					w.Header().Set("Content-Type", "application/octet-stream")
					w.Header().Set("X-Content-Type-Options", "nosniff")
					w.Header().Set("Content-Disposition", mime.FormatMediaType("attachment", map[string]string{"filename": l.File}))
					http.ServeFile(w, r, filepath.Join(c.room(room), fmt.Sprintf("%d.data", id)))
					return
				}
			}
			fail(404, "지워진 파일이에요")
		case "POST /chat":
			name := strings.Join(strings.Fields(get("Name")), " ")
			if n := utf8.RuneCountInString(name); n < 1 || n > 20 {
				fail(400, "이름을 20자 안으로 적어 주세요")
				return
			}
			l := line{ID: c.id(time.Now()), Who: in.tag(dev), Name: name, Boss: in.boss}
			if f := get("File"); f != "" {
				c.mu.Lock()
				full := c.used > chatTotal
				c.mu.Unlock()
				if full {
					fail(507, "컴퓨터에 자리가 없어요. 내일 다시 보내 주세요")
					return
				}
				l.File, l.Type = plain(f), strings.ToLower(get("Type"))
				if err := os.MkdirAll(c.room(room), 0o700); err != nil {
					fail(500, "컴퓨터에 저장하지 못했어요")
					return
				}
				p := filepath.Join(c.room(room), fmt.Sprintf("%d.data", l.ID))
				o, err := os.OpenFile(p, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o600)
				if err != nil {
					fail(500, "컴퓨터에 저장하지 못했어요")
					return
				}
				l.Size, err = io.Copy(o, http.MaxBytesReader(w, r.Body, chatFile))
				if e := o.Close(); err == nil {
					err = e
				}
				if err != nil || l.Size == 0 {
					_ = os.Remove(p)
					fail(413, "파일은 30MB까지 보낼 수 있어요")
					return
				}
				c.mu.Lock()
				c.used += l.Size
				c.mu.Unlock()
			} else {
				b, err := io.ReadAll(http.MaxBytesReader(w, r.Body, chatText*4))
				l.Text = strings.TrimSpace(string(b))
				if n := utf8.RuneCountInString(l.Text); err != nil || !utf8.ValidString(l.Text) || n < 1 || n > chatText {
					fail(400, "글은 1000자까지 보낼 수 있어요")
					return
				}
			}
			if err := c.save(room, l); err != nil {
				_ = os.Remove(filepath.Join(c.room(room), fmt.Sprintf("%d.data", l.ID)))
				fail(500, "컴퓨터에 저장하지 못했어요")
				return
			}
			c.tell(room, l)
			_ = json.NewEncoder(w).Encode(l)
		default:
			fail(405, "잘못된 요청이에요")
		}
	}
}
