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
	l, err := b.add("가람", false, false, false, "", 1, 0, now)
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
	if b.drop(l.ID, "") != nil || b.who(l.Code, now).boss || b.stays(id, now) {
		t.Fatal("지운 번호가 살아 있다")
	}
}

func TestOnlyOwnerMakes(t *testing.T) {
	b := newBook(t)
	l, _ := b.add("가람", false, false, false, "", 7, 0, time.Now())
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
	if n, _ := ask(`{"code":"` + b.s.Boss + `","do":"add","name":"나래","days":30}`); n != 200 || len(b.list("")) != 2 {
		t.Fatal("못 만든다", n)
	}
}

func TestStaffNumber(t *testing.T) {
	b, now := newBook(t), time.Now()
	l, _ := b.add("봄 행사", true, false, false, "", 3, 0, now)
	if r := b.who(l.Code, now); !r.worker || r.boss || r.owner {
		t.Fatal("근무자 번호가 아니다", r)
	}
	if !b.stays("d-L"+l.ID+"-p", now) || b.stays("d-L"+l.ID+"-p", now.Add(81*time.Hour)) {
		t.Fatal("근무자 기간이 다르다")
	}
	// 처음 번호를 지우면 그 번호로 들어온 근무자만 나간다
	if b.drop(baseID, "") != nil || b.who(b.s.Code, now).worker || b.stays("d-phone", now) || !b.stays("d-L"+l.ID+"-p", now) || !b.stays("b-phone", now) || !b.stays(hubID, now) {
		t.Fatal("처음 번호 지우기")
	}
	if s, _ := load(filepath.Dir(b.p), false); !s.Off {
		t.Fatal("다시 켜면 지운 번호가 살아난다")
	}
}

