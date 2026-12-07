/* 심연의 선원들: 생물, 해역, 스테이지, 보상 규칙 */
(function () {
  // 낚을 수 있는 생물 12종: 수심마다 2종이고, 그날 어느 쪽이 무는지는 매일 바뀐다
  const DEFS = {
    anchovy: { name: '멸치 떼', icon: '🐟', hp: 16, atk: 4, int: 5, kind: 'melee', role: '빠르게 쫀다' },
    shrimp: { name: '딱총새우', icon: '🦐', hp: 14, atk: 2, int: 6, kind: 'melee', grow: 1, role: '때릴 때마다 공격이 오른다' },
    crab: { name: '꽃게', icon: '🦀', hp: 50, atk: 5, int: 11, kind: 'melee', role: '맨 앞에서 버틴다' },
    turtle: { name: '바다거북', icon: '🐢', hp: 38, atk: 4, int: 12, kind: 'melee', armor: 2, role: '갑옷으로 피해를 줄인다' },
    puffer: { name: '복어', icon: '🐡', hp: 30, atk: 5, int: 10, kind: 'melee', thorns: 3, role: '때린 적이 가시에 찔린다' },
    wrasse: { name: '청소놀래기', icon: '🐠', hp: 24, atk: 6, int: 10, kind: 'heal', role: '가장 다친 선원을 치료한다' },
    octopus: { name: '문어', icon: '🐙', hp: 40, atk: 7, int: 10, kind: 'melee', hits: 2, role: '앞의 적 둘을 함께 친다' },
    dolphin: { name: '돌고래', icon: '🐬', hp: 30, atk: 10, int: 10, kind: 'ranged', role: '맨 뒤의 적을 노린다' },
    shark: { name: '상어', icon: '🦈', hp: 60, atk: 14, int: 10, kind: 'melee', role: '강하게 문다' },
    seal: { name: '표범물범', icon: '🦭', hp: 45, atk: 13, int: 9, kind: 'hunt', role: '가장 약해진 적을 노린다' },
    squid: { name: '대왕오징어', icon: '🦑', hp: 70, atk: 5, int: 12, kind: 'aoe', role: '모든 적을 휘감는다' },
    whale: { name: '향유고래', icon: '🐳', hp: 150, atk: 9, int: 13, kind: 'melee', armor: 3, role: '거대한 몸과 갑옷으로 버틴다' }
  };
  const ORDER = ['whale', 'crab', 'turtle', 'puffer', 'shark', 'seal', 'octopus', 'anchovy', 'shrimp', 'dolphin', 'wrasse', 'squid'];
  const DEPTHS = [null,
    { m: 10, ks: ['anchovy', 'shrimp'], risk: 0 }, { m: 40, ks: ['crab', 'turtle'], risk: 10 }, { m: 120, ks: ['puffer', 'wrasse'], risk: 18 },
    { m: 400, ks: ['octopus', 'dolphin'], risk: 26 }, { m: 1000, ks: ['shark', 'seal'], risk: 34 }, { m: 2500, ks: ['squid', 'whale'], risk: 50 }];
  const rollToday = rnd => DEPTHS.map(z => z ? z.ks[Math.floor(rnd() * z.ks.length)] : null);

  // 적: 해역마다 앞줄(A)·속공(F)·뒷줄(R)·갑옷(T)·폭발(X)·치유(H)·보스(B)
  const SEAS = [
    { name: '잔잔한 만', rule: '특별한 규칙이 없습니다', mod: { risk: 0, big: 0, casts: 0 }, F: {
      A: { name: '해골 선원', icon: '💀', hp: 22, atk: 5, int: 10, kind: 'melee' },
      F: { name: '굶주린 갈매기', icon: '🐦', hp: 10, atk: 3, int: 5, kind: 'melee' },
      R: { name: '세이렌', icon: '🧜‍♀️', hp: 16, atk: 7, int: 12, kind: 'ranged', role: '맨 뒤의 선원을 노린다' },
      T: { name: '갑판장', icon: '🏴‍☠️', hp: 34, atk: 4, int: 12, kind: 'melee', armor: 1, role: '갑옷으로 약한 공격을 거의 막는다' },
      X: { name: '화약통 해적', icon: '🧨', hp: 12, atk: 2, int: 8, kind: 'melee', boom: 5, role: '쓰러지면 폭발해 선원 모두를 때린다' },
      H: { name: '주술 앵무새', icon: '🦜', hp: 12, atk: 5, int: 11, kind: 'heal', role: '가장 다친 적을 치료한다' },
      B: { name: '유령 선장', icon: '👻', hp: 80, atk: 5, int: 12, kind: 'melee' } } },
    { name: '폭풍의 해협', rule: '줄이 끊어질 확률 +5%p, 대물 확률 +10%p', mod: { risk: 5, big: 10, casts: 0 }, F: {
      A: { name: '집게 약탈자', icon: '🦞', hp: 28, atk: 5, int: 11, kind: 'melee', thorns: 1, role: '때린 선원이 가시에 찔린다' },
      F: { name: '폭풍 박쥐', icon: '🦇', hp: 9, atk: 3, int: 4, kind: 'melee' },
      R: { name: '폭풍 정령', icon: '🧞', hp: 14, atk: 2, int: 12, kind: 'aoe', role: '선원 모두를 때린다' },
      T: { name: '소라 거인', icon: '🐚', hp: 40, atk: 5, int: 13, kind: 'melee', armor: 1, role: '갑옷으로 약한 공격을 거의 막는다' },
      X: { name: '떠다니는 기뢰', icon: '💣', hp: 14, atk: 1, int: 10, kind: 'melee', boom: 6, role: '쓰러지면 폭발해 선원 모두를 때린다' },
      H: { name: '인어 사제', icon: '🧜‍♂️', hp: 14, atk: 5, int: 11, kind: 'heal', role: '가장 다친 적을 치료한다' },
      B: { name: '백경', icon: '🐋', hp: 95, atk: 4, int: 11, kind: 'melee', hits: 3, role: '앞의 선원 셋을 함께 친다' } } },
    { name: '심연의 문턱', rule: '매일 던지기 +1', mod: { risk: 0, big: 0, casts: 1 }, F: {
      A: { name: '익사자', icon: '🧟', hp: 26, atk: 6, int: 10, kind: 'melee' },
      F: { name: '바다뱀', icon: '🐍', hp: 12, atk: 4, int: 5, kind: 'melee' },
      R: { name: '심연의 눈', icon: '👁️', hp: 18, atk: 9, int: 11, kind: 'ranged', role: '맨 뒤의 선원을 노린다' },
      T: { name: '가라앉은 석상', icon: '🗿', hp: 44, atk: 6, int: 14, kind: 'melee', armor: 1, role: '갑옷으로 약한 공격을 거의 막는다' },
      X: { name: '저주받은 등불', icon: '🏮', hp: 14, atk: 2, int: 9, kind: 'melee', boom: 6, role: '쓰러지면 폭발해 선원 모두를 때린다' },
      H: { name: '심연 사제', icon: '🧙', hp: 16, atk: 6, int: 11, kind: 'heal', role: '가장 다친 적을 치료한다' },
      B: { name: '리바이어던', icon: '🐉', hp: 110, atk: 3, int: 12, kind: 'aoe', role: '선원 모두를 때린다' } } }
  ];
  // 밤마다 구성이 둘 중 하나로 정해진다(항해마다 다름)
  const PLAN = [
    [['AA', 'AFF'], ['AAF', 'AAR'], ['AAFR', 'TAFF'], ['AAAFR', 'TAARR'], ['AAAFFR', 'TTAFR'], ['BAA', 'BTF']],
    [['AAFR', 'AAXF'], ['AAAFFR', 'AAXXFR'], ['AAAFFRR', 'AAAXFRH'], ['AAAAFFRR', 'TAAXXFRH'], ['AAAAFFFRR', 'TAAAXFFRH'], ['BAARR', 'BAXXH']],
    [['AAAFFR', 'TAAFXR'], ['AAAAFFRR', 'TTAAFFRH'], ['AAAAFFFRR', 'TTAAXXFRH'], ['AAAAFFFRRR', 'TTAAAFFRRH'], ['AAAAAFFFRRR', 'TTAAAXXFFRH'], ['BAAFFRR', 'BTTXRRH']]];
  const TYPE = ['n', 'n', 'e', 'n', 'n', 'b'], LINE = 'BTAXFRH';
  // 난이도: 완주하면 다음 단계가 열린다. 던지기는 줄이지 않고 적 구성이 달라진다
  const TIERS = [null,
    { t: '잔잔한 바다', d: '기본 난이도' },
    { t: '거친 바다', d: '적 능력치 +7%. 모든 밤에 폭발 또는 치유하는 적이 하나 더 나온다' },
    { t: '성난 바다', d: '적 능력치 +14%. 해역마다 정예 밤이 2번으로 늘어난다' },
    { t: '검은 바다', d: '적 능력치 +21%. 보스가 갑옷 두른 호위를 데리고 나온다' },
    { t: '심연', d: '적 능력치 +28%. 모든 밤에 앞줄 적이 하나 더 나온다' }];
  const TOTAL = 18, CASTS = 4, CAP = 8, BIG = 12, ELITE = 1.3, CARRY = 2;
  let K = 0.17;

  function night(S) {
    const n = S.round, tier = S.tier || 1, si = Math.min(2, Math.floor((n - 1) / 6)), i = (n - 1) % 6, sea = SEAS[si];
    const type = TYPE[i] === 'n' && tier >= 3 && i === 3 ? 'e' : TYPE[i];
    const v = ((Math.floor((S.seed || 0) * 1000003) ^ (n * 40503)) >>> 0) % 2;
    let plan = PLAN[si][i][v];
    if (tier >= 2) plan += n % 2 ? 'X' : 'H';
    if (tier >= 4 && type === 'b') plan += 'T';
    if (tier >= 5) plan += 'A';
    const s = Math.pow(1 + K, n - 1) * (type === 'e' ? ELITE : 1) * (1 + .07 * (tier - 1));
    const foes = [...plan].sort((a, b) => LINE.indexOf(a) - LINE.indexOf(b)).map(c => {
      const d = sea.F[c], up = x => x ? Math.max(1, Math.round(x * s)) : 0;
      return Object.assign({}, d, { lvl: 1, boss: c === 'B', hp: up(d.hp), atk: up(d.atk), thorns: up(d.thorns), armor: up(d.armor), boom: up(d.boom) });
    });
    return { n, si, i, sea, type, foes };
  }
  const seaOf = S => SEAS[Math.min(2, Math.floor((S.round - 1) / 6))];
  const casts = S => CASTS + S.up.casts + seaOf(S).mod.casts;
  const cap = S => CAP + S.up.cap;
  const big = S => BIG + 12 * S.up.bait + seaOf(S).mod.big;
  const net = S => 20 * S.up.net;
  function risk(d, S, safe) { return safe || d === 1 ? 0 : Math.max(0, DEPTHS[d].risk + seaOf(S).mod.risk - 4 * S.up.line); }

  const REWARDS = [
    { id: 'casts', t: '여분의 낚싯대', d: '매일 던지기 +1' },
    { id: 'line', t: '강철 낚싯줄', d: '모든 수심에서 끊어질 확률 -4%p' },
    { id: 'bait', t: '빛나는 미끼', d: '★ 대물이 걸릴 확률 +12%p' },
    { id: 'sonar', t: '음파 탐지기', d: '매일 첫 던지기는 줄이 끊어지지 않는다', once: true },
    { id: 'atk', t: '숫돌', d: '모든 선원 공격 +2' },
    { id: 'hp', t: '따개비 갑옷', d: '모든 선원 체력 +10' },
    { id: 'life', t: '선체 수리', d: '선체 +1' },
    { id: 'cap', t: '선실 증축', d: '선원 자리 +1', rare: true, max: 2 },
    { id: 'net', t: '쌍끌이 그물', d: '끌어올릴 때 20% 확률로 한 마리 더', rare: true, max: 3 },
    { id: 'atk2', t: '작살포', d: '모든 선원 공격 +5', rare: true },
    { id: 'hp2', t: '강철 용골', d: '모든 선원 체력 +25', rare: true }
  ];
  function applyReward(S, id) {
    if (id === 'atk') S.g.atk += 2; else if (id === 'hp') S.g.hp += 10; else if (id === 'atk2') S.g.atk += 5; else if (id === 'hp2') S.g.hp += 25;
    else if (id === 'life') S.lives++; else S.up[id] = (S.up[id] || 0) + 1;
  }
  // 보통 밤은 일반 보상 3개, 정예·보스 밤은 희귀 보상 1개가 반드시 섞인다
  function pickRewards(S, type, rnd) {
    const ok = r => !(r.once && S.up[r.id]) && !(r.max && S.up[r.id] >= r.max) && !(r.id === 'life' && S.lives >= 5);
    const take = pool => pool.splice(Math.floor(rnd() * pool.length), 1)[0].id;
    const common = REWARDS.filter(r => !r.rare && ok(r)), rare = REWARDS.filter(r => r.rare && ok(r));
    const out = [];
    if (type !== 'n') out.push(take(rare));
    while (out.length < 3) out.push(take(common));
    return out;
  }
  // 자리가 없으면 가장 약한 선원과 바꾼다. 밀려난 쪽은 식량이 되어 전체 체력 +3
  const power = u => { const d = DEFS[u.k]; return (d.hp + 8 * (d.armor || 0)) * d.atk / d.int * (d.kind === 'aoe' ? 3 : d.hits || 1) * Math.pow(6.25, u.lvl - 1); };
  function addCatch(S, k, lvl, Core) {
    const r = Core.addUnit(S.squad, k, lvl, cap(S));
    if (!r.overflow) return r;
    S.g.hp += 3;
    const nu = { k, lvl }, weak = S.squad.reduce((a, b) => power(a) <= power(b) ? a : b);
    if (power(weak) < power(nu)) { S.squad.splice(S.squad.indexOf(weak), 1, nu); r.unit = nu; r.swapped = weak; }
    return r;
  }
  // 밤 사이 사건: 짝수 번째 보통 밤을 넘긴 뒤 하나씩 만난다 (해역마다 2번)
  const weakest = S => S.squad.reduce((a, b) => power(a) <= power(b) ? a : b);
  const strongest = S => S.squad.reduce((a, b) => power(a) >= power(b) ? a : b);
  const drop = (S, u) => S.squad.splice(S.squad.indexOf(u), 1);
  const EVENTS = [
    { id: 'crate', t: '표류 상자', d: '쇠사슬에 감긴 나무 상자가 파도에 떠밀려 옵니다. 안에서 달그락거리는 소리가 납니다.', opts: [
      { t: '사슬을 끊고 연다', d: '70%: 금화 +12 / 30%: 내일 던지기 -1',
        run: (S, R) => { if (R() < .7) { S.gold += 12; return '금화가 쏟아져 나왔습니다. 금화 +12.'; } S.carry -= 1; return '썩은 미끼만 가득했고, 냄새에 물고기가 달아났습니다. 내일 던지기 -1.'; } },
      { t: '통째로 건져 둔다', d: '금화 +5', run: S => { S.gold += 5; return '상자째로 팔 수 있겠습니다. 금화 +5.'; } }] },
    { id: 'wreck', t: '난파선', d: '반쯤 잠긴 배가 떠 있습니다. 선창 안쪽에서 무언가 움직입니다.', opts: [
      { t: '안쪽까지 뒤진다', d: '60%: ★ 생물 하나가 선원이 된다 / 40%: 내일 던지기 -2',
        run: (S, R, Core) => { if (R() < .6) { const k = ORDER[Math.floor(R() * ORDER.length)]; addCatch(S, k, 2, Core); return '갇혀 있던 <b>★ ' + DEFS[k].name + '</b>이(가) 선원이 됐습니다.'; } S.carry -= 2; return '갑판이 무너져 낚싯대가 깔렸습니다. 내일 던지기 -2.'; } },
      { t: '겉만 살핀다', d: '내일 던지기 +1', run: S => { S.carry += 1; return '쓸 만한 낚싯줄을 건졌습니다. 내일 던지기 +1.'; } }] },
    { id: 'storm', t: '폭풍 전선', d: '수평선이 검게 물들고 바람이 거세집니다.', opts: [
      { t: '돛을 올려 돌파한다', d: '60%: 모든 선원 공격 +3 / 40%: 내일 던지기 -2',
        run: (S, R) => { if (R() < .6) { S.g.atk += 3; return '폭풍을 뚫고 나온 선원들의 눈빛이 달라졌습니다. 모든 선원 공격 +3.'; } S.carry -= 2; return '돛대가 부러져 하루를 수리에 씁니다. 내일 던지기 -2.'; } },
      { t: '닻을 내리고 버틴다', d: '모든 선원 체력 +6', run: S => { S.g.hp += 6; return '밤새 배를 붙들고 버텼습니다. 모든 선원 체력 +6.'; } }] },
    { id: 'mermaid', t: '인어의 거래', d: '뱃전에 턱을 괸 인어가 선원들을 훑어봅니다. "둘을 주면 하나를 키워 줄게."', opts: [
      { t: '선원 둘을 바친다', d: '가장 약한 선원 둘을 내주고, 가장 강한 선원이 한 등급 오른다', ok: S => S.squad.length >= 3 && strongest(S).lvl < 5,
        run: S => { const top = strongest(S); for (let i = 0; i < 2; i++) drop(S, S.squad.filter(u => u !== top).reduce((a, b) => power(a) <= power(b) ? a : b)); top.lvl++; return '<b>' + DEFS[top.k].name + '</b>이(가) ' + '★'.repeat(top.lvl - 1) + ' 등급이 됐습니다.'; } },
      { t: '노래만 듣는다', d: '내일 던지기 +1', run: S => { S.carry += 1; return '노래에 물고기가 몰려듭니다. 내일 던지기 +1.'; } }] },
    { id: 'lighthouse', t: '외딴 등대', d: '등대지기가 기름이 떨어졌다며 손을 흔듭니다.', opts: [
      { t: '기름을 나눠 준다', d: '내일 던지기 -1, 대신 줄이 끊어질 확률이 영구히 -4%p',
        run: S => { S.carry -= 1; S.up.line++; return '등대지기가 질긴 낚싯줄 한 타래를 건넸습니다. 끊어질 확률 -4%p, 내일 던지기 -1.'; } },
      { t: '인사만 건넨다', d: '모든 선원 체력 +4', run: S => { S.g.hp += 4; return '따뜻한 수프를 얻어먹었습니다. 모든 선원 체력 +4.'; } }] },
    { id: 'altar', t: '심해의 제단', d: '물 위로 솟은 돌기둥에 따개비 낀 제단이 놓여 있습니다.', opts: [
      { t: '선체를 바친다', d: '선체 -1, 선원 자리 +1', ok: S => S.lives >= 2 && S.up.cap < 2,
        run: S => { S.lives--; S.up.cap++; return '배가 삐걱이며 넓어졌습니다. 선체 -1, 선원 자리 +1.'; } },
      { t: '선원을 바친다', d: '가장 약한 선원을 내주고 모든 선원 체력 +15', ok: S => S.squad.length >= 2,
        run: S => { const w = weakest(S); drop(S, w); S.g.hp += 15; return DEFS[w.k].name + '이(가) 물속으로 사라지고, 남은 선원들이 단단해졌습니다. 모든 선원 체력 +15.'; } },
      { t: '지나친다', d: '아무 일도 일어나지 않는다', run: () => '제단은 조용히 물에 잠겼습니다.' }] }
  ];
  const eventDue = wonRound => { const i = (wonRound - 1) % 6; return i === 1 || i === 3; };
  function pickEvent(S, rnd) {
    let pool = EVENTS.filter(e => !S.evSeen.includes(e.id));
    if (!pool.length) { S.evSeen = []; pool = EVENTS; }
    const e = pool[Math.floor(rnd() * pool.length)]; S.evSeen.push(e.id); return e.id;
  }

  // 상점: 정예 밤 다음 날과 보스 밤 전날에 상선이 선다(해역마다 2번). 금화는 밤을 넘길 때마다 얻는다
  const GOLD = { n: 5, e: 9, b: 14 };
  const depthOf = k => DEPTHS.findIndex(z => z && z.ks.includes(k));
  const price = (k, lvl) => Math.round((4 + 2 * depthOf(k)) * (lvl === 2 ? 2.5 : 1));
  const sellValue = u => Math.round((1 + depthOf(u.k)) * Math.pow(3, u.lvl - 1));
  const TOOLS = [
    { id: 'pierce', t: '강철 작살', d: '다음 전투에서 선원의 공격이 갑옷을 무시한다', cost: 8 },
    { id: 'noboom', t: '방폭 그물', d: '다음 전투에서 폭발 피해를 받지 않는다', cost: 8 },
    { id: 'atkx', t: '전투 북', d: '다음 전투에서 모든 선원 공격 +25%', cost: 9 },
    { id: 'hpx', t: '해초 강장제', d: '다음 전투에서 모든 선원 체력 +25%', cost: 9 },
    { id: 'casts', t: '황금 미끼', d: '내일 던지기 +2', cost: 7 }];
  const shopDue = wonRound => { const i = (wonRound - 1) % 6; return i === 2 || i === 4; };
  // 진열: 생물 2마리(하나는 이미 가진 종), 도구 2개, 선체 수리
  function stock(S, rnd) {
    const pick = a => a[Math.floor(rnd() * a.length)], own = [...new Set(S.squad.map(u => u.k))];
    const k1 = own.length ? pick(own) : pick(ORDER), k2 = pick(ORDER), l2 = rnd() < .3 ? 2 : 1;
    const items = [{ type: 'unit', k: k1, lvl: 1, cost: price(k1, 1) }, { type: 'unit', k: k2, lvl: l2, cost: price(k2, l2) }];
    const pool = TOOLS.slice();
    for (let i = 0; i < 2; i++) { const t = pool.splice(Math.floor(rnd() * pool.length), 1)[0]; items.push({ type: 'tool', id: t.id, cost: t.cost }); }
    if (S.lives < 5) items.push({ type: 'repair', cost: 12 });
    return items;
  }
  function buy(S, item, Core) {
    if (!item || item.sold || S.gold < item.cost) return null;
    S.gold -= item.cost; item.sold = true;
    if (item.type === 'unit') return addCatch(S, item.k, item.lvl, Core);
    if (item.type === 'repair') S.lives++; else if (item.id === 'casts') S.carry += 2; else S.tools[item.id] = 1;
    return {};
  }

  // 판을 넘어 남는 것: 진주로 배와 영구 강화를 연다
  const BOATS = [
    { id: 'skiff', t: '낡은 어선', d: '특별한 점이 없는 기본 배', cost: 0 },
    { id: 'lantern', t: '등불선', d: '음파 탐지기를 달고 출항한다. 선체 -1', cost: 12 },
    { id: 'trawler', t: '그물선', d: '쌍끌이 그물을 달고 출항한다. 매일 던지기 -1', cost: 18 }];
  const PERKS = [
    { id: 'crab', t: '단골 꽃게', d: '꽃게 한 마리와 함께 출항한다', cost: 5 },
    { id: 'hull', t: '덧댄 선체', d: '시작 선체 +1', cost: 10 },
    { id: 'carry', t: '넓은 미끼통', d: '던지기 이월 한도 +1 (3회)', cost: 15 }];
  const newMeta = () => ({ pearls: 0, best: 0, wins: 0, runs: 0, own: ['skiff'], boat: 'skiff', tier: 1, maxTier: 1 });
  // 넘긴 밤 1개당 진주 1, 보스 1마리당 +3, 완주 +10
  function pearls(S, won) { const cleared = won ? TOTAL : S.round - 1; return Math.round((cleared + 3 * Math.floor(cleared / 6) + (won ? 10 : 0)) * (1 + .25 * ((S.tier || 1) - 1))); }

  function fresh(meta) {
    meta = meta || newMeta();
    const has = id => meta.own.includes(id), boat = has(meta.boat) ? meta.boat : 'skiff';
    const S = { round: 1, lives: 3 + (has('hull') ? 1 : 0) - (boat === 'lantern' ? 1 : 0), squad: has('crab') ? [{ k: 'crab', lvl: 1 }] : [], g: { atk: 0, hp: 0 },
      up: { casts: boat === 'trawler' ? -1 : 0, line: 0, bait: 0, sonar: boat === 'lantern' ? 1 : 0, cap: 0, net: boat === 'trawler' ? 1 : 0 },
      boat, tier: Math.min(meta.tier || 1, meta.maxTier || 1), seed: Math.random(), today: rollToday(Math.random), carryMax: CARRY + (has('carry') ? 1 : 0), phase: 'fish', carry: 0, carried: 0, depth: 0, first: true, rewards: null, evSeen: [], event: null, gold: 0, tools: {}, shop: null, paid: false, msg: '' };
    S.casts = casts(S); return S;
  }

  const API = { DEFS, ORDER, DEPTHS, SEAS, TYPE, TIERS, TOTAL, CARRY, rollToday, night, seaOf, casts, cap, big, net, risk, REWARDS, applyReward, pickRewards, addCatch, fresh, EVENTS, eventDue, pickEvent, GOLD, TOOLS, shopDue, stock, buy, price, sellValue, BOATS, PERKS, newMeta, pearls, setK: k => { K = k; } };
  if (typeof module !== 'undefined') module.exports = API; else window.AB = API;
})();
