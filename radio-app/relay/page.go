package main

import (
	"bufio"
	"embed"
	"fmt"
	"io/fs"
	"net/http"
	"os"
	"os/exec"
	"runtime"
)

// 컴퓨터용 무전 화면. 마이크는 이 컴퓨터(localhost)에서 열 때만 쓸 수 있다
//
//go:embed web
var pages embed.FS

func pageHandler() http.Handler {
	sub, err := fs.Sub(pages, "web")
	if err != nil {
		panic(err)
	}
	files := http.FileServerFS(sub)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("Cache-Control", "no-cache")
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("X-Frame-Options", "DENY")
		h.Set("Referrer-Policy", "no-referrer")
		h.Set("Content-Security-Policy", "default-src 'self'; connect-src 'self' ws: wss:; img-src 'self' blob: data:; media-src 'self' blob: mediastream:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
		files.ServeHTTP(w, r)
	})
}

// 엔터를 누르면 좁은 무전 창을 연다. 엣지가 없으면 기본 브라우저로
func openOnEnter() {
	in := bufio.NewReader(os.Stdin)
	for {
		if _, err := in.ReadString('\n'); err != nil {
			return
		}
		if runtime.GOOS != "windows" {
			continue
		}
		u := fmt.Sprintf("http://localhost:%d", joinPort)
		if exec.Command("cmd", "/c", "start", "", "msedge", "--app="+u, "--window-size=440,860").Run() != nil {
			_ = exec.Command("cmd", "/c", "start", "", u).Run()
		}
	}
}
