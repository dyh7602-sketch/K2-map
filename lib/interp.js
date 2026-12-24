// 통역과 번역: 휴대폰(크롬) 안에서 도는 무료 번역을 쓰고, 없으면 담아 둔 현장 회화로 답한다
export const LANGS = [['en', '영어', 'en-US', 'English'], ['ja', '일본어', 'ja-JP', '日本語'], ['zh', '중국어', 'zh-CN', '中文'], ['fr', '프랑스어', 'fr-FR', 'Français'], ['es', '스페인어', 'es-ES', 'Español'], ['de', '독일어', 'de-DE', 'Deutsch'], ['vi', '베트남어', 'vi-VN', 'Tiếng Việt'], ['th', '태국어', 'th-TH', 'ไทย'], ['id', '인도네시아어', 'id-ID', 'Indonesia'], ['ru', '러시아어', 'ru-RU', 'Русский'], ['ar', '아랍어', 'ar-SA', 'العربية']];
export const langOf = c => LANGS.find(l => l[0] === c) ?? (c === 'ko' ? ['ko', '한국어', 'ko-KR', '한국어'] : LANGS[0]);
export const langIn = text => /영어/.test(text) ? 'en' : /일본|일어/.test(text) ? 'ja' : /중국/.test(text) ? 'zh' : /프랑스|불어/.test(text) ? 'fr' : /스페인/.test(text) ? 'es' : /독일|독어/.test(text) ? 'de' : /베트남/.test(text) ? 'vi' : /태국/.test(text) ? 'th' : /인도네시아/.test(text) ? 'id' : /러시아/.test(text) ? 'ru' : /아랍/.test(text) ? 'ar' : null;
/** 현장에서 자주 쓰는 말. [한국어, 영어, 일본어, 중국어, 프랑스어, 스페인어] */
export const PHRASES = [
  ['안녕하세요. 무엇을 도와드릴까요?', 'Hello. How can I help you?', 'こんにちは。何かお手伝いしましょうか？', '您好，需要帮忙吗？', 'Bonjour. Puis-je vous aider ?', 'Hola. ¿En qué puedo ayudarle?'],
  ['입구는 이쪽이에요.', 'The entrance is this way.', '入口はこちらです。', '入口在这边。', 'L’entrée est par ici.', 'La entrada es por aquí.'],
  ['출구는 이쪽이에요.', 'The exit is this way.', '出口はこちらです。', '出口在这边。', 'La sortie est par ici.', 'La salida es por aquí.'],
  ['화장실은 저쪽이에요.', 'The restroom is over there.', 'トイレはあちらです。', '洗手间在那边。', 'Les toilettes sont là-bas.', 'Los baños están allí.'],
  ['표를 보여 주세요.', 'Please show me your ticket.', 'チケットを見せてください。', '请出示您的票。', 'Montrez-moi votre billet, s’il vous plaît.', 'Muéstreme su entrada, por favor.'],
  ['여기는 들어갈 수 없어요.', 'You cannot enter here.', 'ここには入れません。', '这里不能进入。', 'Vous ne pouvez pas entrer ici.', 'No puede entrar aquí.'],
  ['줄을 서 주세요.', 'Please line up.', '列に並んでください。', '请排队。', 'Faites la queue, s’il vous plaît.', 'Haga fila, por favor.'],
  ['천천히 이동해 주세요.', 'Please move slowly.', 'ゆっくり進んでください。', '请慢慢走。', 'Avancez lentement, s’il vous plaît.', 'Avance despacio, por favor.'],
  ['위험해요. 물러나 주세요.', 'It is dangerous. Please step back.', '危険です。下がってください。', '危险，请后退。', 'C’est dangereux. Reculez, s’il vous plaît.', 'Es peligroso. Retroceda, por favor.'],
  ['다치셨어요?', 'Are you hurt?', 'お怪我はありませんか？', '您受伤了吗？', 'Êtes-vous blessé ?', '¿Está herido?'],
  ['구급차를 부를게요.', 'I will call an ambulance.', '救急車を呼びます。', '我来叫救护车。', 'Je vais appeler une ambulance.', 'Voy a llamar a una ambulancia.'],
  ['잠시만 기다려 주세요.', 'Please wait a moment.', '少々お待ちください。', '请稍等。', 'Un instant, s’il vous plaît.', 'Espere un momento, por favor.'],
  ['사진을 찍으면 안 돼요.', 'Photos are not allowed.', '写真撮影は禁止です。', '禁止拍照。', 'Les photos sont interdites.', 'No se permiten fotos.'],
  ['아이를 잃어버리셨어요?', 'Did you lose your child?', 'お子さんとはぐれましたか？', '您和孩子走散了吗？', 'Avez-vous perdu votre enfant ?', '¿Ha perdido a su hijo?'],
  ['여기는 주차할 수 없어요.', 'You cannot park here.', 'ここには駐車できません。', '这里不能停车。', 'Vous ne pouvez pas stationner ici.', 'No puede aparcar aquí.'],
  ['감사합니다. 좋은 하루 보내세요.', 'Thank you. Have a nice day.', 'ありがとうございます。良い一日を。', '谢谢，祝您愉快。', 'Merci. Bonne journée.', 'Gracias. Que tenga un buen día.'],
];
const COL = { ko: 0, en: 1, ja: 2, zh: 3, fr: 4, es: 5 }, tidy = s => s.toLowerCase().replace(/[\s.,!?？。，！¿¡’'"]/g, ''), pairs = s => { const o = new Set(); for (let i = 0; i < s.length - 1; i++) o.add(s.slice(i, i + 2)); return o; };
/** 담아 둔 말에서 비슷한 것을 찾는다 */
export function phrase(text, from, to) { const f = COL[from], t = COL[to]; if (f === undefined || t === undefined) return null; const a = pairs(tidy(text)); if (!a.size) return null; let best = null; for (const p of PHRASES) { const b = pairs(tidy(p[f])); let n = 0; for (const x of a) if (b.has(x)) n++; const v = 2 * n / (a.size + b.size); if (v > (best?.v ?? 0)) best = { v, p }; } return best?.v >= .6 ? { from: best.p[f], text: best.p[t], sure: best.v > .95 } : null; }
const made = new Map();
/** 이 휴대폰에서 바로 번역할 수 있는지: 'yes' 받아 둠, 'load' 처음 한 번 받아야 함, 'no' */
export async function able(from, to, T = globalThis.Translator) { if (!T?.availability) return 'no'; try { const a = await Promise.race([T.availability({ sourceLanguage: from, targetLanguage: to }), new Promise(ok => setTimeout(ok, 3000, 'unavailable'))]); return a === 'available' ? 'yes' : a === 'unavailable' ? 'no' : 'load'; } catch { return 'no'; } }
/** 번역기를 준비한다. 처음 받을 때는 단추를 누른 바로 그때 불러야 휴대폰이 허락한다 */
export function prepare(from, to, onLoad = () => {}, T = globalThis.Translator) { const k = `${from}>${to}`; if (!made.has(k)) { const one = { at: Date.now() }; one.p = T.create({ sourceLanguage: from, targetLanguage: to, monitor: m => m.addEventListener('downloadprogress', e => { one.at = Date.now(); onLoad(e.loaded); }) }); made.set(k, one); one.p.catch(() => made.delete(k)); } return made.get(k); }
/** 받는 것이 wait 밀리초 동안 나아가지 않으면 그만 기다린다 */
export async function translate(text, from, to, onLoad = () => {}, T = globalThis.Translator, wait = 12000) { const one = prepare(from, to, onLoad, T); one.at = Date.now(); let timer; const late = new Promise((_, no) => { timer = setInterval(() => { if (Date.now() - one.at > wait) no(new Error('slow')); }, 250); }); try { return await Promise.race([one.p.then(t => t.translate(text)), late]); } finally { clearInterval(timer); } }
export const webLink = (text, from, to) => `https://translate.google.com/?sl=${from}&tl=${to === 'zh' ? 'zh-CN' : to}&op=translate&text=${encodeURIComponent(text)}`;
