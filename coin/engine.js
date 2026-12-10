// 동전 한 닢 결투: 규칙. 화면 없이도 돌아가서 Node로 균형을 맞춘다
(function (root) {
  const COINS = {
    plain: { t: '평범한 동전', p: 50, atk: 3, def: 3, d: '앞면 50%. 공격 3 / 방어 3' },
    shaved: { t: '깎은 동전', p: 62, atk: 3, def: 3, d: '한쪽을 깎아 앞면 62%. 공격 3 / 방어 3' },
    lead: { t: '납 넣은 동전', p: 75, atk: 2, def: 2, d: '앞면 75%. 대신 공격 2 / 방어 2' },
    twoface: { t: '양면 동전', p: 100, atk: 1, def: 1, d: '양쪽이 다 앞면. 항상 성공하지만 공격 1 / 방어 1' },
    blade: { t: '날 선 동전', p: 50, atk: 5, def: 2, d: '앞면 50%. 공격 5 / 방어 2' },
    shield: { t: '방패 동전', p: 50, atk: 2, def: 5, d: '앞면 50%. 공격 2 / 방어 5' },
    lucky: { t: '행운의 동전', p: 50, atk: 3, def: 3, d: '뒷면이어도 1은 들어간다', lucky: 1 },
    vamp: { t: '피 묻은 동전', p: 50, atk: 3, def: 3, d: '공격이 앞면이면 체력 +1', vamp: 1 },
    gambler: { t: '노름꾼의 동전', p: 35, atk: 8, def: 8, d: '앞면 35%. 대신 공격 8 / 방어 8' },
    chain: { t: '엽전 꾸러미', p: 50, atk: 2, def: 2, d: '앞면이면 한 번 더 던진다(최대 3번)', chain: 1 }
  };
  // 상대 10명. turn은 1부터. hits는 상대가 던지는 동전들(확률, 피해)
  const FOES = [
    { t: '좀도둑', hp: 12, say: '동전 던지기는 처음이지?', act: () => ({ hits: [[60, 3]] }) },
    { t: '술꾼', hp: 15, say: '딸꾹. 반반이면 충분해.', act: n => n % 2 ? { hits: [[50, 5]] } : { hits: [[80, 2]] } },
    { t: '창잡이', hp: 17, say: '세 번째마다 막는다.', act: n => n % 3 === 0 ? { hits: [[70, 2]], guard: 3 } : { hits: [[70, 4]] } },
    { t: '사기꾼', hp: 17, say: '네 첫 동전, 내가 좀 만져 놨어.', curse: 15, act: () => ({ hits: [[85, 3]] }) },
    { t: '투전판 두목', hp: 28, boss: 1, say: '세 번째 판은 크게 간다.', act: n => n % 3 === 0 ? { hits: [[90, 8]], big: 1 } : { hits: [[65, 4]] } },
    { t: '쌍검잡이', hp: 21, say: '동전은 두 닢씩.', act: () => ({ hits: [[60, 3], [60, 3]] }) },
    { t: '철갑 무사', hp: 22, say: '네 공격에서 2는 빼고 시작하자.', act: () => ({ hits: [[55, 6]], guard: 2 }) },
    { t: '점쟁이', hp: 22, say: '연속 앞면? 그런 건 없어.', nostreak: 1, act: () => ({ hits: [[75, 4]] }) },
    { t: '망나니', hp: 26, say: '절반도 안 맞아. 맞으면 끝이고.', act: () => ({ hits: [[45, 10]] }) },
    { t: '동전의 주인', hp: 38, boss: 1, say: '확률은 내 편이다.', act: n => n % 4 === 0 ? { hits: [[50, 12]], big: 1 } : n % 4 === 2 ? { hits: [[60, 4], [60, 4]], guard: 3 } : { hits: [[70, 5]] } }
  ];
  const HP = 24, HEAL = 5, STREAK = [1, 1.5, 2, 2.5];
  const mk = k => ({ k, bonus: 0 });
  function newRun() { return { duel: 0, hp: HP, max: HP, coins: [mk('plain'), mk('plain'), mk('plain')], rerollMax: 1, phase: 'choose', turn: 1, rerolls: 1, ehp: FOES[0].hp, slot4: false }; }
  const foe = S => FOES[S.duel];
  const intent = S => { const a = foe(S).act(S.turn); return { hits: a.hits, guard: a.guard || 0, big: a.big || 0 }; };
  const nextIntent = S => { const a = foe(S).act(S.turn + 1); return { hits: a.hits, guard: a.guard || 0, big: a.big || 0 }; };
  // 동전 i의 앞면 확률(%)
  function chance(S, i) { const c = S.coins[i], d = COINS[c.k]; let p = d.p + c.bonus; if (i === 0 && foe(S).curse) p -= foe(S).curse; return Math.max(5, Math.min(d.p === 100 ? 100 : 95, p)); }
  // 한 턴의 내 동전을 모두 던진다. acts[i]는 'a'(공격) 또는 'd'(방어). 결과는 던진 순서대로
  function flipAll(S, acts, rnd) {
    const out = [];
    S.coins.forEach((c, i) => { let n = 0; do { const heads = rnd() * 100 < chance(S, i); out.push({ i, k: c.k, act: acts[i], heads }); n++; if (!heads) break; } while (COINS[c.k].chain && n < 3); });
    return out;
  }
  const extraFlip = rnd => ({ i: -1, k: 'plain', act: 'a', heads: rnd() < .5, extra: true });
  // 결과를 합산한다. 연속 앞면이면 값이 1.5배, 2배, 2.5배로 오른다
  function tally(S, res) {
    let atk = 0, blk = 0, heal = 0, s = 0, risk = 0; const rows = [];
    for (const r of res) {
      const d = COINS[r.k]; let v = 0, mult = 1;
      if (r.heads) { s++; mult = foe(S).nostreak ? 1 : STREAK[Math.min(STREAK.length - 1, s - 1)]; v = Math.round((r.act === 'a' ? d.atk : d.def) * mult); if (r.act === 'a' && d.vamp) heal++; }
      else { s = 0; if (d.lucky) v = 1; if (r.extra) risk = 20; }
      if (r.act === 'a') atk += v; else blk += v;
      rows.push({ v, mult, streak: r.heads ? s : 0 });
    }
    return { atk, blk, heal, risk, rows };
  }
  // 턴 마무리: 내 공격이 들어가고, 상대가 자기 동전을 던진다
  function resolve(S, t, rnd) {
    const it = intent(S), ev = [], dealt = Math.max(0, t.atk - it.guard);
    S.ehp = Math.max(0, S.ehp - dealt); ev.push({ t: 'atk', dealt, guard: Math.min(it.guard, t.atk) });
    if (t.heal) { const h = Math.min(t.heal, S.max - S.hp); S.hp += h; if (h) ev.push({ t: 'heal', h }); }
    if (S.ehp <= 0) { ev.push({ t: 'win' }); S.phase = S.duel >= FOES.length - 1 ? 'won' : 'reward'; return ev; }
    let left = t.blk;
    for (const [p, d] of it.hits) { const hit = rnd() * 100 < Math.min(100, p + t.risk); let take = 0, blocked = 0; if (hit) { blocked = Math.min(left, d); left -= blocked; take = d - blocked; S.hp = Math.max(0, S.hp - take); } ev.push({ t: 'foe', p: Math.min(100, p + t.risk), d, hit, take, blocked }); }
    if (S.hp <= 0) { ev.push({ t: 'lose' }); S.phase = 'lost'; return ev; }
    S.turn++; S.phase = 'choose'; return ev;
  }
  // 승리 보상 3가지
  function rewards(S, rnd) {
    const pool = Object.keys(COINS).filter(k => k !== 'plain'), out = [], pick = () => pool.splice(Math.floor(rnd() * pool.length), 1)[0];
    out.push({ type: 'coin', k: pick() }); out.push({ type: 'coin', k: pick() });
    const misc = [{ type: 'shave' }, { type: 'heal' }]; if (S.rerollMax < 3) misc.push({ type: 'reroll' }); if (!S.slot4 && S.duel >= 3) misc.push({ type: 'slot' }, { type: 'slot' });
    out.push(misc[Math.floor(rnd() * misc.length)]);
    return out;
  }
  function take(S, r, slot) {
    if (r.type === 'coin') S.coins[slot] = mk(r.k);
    else if (r.type === 'shave') S.coins[slot].bonus += 8;
    else if (r.type === 'heal') S.hp = Math.min(S.max, S.hp + 8);
    else if (r.type === 'reroll') S.rerollMax++;
    else if (r.type === 'slot') { S.slot4 = true; S.coins.push(mk('plain')); }
  }
  function nextDuel(S) { S.duel++; S.turn = 1; S.ehp = foe(S).hp; S.hp = Math.min(S.max, S.hp + HEAL); S.rerolls = S.rerollMax; S.phase = 'choose'; S.offers = null; }
  const api = { COINS, FOES, HP, HEAL, STREAK, newRun, foe, intent, nextIntent, chance, flipAll, extraFlip, tally, resolve, rewards, take, nextDuel };
  if (typeof module !== 'undefined') module.exports = api; else root.CD = api;
})(this);
