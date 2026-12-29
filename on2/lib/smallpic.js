// ON-지기2: 근무자끼리 사진을 주고받을 때 먼저 보낼 작은 미리보기(약 10KB). 누르면 큰 사진을 받는다
/** 사진(data URL) → 긴 쪽 240px 작은 JPEG data URL. 만들 수 없으면 null */
export async function smallPic(url, max = 240, q = .6) {
  try { const i = new Image(); i.src = url; await i.decode(); const k = Math.min(1, max / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(i.naturalWidth * k)); c.height = Math.max(1, Math.round(i.naturalHeight * k)); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); const s = c.toDataURL('image/jpeg', q); return s.length < 60000 ? s : c.toDataURL('image/jpeg', .4); } catch { return null; }
}
/** 미리보기가 저장된 칸의 이름: 사진 칸 이름 뒤에 t */
export const smallId = id => `${id}t`;
