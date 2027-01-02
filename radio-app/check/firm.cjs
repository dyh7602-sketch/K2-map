// 회사 시험: 대표가 B 회사 총괄 번호를 준다 → B 총괄이 근무자 번호를 만든다 → B끼리만 들린다 → 대표는 못 들어간다
const {chromium}=require('playwright'),fs=require('fs'),http=require('http');const S=JSON.parse(fs.readFileSync(process.env.DIR+'/relay.json'));
let bad=0;const ok=(n,v,x='')=>{if(!v)bad++;console.log(v?'OK  ':'FAIL',n,x)},nap=ms=>new Promise(r=>setTimeout(r,ms));(async()=>{
const js=fs.readFileSync(__dirname+'/node_modules/livekit-client/dist/livekit-client.umd.js');const web=http.createServer((q,r)=>{if(q.url==='/lk.js'){r.setHeader('content-type','text/javascript');r.end(js)}else{r.setHeader('content-type','text/html');r.end('<script src=/lk.js></script>')}}).listen(8136);
const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required','--disable-features=WebRtcHideLocalIpsWithMdns','--proxy-bypass-list=<-loopback>;127.0.0.1;localhost']});
const post=(p,v)=>fetch('http://127.0.0.1:7883/'+p,{method:'POST',body:JSON.stringify(v)}).then(r=>r.json()),dev=n=>'device-'+n+'-1234',join=(name,code,device=dev(name))=>post('join',{name,code,device,channel:1}),num=(v,code,who)=>post('leads',{code,device:dev(who),...v});
const mk=async(name,code)=>{const t=await join(name,code);if(!t.token)throw Error(name+' '+t.error);const p=await(await b.newContext()).newPage();await p.goto('http://localhost:8136/');
await p.evaluate(async k=>{const L=LivekitClient;window.room=new L.Room();window.heard=0;window.out=0;window.floor='';const ac=new AudioContext(),o=ac.createOscillator(),d=ac.createMediaStreamDestination();o.connect(d);o.start();room.on('disconnected',()=>{out=1});
room.on('dataReceived',(x,_,__,topic)=>{if(topic==='floor'){const f=JSON.parse(new TextDecoder().decode(x));if(f.who)floor=f.name}});
room.on('trackSubscribed',t=>{t.attach();const a=ac.createAnalyser();a.fftSize=1024;ac.createMediaStreamSource(new MediaStream([t.mediaStreamTrack])).connect(a);const f=new Uint8Array(1024);setInterval(()=>{a.getByteTimeDomainData(f);if(f.some(x=>Math.abs(x-128)>20))heard++},50)});
const want=()=>{const h=[...room.remoteParticipants.values()].find(p=>p.identity==='onjigi-hub');h&&h.trackPublications.forEach(t=>t.setSubscribed(true))};room.on('trackPublished',want);await room.connect('ws://127.0.0.1:7880',k,{autoSubscribe:false});want();
window.tell=t=>room.localParticipant.publishData(new Uint8Array([1]),{reliable:true,topic:t,destinationIdentities:['onjigi-hub']});window.pub=await room.localParticipant.publishTrack(new L.LocalAudioTrack(d.stream.getAudioTracks()[0],undefined,true),{source:'microphone',stopMicTrackOnMute:false});await pub.mute()},t.token);p.t=t;return p};
const r=await num({do:'add',name:'B 회사',days:7,company:true,seats:3},S.boss,'대표'),B=r.leads.find(x=>x.id===r.made),r3=await num({do:'add',name:'C 회사',days:7,company:true},S.boss,'대표'),C=r3.leads.find(x=>x.id===r3.made);
ok('대표가 B, C 회사 총괄 번호를 만든다',B.company&&C.company&&!B.used);
const Bb=await mk('B총괄',B.code),Cb=await mk('C총괄',C.code);ok('B 총괄은 총괄이고, 번호를 만들 수 있고, 대표는 아니다',Bb.t.boss&&Bb.t.makes&&!Bb.t.owner);
ok('B 총괄은 총괄 번호를 못 만든다',/근무자 번호만/.test((await num({do:'add',name:'몰래',days:1},B.code,'B총괄')).error));
const w=await num({do:'add',name:'B 정문팀',days:300,staff:true},B.code,'B총괄'),W=w.leads.find(x=>x.id===w.made),w2=await num({do:'add',name:'C팀',days:1,staff:true},C.code,'C총괄'),CW=w2.leads.find(x=>x.id===w2.made);
ok('B 총괄이 근무자 번호를 만든다 (회사 기간까지만)',/^\d{6}$/.test(W.code)&&W.until===B.until&&w.leads.length===1&&!w.base);
ok('대표에게 B 근무자 번호가 안 보인다',!JSON.stringify(await num({do:'list'},S.boss,'대표')).includes(W.code));
ok('대표가 B 총괄 번호로 들어가려 하면 막힌다',/다른 휴대폰/.test((await join('대표',B.code)).error)&&(await num({do:'list'},B.code,'대표')).error);
ok('B 총괄은 다시 들어올 수 있다',!!(await join('B총괄',B.code)).token);
const P={대표:await mk('대표',S.boss),우리근무:await mk('우리근무',S.code),B총괄:Bb,B근무:await mk('B근무',W.code),C총괄:Cb,C근무:await mk('C근무',CW.code)},N=Object.keys(P);await nap(1500);
ok('함께 있는 사람도 회사끼리만',(await P.B근무.evaluate(()=>[...room.remoteParticipants.values()].map(p=>p.name).sort().join()))==='B총괄,중계');
for(const who of ['B총괄','B근무','대표','C근무']){await Promise.all(N.map(n=>P[n].evaluate(()=>{heard=0;floor=''})));await P[who].evaluate(()=>(tell('on'),pub.unmute()));await nap(2500);await P[who].evaluate(async()=>{await pub.mute();await tell('off')});await nap(700);
const g=n=>n==='대표'||n==='우리근무'?'우리':n[0],got=[],sign=[];for(const n of N){const v=await P[n].evaluate(()=>[heard,floor]);if(n!==who&&v[0]>20)got.push(n);if(v[1])sign.push(n)}const want=N.filter(n=>n!==who&&g(n)===g(who));ok(who+'이 말하면 그 회사만 듣는다',got.join()===want.join()&&sign.every(n=>g(n)===g(who)),got.join())}
await Promise.all(['B총괄','B근무','C총괄','C근무'].map(n=>P[n].evaluate(()=>{heard=0;floor=''})));await Promise.all(['B근무','C근무'].map(n=>P[n].evaluate(()=>(tell('on'),pub.unmute()))));await nap(2500);ok('두 회사가 같은 1번 채널에서 동시에 말해도 따로 들린다',await P.B총괄.evaluate(()=>heard>20&&floor==='B근무')&&await P.C총괄.evaluate(()=>heard>20&&floor==='C근무'));
const see=async id=>(await num({do:'list'},S.boss,'대표')).leads.find(x=>x.id===id);let v=await see(B.id);ok('쓰는 사람 이름과 인원이 보인다',v.who==='B총괄'&&v.now===2&&v.seats===3,v.who+' '+v.now+'/'+v.seats);
ok('자리가 차면 못 들어온다',!!(await join('B셋째',W.code)).token&&/다 찼어요/.test((await join('B넷째',W.code)).error)&&!!(await join('B근무',W.code)).token);
await num({do:'stop',id:C.id},S.boss,'대표');await nap(2500);ok('끊으면 그 회사 모두 나간다',await P.C총괄.evaluate(()=>out)&&await P.C근무.evaluate(()=>out)&&!await P.B총괄.evaluate(()=>out)&&!await P.대표.evaluate(()=>out));
ok('끊긴 회사는 아무도 못 들어온다',/쓸 수 없어요/.test((await join('C총괄',C.code)).error)&&/쓸 수 없어요/.test((await join('C근무',CW.code)).error)&&/쓸 수 없어요/.test((await num({do:'start',id:C.id},C.code,'C총괄')).error));
await num({do:'start',id:C.id},S.boss,'대표');ok('다시 쓰게 하면 그대로 들어온다',!!(await join('C총괄',C.code)).token&&!!(await join('C근무',CW.code)).token);
await num({do:'drop',id:B.id},S.boss,'대표');await nap(3000);ok('B 회사를 지우면 B만 모두 나간다',await P.B총괄.evaluate(()=>out)&&await P.B근무.evaluate(()=>out)&&!await P.대표.evaluate(()=>out)&&!await P.우리근무.evaluate(()=>out));ok('B 번호로 다시 못 들어온다',(await join('B근무',W.code)).error&&(await join('B총괄',B.code)).error);
await b.close();web.close();process.exit(bad?1:0)})().catch(e=>{console.log('FAIL',e.message.slice(0,500));process.exit(1)});
