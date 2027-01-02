// 가짜 휴대폰들로 중계를 시험한다: 누른 뒤 들리기까지, 끈 뒤 새는 소리가 없는지, 다른 채널로 안 가는지
const {chromium}=require('playwright'),fs=require('fs'),http=require('http');const code=JSON.parse(fs.readFileSync(__dirname+'/../relaytest/relay.json')).code;
const ok=(n,v,x='')=>console.log(v?'OK  ':'FAIL',n,x);(async()=>{
const js=fs.readFileSync(__dirname+'/node_modules/livekit-client/dist/livekit-client.umd.js');const web=http.createServer((q,r)=>{if(q.url==='/lk.js'){r.setHeader('content-type','text/javascript');r.end(js)}else{r.setHeader('content-type','text/html');r.end('<script src=/lk.js></script>')}}).listen(8131);
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required','--disable-features=WebRtcHideLocalIpsWithMdns','--proxy-bypass-list=<-loopback>;127.0.0.1;localhost']});
const mk=async(name,channel)=>{const t=await(await fetch('http://127.0.0.1:7883/join',{method:'POST',body:JSON.stringify({name,code,device:'test-device-'+name,channel})})).json();const c=await b.newContext({permissions:['microphone']}),p=await c.newPage();p.on('pageerror',e=>console.log('ERR',name,e.message));await p.goto('http://localhost:8131/');
await p.evaluate(async([token])=>{const L=window.LivekitClient;window.room=new L.Room();window.loud=[];window.ev=[];const ac=new AudioContext();
/* 늘 같은 소리를 내는 가짜 마이크 */const o=ac.createOscillator(),d=ac.createMediaStreamDestination();o.frequency.value=440;o.connect(d);o.start();
room.on('trackSubscribed',t=>{if(t.kind!=='audio')return;const el=t.attach();el.muted=false;const s=ac.createMediaStreamSource(new MediaStream([t.mediaStreamTrack])),a=ac.createAnalyser();a.fftSize=256;s.connect(a);const b=new Float32Array(256);setInterval(()=>{a.getFloatTimeDomainData(b);let m=0;for(const v of b)m=Math.max(m,Math.abs(v));if(m>.02)loud.push(Date.now())},5)});
room.on('trackUnmuted',(t,p)=>ev.push([p.name,'on',Date.now()]));room.on('trackMuted',(t,p)=>ev.push([p.name,'off',Date.now()]));
await room.connect('ws://127.0.0.1:7880',token);const track=new L.LocalAudioTrack(d.stream.getAudioTracks()[0],undefined,true);track.mediaStreamTrack.enabled=false;window.pub=await room.localParticipant.publishTrack(track,{source:'microphone',dtx:true,red:true,audioPreset:{maxBitrate:32000},stopMicTrackOnMute:false});await pub.mute()},[t.token]);return p};
const A=await mk('가람',0),B=await mk('나래',0),C=await mk('다래',0),D=await mk('라온',1);await A.waitForTimeout(3000);
for(const p of[B,C])ok('누르기 전에는 아무 소리도 안 간다',await p.evaluate(()=>loud.length)===0);
const say=async(p,ms)=>{const t0=await p.evaluate(()=>{const t=Date.now();pub.unmute();return t});await p.waitForTimeout(ms);const t1=await p.evaluate(()=>{const t=Date.now();pub.mute();return t});await p.waitForTimeout(900);return[t0,t1]};const first=[];
for(let i=0;i<8;i++){const[t0,t1]=await say(i%2?B:A,900);for(const p of[i%2?A:B,C]){const l=(await p.evaluate(()=>loud)).filter(t=>t>t0&&t<t1+900);first.push([l[0]-t0,l.at(-1)-t1,l.slice(1).reduce((m,t,i)=>Math.max(m,t-l[i]),0)])}}
console.log('재기 누르고 들리기까지ms',first.map(x=>x[0]).join(' '),'| 끈 뒤 남는 소리ms',first.map(x=>x[1]).join(' '),'| 가장 긴 끊김ms',first.map(x=>x[2]).join(' '));ok('누르면 0.3초 안에 들린다',first.every(x=>x[0]<300));ok('끄면 0.4초 안에 그친다',first.every(x=>x[1]<400));ok('중간에 끊기지 않는다',first.every(x=>x[2]<60));
ok('다른 채널에는 안 들린다',await D.evaluate(()=>loud.length)===0);ok('누가 말하는지 안다',(await C.evaluate(()=>ev)).filter(e=>e[1]==='on').length===8);
await b.close();web.close()})().catch(e=>{console.log('FAIL',e.message.slice(0,500));process.exit(1)});
