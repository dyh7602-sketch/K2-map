package main

import (
	"runtime"
	"syscall"
)

// 켜 둔 동안 윈도우가 저절로 잠들지 않게 한다. 화면은 꺼져도 된다. 끄면 원래대로 돌아간다
func stayAwake() {
	const continuous, system = 0x80000000, 0x00000001
	p := syscall.NewLazyDLL("kernel32.dll").NewProc("SetThreadExecutionState")
	go func() {
		runtime.LockOSThread()
		_, _, _ = p.Call(continuous | system)
		select {}
	}()
}
