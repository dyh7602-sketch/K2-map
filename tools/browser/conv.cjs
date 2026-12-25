const {chromium}=require('playwright');const ok=(n,v,x='')=>console.log(v?'OK  ':'FAIL',n,v?'':x);const P=process.env.PORT||8126;
(async()=>{const b=await chromium.launch({args:['--proxy-bypass-list=<-loopback>;127.0.0.1;localhost']});
const mk=async(w,hh)=>{const c=await b.newContext({viewport:{width:w,height:hh},isMobile:w<900,hasTouch:w<900,deviceScaleFactor:2,locale:'ko-KR'}),p=await c.newPage();p.setDefaultTimeout(12000);p.on('pageerror',e=>console.log('ERR',e.message));
await p.addInitScript(()=>{localStorage.setItem('onj-no-install','1');localStorage.setItem('onj-no-first','1');localStorage.setItem('onj-ai-voice','on');window.starts=0;window.lines=[];window.spoken=[];let cur=null;
 speechSynthesis.speak=u=>{spoken.push(u.text);cur=u;setTimeout(()=>{if(cur===u){cur=null;u.onend?.({})}},120)};speechSynthesis.cancel=()=>{cur=null};Object.defineProperty(speechSynthesis,'speaking',{get:()=>!!cur});
 class R{start(){starts++;this.on=true;window.live=(window.live||0)+1;const go=()=>{if(!this.on)return;const l=lines.shift();if(l){this.onresult({results:[Object.assign([{transcript:l}],{isFinal:true})]});setTimeout(()=>this.end(),150)}else if(Date.now()-this.t>1500)this.end();else setTimeout(go,100)};this.t=Date.now();setTimeout(go,150)}end(){if(this.on){this.on=false;live--;this.onend()}}stop(){setTimeout(()=>this.end(),30)}abort(){this.stop()}}window.SpeechRecognition=window.webkitSpeechRecognition=R});
await p.goto(`http://localhost:${P}/staff/?demo`);await p.waitForSelector('#towerMap .w');await p.waitForTimeout(1200);return p};
const say=async(p,t,ms=2500)=>{await p.evaluate(t=>lines.push(t),t);await p.waitForTimeout(ms)};
const st=async p=>{for(let i=0;i<25;i++){if(await p.evaluate(()=>window.live===1))break;await p.waitForTimeout(100)}return p.evaluate(()=>({open:helper.open,mini:helper.classList.contains('mini'),modal:helper.matches(':modal'),live:window.live,starts,left:lines.length,spoken:spoken.slice(-3),state:aiState.textContent,site:document.querySelector('#siteName')?.textContent}))};
const big=process.argv[2]==='pc',p=await mk(big?1366:390,800);
await p.evaluate(()=>document.querySelector('#askTower').click());await say(p,'이천 도자마을 지도 보여줘',4500);let s=await st(p);console.log(JSON.stringify(s));await p.screenshot({path:'CV1.png'});
ok('지도로 간 뒤에도 계속 듣는다',s.live===1,JSON.stringify(s));ok('만들어 줄지 묻는다',/만들어 드릴까요/.test(s.spoken.join(' ')));
await say(p,'만들어줘',+(process.env.MW||7000));s=await st(p);console.log(JSON.stringify(s));await p.screenshot({path:'CV2.png'});
ok('만들었다고 말한다',/만들어 저장했어요/.test(s.spoken.join(' ')),s.spoken.join('|'));ok('만든 뒤에도 계속 듣는다',s.live===1);
await say(p,'지금 몇 시야',2500);s=await st(p);ok('이어서 물으면 답한다',/시/.test(s.spoken.at(-1)),s.spoken.join('|'));ok('답한 뒤에도 듣는다',s.live===1);
if(process.env.NEXT){ // 새 동작
 ok('지도를 누를 수 있다',await p.evaluate(()=>!helper.matches(':modal')));
 await say(p,'내 위치 보여 줘',3000);ok('다른 화면 명령 뒤에도 듣는다',(await st(p)).live===1);
 await say(p,'일지 열어 줘',3000);s=await st(p);ok('일지로 가도 듣는다',s.live===1,JSON.stringify(s));await p.screenshot({path:'CV3.png'});
 await p.click('#helperBig');await p.waitForTimeout(400);s=await st(p);ok('크게 펼친다',s.open&&!s.mini&&s.modal,JSON.stringify(s));
 await say(p,'온이야',1800);ok('펼쳐도 이어진다',(await st(p)).live===1);
 await p.click('#helperShut');await p.waitForTimeout(700);s=await st(p);ok('✕로 닫으면 끝난다',!s.open&&!s.live,JSON.stringify(s));await p.waitForTimeout(2500);s=await st(p);ok('저절로 다시 켜지지 않는다',!s.open&&!s.live);
 // 조용히 있기
 await p.evaluate(()=>{document.querySelector('[data-go=tower]').click();document.querySelector('#askTower').click()});await say(p,'이천 도자마을 지도 보여줘',4500);await p.waitForTimeout(8000);s=await st(p);ok('잠깐 조용해도 이어진다',s.live===1||/잠시|누르고/.test(s.state)===false,JSON.stringify(s));
 // 작은 칸의 ✕
 await p.click('#helperShut');await p.waitForTimeout(500);s=await st(p);ok('작은 칸도 ✕로 끝난다',!s.open&&!s.live);
 // 다른 창이 열리면 쉬었다가 돌아온다
 await p.evaluate(()=>document.querySelector('#askTower').click());await say(p,'이천 도자마을 지도 보여줘',4500);await p.evaluate(()=>{const d=document.createElement('dialog');d.id='zz';document.body.append(d);d.showModal()});await p.waitForTimeout(700);ok('다른 창에서는 쉰다',!(await st(p)).live,JSON.stringify(await st(p)));await p.evaluate(()=>zz.close());await p.waitForTimeout(2200);ok('창을 닫으면 다시 듣는다',(await st(p)).live===1);
}
if(process.env.W){const q=await mk(390,800);await q.evaluate(()=>{[...document.querySelectorAll('#towerMap .w')].find(e=>/정별/.test(e.textContent)).id='jb';document.querySelector('#askTower').click()});await say(q,'지도 크게 보기',2500);let z=await st(q);ok('명령 뒤에도 이어짐',z.mini&&z.live===1,JSON.stringify(z));await q.screenshot({path:'CV4.png'});await q.evaluate(()=>document.querySelector('#jb').click());await q.waitForTimeout(600);ok('사람에게 말하기가 먼저',await q.evaluate(()=>!askMic.classList.contains('on')));
 await q.close();const q0=q;{const q=await mk(390,800);await q.evaluate(()=>document.querySelector('[data-go=worker]').click());await q.selectOption('#who',{label:'박구름'});await q.waitForTimeout(600);await q.evaluate(()=>askBar.click());await say(q,'정문 어떻게 가',3500);z=await st(q);console.log(JSON.stringify(z));await q.screenshot({path:'CV5.png'});await say(q,'예스파크 지도 보여줘',4500);z=await st(q);ok('근무자도 이어짐',z.mini&&z.live===1,JSON.stringify(z));await q.screenshot({path:'CV6.png'});
 // 글로 쓰면 예전처럼
 await q.evaluate(()=>{helperShut.click();askBar.click();aiType.click();askText.value='예스파크 지도 보여줘';askForm.requestSubmit()});await q.waitForTimeout(3500);ok('글로 하면 칸이 닫힌다',await q.evaluate(()=>!helper.open));}
}
await b.close()})().catch(e=>{console.log('FAIL',e.message.slice(0,500));process.exit(1)})
