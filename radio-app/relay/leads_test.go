package main

import (
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func newBook(t *testing.T) *book {
	d := t.TempDir()
	s, err := load(d, false)
	if err != nil {
		t.Fatal(err)
	}
	return &book{s: s, p: filepath.Join(d, "relay.json")}
}

func TestLeadPeriod(t *testing.T) {
	b, now := newBook(t), time.Now()
	l, err := b.add("가람", false, 1, now)
	if err != nil {
		t.Fatal(err)
	}
	if r := b.who(l.Code, now); !r.boss || r.owner || r.worker || r.lead != l.ID {
		t.Fatal("총괄로 못 들어간다", r)
	}
	id := "b-L" + l.ID + "-phone-1234"
	if !isBoss(id) || !b.stays(id, now.Add(31*time.Hour)) || b.stays(id, now.Add(33*time.Hour)) {
		t.Fatal("기간이 다르다")
	}
	if r := b.who(l.Code, now.Add(33*time.Hour)); r.boss || !r.over {
		t.Fatal("끝난 번호로 들어간다")
	}
	if !b.stays("d-phone-1234", now) || !b.stays("b-phone-1234", now) {
		t.Fatal("근무자나 대표가 쫓겨난다")
	}
	// 껐다 켜도 그대로
	s, _ := load(filepath.Dir(b.p), false)
	if len(s.Leads) != 1 || s.Boss != b.s.Boss || s.Code != b.s.Code {
		t.Fatal("다시 켜면 번호가 사라진다")
	}
	if b.drop(l.ID) != nil || b.who(l.Code, now).boss || b.stays(id, now) {
		t.Fatal("지운 번호가 살아 있다")
	}
}

func TestOnlyOwnerMakes(t *testing.T) {
	b := newBook(t)
	l, _ := b.add("가람", false, 7, time.Now())
	h := leadsHandler(b, &guard{bad: map[string][]time.Time{}})
	ask := func(body string) (int, string) {
		w := httptest.NewRecorder()
		h(w, httptest.NewRequest("POST", "/leads", strings.NewReader(body)))
		return w.Code, w.Body.String()
	}
	for _, c := range []string{b.s.Code, l.Code, "", "x"} {
		if n, body := ask(`{"code":"` + c + `","do":"list"}`); n != 403 || strings.Contains(body, l.Code) {
			t.Fatal("대표가 아닌데 보인다", c, n)
		}
	}
	for _, bad := range []string{`"days":0`, `"days":1096`, `"days":-5`} {
		if n, _ := ask(`{"code":"` + b.s.Boss + `","do":"add","name":"나래",` + bad + `}`); n != 400 {
			t.Fatal("틀린 기간을 받는다", bad)
		}
	}
	if n, _ := ask(`{"code":"` + b.s.Boss + `","do":"add","name":"나래","days":30}`); n != 200 || len(b.list()) != 2 {
		t.Fatal("못 만든다", n)
	}
}

func TestStaffNumber(t *testing.T) {
	b, now := newBook(t), time.Now()
	l, _ := b.add("봄 행사", true, 3, now)
	if r := b.who(l.Code, now); !r.worker || r.boss || r.owner {
		t.Fatal("근무자 번호가 아니다", r)
	}
	if !b.stays("d-L"+l.ID+"-p", now) || b.stays("d-L"+l.ID+"-p", now.Add(81*time.Hour)) {
		t.Fatal("근무자 기간이 다르다")
	}
	// 처음 번호를 지우면 그 번호로 들어온 근무자만 나간다
	if b.drop(baseID) != nil || b.who(b.s.Code, now).worker || b.stays("d-phone", now) || !b.stays("d-L"+l.ID+"-p", now) || !b.stays("b-phone", now) || !b.stays(hubID, now) {
		t.Fatal("처음 번호 지우기")
	}
	if s, _ := load(filepath.Dir(b.p), false); !s.Off {
		t.Fatal("다시 켜면 지운 번호가 살아난다")
	}
}
