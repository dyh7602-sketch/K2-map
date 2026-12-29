// 앱 자체에 붙인 무료 제미나이(Firebase AI Logic). 사람마다 열쇠를 넣지 않는다. 구글이 우리 앱인지 확인한 요청만 받는다(App Check)
/** reCAPTCHA 사이트 키: 비밀이 아니라 누구나 볼 수 있는 번호다. 비어 있으면 이 기능은 꺼져 있다 */
const APP_KEY = '6LeBN1AuAAAAAJAbjL_lGU0lhNAmQvGLAM2m4ZCZ';
const SITE_KEY = location.hostname === 'localhost' ? localStorage.getItem('test-app-ai') ?? '' : APP_KEY;
export const APP_AI = !!SITE_KEY;
import { readWeb } from '../lib/websay.js';
let model = null, check = null;
async function open() {
  const [{ initializeApp }, { initializeAppCheck, ReCaptchaEnterpriseProvider }, ai, { CONFIG }] = await Promise.all([import('../../vendor/firebase/firebase-app.js'), import('../../vendor/firebase/firebase-app-check.js').then(m => (tokenOf = m.getToken, m)), import('../../vendor/firebase/firebase-ai.js'), import('./live.js')]);
  const app = initializeApp(CONFIG, 'on2t-ai'); /* 저장소와 따로 연결해서, 이쪽이 안 되어도 앱은 그대로 돈다 */ check = initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(SITE_KEY), isTokenAutoRefreshEnabled: false }); const box = ai.getAI(app, { backend: new ai.GoogleAIBackend() });
  return (name, rule, web = false) => ai.getGenerativeModel(box, { model: name, systemInstruction: rule, ...(web ? { tools: [{ googleSearch: {} }], generationConfig: { temperature: 0 } } : { generationConfig: { responseMimeType: 'application/json', temperature: 0 } }) });
}
let tokenOf = null;
/** 처음 한 번은 확인표를 받느라 느리다. 켜 둔 사람은 앱을 열 때 미리 받아 둔다 */
export async function warm() { try { model ??= open(); await model; await tokenOf(check); } catch (e) { console.warn('appAI', String(e?.message ?? e).slice(0, 160)); } }
const fail = why => Object.assign(new Error(why), { why });
/** 물어보고 글을 받는다. why: busy(무료 양을 다 씀) setup(구글 화면 설정이 덜 됨) region off */
export async function appAsk(rule, say, ms, models) {
  try { model ??= open(); const make = await model; let last = null; for (const m of models) try { return (await make(m, rule).generateContent(say, { timeout: ms })).response.text(); } catch (e) { last = e; if (e?.customErrorData?.status !== 404) break; } throw last; } catch (e) { const s = e?.customErrorData?.status, t = String(e?.message ?? e); console.warn('appAI', t.slice(0, 200)); if (e?.code?.startsWith?.('app/') || !s && /import|module/i.test(t)) model = null; throw fail(s === 429 ? 'busy' : /location is not supported/i.test(t) ? 'region' : s === 401 || s === 403 || s === 404 || /app-?check|recaptcha/i.test(t) ? 'setup' : 'off'); }
}
/** 구글 검색으로 찾아 답한다. 무료 한도를 넘거나 이 모델이 없으면 요금 없이 거절된다 */
export async function appWeb(rule, say, ms, models) { model ??= open(); const make = await model; let last = null; for (const m of models) try { return readWeb((await make(m, rule, true).generateContent(say, { timeout: ms })).response); } catch (e) { last = e; const s = e?.customErrorData?.status; if (s !== 404) break; } console.warn('appWeb', String(last?.message ?? last).slice(0, 200)); throw fail(last?.customErrorData?.status === 429 ? 'busy' : 'off'); }
