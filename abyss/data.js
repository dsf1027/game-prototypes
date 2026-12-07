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
  function fresh() {
    return { round: 1, lives: 3, squad: [], g: { atk: 0, hp: 0 }, up: { casts: 0, line: 0, bait: 0, sonar: 0, cap: 0, net: 0 },
      phase: 'fish', casts: CASTS, carry: 0, carried: 0, depth: 0, first: true, rewards: null, msg: '' };
  }

  const API = { DEFS, ORDER, DEPTHS, SEAS, TYPE, TOTAL, CARRY, night, seaOf, casts, cap, big, net, risk, REWARDS, applyReward, pickRewards, addCatch, fresh, setK: k => { K = k; } };
  if (typeof module !== 'undefined') module.exports = API; else window.AB = API;
})();
