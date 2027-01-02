package main

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestChat(t *testing.T) {
	b, now := newBook(t), time.Now()
	c, _ := b.add("나 회사", false, true, false, "", 7, 0, now)
	b.bind(c.ID, "phone-c-1", "홍아무개")
	w, _ := b.add("정문팀", true, false, false, c.ID, 3, 0, now)
	told := []string{}
	ct := openChat(t.TempDir(), b, func(room string, l line) { told = append(told, room) })
	g := &guard{bad: map[string][]time.Time{}}
	h := chatHandler(ct, b, g)
	ask := func(how, path, code, dev string, ch int, body string, more ...string) (int, string, http.Header) {
		r := httptest.NewRequest(how, path, strings.NewReader(body))
		for k, v := range map[string]string{"Code": code, "Device": dev, "Channel": fmt.Sprint(ch), "Name": "가람"} {
			r.Header.Set("X-"+k, url.QueryEscape(v))
		}
		for i := 0; i+1 < len(more); i += 2 {
			r.Header.Set("X-"+more[i], url.QueryEscape(more[i+1]))
		}
		o := httptest.NewRecorder()
		h(o, r)
		return o.Code, o.Body.String(), o.Header()
	}
	if n, _, _ := ask("POST", "/chat", w.Code, "phone-w-1", 1, "정문 이상 없어요"); n != 200 {
		t.Fatal("글", n)
	}
	n, o, _ := ask("POST", "/chat", c.Code, "phone-c-1", 1, "사진내용", "File", "../../정문 사진.jpg", "Type", "image/jpeg")
	var l line
	if json.Unmarshal([]byte(o), &l); n != 200 || l.File != ".._.._정문 사진.jpg" || !l.Boss || l.Size != int64(len("사진내용")) {
		t.Fatal("파일", n, o)
	}
	f := fmt.Sprintf("/chat/file?id=%d", l.ID)
	if n, o, hd := ask("GET", f, w.Code, "phone-w-1", 1, ""); n != 200 || o != "사진내용" || hd.Get("Content-Type") != "application/octet-stream" {
		t.Fatal("받기", n, o)
	}
	if _, o, _ := ask("GET", "/chat", w.Code, "phone-w-1", 1, ""); !strings.Contains(o, "이상 없어요") || !strings.Contains(o, "정문 사진") || strings.Contains(o, c.Code) {
		t.Fatal("목록", o)
	}
	// 대표, 다른 채널, 틀린 번호, 다른 휴대폰은 못 본다
	for _, x := range []struct {
		code, dev string
		ch        int
	}{{b.s.Boss, "phone-owner", 1}, {b.s.Code, "phone-other", 1}, {w.Code, "phone-w-1", 2}, {"x", "phone-w-1", 1}, {c.Code, "phone-owner", 1}} {
		_, a, _ := ask("GET", "/chat", x.code, x.dev, x.ch, "")
		n, d, _ := ask("GET", f, x.code, x.dev, x.ch, "")
		if strings.Contains(a, "이상 없어요") || n == 200 || strings.Contains(d, "사진내용") {
			t.Fatal("남의 채팅이 보인다", x)
		}
	}
	for _, x := range []string{"", "   ", strings.Repeat("가", 1001)} {
		if n, _, _ := ask("POST", "/chat", w.Code, "phone-w-1", 1, x); n != 400 {
			t.Fatal("빈 글이나 너무 긴 글", n)
		}
	}
	if n, _, _ := ask("POST", "/chat", w.Code, "phone-w-1", 1, strings.Repeat("a", chatFile+1), "File", "큰.zip"); n != 413 {
		t.Fatal("너무 큰 파일", n)
	}
	if len(told) != 2 || told[0] != roomName(c.ID, 1) {
		t.Fatal("알림", told)
	}
	_ = b.pause(c.ID, "", true)
	if n, _, _ := ask("GET", "/chat", w.Code, "phone-w-1", 1, ""); n != 403 {
		t.Fatal("끊긴 회사가 채팅을 본다")
	}
	_ = b.pause(c.ID, "", false)
	_, _, _ = ask("POST", "/chat", b.s.Code, "phone-other", 1, "우리 회사 글")
	// 기간 동안은 그대로, 기간이 끝나면 그 회사 것만 지운다
	ct.clean(time.Now().Add(6 * 24 * time.Hour))
	if _, o, _ := ask("GET", "/chat", w.Code, "phone-w-1", 1, ""); !strings.Contains(o, "이상 없어요") || !strings.Contains(o, "정문 사진") {
		t.Fatal("기간 안인데 지워진다")
	}
	if _, o, _ := ask("GET", fmt.Sprintf("/chat?before=%d", l.ID), w.Code, "phone-w-1", 1, ""); !strings.Contains(o, "이상 없어요") || strings.Contains(o, "정문 사진") {
		t.Fatal("앞의 말 보기")
	}
	ct.clean(time.Now().Add(8 * 24 * time.Hour))
	if es, _ := os.ReadDir(ct.dir); len(es) != 1 || es[0].Name() != "onjigi-1" {
		t.Fatal("기간이 끝나면 그 회사 것만")
	}
	ct.clean(time.Now().Add(31 * 24 * time.Hour))
	if es, _ := os.ReadDir(ct.dir); len(es) != 0 {
		t.Fatal("하루가 지나도 남는다")
	}
	if m, _ := filepath.Glob(filepath.Join(ct.dir, "*", "*.data")); len(m) != 0 {
		t.Fatal("파일이 남는다")
	}
}
