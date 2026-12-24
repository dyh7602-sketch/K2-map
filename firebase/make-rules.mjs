// 저장소 보안 규칙을 만든다: node firebase/make-rules.mjs > firebase/rules.json
// 총괄은 규칙을 게시한 뒤 처음 구글로 로그인한 한 사람. 한 번 정해지면 앱에서는 바꿀 수 없다(바꾸려면 Firebase 화면에서 owner 값을 지운다)
export function rules() {
  const own = "auth != null && root.child('owner').val() === auth.uid";
  const mem = `auth != null && root.child('members/' + $s + '/' + auth.uid + '/state').val() === 'ok'`;
  const on = `${mem} && root.child('live/' + $s + '/' + auth.uid + '/consent').isNumber()`;
  const view = `${on} && root.child('members/' + $s + '/' + auth.uid + '/viewer').val() === true`;
  const text = (n, min = 1) => `newData.isString() && newData.val().length >= ${min} && newData.val().length <= ${n}`, num = 'newData.isNumber()', no = { '.validate': false };
  return { rules: {
    '.read': false, '.write': false,
    owner: { '.read': own, '.write': "auth != null && !data.exists() && newData.val() === auth.uid && auth.token.firebase.sign_in_provider === 'google.com'", '.validate': 'newData.isString()' },
    lobby: { '.read': own, $s: { '.read': 'auth != null', '.write': own } },
    map: { '.read': own, $s: { '.read': mem, '.write': own } },
    requests: { '.read': own, $s: { $u: { '.read': 'auth != null && auth.uid === $u', '.write': `(${own}) || (auth != null && auth.uid === $u && !data.exists() && newData.exists() && root.child('lobby/' + $s).exists())`, '.validate': "newData.hasChildren(['name', 'post', 'at'])", name: { '.validate': text(20) }, phone: { '.validate': text(20, 0) }, post: { '.validate': text(40) }, at: { '.validate': num }, $other: no } } },
    members: { '.read': own, $s: { '.read': mem, '.write': own, $u: { '.read': 'auth != null && auth.uid === $u' } } },
    to: { '.read': own, $s: { '.write': own, $u: { '.read': `auth != null && auth.uid === $u && ${mem}` } } },
    notices: { '.read': own, $s: { '.read': mem, '.write': own } },
    live: { '.read': own, $s: { '.read': view, '.write': own, $u: { '.read': `auth != null && auth.uid === $u && ${mem}`, '.write': `auth != null && auth.uid === $u && ${mem}`,
      '.validate': "!newData.hasChild('pos') || (newData.child('consent').isNumber() && (newData.child('status').val() === 'placed' || newData.child('status').val() === 'moving'))",
      status: { '.validate': "newData.val().matches(/^(ready|placed|moving|rest|done)$/)" }, consent: { '.validate': num }, seen: { '.validate': num }, post: { '.validate': text(40) }, heard: { '.validate': text(60) }, departed: { '.validate': num }, went: { '.validate': num }, postAt: { '.validate': num }, spot: { '.validate': "newData.hasChildren(['name', 'lat', 'lng', 'at'])", name: { '.validate': text(20) }, lat: { '.validate': num }, lng: { '.validate': num }, at: { '.validate': num }, $other: no }, came: { '.validate': num },
      pos: { '.validate': "newData.hasChildren(['lat', 'lng'])", lat: { '.validate': 'newData.isNumber() && newData.val() >= -90 && newData.val() <= 90' }, lng: { '.validate': 'newData.isNumber() && newData.val() >= -180 && newData.val() <= 180' }, $other: no },
      bubble: { '.validate': "newData.hasChildren(['id', 'text', 'at'])", id: { '.validate': text(60) }, text: { '.validate': text(200) }, kind: { '.validate': text(10) }, at: { '.validate': num }, urgent: { '.validate': 'newData.isBoolean()' }, pic: { '.validate': text(10) }, $other: no }, $other: no } } },
    log: { '.read': own, $s: { '.write': own, $m: { '.write': `${on} && !data.exists() && newData.child('w').val() === auth.uid`, '.validate': "newData.hasChildren(['w', 'text', 'at', 'kind'])", w: { '.validate': text(128) }, text: { '.validate': text(200) }, kind: { '.validate': text(10) }, place: { '.validate': text(80, 0) }, at: { '.validate': num }, urgent: { '.validate': 'newData.isBoolean()' }, open: { '.validate': 'newData.isBoolean()' }, pic: { '.validate': text(10) }, $other: no } } },
    pics: { '.read': own, $s: { '.write': own, $m: { '.read': `(${view}) || (${mem} && data.child('w').val() === auth.uid)`, '.write': `${on} && !data.exists() && newData.child('w').val() === auth.uid`, '.validate': "newData.hasChildren(['w', 'url', 'at'])", w: { '.validate': text(128) }, url: { '.validate': "newData.isString() && newData.val().length <= 400000 && newData.val().beginsWith('data:image/jpeg;base64,')" }, width: { '.validate': num }, height: { '.validate': num }, at: { '.validate': num }, $other: no } } },
    marks: { '.read': own, $s: { '.read': mem, '.write': own, $m: { '.write': `${on} && ((!data.exists() && newData.child('w').val() === auth.uid) || (!newData.exists() && data.child('w').val() === auth.uid))`, '.validate': "newData.hasChildren(['w', 'name', 'lat', 'lng', 'at'])", w: { '.validate': text(128) }, name: { '.validate': text(30) }, lat: { '.validate': num }, lng: { '.validate': num }, at: { '.validate': num }, $other: no } } },
    read: { '.read': own, $s: { '.write': own, $n: { $u: { '.write': `auth != null && auth.uid === $u && ${mem}`, '.validate': num } } } },
    answers: { '.read': own, '.write': own },
    office: { '.read': own, '.write': own },
  } };
}
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) console.log(JSON.stringify(rules()));
