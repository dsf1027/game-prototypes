/* 심연의 선원들: 생물, 해역, 스테이지, 보상 규칙 */
(function () {
  const DEFS = {
    anchovy: { name: '멸치 떼', icon: '🐟', hp: 16, atk: 4, int: 5, kind: 'melee', role: '빠르게 쫀다' },
    crab: { name: '꽃게', icon: '🦀', hp: 50, atk: 5, int: 11, kind: 'melee', role: '맨 앞에서 버틴다' },
    puffer: { name: '복어', icon: '🐡', hp: 30, atk: 5, int: 10, kind: 'melee', thorns: 3, role: '때린 적이 가시에 찔린다' },
    octopus: { name: '문어', icon: '🐙', hp: 40, atk: 7, int: 10, kind: 'melee', hits: 2, role: '앞의 적 둘을 함께 친다' },
    shark: { name: '상어', icon: '🦈', hp: 60, atk: 14, int: 10, kind: 'melee', role: '강하게 문다' },
    squid: { name: '대왕오징어', icon: '🦑', hp: 70, atk: 5, int: 12, kind: 'aoe', role: '모든 적을 휘감는다' }
  };
  const ORDER = ['crab', 'puffer', 'shark', 'octopus', 'anchovy', 'squid'];
  const DEPTHS = [null,
    { m: 10, k: 'anchovy', risk: 0 }, { m: 40, k: 'crab', risk: 10 }, { m: 120, k: 'puffer', risk: 18 },
    { m: 400, k: 'octopus', risk: 26 }, { m: 1000, k: 'shark', risk: 34 }, { m: 2500, k: 'squid', risk: 50 }];

  const SEAS = [
    { name: '잔잔한 만', rule: '특별한 규칙이 없습니다', mod: { risk: 0, big: 0, casts: 0 }, F: {
      A: { name: '해골 선원', icon: '💀', hp: 22, atk: 5, int: 10, kind: 'melee' },
      F: { name: '굶주린 갈매기', icon: '🐦', hp: 10, atk: 3, int: 5, kind: 'melee' },
      R: { name: '세이렌', icon: '🧜‍♀️', hp: 16, atk: 7, int: 12, kind: 'ranged' },
      B: { name: '유령 선장', icon: '👻', hp: 80, atk: 5, int: 12, kind: 'melee' } } },
    { name: '폭풍의 해협', rule: '줄이 끊어질 확률 +5%p, 대물 확률 +10%p', mod: { risk: 5, big: 10, casts: 0 }, F: {
      A: { name: '집게 약탈자', icon: '🦞', hp: 28, atk: 5, int: 11, kind: 'melee', thorns: 1 },
      F: { name: '폭풍 박쥐', icon: '🦇', hp: 9, atk: 3, int: 4, kind: 'melee' },
      R: { name: '폭풍 정령', icon: '🧞', hp: 14, atk: 2, int: 12, kind: 'aoe' },
      B: { name: '백경', icon: '🐋', hp: 95, atk: 4, int: 11, kind: 'melee', hits: 3 } } },
    { name: '심연의 문턱', rule: '매일 던지기 +1', mod: { risk: 0, big: 0, casts: 1 }, F: {
      A: { name: '익사자', icon: '🧟', hp: 26, atk: 6, int: 10, kind: 'melee' },
      F: { name: '바다뱀', icon: '🐍', hp: 12, atk: 4, int: 5, kind: 'melee' },
      R: { name: '심연의 눈', icon: '👁️', hp: 18, atk: 9, int: 11, kind: 'ranged' },
      B: { name: '리바이어던', icon: '🐉', hp: 110, atk: 3, int: 12, kind: 'aoe' } } }
  ];
  const PLAN = [
    ['AA', 'AAF', 'AAFR', 'AAAFR', 'AAAFFR', 'BAA'],
    ['AAFR', 'AAAFFR', 'AAAFFRR', 'AAAAFFRR', 'AAAAFFFRR', 'BAARR'],
    ['AAAFFR', 'AAAAFFRR', 'AAAAFFFRR', 'AAAAFFFRRR', 'AAAAAFFFRRR', 'BAAFFRR']];
  const TYPE = ['n', 'n', 'e', 'n', 'n', 'b'];
  const TOTAL = 18, CASTS = 4, CAP = 8, BIG = 12, ELITE = 1.3, CARRY = 2;
  let K = 0.18;

  function night(n) {
    const si = Math.min(2, Math.floor((n - 1) / 6)), i = (n - 1) % 6, sea = SEAS[si], type = TYPE[i];
    const s = Math.pow(1 + K, n - 1) * (type === 'e' ? ELITE : 1);
    const foes = [...PLAN[si][i]].map(c => {
      const d = sea.F[c];
      return Object.assign({}, d, { lvl: 1, boss: c === 'B', hp: Math.round(d.hp * s), atk: Math.max(1, Math.round(d.atk * s)), thorns: d.thorns ? Math.round(d.thorns * s) : 0 });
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
  const power = u => { const d = DEFS[u.k]; return d.hp * d.atk / d.int * (d.kind === 'aoe' ? 3 : d.hits || 1) * Math.pow(6.25, u.lvl - 1); };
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
    { id: 'merchant', t: '떠돌이 상인', d: '작은 배가 다가와 흥정을 겁니다. 갑판에는 작살과 낡은 장비가 쌓여 있습니다.', opts: [
      { t: '선원을 넘긴다', d: '가장 약한 선원을 내주고 모든 선원 공격 +3', ok: S => S.squad.length >= 2,
        run: S => { const w = weakest(S); drop(S, w); S.g.atk += 3; return DEFS[w.k].name + '을(를) 넘기고 작살을 받았습니다. 모든 선원 공격 +3.'; } },
      { t: '선체 판자를 판다', d: '선체 -1, 희귀 보상 하나를 무작위로 얻는다', ok: S => S.lives >= 2,
        run: (S, R) => { S.lives--; const pool = REWARDS.filter(r => r.rare && !(r.max && S.up[r.id] >= r.max)), r = pool[Math.floor(R() * pool.length)]; applyReward(S, r.id); return '선체 -1. <b>' + r.t + '</b>을(를) 얻었습니다: ' + r.d + '.'; } },
      { t: '지나친다', d: '아무 일도 일어나지 않는다', run: () => '상인은 어깨를 으쓱하고 멀어졌습니다.' }] },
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

  // 판을 넘어 남는 것: 진주로 배와 영구 강화를 연다
  const BOATS = [
    { id: 'skiff', t: '낡은 어선', d: '특별한 점이 없는 기본 배', cost: 0 },
    { id: 'lantern', t: '등불선', d: '음파 탐지기를 달고 출항한다. 선체 -1', cost: 12 },
    { id: 'trawler', t: '그물선', d: '쌍끌이 그물을 달고 출항한다. 매일 던지기 -1', cost: 18 }];
  const PERKS = [
    { id: 'crab', t: '단골 꽃게', d: '꽃게 한 마리와 함께 출항한다', cost: 5 },
    { id: 'hull', t: '덧댄 선체', d: '시작 선체 +1', cost: 10 },
    { id: 'carry', t: '넓은 미끼통', d: '던지기 이월 한도 +1 (3회)', cost: 15 }];
  const newMeta = () => ({ pearls: 0, best: 0, wins: 0, runs: 0, own: ['skiff'], boat: 'skiff' });
  // 넘긴 밤 1개당 진주 1, 보스 1마리당 +3, 완주 +10
  function pearls(S, won) { const cleared = won ? TOTAL : S.round - 1; return cleared + 3 * Math.floor(cleared / 6) + (won ? 10 : 0); }

  function fresh(meta) {
    meta = meta || newMeta();
    const has = id => meta.own.includes(id), boat = has(meta.boat) ? meta.boat : 'skiff';
    const S = { round: 1, lives: 3 + (has('hull') ? 1 : 0) - (boat === 'lantern' ? 1 : 0), squad: has('crab') ? [{ k: 'crab', lvl: 1 }] : [], g: { atk: 0, hp: 0 },
      up: { casts: boat === 'trawler' ? -1 : 0, line: 0, bait: 0, sonar: boat === 'lantern' ? 1 : 0, cap: 0, net: boat === 'trawler' ? 1 : 0 },
      boat, carryMax: CARRY + (has('carry') ? 1 : 0), phase: 'fish', carry: 0, carried: 0, depth: 0, first: true, rewards: null, evSeen: [], event: null, paid: false, msg: '' };
    S.casts = casts(S); return S;
  }

  const API = { DEFS, ORDER, DEPTHS, SEAS, TYPE, TOTAL, CARRY, night, seaOf, casts, cap, big, net, risk, REWARDS, applyReward, pickRewards, addCatch, fresh, EVENTS, eventDue, pickEvent, BOATS, PERKS, newMeta, pearls, setK: k => { K = k; } };
  if (typeof module !== 'undefined') module.exports = API; else window.AB = API;
})();
