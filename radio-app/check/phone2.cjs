// 가상 휴대폰 속 앱과 가짜 휴대폰 하나가 서로 말한다
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),{execFileSync,execFile}=require('child_process');
const code=JSON.parse(fs.readFileSync(__dirname+'/../relaytest/relay.json')).code,adb=(...a)=>execFile(__dirname+'/../sdk/platform-tools/adb',a,()=>{});
const shot=f=>{try{fs.writeFileSync(__dirname+'/../'+f,execFileSync(__dirname+'/../sdk/platform-tools/adb',['exec-out','screencap','-p'],{maxBuffer:3e7,timeout:15000}))}catch(e){console.log('사진 실패')}};
(async()=>{const js=fs.readFileSync(__dirname+'/node_modules/livekit-client/dist/livekit-client.umd.js');const web=http.createServer((q,r)=>{if(q.url==='/lk.js'){r.setHeader('content-type','text/javascript');r.end(js)}else{r.setHeader('content-type','text/html');r.end('<script src=/lk.js></script>')}}).listen(8132);
const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required','--disable-features=WebRtcHideLocalIpsWithMdns','--proxy-bypass-list=<-loopback>;127.0.0.1;localhost']});
const t=await(await fetch('http://127.0.0.1:7883/join',{method:'POST',body:JSON.stringify({name:'후문',code,device:'test-device-back',channel:0})})).json();const p=await b.newPage();await p.goto('http://localhost:8132/');
await p.evaluate(async token=>{const L=LivekitClient;window.room=new L.Room();window.ev=[];const t0=Date.now(),say=(...a)=>ev.push([Date.now()-t0,...a].join(' '));window.say=say;const ac=new AudioContext(),o=ac.createOscillator(),d=ac.createMediaStreamDestination();o.connect(d);o.start();
room.on('trackSubscribed',(t,_,q)=>{t.attach();say('받음',q.name);window.rx=t});room.on('trackUnmuted',(t,q)=>say('켬',q.name));room.on('trackMuted',(t,q)=>say('끔',q.name));
await room.connect('ws://127.0.0.1:7880',token);say('있는 사람',[...room.remoteParticipants.values()].map(q=>q.name));window.pub=await room.localParticipant.publishTrack(new L.LocalAudioTrack(d.stream.getAudioTracks()[0],undefined,true),{source:'microphone',stopMicTrackOnMute:false});await pub.mute()},t.token);
const pk=()=>p.evaluate(async()=>{if(!window.rx)return null;let n=null;(await rx.getRTCStatsReport()).forEach(s=>{if(s.type==='inbound-rtp')n={packets:s.packetsReceived,bytes:s.bytesReceived,lost:s.packetsLost,energy:s.totalAudioEnergy}});return n});
const log=(...a)=>console.log(new Date().toISOString().slice(11,23),...a);let n=0,last=0;
for(const end=Date.now()+170000;Date.now()<end;){await p.waitForTimeout(1000);const e=await p.evaluate(()=>ev);for(;n<e.length;n++)log(e[n]);const k=await pk();if(k&&k.packets!==last){log('꾸러미',k.packets,'소리',k.energy.toFixed(6));last=k.packets}
if(fs.existsSync(__dirname+'/say')){fs.unlinkSync(__dirname+'/say');await p.evaluate(()=>{say('내가 말함');pub.unmute()});setTimeout(()=>p.evaluate(()=>pub.mute()).catch(()=>{}),15000)}}
console.log((await p.evaluate(()=>ev)).join('\n'));await b.close();web.close()})().catch(e=>{console.log('FAIL',e.message.slice(0,400));process.exit(1)});
