export const LANGS = { ko: '한국어', en: 'English', ja: '日本語', zh: '中文' };
export const VOICE = { ko: 'ko-KR', en: 'en-US', ja: 'ja-JP', zh: 'zh-CN' };

// 순서: 한국어, 영어, 일본어, 중국어(간체)
const T = {
  title: ['내 주변 지도', 'Map Around Me', '周辺マップ', '我的周边地图'],
  hello1: ['지금 어디쯤', 'Where are', '今、どこに', '您现在'],
  hello2: ['계신가요?', 'you now?', 'いますか？', '在哪里？'],
  intro: ['지구에서 내 위치까지 내려가 주변을 보여드려요.', 'Fly from space down to where you are and see what is around you.', '地球から現在地まで降りて、周辺をご案内します。', '从地球降落到您的位置，查看周边。'],
  go: ['내 위치 보기', 'Show my location', '現在地を見る', '查看我的位置'],
  retry: ['다시 해보기', 'Try again', 'もう一度', '再试一次'],
  finding: ['위치를 찾는 중', 'Finding your location', '現在地を検索中', '正在定位'],
  privacy: ['위치는 저장하지 않아요. 지도와 동네 이름을 불러올 때 보고 있는 곳의 좌표가 지도 서비스에 전달돼요.', 'Your location is not saved. When the map and area names load, the coordinates you are viewing are sent to the map services.', '位置情報は保存しません。地図と地名の読み込み時に、表示中の座標が地図サービスに送信されます。', '不会保存您的位置。加载地图和地名时，正在查看的坐标会发送给地图服务。'],
  denied: ['위치 사용이 꺼져 있어요. 주소창 옆 자물쇠 표시를 눌러 "위치"를 허용한 뒤 다시 눌러 주세요.', 'Location is turned off. Tap the lock icon next to the address, allow Location, then try again.', '位置情報がオフです。アドレスバー横の鍵マークから「位置情報」を許可して、もう一度押してください。', '定位已关闭。请点击地址栏旁的锁形图标，允许“位置”后重试。'],
  notFound: ['지금은 위치를 찾지 못했어요. 휴대폰의 위치(GPS)가 켜져 있는지 확인하고 창가나 밖에서 다시 눌러 주세요.', 'Could not find your location. Check that GPS is on and try again near a window or outside.', '現在地が見つかりません。GPSがオンか確認し、窓際や屋外でもう一度お試しください。', '暂时无法定位。请确认已开启GPS，并在窗边或室外重试。'],
  noGeo: ['이 브라우저에서는 위치를 볼 수 없어요. 크롬이나 사파리로 열어 주세요.', 'This browser cannot show your location. Please open it in Chrome or Safari.', 'このブラウザでは位置情報を使えません。ChromeかSafariで開いてください。', '此浏览器无法定位。请使用Chrome或Safari打开。'],
  noMap: ['지도를 불러오지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.', 'The map did not load. Check your internet connection and try again.', '地図を読み込めませんでした。接続を確認して、もう一度押してください。', '地图加载失败。请检查网络后重试。'],
  me: ['내 위치', 'My location', '現在地', '我的位置'],
  near: ['{spot} 근처', 'Near {spot}', '{spot}付近', '{spot}附近'],
  rough: ['대략적인 위치예요. 밖으로 나가면 더 정확해져요.', 'This is approximate. It gets more accurate outdoors.', 'おおよその位置です。屋外ではより正確になります。', '这是大致位置。到室外会更准确。'],
  noName: ['동네 이름을 불러오지 못했어요', 'Could not load the area name', '地名を読み込めませんでした', '无法加载地名'],
  facing: ['{dir}을 보고 있어요', 'Facing {dir}', '{dir}を向いています', '面向{dir}'],
  dirs: ['북쪽|북동쪽|동쪽|남동쪽|남쪽|남서쪽|서쪽|북서쪽', 'north|northeast|east|southeast|south|southwest|west|northwest', '北|北東|東|南東|南|南西|西|北西', '北方|东北方|东方|东南方|南方|西南方|西方|西北方'],
  letters: ['북|동|남|서', 'N|E|S|W', '北|東|南|西', '北|东|南|西'],
  venue: ['{name} 공식 홈페이지 열기', 'Open the official {name} website', '{name}公式サイトを開く', '打开{name}官方网站'],
  searching: ['찾는 중이에요', 'Searching', '検索中です', '正在搜索'],
  route: ['길찾기', 'Directions', '経路', '路线'],
  listNote: ['거리는 직선으로 잰 값이에요. 지도에 아직 없는 곳도 있을 수 있어요.', 'Distances are in a straight line. Some places may be missing.', '距離は直線です。地図にない場所もあります。', '距离为直线距离。有些地点可能尚未收录。'],
  nothing: ['이 근처에는 지도에 등록된 곳이 없어요.', 'No places on the map near here.', 'この近くに登録された場所がありません。', '附近没有收录的地点。'],
  here: ['바로 앞', 'Right here', 'すぐそば', '就在眼前'],
  walk: ['걸어서 {n}분', '{n} min walk', '徒歩{n}分', '步行{n}分钟'],
  modeWalk: ['걷는 중', 'walking', '徒歩', '步行'], modeDrive: ['운전 중', 'driving', '運転', '驾车'],
  watching: ['사고 알림 켜짐 · {mode}으로 보고 있어요', 'Accident alerts on · {mode}', '事故アラート オン · {mode}中', '事故提醒已开启 · {mode}中'],
  keepOn: ['화면을 켜 두세요.', 'Keep the screen on.', '画面をつけたままにしてください。', '请保持屏幕常亮。'],
  alertOn: ['알림을 켰어요', 'Alerts are on', 'アラートをオンにしました', '提醒已开启'],
  loadingData: ['사고 자료를 불러오는 중이에요', 'Loading accident data', '事故データを読み込み中', '正在加载事故数据'],
  noData: ['사고 자료가 아직 없어서 알림을 켤 수 없어요.', 'Accident data is not available yet, so alerts cannot be turned on.', '事故データがまだないため、アラートを使えません。', '暂无事故数据，无法开启提醒。'],
  alertTitle: ['{far} 앞, {kind} 사고가 잦았던 곳', '{far} ahead: frequent {kind} accidents', '{far}先、{kind}事故が多かった場所', '前方{far}，{kind}事故多发地'],
  alertDetail: ['{name} · {year}년 자료 {count}건', '{name} · {count} cases in {year} data', '{name} · {year}年データ {count}件', '{name} · {year}年数据 {count}起'],
  deaths: [', 사망 {n}명', ', {n} deaths', '、死亡{n}人', '，死亡{n}人'],
  meters: ['{n} 미터', '{n} meters', '{n}メートル', '{n}米'], kilometers: ['{n} 킬로미터', '{n} kilometers', '{n}キロメートル', '{n}公里'],
  alertSpeech: ['{far} 앞, {kind} 사고가 잦았던 곳입니다.', 'In {far}, a place with frequent {kind} accidents.', '{far}先、{kind}事故が多かった場所です。', '前方{far}，{kind}事故多发。'],
  helpTitle: ['도움이 필요하세요?', 'Do you need help?', '助けが必要ですか？', '需要帮助吗？'],
  police: ['경찰', 'Police', '警察', '警察'], fire: ['소방·구급', 'Fire · Ambulance', '消防・救急', '消防·急救'],
  nowAt: ['지금 위치: {place}', 'You are at: {place}', '現在地：{place}', '当前位置：{place}'],
  send: ['내 위치 보내기', 'Send my location', '現在地を送る', '发送我的位置'],
  copied: ['내 위치를 복사했어요. 문자나 카톡에 붙여넣어 보내세요.', 'Location copied. Paste it into a message to send it.', '現在地をコピーしました。メッセージに貼り付けて送ってください。', '已复制我的位置。请粘贴到短信中发送。'],
  imHere: ['지금 제 위치예요', 'This is where I am', '私の現在地です', '这是我现在的位置'],
  coords: ['좌표', 'Coordinates', '座標', '坐标'], error: ['약 {far} 오차', 'within about {far}', '誤差 約{far}', '误差约{far}'],
  close: ['닫기', 'Close', '閉じる', '关闭'], sos: ['긴급', 'Help', '緊急', '紧急'],
  aMap: ['지도', 'Map', '地図', '地图'], aCompass: ['나침반', 'Compass', 'コンパス', '指南针'], aTilt: ['건물을 입체로 보기', 'Show buildings in 3D', '建物を立体表示', '立体显示建筑'], aBell: ['사고 많은 곳 알림', 'Accident-prone area alerts', '事故多発地点アラート', '事故多发地提醒'], aRecenter: ['내 위치로 돌아가기', 'Back to my location', '現在地に戻る', '回到我的位置'], aChips: ['주변 찾기', 'Find nearby', '周辺検索', '查找周边'], aLang: ['언어', 'Language', '言語', '语言'],
  searchHint: ['어디로 갈까요?', 'Where to?', 'どこへ行きますか？', '去哪里？'], search: ['찾기', 'Search', '検索', '搜索'], speakTo: ['말로 찾기', 'Search by voice', '声で検索', '语音搜索'],
  noResult: ['찾지 못했어요. 다른 이름으로 찾아보세요.', 'Nothing found. Try another name.', '見つかりません。別の名前でお試しください。', '没有找到。请换个名称试试。'], searchFail: ['지금은 찾을 수 없어요. 잠시 뒤 다시 해 주세요.', 'Search is not available right now. Please try again soon.', '今は検索できません。少し後でお試しください。', '暂时无法搜索。请稍后再试。'],
  byWalk: ['걸어가기 · 음성 안내', 'Walk with voice guidance', '徒歩で音声案内', '步行语音导航'], byCar: ['운전 (네이버 지도)', 'Drive (NAVER Map)', '車（NAVERマップ）', '驾车（NAVER地图）'], byTransit: ['대중교통 (네이버 지도)', 'Transit (NAVER Map)', '公共交通（NAVERマップ）', '公交（NAVER地图）'],
  likes: ['가는 길에 이런 곳이 있으면 알려드릴까요?', 'Tell you about places like these on the way?', '途中にこんな場所があればお知らせしますか？', '途中遇到这些地方要告诉您吗？'],
  art: ['박물관·미술관', 'Museums · Art', '博物館・美術館', '博物馆·美术馆'], history: ['역사·명소', 'History · Landmarks', '歴史・名所', '历史·名胜'], nature: ['공원·전망', 'Parks · Views', '公園・展望', '公园·观景'], cafes: ['카페·빵집', 'Cafes · Bakeries', 'カフェ・パン屋', '咖啡·面包店'], eats: ['맛집', 'Restaurants', 'グルメ', '美食'], shops: ['시장·서점·선물', 'Markets · Books · Gifts', '市場・本・お土産', '市场·书店·礼品'],
  routing: ['길을 찾는 중이에요', 'Finding a route', '経路を検索中です', '正在规划路线'], noRoute: ['걸어가는 길을 찾지 못했어요. 네이버 지도로 가 보세요.', 'No walking route found. Try NAVER Map.', '徒歩経路が見つかりません。NAVERマップをお試しください。', '没有找到步行路线。请试试NAVER地图。'], tooFar: ['걸어가기에는 멀어요. 네이버 지도를 추천해요.', 'That is far to walk. NAVER Map is a better choice.', '徒歩には遠いです。NAVERマップをおすすめします。', '步行太远。建议使用NAVER地图。'],
  credit: ['걸어가는 길: FOSSGIS · OpenStreetMap', 'Walking route: FOSSGIS · OpenStreetMap', '徒歩経路：FOSSGIS · OpenStreetMap', '步行路线：FOSSGIS · OpenStreetMap'], fixMap: ['지도 고치기', 'Fix the map', '地図を修正', '修正地图'],
  start: ['{name}까지 안내를 시작해요.', 'Starting guidance to {name}.', '{name}まで案内を始めます。', '开始导航到{name}。'],
  goLeft: ['왼쪽으로 가세요', 'turn left', '左に曲がってください', '左转'], goRight: ['오른쪽으로 가세요', 'turn right', '右に曲がってください', '右转'], goSlightLeft: ['왼쪽 길로 가세요', 'keep left', '左側の道へ進んでください', '靠左走'], goSlightRight: ['오른쪽 길로 가세요', 'keep right', '右側の道へ進んでください', '靠右走'], goUturn: ['뒤로 돌아가세요', 'turn around', '引き返してください', '请掉头'],
  inThen: ['{far} 앞에서 {turn}.', 'In {far}, {turn}.', '{far}先で{turn}。', '前方{far}{turn}。'], nowTurn: ['지금 {turn}.', 'Now {turn}.', 'ここで{turn}。', '现在{turn}。'], straight: ['{far} 동안 쭉 가세요.', 'Go straight for {far}.', '{far}まっすぐ進んでください。', '直行{far}。'],
  arrived: ['도착했어요. {name}(이/가) 근처에 있어요.', 'You have arrived. {name} is nearby.', '到着しました。{name}は近くです。', '已到达。{name}就在附近。'], leftNow: ['{far} 남았어요. {time}이에요.', '{far} left, {time}.', '残り{far}、{time}です。', '还剩{far}，{time}。'], offRoute: ['길을 벗어났어요. 다시 찾을게요.', 'You left the route. Finding a new one.', 'ルートを外れました。再検索します。', '您已偏离路线，正在重新规划。'],
  offer: ['앞쪽 {far}에 {name}, {kind}(이/가) 있어요. 잠깐 들러 보실래요?', '{name} is {far} ahead ({kind}). Would you like to stop by?', '{far}先に{name}（{kind}）があります。寄ってみますか？', '前方{far}有{name}（{kind}）。要去看看吗？'], visit: ['들르기', 'Visit', '寄る', '去看看'], skip: ['지나가기', 'Skip', '通り過ぎる', '跳过'], visiting: ['좋아요. {name}에 먼저 들러요.', 'OK. Going to {name} first.', 'はい。先に{name}へ寄ります。', '好的，先去{name}。'], resume: ['다 보셨으면 {name}까지 다시 안내할까요?', 'Ready to continue to {name}?', '{name}まで案内を再開しますか？', '要继续前往{name}吗？'], cont: ['이어서 가기', 'Continue', '続ける', '继续'],
  stop: ['안내 끝', 'End', '案内終了', '结束'], talk: ['말하기', 'Speak', '話す', '说话'], hearing: ['듣고 있어요', 'Listening', '聞いています', '正在听'], unheard: ['잘 못 들었어요. "얼마나 남았어", "다시 말해 줘"처럼 말해 보세요.', 'I did not catch that. Try "how far" or "repeat".', '聞き取れませんでした。「あとどのくらい」「もう一度」と話してください。', '没听清。请说“还有多远”或“再说一次”。'], noMic: ['마이크를 쓸 수 없어요. 글로 적거나 단추를 눌러 주세요.', 'The microphone is not available. Please type or use the buttons.', 'マイクを使えません。文字入力かボタンをお使いください。', '无法使用麦克风。请输入文字或点击按钮。'],
  staff: ['근무자 맵', 'Staff map', 'スタッフマップ', '工作人员地图'],
  food: ['음식점', 'Food', '飲食店', '餐厅'], cafe: ['카페', 'Cafe', 'カフェ', '咖啡店'], convenience: ['편의점', 'Store', 'コンビニ', '便利店'], health: ['약국·병원', 'Health', '薬局・病院', '药店·医院'], toilets: ['화장실', 'Toilet', 'トイレ', '洗手间'], sights: ['볼거리', 'Sights', '見どころ', '景点'], guard: ['경찰·소방', 'Police·Fire', '警察・消防', '警察·消防'], subway: ['지하철', 'Subway', '地下鉄', '地铁'], parking: ['주차장', 'Parking', '駐車場', '停车场'], bank: ['은행·ATM', 'Bank', '銀行・ATM', '银行·ATM'],
  k_pedestrian: ['보행자', 'pedestrian', '歩行者', '行人'], k_child: ['보행 어린이', 'child pedestrian', '子どもの歩行者', '儿童行人'], k_senior: ['보행 노인', 'senior pedestrian', '高齢歩行者', '老年行人'], k_jaywalk: ['무단횡단', 'jaywalking', '無断横断', '横穿马路'], k_bike: ['자전거', 'bicycle', '自転車', '自行车'], k_moto: ['오토바이', 'motorcycle', 'バイク', '摩托车'], k_drunk: ['음주운전', 'drunk-driving', '飲酒運転', '酒驾'], k_truck: ['화물차', 'truck', 'トラック', '货车'], k_traffic: ['교통', 'traffic', '交通', '交通'],
};
/** 받침이 있는 글자인지. 숫자와 영어는 읽는 소리로 어림한다 */
const batchim = c => /[가-힣]/.test(c) ? (c.charCodeAt(0) - 0xac00) % 28 > 0 : /[013678lmnr]/i.test(c);
const ORDER = Object.keys(LANGS);
let now = 'ko';
export const lang = () => now;
export const setLang = l => { now = LANGS[l] ? l : 'en'; };
export const pickLang = (saved, browser = '') => LANGS[saved] ? saved : ORDER.find(l => browser.toLowerCase().startsWith(l)) ?? 'en';
export const t = (key, vars = {}, l = now) => T[key][ORDER.indexOf(l)].replace(/\{(\w+)\}/g, (_, k) => vars[k]).replace(/(.)\(이\/가\)/g, (_, c) => c + (batchim(c) ? '이' : '가'));
export const kindName = kind => { const k = Object.keys(T).find(k => k.startsWith('k_') && T[k][0] === kind); return k ? t(k) : kind; };
export const table = T;
