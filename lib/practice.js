// 따라 하기 연습: 가상 근무자들이 무전하고 긴급을 누르는 동안, 배우는 사람이 기능을 하나씩 눌러 본다
// say: 먼저 들리는 무전 [누가, 말]. 누가: 'f0'~ 고정 근무자, 'r0'~ 순찰, 't' 상황실. {p} 자리, {n} 이름
// glow: 깜빡일 단추(앞에서부터 보이는 것). wait: 무엇을 하면 다음으로 가나('tap'은 그 단추 누르기, 'ok'는 안내 칸의 단추). after: 해낸 뒤의 무전
export const WORKER = [
  { id: 'hear', title: '무전 듣기', say: [['f4', '여기는 {p}입니다. 전 구역 무전 시험입니다. 잘 들리십니까?'], ['r0', '순찰 {n}입니다. 잘 들립니다. 지금 {p} 근처를 돌고 있습니다.']], tell: '방금 가상 근무자들의 목소리가 들렸나요? 안 들리면 휴대폰 소리를 키우고 [다시 듣기]를 누르세요.', wait: 'ok', ok: '잘 들려요' },
  { id: 'ptt', title: 'PTT로 말하기', say: [['f4', '정문, {p}입니다. 무전 들리면 대답해 주세요.']], tell: '깜빡이는 [PTT]를 누르고 “정문, 잘 들립니다”라고 말해 보세요. 다 말하면 [PTT 끄기]를 누르세요.', glow: ['.pttOff', '#pttMe'], wait: 'said', after: [['f4', '정문, 수신했습니다. 목소리 잘 들어옵니다.']] },
  { id: 'chat', title: '채팅창 확인', say: [['f0', '{p}입니다. 공연이 십 분 뒤에 시작합니다. 내용은 채팅창에도 남깁니다.']], tell: '방금 무전이 채팅창에 글로 들어왔어요. 깜빡이는 [채팅창]을 눌러 확인해 보세요.', glow: ['#roomBar'], wait: 'chat' },
  { id: 'write', title: '채팅창에 답하기', keep: true, tell: '아래 칸에 글을 쓰고 [보내기]를 누르거나, 칸 안의 [PTT]로 말해 보세요. 모두의 채팅창에 올라가요.', glow: ['#roomText'], wait: 'said', after: [['f0', '확인했습니다. 감사합니다.']] },
  { id: 'again', title: '못 들은 무전 다시 듣기', say: [['f1', '{p}입니다. 길 잃은 손님을 안내소로 모셔다드렸습니다.']], tell: '방금 무전을 놓쳤다면? 맨 아래 깜빡이는 [무전 다시 듣기]를 누르세요. 들은 것은 [삭제]로 지울 수 있어요.', glow: ['#meTabs button:nth-of-type(4)'], wait: 'again' },
  { id: 'call', title: '상황실이 부르면', low: true, act: 'call', tell: '상황실이 나를 불렀어요. 깜빡이는 칸에서 확인하거나 말로 답하세요.', glow: ['#callCard button'], wait: 'heard' },
  { id: 'near', title: '동료가 긴급을 누르면', low: true, say: [['r1', '긴급입니다! {p} 앞에 도움이 필요합니다.'], ['t', '{n1}님 쪽으로 가까운 순찰은 출동해 주세요. 다른 근무자는 자리를 지켜 주세요.'], ['r2', '순찰 {n}입니다. 지금 출동합니다.'], ['r2', '현장에 도착했습니다. 정리됐습니다.']], done: 'calm', tell: '가상 근무자가 긴급을 눌러서 상황실이 순찰을 보내는 모습이에요. 순찰이 아니면 자리를 지키며 무전을 들으면 돼요.', wait: 'ok', ok: '알겠어요' },
  { id: 'sos', title: '내가 긴급 누르기', tell: '진짜 급할 때 누르는 단추예요. 연습이니 깜빡이는 빨간 [긴급]을 눌러 보세요.', glow: ['#danger'], wait: 'mySos', after: [['t', '정문 상황 확인했습니다. 가까운 순찰은 출동해 주세요.'], ['r1', '순찰 {n}입니다. 정문으로 출동합니다.']] },
  { id: 'calm', title: '긴급 해제', low: true, tell: '도움을 받았어요. 상황이 끝나면 [긴급 해제]를 두 번 누르세요.', glow: ['#sosCard .plain'], wait: 'myCalm', after: [['t', '정문 긴급 해제 확인했습니다. 수고하셨습니다.']] },
  { id: 'photo', title: '사진·영상 보내기', tell: '깜빡이는 [사진]을 누르면 사진이나 영상을 찍어서 상황실로 보낼 수 있어요. 눌러 보고, 찍지 않아도 돼요.', glow: ['#shoot'], wait: 'tap' },
  { id: 'sound', title: '소리 선택', tell: '무전을 목소리로 들을지 글로만 볼지 여기서 골라요. 깜빡이는 [소리 선택]을 눌러 보세요.', glow: ['#meTabs button:nth-of-type(1)', '#soundMe'], wait: 'tap' },
  { id: 'more', title: '더보기', tell: '쉬기, 근무 끝, 길 안내 같은 단추가 [더보기]에 있어요. 눌러 보세요.', glow: ['#moreOpen'], wait: 'tap' },
];
export const TOWER = [
  { id: 'hear', title: '근무자 무전 듣기', say: [['f4', '상황실, {p}입니다. 근무 시작했습니다. 잘 들리십니까?'], ['r0', '상황실, 순찰 {n}입니다. {p} 근처 순찰 중입니다. 이상 없습니다.']], tell: '가상 근무자의 목소리가 상황실로 잘 들어왔나요? 안 들리면 소리를 키우고 [다시 듣기]를 누르세요.', wait: 'ok', ok: '잘 들려요' },
  { id: 'ptt', title: 'PTT로 모두에게 말하기', tell: '깜빡이는 [PTT]로 “전 근무자, 잘 들립니까”라고 말해 보세요. 휴대폰은 [PTT 끄기]를 누르면, 노트북은 누르고 있던 마우스를 놓으면 끝나요. 3초 동안 말이 없어도 저절로 꺼져요.', glow: ['.pttOff', '#pttAll'], wait: 'said', after: [['f0', '{p}, 수신했습니다.'], ['r1', '순찰 {n}, 잘 들립니다.']] },
  { id: 'chat', title: '채팅창 확인', say: [['f1', '{p}입니다. 줄이 길어져서 두 줄로 나누겠습니다. 채팅창에도 남깁니다.']], tell: '무전은 모두 채팅창에 글로 남아요. 깜빡이는 채팅창을 확인해 보세요. ▶를 누르면 다시 들려요.', glow: ['#roomGo', '#sideTog', '#chatFlow'], wait: 'chat', stay: true },
  { id: 'photo', title: '근무자가 보낸 사진', act: 'photo', who: 'f2', keep: true, tell: '근무자가 사진을 보냈어요. 채팅창에서 사진을 보고, [카톡 보내기]나 [내려받기]도 쓸 수 있어요.', glow: ['#chatFlow .shot', '#roomGo', '#sideTog'], wait: 'ok', ok: '봤어요' },
  { id: 'other', title: '다른 행사장에서 온 말', act: 'other', keep: true, tell: '대구 행사장 근무자가 말했어요. 채팅창 맨 위에 깜빡이는 행사장 이름을 누르면 그 대화로 넘어가요.', glow: ['#otherChat button:not(.back)', '#roomGo', '#sideTog'], wait: 'moved' },
  { id: 'again', title: '무전 다시 듣기', say: [['r3', '순찰 {n}입니다. 지갑을 하나 주워서 안내소에 맡겼습니다.']], tell: '방금 무전을 놓쳤다면? [말하기]를 누르고 [▶ 무전 다시 듣기]를 누르세요. 이름을 누르면 그 사람 무전만 나와요.', glow: ['#duoAgain', '#toAll'], wait: 'again' },
  { id: 'one', title: '한 사람에게만 말하기', tell: '지도에서 근무자 한 명을 눌러 보세요. 나오는 칸에서 그 사람에게만 말하거나 글을 보낼 수 있어요.', glow: ['#towerMap .w:not(.hot) .stem'], wait: 'picked' },
  { id: 'sos', title: '근무자가 긴급을 누르면', low: true, act: 'sos', who: 'r1', tell: '가상 근무자가 긴급을 눌렀어요! 가까운 순찰이 저절로 출동해요. 지도에서 누가 가는지 보고, 끝나면 깜빡이는 [긴급 해제]를 누르세요.', glow: ['#urgent .off', '#urgent .offAll', '#urgent .main', '#urgent .unfold', '#urgent button'], wait: 'calm', after: [['r1', '순찰 {n}입니다. 상황 정리됐습니다. 도와주셔서 감사합니다.']] },
  { id: 'gate', title: '새 근무자 승인', tell: '새로 신청한 근무자는 [승인]에서 허가해요. 깜빡이는 단추를 눌러 보세요.', glow: ['[data-tab=gate]', '[data-tab=people]'], wait: 'tap' },
  { id: 'journal', title: '업무 일지', low: true, tell: '오늘 오간 무전은 업무 일지에 저절로 정리돼요. 깜빡이는 [일지]를 눌러 보세요.', glow: ['[data-go=journal]'], wait: 'tap' },
];
const short = n => n.replace(/^순찰\d*\s+/, ''), round = w => /^순찰/.test(w.name);
/** 'f0', 'r1' → 그 사람. 't'는 상황실(null) */
export function who(tag, crew) { if (tag === 't') return null; const r = crew.filter(round), f = crew.filter(w => !round(w)), l = (tag[0] === 'r' ? r.length ? r : f : f.length ? f : r); return l[Number(tag.slice(1)) % l.length]; }
/** 한 단계의 무전을 진짜 이름과 자리로 바꾼다 → [{ id | null, name, text }] */
export const lines = (list, crew) => !crew.length ? [] : (list ?? []).map(([tag, t]) => { const w = who(tag, crew); return { id: w?.id ?? null, name: w?.name ?? '상황실', text: t.replace(/\{n1\}/g, short(who('r1', crew).name)).replace(/\{([pn])\}/g, (_, k) => w ? k === 'p' ? w.post : short(w.name) : '') }; });
