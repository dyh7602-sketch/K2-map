// 번호 시험: 대표만 만든다, 만든 번호로 들어간다, 지우면 바로 나가고 다시 못 들어온다, 기간이 끝나면 나간다
const {chromium}=require('playwright'),fs=require('fs'),http=require('http');const S=JSON.parse(fs.readFileSync((process.env.DIR||'leadtest')+'/relay.json'));
let bad=0;const ok=(n,v,x='')=>{if(!v)bad++;console.log(v?'OK  ':'FAIL',n,x)};(async()=>{
const js=fs.readFileSync(__dirname+'/../node_modules/livekit-client/dist/livekit-client.umd.js');const web=http.createServer((q,r)=>{if(q.url==='/lk.js'){r.setHeader('content-type','text/javascript');r.end(js)}else{r.setHeader('content-type','text/html');r.end('<script src=/lk.js></script>')}}).listen(8134);
const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required','--disable-features=WebRtcHideLocalIpsWithMdns','--proxy-bypass-list=<-loopback>;127.0.0.1;localhost']});
const post=(p,v)=>fetch('http://127.0.0.1:7883/'+p,{method:'POST',body:JSON.stringify(v)}).then(r=>r.json()),join=(name,code)=>post('join',{name,code,device:'device-'+name+'-1234',channel:1}),num=(v,code=S.boss)=>post('leads',{code,...v});
const mk=async(name,code)=>{const t=await join(name,code);if(!t.token)throw Error(name+' '+t.error);const p=await(await b.newContext()).newPage();await p.goto('http://localhost:8134/');await p.evaluate(async k=>{window.out=0;window.room=new LivekitClient.Room();room.on('disconnected',()=>{out=Date.now()});await room.connect('ws://127.0.0.1:7880',k,{autoSubscribe:false})},t.token);p.t=t;return p};
const gone=async(p,ms)=>{for(let i=0;i<ms/200;i++){if(await p.evaluate(()=>out))return true;await new Promise(r=>setTimeout(r,200))}return false};
const r1=await num({do:'add',name:'빌린 총괄',days:7}),L=r1.leads.find(x=>x.id===r1.made),r2=await num({do:'add',name:'봄 행사',days:3,staff:true}),W=r2.leads.find(x=>x.id===r2.made);
ok('번호 두 개를 만든다',/^\d{6}$/.test(L.code)&&/^\d{6}$/.test(W.code)&&L.code!==W.code);ok('기간',Math.abs(L.until-Date.now()-(7*24+8)*36e5)<5000);
ok('빌린 총괄은 번호를 못 본다',(await num({do:'list'},L.code)).error&&(await num({do:'list'},S.code)).error);
const [O,A,B,C]=await Promise.all([mk('대표',S.boss),mk('빌림',L.code),mk('근무',W.code),mk('처음',S.code)]);
ok('누가 총괄이고 대표인지',O.t.owner&&O.t.boss&&A.t.boss&&!A.t.owner&&!B.t.boss&&!C.t.boss);
await num({do:'drop',id:L.id});ok('지우면 바로 나간다',await gone(A,4000));ok('다시 못 들어온다',(await join('빌림',L.code)).error);
await new Promise(r=>setTimeout(r,11000));ok('다른 사람은 그대로',!(await gone(O,200))&&!(await gone(B,200))&&!(await gone(C,200)));
const z=await num({do:'drop',id:'base'});ok('처음 번호를 지우면 그 사람만 나간다',z.base===''&&await gone(C,4000)&&!(await gone(B,500))&&!(await gone(O,200)));ok('처음 번호로 못 들어온다',(await join('처음',S.code)).error);
// 지난 표로 몰래 다시 들어와도 내보낸다
await A.evaluate(async k=>{window.out=0;window.room=new LivekitClient.Room();room.on('disconnected',()=>{out=Date.now()});await room.connect('ws://127.0.0.1:7880',k,{autoSubscribe:false})},A.t.token).then(async()=>ok('지난 표로 들어와도 나간다',await gone(A,13000)),()=>ok('지난 표로 들어와도 나간다',true,'못 들어옴'));
await b.close();web.close();process.exit(bad?1:0)})().catch(e=>{console.log('FAIL',e.message.slice(0,500));process.exit(1)});
