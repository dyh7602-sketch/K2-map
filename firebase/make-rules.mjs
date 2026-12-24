// 저장소 보안 규칙을 만든다: node firebase/make-rules.mjs > firebase/rules.json
// 마스터는 규칙을 게시한 뒤 처음 구글로 로그인한 한 사람. 한 번 정해지면 앱에서는 바꿀 수 없다(바꾸려면 Firebase 화면에서 owner 값을 지운다)
export function rules() {
  // 근무지마다 주인 회사(siteOrg)가 있다. 'main'은 처음 만든 사람(마스터)의 것, 나머지는 허가 기간이 남은 회사의 것
  const G = "auth != null && auth.token.firebase.sign_in_provider === 'google.com'", MASTER = "auth != null && root.child('owner').val() === auth.uid", O = "root.child('siteOrg/' + $s)", home = `(!${O}.exists() || ${O}.val() === 'main')`;
  const chief = o => `auth != null && root.child('orgs/' + ${o} + '/chief').val() === auth.uid && root.child('orgs/' + ${o} + '/until').val() > now`;
  const alive = `(${home} || root.child('orgs/' + ${O}.val() + '/until').val() > now)`, own = `(${home} && ${MASTER}) || (!${home} && ${chief(`${O}.val()`)})`;
  // 기간이 끝난 회사의 자료는 마스터가 볼 수는 없고 지울 수만 있다
  const wipe = `(${MASTER} && !newData.exists() && ${O}.exists() && ${O}.val() !== 'main' && root.child('orgs/' + ${O}.val() + '/until').val() < now)`, edit = `(${own}) || ${wipe}`;
  const mem = `auth != null && root.child('members/' + $s + '/' + auth.uid + '/state').val() === 'ok' && ${alive}`;
  const on = `${mem} && root.child('live/' + $s + '/' + auth.uid + '/consent').isNumber()`;
  const view = `${on} && root.child('members/' + $s + '/' + auth.uid + '/viewer').val() === true`;
  const text = (n, min = 1) => `newData.isString() && newData.val().length >= ${min} && newData.val().length <= ${n}`, num = 'newData.isNumber()', no = { '.validate': false }, both = x => `(${own}) || (${x})`;
  return { rules: {
    '.read': false, '.write': false,
    owner: { '.read': MASTER, '.write': "auth != null && !data.exists() && newData.val() === auth.uid && auth.token.firebase.sign_in_provider === 'google.com'", '.validate': 'newData.isString()' },
    lobby: { '.read': `${MASTER} && !root.child('orgSites/main').exists()`, $s: { '.read': 'auth != null', '.write': edit } },
    map: { $s: { '.read': both(mem), '.write': edit } },
    requests: { $s: { '.read': own, '.write': `!newData.exists() && (${edit})`, $u: { '.read': 'auth != null && auth.uid === $u', '.write': `(${own}) || (auth != null && auth.uid === $u && !data.exists() && newData.exists() && root.child('lobby/' + $s).exists() && ${alive})`, '.validate': "newData.hasChildren(['name', 'post', 'at'])", name: { '.validate': text(20) }, phone: { '.validate': text(20, 0) }, post: { '.validate': text(40) }, at: { '.validate': num }, $other: no } } },
    members: { $s: { '.read': both(mem), '.write': edit, $u: { '.read': 'auth != null && auth.uid === $u' } } },
    to: { $s: { '.read': own, '.write': edit, $u: { '.read': `auth != null && auth.uid === $u && ${mem}` } } },
    notices: { $s: { '.read': both(mem), '.write': edit } },
    live: { $s: { '.read': both(view), '.write': edit, $u: { '.read': `auth != null && auth.uid === $u && ${mem}`, '.write': `auth != null && auth.uid === $u && ${mem}`,
      '.validate': "!newData.hasChild('pos') || (newData.child('consent').isNumber() && (newData.child('status').val() === 'placed' || newData.child('status').val() === 'moving'))",
      status: { '.validate': "newData.val().matches(/^(ready|placed|moving|rest|done)$/)" }, consent: { '.validate': num }, seen: { '.validate': num }, post: { '.validate': text(40) }, heard: { '.validate': text(60) }, departed: { '.validate': num }, went: { '.validate': num }, postAt: { '.validate': num }, spot: { '.validate': "newData.hasChildren(['name', 'lat', 'lng', 'at'])", name: { '.validate': text(20) }, lat: { '.validate': num }, lng: { '.validate': num }, at: { '.validate': num }, $other: no }, came: { '.validate': num },
      pos: { '.validate': "newData.hasChildren(['lat', 'lng'])", lat: { '.validate': 'newData.isNumber() && newData.val() >= -90 && newData.val() <= 90' }, lng: { '.validate': 'newData.isNumber() && newData.val() >= -180 && newData.val() <= 180' }, $other: no },
      bubble: { '.validate': "newData.hasChildren(['id', 'text', 'at'])", id: { '.validate': text(60) }, text: { '.validate': text(200) }, kind: { '.validate': text(10) }, at: { '.validate': num }, urgent: { '.validate': 'newData.isBoolean()' }, pic: { '.validate': text(10) }, $other: no }, $other: no } } },
    log: { $s: { '.read': own, '.write': edit, $m: { '.write': `${on} && !data.exists() && newData.child('w').val() === auth.uid`, '.validate': "newData.hasChildren(['w', 'text', 'at', 'kind'])", w: { '.validate': text(128) }, text: { '.validate': text(200) }, kind: { '.validate': text(10) }, place: { '.validate': text(80, 0) }, at: { '.validate': num }, urgent: { '.validate': 'newData.isBoolean()' }, open: { '.validate': 'newData.isBoolean()' }, pic: { '.validate': text(10) }, $other: no } } },
    pics: { $s: { '.write': edit, $m: { '.read': `(${own}) || (${view}) || (${mem} && data.child('w').val() === auth.uid)`, '.write': `${on} && !data.exists() && newData.child('w').val() === auth.uid`, '.validate': "newData.hasChildren(['w', 'url', 'at'])", w: { '.validate': text(128) }, url: { '.validate': "newData.isString() && newData.val().length <= 400000 && newData.val().beginsWith('data:image/jpeg;base64,')" }, width: { '.validate': num }, height: { '.validate': num }, at: { '.validate': num }, $other: no } } },
    marks: { $s: { '.read': both(mem), '.write': edit, $m: { '.write': `${on} && ((!data.exists() && newData.child('w').val() === auth.uid) || (!newData.exists() && data.child('w').val() === auth.uid))`, '.validate': "newData.hasChildren(['w', 'name', 'lat', 'lng', 'at'])", w: { '.validate': text(128) }, name: { '.validate': text(30) }, lat: { '.validate': num }, lng: { '.validate': num }, at: { '.validate': num }, $other: no } } },
    read: { $s: { '.read': own, '.write': edit, $n: { $u: { '.write': `auth != null && auth.uid === $u && ${mem}`, '.validate': num } } } },
    answers: { $s: { '.read': own, '.write': edit } },
    office: { $s: { '.read': own, '.write': edit } },
    siteOrg: { $s: { '.read': 'auth != null', '.write': `(!data.exists() && ((newData.val() === 'main' && ${MASTER}) || (newData.isString() && newData.val() !== 'main' && !root.child('lobby/' + $s).exists() && ${chief('newData.val()')}))) || (!newData.exists() && (${edit}))` } },
    orgSites: { $o: { '.read': `(${MASTER}) || ($o !== 'main' && ${chief('$o')})`, $s: { '.write': `($o === 'main' && ${MASTER}) || ${wipe} || ($o !== 'main' && ${chief('$o')})`, '.validate': 'newData.val() === true' } } },
    orgs: { '.read': MASTER, $o: { '.read': "auth != null && data.child('chief').val() === auth.uid", '.validate': "$o !== 'main' && newData.hasChildren(['name', 'until'])",
      '.write': `(${MASTER}) || (auth != null && !newData.exists() && data.child('chief').val() === auth.uid) || (${G} && newData.child('chief').val() === auth.uid && newData.child('code').isString() && newData.child('code').val().length === 8 && root.child('codes/' + newData.child('code').val() + '/org').val() === $o && !newData.parent().parent().child('codes/' + newData.child('code').val()).exists() && newData.child('name').val() === root.child('codes/' + newData.child('code').val() + '/name').val() && newData.child('until').val() <= now + root.child('codes/' + newData.child('code').val() + '/days').val() * 86400000)`,
      name: { '.validate': text(40) }, until: { '.read': 'auth != null', '.validate': num }, chief: { '.validate': text(128) }, chiefName: { '.validate': text(20) }, mail: { '.validate': `newData.isString() && (${MASTER} || newData.val() === auth.token.email)` }, code: { '.validate': text(8) }, $other: no } },
    chiefs: { $u: { '.read': 'auth != null && auth.uid === $u', '.write': `(${MASTER}) || (auth != null && auth.uid === $u && !newData.exists()) || (auth != null && auth.uid === $u && newData.isString() && newData.parent().parent().child('orgs/' + newData.val() + '/chief').val() === auth.uid)` } },
    codes: { '.read': MASTER, $c: { '.read': G, '.write': `(${MASTER}) || (${G} && data.exists() && !newData.exists())`, '.validate': "newData.hasChildren(['org', 'name', 'days'])" } },
    orgAsks: { '.read': MASTER, $u: { '.read': 'auth != null && auth.uid === $u', '.write': `(${MASTER} && !newData.exists()) || (${G} && auth.uid === $u)`, '.validate': "newData.hasChildren(['company', 'name', 'at'])", company: { '.validate': text(40) }, name: { '.validate': text(20) }, mail: { '.validate': 'newData.val() === auth.token.email' }, at: { '.validate': num }, $other: no } },
  } };
}
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) console.log(JSON.stringify(rules()));
