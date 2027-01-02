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
	Pack string `json:"pack,omitempty"` // 한 번에 고른 사진들의 묶음 이름
	Gone bool   `json:"gone,omitempty"` // 보낸 사람이 지웠다
	Re   *quote `json:"re,omitempty"`   // 답장이면 무엇에 대한 것인지
}

type quote struct {
	ID   int64  `json:"id"`
	Name string `json:"name"`
	Text string `json:"text"`
}

type chat struct {
	mu   sync.Mutex
	dir  string
	last int64
	used int64
	tell func(room string, l line)
	bk   *book
	seen map[string]map[string]int64 // 방마다 사람이 어디까지 읽었는지
	gone map[string][]int64          // 지운 말. 이미 받아 간 화면에서도 지우게 알려 준다
	dirt bool
}

// 이 사람이 여기까지 읽었다
func (c *chat) read(room, who string, id int64) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.seen[room] == nil {
		c.seen[room] = map[string]int64{}
	}
	if id > c.seen[room][who] {
		c.seen[room][who], c.dirt = id, true
	}
}

// 사람마다 마지막으로 읽은 말(누구인지는 안 알려 준다)과 지운 말
func (c *chat) marks(room string) (reads, gone []int64) {
	c.mu.Lock()
	defer c.mu.Unlock()
	reads, gone = []int64{}, append([]int64{}, c.gone[room]...)
	for _, n := range c.seen[room] {
		reads = append(reads, n)
	}
	sort.Slice(reads, func(i, j int) bool { return reads[i] < reads[j] })
	return
}

// 읽은 표시는 중계를 껐다 켜도 남게 가끔 적는다
func (c *chat) keep() {
	c.mu.Lock()
	b, err := json.Marshal(c.seen)
	dirt := c.dirt
	c.dirt = false
	c.mu.Unlock()
	if dirt && err == nil && os.WriteFile(c.dir+"-read.json.new", b, 0o600) == nil {
		_ = os.Rename(c.dir+"-read.json.new", c.dir+"-read.json")
	}
}

func (c *chat) one(room string, id int64, now time.Time) (line, bool) {
	l := c.list(room, id-1, id+1, now)
	if id < 1 || len(l) != 1 {
		return line{}, false
	}
	return l[0], true
}

// 내가 보낸 것만 지운다. 글과 파일을 정말로 지우고 지웠다는 자리만 남긴다
func (c *chat) wipe(room, who string, id int64, now time.Time) (line, error) {
	l, ok := c.one(room, id, now)
	if !ok || l.Who != who {
		return line{}, fmt.Errorf("내가 보낸 것만 지울 수 있어요")
	}
	if l.Gone {
		return l, nil
	}
	n := line{ID: l.ID, Who: l.Who, Name: l.Name, Boss: l.Boss, Gone: true}
	if err := c.save(room, n); err != nil {
		return line{}, fmt.Errorf("컴퓨터에 저장하지 못했어요")
	}
	_ = os.Remove(filepath.Join(c.room(room), fmt.Sprintf("%d.data", id)))
	c.mu.Lock()
	c.gone[room] = append(c.gone[room], id)
	c.used -= l.Size
	c.mu.Unlock()
	return n, nil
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
	c := &chat{dir: filepath.Join(dir, "chat"), tell: tell, bk: bk, seen: map[string]map[string]int64{}, gone: map[string][]int64{}}
	if b, err := os.ReadFile(c.dir + "-read.json"); err == nil {
		_ = json.Unmarshal(b, &c.seen)
		if c.seen == nil {
			c.seen = map[string]map[string]int64{}
		}
	}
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
			if l.Re != nil {
				l.Re.Text = c.brief(room, l.Re.ID)
			}
			out = append(out, l)
		}
	}
	return out
}

// 답장 위에 보이는 원래 글. 저장하지 않고 볼 때마다 읽어서, 지운 글은 답장에서도 사라진다
func (c *chat) brief(room string, id int64) string {
	var q line
	b, err := os.ReadFile(filepath.Join(c.room(room), fmt.Sprintf("%d.json", id)))
	if err != nil || json.Unmarshal(b, &q) != nil || q.Gone {
		return "지운 글"
	}
	if strings.HasPrefix(q.Type, "image/") {
		return "사진"
	}
	t := strings.Join(strings.Fields(q.Text+q.File), " ")
	if x := []rune(t); len(x) > 60 {
		t = string(x[:60]) + "…"
	}
	return t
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
			c.mu.Lock()
			if c.seen[r.Name()] != nil {
				delete(c.seen, r.Name())
				delete(c.gone, r.Name())
				c.dirt = true
			}
			c.mu.Unlock()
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
			ls := c.list(room, id, before, time.Now())
			// 채팅창을 펴 놓은 사람만 읽은 것으로 센다
			if s, _ := strconv.ParseInt(r.URL.Query().Get("seen"), 10, 64); s > 0 && before == 0 {
				if n := len(ls); n > 0 {
					s = ls[n-1].ID
				}
				c.read(room, in.tag(dev), min(s, time.Now().UnixMilli()+1000))
			}
			reads, gone := c.marks(room)
			_ = json.NewEncoder(w).Encode(map[string]any{"lines": ls, "reads": reads, "gone": gone})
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
		case "POST /chat/drop":
			l, err := c.wipe(room, in.tag(dev), id, time.Now())
			if err != nil {
				fail(403, err.Error())
				return
			}
			c.tell(room, l)
			_ = json.NewEncoder(w).Encode(l)
		case "POST /chat":
			name := strings.Join(strings.Fields(get("Name")), " ")
			if n := utf8.RuneCountInString(name); n < 1 || n > 20 {
				fail(400, "이름을 20자 안으로 적어 주세요")
				return
			}
			l := line{ID: c.id(time.Now()), Who: in.tag(dev), Name: name, Boss: in.boss}
			if p := get("Pack"); len(p) <= 40 {
				l.Pack = p
			}
			if n, _ := strconv.ParseInt(get("Re"), 10, 64); n > 0 {
				if q, ok := c.one(room, n, time.Now()); ok && !q.Gone {
					l.Re = &quote{ID: n, Name: q.Name}
				}
			}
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
			if l.Re != nil {
				l.Re.Text = c.brief(room, l.Re.ID)
			}
			c.read(room, l.Who, l.ID)
			c.tell(room, l)
			_ = json.NewEncoder(w).Encode(l)
		default:
			fail(405, "잘못된 요청이에요")
		}
	}
}
