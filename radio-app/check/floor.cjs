// 말할 차례와 채널 시험: 한 번에 한 명, 총괄 끼어들기, 못 말한 사람은 총괄만 앎, 채널 25
const {chromium}=require('playwright'),fs=require('fs'),http=require('http');const S=JSON.parse(fs.readFileSync(__dirname+'/../relaytest/relay.json'));
let bad=0;const ok=(n,v,x='')=>{if(!v)bad++;console.log(v?'OK  ':'FAIL',n,x)};(async()=>{
const js=fs.readFileSync(__dirname+'/node_modules/livekit-client/dist/livekit-client.umd.js');const web=http.createServer((q,r)=>{if(q.url==='/lk.js'){r.setHeader('content-type','text/javascript');r.end(js)}else{r.setHeader('content-type','text/html');r.end('<script src=/lk.js></script>')}}).listen(8133);
const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required','--disable-features=WebRtcHideLocalIpsWithMdns','--proxy-bypass-list=<-loopback>;127.0.0.1;localhost']});
const join=(name,channel,code)=>fetch('http://127.0.0.1:7883/join',{method:'POST',body:JSON.stringify({name,code,device:'test-device-'+name,channel})}).then(r=>r.json());
// 사람마다 다른 높이의 소리를 내서, 누구 말이 들리는지 가린다
const mk=async(name,channel,hz,code=S.code)=>{const t=await join(name,channel,code);const p=await(await b.newContext()).newPage();p.on('pageerror',e=>console.log('ERR',name,e.message));await p.goto('http://localhost:8133/');p.boss=t.boss;
await p.evaluate(async([token,hz])=>{const L=LivekitClient;window.room=new L.Room();window.msg=[];window.heard=[];const ac=new AudioContext(),o=ac.createOscillator(),d=ac.createMediaStreamDestination();o.frequency.value=hz;o.connect(d);o.start();
room.on('trackSubscribed',t=>{t.attach();const a=ac.createAnalyser();a.fftSize=2048;a.smoothingTimeConstant=0;ac.createMediaStreamSource(new MediaStream([t.mediaStreamTrack])).connect(a);const f=new Uint8Array(1024);setInterval(()=>{a.getByteFrequencyData(f);let m=0,k=0;f.forEach((v,i)=>{if(v>m){m=v;k=i}});if(m>150)heard.push([Date.now(),Math.round(k*ac.sampleRate/2048)])},20)});
room.on('dataReceived',(d,p,_,topic)=>{const v=JSON.parse(new TextDecoder().decode(d));msg.push([topic,v.name,Date.now()])});
const want=()=>{const h=[...room.remoteParticipants.values()].find(p=>p.identity==='onjigi-hub');h&&h.trackPublications.forEach(t=>t.setSubscribed(true))};room.on('trackPublished',want);await room.connect('ws://127.0.0.1:7880',token,{autoSubscribe:false});want();
window.tell=t=>room.localParticipant.publishData(new Uint8Array([1]),{reliable:true,topic:t,destinationIdentities:['onjigi-hub']});window.pub=await room.localParticipant.publishTrack(new L.LocalAudioTrack(d.stream.getAudioTracks()[0],undefined,true),{source:'microphone',dtx:true,red:true,stopMicTrackOnMute:false});await pub.mute()},[t.token,hz]);return p};
const [A,B,C,K,Z]=await Promise.all([mk('가람',1,500),mk('나래',1,1000),mk('다래',1,1500),mk('총괄',1,2500,S.boss),mk('먼채널',25,3500)]);const w=n=>A.waitForTimeout(n);await w(2500);
const on=p=>p.evaluate(()=>(tell("on"),pub.unmute())),off=p=>p.evaluate(async()=>{await pub.mute();await tell("off")}),clear=()=>Promise.all([A,B,C,K,Z].map(p=>p.evaluate(()=>{msg.length=0;heard.length=0}))),msgs=(p,t)=>p.evaluate(t=>msg.filter(m=>m[0]===t).map(m=>m[1]),t),hz=p=>p.evaluate(()=>heard.map(h=>h[1])),has=(l,f)=>l.some(x=>Math.abs(x-f)<80);
ok('번호로 총괄을 가린다',K.boss===true&&A.boss===false);
ok('채널은 1~25만',(await join('x',0,S.code)).error&&(await join('x',26,S.code)).error);
await on(A);await w(500);await on(B);await w(700);let h=await hz(C);ok('먼저 누른 사람만 들린다',has(h,500)&&!has(h,1000));
ok('늦게 누른 사람에게 알린다',(await msgs(B,'busy')).includes('가람'));ok('못 말한 이름은 총괄만 본다',(await msgs(K,'missed')).join()==='나래'&&!(await msgs(C,'missed')).length);
await off(B);await w(300);await clear();await w(400);ok('그만둔 사람 때문에 말하던 사람이 끊기지 않는다',has(await hz(C),500));
await clear();await on(K);await w(900);h=await C.evaluate(()=>heard.slice());const t0=(await C.evaluate(()=>msg.find(m=>m[1]==='총괄')))?.[2]||0;ok('총괄이 끼어든다',h.some(x=>Math.abs(x[1]-2500)<80),'알림 뒤 '+(h.find(x=>Math.abs(x[1]-2500)<80)?.[0]-t0)+'ms');ok('끼어든 뒤 근무자 말은 안 섞인다',!h.some(x=>x[0]>t0+400&&Math.abs(x[1]-500)<80),JSON.stringify(h.filter((x,i)=>i%5==0).map(x=>[x[0]-t0,x[1]])));
await off(A);await w(300);await clear();await w(500);ok('밀려난 사람이 손을 떼도 총괄은 이어진다',has(await hz(B),2500));await off(K);await w(600);await clear();
await on(B);await w(800);{const h=await hz(A);ok('끝나면 다음 사람이 말한다',has(h,1000),JSON.stringify(h.slice(0,12))+JSON.stringify(await A.evaluate(()=>msg)))}await off(B);ok('다른 채널에는 아무것도 안 간다',!(await hz(Z)).length&&!(await Z.evaluate(()=>msg.length)));
await w(600);await clear();await Promise.all([on(A),on(B),on(C)]);await w(900);const who=[500,1000,1500].map(f=>[A,B,C].length&&f);const k=await hz(K);ok('셋이 똑같이 눌러도 한 명만',who.filter(f=>has(k,f)).length===1);
await b.close();web.close();process.exit(bad?1:0)})().catch(e=>{console.log('FAIL',e.message.slice(0,500));process.exit(1)});
