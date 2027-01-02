package main

import (
	"encoding/json"
	"fmt"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestChatExtra(t *testing.T) {
	b := newBook(t)
	dir := t.TempDir()
	gone := 0
	ct := openChat(dir, b, func(_ string, l line) {
		if l.Gone {
			gone++
		}
	})
	h := chatHandler(ct, b, &guard{bad: map[string][]time.Time{}})
	type ans struct {
		Lines       []line
		Reads, Gone []int64
	}
	ask := func(how, path, dev, body string, more ...string) (int, string) {
		r := httptest.NewRequest(how, path, strings.NewReader(body))
		for k, v := range map[string]string{"Code": b.s.Code, "Device": dev, "Channel": "1", "Name": "가람"} {
			r.Header.Set("X-"+k, url.QueryEscape(v))
		}
		for i := 0; i+1 < len(more); i += 2 {
			r.Header.Set("X-"+more[i], url.QueryEscape(more[i+1]))
		}
		o := httptest.NewRecorder()
		h(o, r)
		return o.Code, o.Body.String()
	}
	put := func(dev, body string, more ...string) (l line) {
		n, o := ask("POST", "/chat", dev, body, more...)
		if n != 200 || json.Unmarshal([]byte(o), &l) != nil {
			t.Fatal("보내기", n, o)
		}
		return
	}
	see := func(q, dev string) (a ans) {
		n, o := ask("GET", "/chat?"+q, dev, "")
		if n != 200 || json.Unmarshal([]byte(o), &a) != nil {
			t.Fatal("보기", n, o)
		}
		return
	}
	one := put("phone-aaaa", "비밀이었던 글")
	two := put("phone-bbbb", "네 알겠습니다", "Re", fmt.Sprint(one.ID))
	pic := put("phone-aaaa", "사진내용", "File", "a.jpg", "Type", "image/jpeg", "Pack", "p1")
	if two.Re == nil || two.Re.Text != "비밀이었던 글" || pic.Pack != "p1" {
		t.Fatal("답장과 묶음", two.Re, pic)
	}
	// 펴 놓지 않고 받기만 하면 읽은 것이 아니다
	see("", "phone-cccc")
	if a := see("seen=1", "phone-aaaa"); len(a.Lines) != 3 || len(a.Reads) != 2 {
		t.Fatal("읽은 사람", a)
	}
	if a := see("seen=1", "phone-cccc"); len(a.Reads) != 3 || a.Reads[2] != pic.ID {
		t.Fatal("읽은 사람 셋", a)
	}
	// 남의 글은 못 지운다
	if n, _ := ask("POST", fmt.Sprintf("/chat/drop?id=%d", one.ID), "phone-bbbb", ""); n != 403 {
		t.Fatal("남의 글을 지운다")
	}
	for _, x := range []int64{one.ID, pic.ID} {
		if n, o := ask("POST", fmt.Sprintf("/chat/drop?id=%d", x), "phone-aaaa", ""); n != 200 {
			t.Fatal("내 글 지우기", n, o)
		}
	}
	n, o := ask("GET", "/chat", "phone-bbbb", "")
	if n != 200 || strings.Contains(o, "비밀이었던") || !strings.Contains(o, "지운 글") || strings.Contains(o, "a.jpg") || gone != 2 {
		t.Fatal("지운 글이 남는다", o)
	}
	if n, _ := ask("GET", fmt.Sprintf("/chat/file?id=%d", pic.ID), "phone-bbbb", ""); n != 404 {
		t.Fatal("지운 사진이 보인다")
	}
	_ = filepath.Walk(dir, func(p string, i os.FileInfo, _ error) error {
		if x, _ := os.ReadFile(p); strings.Contains(string(x), "비밀이었던") || strings.HasSuffix(p, ".data") {
			t.Error("컴퓨터에 지운 글이 남아 있다", p)
		}
		return nil
	})
	// 중계를 껐다 켜도 읽은 표시가 남는다
	ct.keep()
	if r, _ := openChat(dir, b, nil).marks("onjigi-1"); len(r) != 3 {
		t.Fatal("읽은 표시", r)
	}
}

func TestPolicy(t *testing.T) {
	b, now := newBook(t), time.Now()
	h := leadsHandler(b, &guard{bad: map[string][]time.Time{}})
	ask := func(q map[string]any) (int, string) {
		x, _ := json.Marshal(q)
		o := httptest.NewRecorder()
		h(o, httptest.NewRequest("POST", "/leads", strings.NewReader(string(x))))
		return o.Code, o.Body.String()
	}
	old, _ := b.add("나 회사", false, true, true, "", 7, 0, now)
	b.bind(old.ID, "phone-old-1", "가람")
	p := map[string]any{"radio": price{2000, 11000, 9000}, "map": price{3000, 15000, 12000}, "text": "새 안내"}
	if n, _ := ask(map[string]any{"code": old.Code, "device": "phone-old-1", "do": "policy", "policy": p}); n != 403 {
		t.Fatal("회사 총괄이 요금을 고친다")
	}
	if n, o := ask(map[string]any{"code": b.s.Boss, "do": "policy", "policy": p}); n != 200 || !strings.Contains(o, "새 안내") {
		t.Fatal("고치기", n, o)
	}
	fresh, _ := b.add("다 회사", false, true, false, "", 7, 0, now)
	if old.Terms.Price.Day != 2000 || old.Terms.Price.Month != 12900 || fresh.Terms.Price.Month != 11000 || fresh.Terms.Text != "새 안내" {
		t.Fatal("계약한 회사의 요금이 바뀐다", old.Terms, fresh.Terms)
	}
	// 그 회사 총괄에게는 계약할 때의 것만 보인다
	if _, o := ask(map[string]any{"code": old.Code, "device": "phone-old-1", "do": "list"}); strings.Contains(o, "15000") || !strings.Contains(o, "12900") {
		t.Fatal("남의 요금이 보인다", o)
	}
	if n, _ := ask(map[string]any{"code": b.s.Boss, "do": "policy", "policy": map[string]any{"radio": price{-1, 0, 0}}}); n != 400 {
		t.Fatal("틀린 요금")
	}
	s, err := load(filepath.Dir(b.p), false)
	if err != nil || s.Policy == nil || s.Policy.Map.Year != 12000 {
		t.Fatal("껐다 켜면 사라진다", err)
	}
}
