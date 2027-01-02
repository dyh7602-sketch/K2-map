package main

import (
	"fmt"
	"strings"
	"time"
	"unicode/utf8"
)

// 요금과 안내 글. 앱 안에 적지 않고 여기 두어서, 대표가 앱을 새로 깔지 않고 고친다.
// 고치면 그때부터 새로 만드는 회사 번호에만 쓰인다. 이미 계약한 회사는 계약할 때의 것을 갖고 있다
type price struct {
	Day   int `json:"day"`   // 한 사람 하루
	Month int `json:"month"` // 한 사람 한 달
	Year  int `json:"year"`  // 1년 계약의 한 사람 한 달
}

type policy struct {
	Radio price  `json:"radio"` // 무전만
	Map   price  `json:"map"`   // 무전과 지도
	Text  string `json:"text"`
	At    int64  `json:"at"` // 마지막으로 고친 때. 0이면 처음 값
}

type terms struct {
	Map   bool   `json:"map"`
	Price price  `json:"price"`
	Text  string `json:"text,omitempty"`
}

const (
	maxPrice = 10_000_000
	maxText  = 3000
)

func (s saved) rules() policy {
	if s.Policy != nil {
		return *s.Policy
	}
	return policy{Radio: price{1500, 9900, 7900}, Map: price{2000, 12900, 10300}}
}

func (b *book) change(p policy, now time.Time) error {
	for _, n := range []int{p.Radio.Day, p.Radio.Month, p.Radio.Year, p.Map.Day, p.Map.Month, p.Map.Year} {
		if n < 0 || n > maxPrice {
			return fmt.Errorf("요금은 0원에서 1000만 원까지 적어 주세요")
		}
	}
	p.Text = strings.TrimSpace(p.Text)
	if !utf8.ValidString(p.Text) || utf8.RuneCountInString(p.Text) > maxText {
		return fmt.Errorf("안내 글은 %d자까지 적을 수 있어요", maxText)
	}
	p.At = now.UnixMilli()
	b.mu.Lock()
	defer b.mu.Unlock()
	next := b.s
	next.Policy = &p
	if err := write(b.p, next); err != nil {
		return fmt.Errorf("컴퓨터에 저장하지 못했어요")
	}
	b.s = next
	return nil
}

// 대표에게는 지금 요금, 다른 회사 총괄에게는 자기 회사가 계약할 때의 것만 보인다
func (b *book) policy(owner bool, group string) any {
	b.mu.Lock()
	defer b.mu.Unlock()
	if owner {
		return b.s.rules()
	}
	for _, l := range b.s.Leads {
		if l.ID == group && l.Terms != nil {
			return l.Terms
		}
	}
	return nil
}