func TestOtherCompany(t *testing.T) {
	b, now := newBook(t), time.Now()
	c, _ := b.add("나 회사", false, true, false, "", 7, 0, now)
	d, _ := b.add("다 회사", false, true, false, "", 7, 0, now)
	h := leadsHandler(b, &guard{bad: map[string][]time.Time{}})
	ask := func(body string) (int, string) {
		w := httptest.NewRecorder()
		h(w, httptest.NewRequest("POST", "/leads", strings.NewReader(body)))
		return w.Code, w.Body.String()
	}
	q := func(code, phone, rest string) string {
		return `{"code":"` + code + `","device":"` + phone + `",` + rest + `}`
	}
	if n, _ := ask(q(c.Code, "phone-c-1", `"do":"list"`)); n != 403 {
		t.Fatal("들어오기 전에 번호를 만든다")
	}
	if !b.bind(c.ID, "phone-c-1", "홍아무개") || !b.bind(c.ID, "phone-c-1", "홍아무개") || b.bind(c.ID, "phone-owner", "홍아무개") || !b.bind(d.ID, "phone-d-1", "홍아무개") {
		t.Fatal("처음 휴대폰만 써야 한다")
	}
	if n, _ := ask(q(c.Code, "phone-owner", `"do":"list"`)); n != 403 {
		t.Fatal("다른 휴대폰에서 번호를 본다")
	}
	if n, _ := ask(q(c.Code, "phone-c-1", `"do":"add","name":"몰래","days":3`)); n != 403 {
		t.Fatal("회사 총괄이 총괄 번호를 만든다")
	}
	if n, _ := ask(q(c.Code, "phone-c-1", `"do":"add","name":"정문팀","days":365,"staff":true`)); n != 200 {
		t.Fatal("회사 총괄이 근무자 번호를 못 만든다", n)
	}
	var w lead
	for _, l := range b.s.Leads {
		if l.Staff {
			w = l
		}
	}
	if r := b.who(w.Code, now); !r.worker || r.boss || r.group != c.ID || w.Until != c.Until {
		t.Fatal("근무자 번호가 그 회사 것이 아니거나 회사보다 오래간다", r)
	}
	if _, o := ask(q(b.s.Boss, "phone-owner", `"do":"list"`)); strings.Contains(o, w.Code) || !strings.Contains(o, c.Code) || strings.Contains(o, "phone-c-1") {
		t.Fatal("대표에게 다른 회사 근무자 번호가 보인다")
	}
	if _, o := ask(q(d.Code, "phone-d-1", `"do":"list"`)); strings.Contains(o, w.Code) || strings.Contains(o, c.Code) || strings.Contains(o, b.s.Code) {
		t.Fatal("회사끼리 번호가 보인다")
	}
	_, _ = ask(q(d.Code, "phone-d-1", `"do":"drop","id":"`+w.ID+`"`))
	_, _ = ask(q(d.Code, "phone-d-1", `"do":"drop","id":"`+d.ID+`"`))
	_, _ = ask(q(d.Code, "phone-d-1", `"do":"drop","id":"base"`))
	_, _ = ask(q(b.s.Boss, "phone-owner", `"do":"drop","id":"`+w.ID+`"`))
	if len(b.s.Leads) != 3 || b.s.Off {
		t.Fatal("남의 번호를 지운다")
	}
	if s, _ := load(filepath.Dir(b.p), false); len(s.Leads) != 3 || s.Leads[0].Phone != "phone-c-1" {
		t.Fatal("껐다 켜면 잊는다")
	}
	// 끊으면 그 회사 모두가 못 쓰고, 다시 켜면 그대로 쓴다. 회사 스스로는 못 켠다
	_, _ = ask(q(b.s.Boss, "phone-owner", `"do":"stop","id":"`+c.ID+`"`))
	if r, x := b.who(c.Code, now), b.who(w.Code, now); r.boss || !r.stop || x.worker || !x.stop || b.stays("d-L"+w.ID+"-p", now) || b.stays("b-L"+c.ID+"-p", now) || !b.who(d.Code, now).boss {
		t.Fatal("끊기")
	}
	if n, _ := ask(q(c.Code, "phone-c-1", `"do":"start","id":"`+c.ID+`"`)); n != 403 || !b.who(c.Code, now).stop {
		t.Fatal("끊긴 회사가 스스로 켠다")
	}
	if _, o := ask(q(b.s.Boss, "phone-owner", `"do":"start","id":"`+c.ID+`"`)); !b.who(c.Code, now).boss || !b.who(w.Code, now).worker || !strings.Contains(o, "홍아무개") {
		t.Fatal("다시 쓰게 하기")
	}
	_, _ = ask(q(b.s.Boss, "phone-owner", `"do":"drop","id":"`+c.ID+`"`))
	if len(b.s.Leads) != 1 || b.stays("d-L"+w.ID+"-p", now) {
		t.Fatal("회사를 지워도 근무자가 남는다")
	}
}

func TestSeats(t *testing.T) {
	b, now := newBook(t), time.Now()
	c, _ := b.add("나 회사", false, true, false, "", 7, 3, now)
	b.bind(c.ID, "boss", "홍아무개")
	if !b.sit(c.ID, "a", false, now) || !b.sit(c.ID, "b", false, now) || b.sit(c.ID, "c", false, now) {
		t.Fatal("세 자리면 총괄 자리를 남기고 근무자 둘")
	}
	if !b.sit(c.ID, "boss", true, now) || !b.sit(c.ID, "a", false, now) || b.sit(c.ID, "c", false, now) {
		t.Fatal("총괄과 있던 사람은 늘 들어온다")
	}
	later := now.Add(40 * time.Second)
	b.seats(map[string]map[string]bool{c.ID: {"a": true, "boss": true}}, later)
	if !b.sit(c.ID, "c", false, later) || b.sit(c.ID, "b", false, later) {
		t.Fatal("나간 자리에 다음 사람이 앉는다")
	}
	d, _ := b.add("다 회사", false, true, false, "", 7, 0, now)
	for i := 0; i < 50; i++ {
		if !b.sit(d.ID, random(4), false, now) {
			t.Fatal("정하지 않으면 막지 않는다")
		}
	}
}
