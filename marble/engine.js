// 구슬 낙하 공방: 물리와 규칙. 화면 없이도 돌아가서 Node로 균형을 맞춘다
(function (root) {
  const W = 360, H = 540, BR = 8, PR = 7, G = 900, FLOOR = 512, DIV_TOP = 462, NB = 5, BW = W / NB;
  const TYPES = {
    n: { t: '나무 핀', d: '맞으면 +1점', c: '#b98a5a', cost: 0 },
    b: { t: '황동 핀', d: '맞으면 +6점', c: '#e2b13c', cost: 4 },
    g: { t: '자라는 핀', d: '맞으면 지금 값만큼 점수, 맞을 때마다 값이 영구히 +1', c: '#6fbf6a', cost: 6 },
    m: { t: '배수 핀', d: '맞은 구슬의 배수 +0.5', c: '#c86bd6', cost: 7 },
    s: { t: '쪼개는 핀', d: '구슬이 둘로 갈라진다(구슬 하나당 한 번)', c: '#5fb6e8', cost: 8 },
    u: { t: '용수철 핀', d: '+2점, 구슬을 세게 튕겨 올린다', c: '#ff8a5c', cost: 5 },
    c: { t: '금화 핀', d: '맞으면 금화 +1 (구슬 하나당 두 번까지)', c: '#ffd76a', cost: 5 },
    f: { t: '폭죽 핀', d: '+2점, 가까운 핀들을 한 번씩 건드린다', c: '#ff5d7a', cost: 8 }
  };
  const UPS = {
    bag: { t: '구슬 주머니', d: '매 라운드 구슬 +1', cost: 9, max: 3 },
    polish: { t: '양동이 광내기', d: '모든 양동이 배수 +0.5', cost: 7, max: 4 },
    oil: { t: '기름칠', d: '구슬이 배수 +0.5를 갖고 출발', cost: 8, max: 4 },
    sand: { t: '사포질', d: '나무 핀 점수 +1', cost: 6, max: 5 }
  };
  const ROUNDS = 12, BALLS = 5, BUCKETS = [3, 1.5, 1, 1.5, 3];
  let QUOTA = [55, 72, 95, 124, 160, 205, 260, 330, 415, 520, 650, 800];
  function pegLayout() {
    const pegs = [];
    for (let r = 0; r < 7; r++) { const odd = r % 2, n = odd ? 7 : 8, y = 112 + r * 48; for (let i = 0; i < n; i++) pegs.push({ x: (odd ? 48 : 26) + i * 44, y, t: 'n', v: 1 }); }
    return pegs;
  }
  function newRun(seed) { return { round: 1, score: 0, balls: BALLS, gold: 0, pegs: pegLayout(), ups: {}, phase: 'play', shop: null, held: null, best: 0, seed: seed || 1 }; }
  const up = (S, k) => S.ups[k] || 0;
  const ballsPer = S => BALLS + up(S, 'bag');
  const quota = S => QUOTA[S.round - 1];
  const bucketMult = (S, i) => BUCKETS[i] + .5 * up(S, 'polish');
  function world(S) { return { S, balls: [], t: 0, ev: [] }; }
  function drop(w, x) { w.balls.push({ x: Math.max(BR + 2, Math.min(W - BR - 2, x)), y: 48, vx: 0, vy: 40, pts: 0, mult: 1 + .5 * up(w.S, 'oil'), hits: {}, last: {}, gold: 0, split: false, age: 0, id: Math.random() }); }
  // 핀 하나의 효과. chain이면 폭죽이 건드린 것이라 횟수 제한을 쓰지 않는다
  function touch(w, b, i, chain) {
    const p = w.S.pegs[i], S = w.S; let gain = 0;
    if (p.t === 'n') gain = 1 + up(S, 'sand');
    else if (p.t === 'b') gain = 6;
    else if (p.t === 'g') { gain = p.v; p.v++; }
    else if (p.t === 'm') { b.mult += .5; w.ev.push({ t: 'mult', i, b }); }
    else if (p.t === 'u') gain = 2;
    else if (p.t === 'c') { if (b.gold < 2) { b.gold++; S.gold++; w.ev.push({ t: 'gold', i }); } }
    else if (p.t === 's') { if (!b.split && !chain) { b.split = true; w.balls.push({ x: b.x, y: b.y, vx: -b.vx + (b.vx >= 0 ? -60 : 60), vy: b.vy * .6, pts: 0, mult: b.mult, hits: {}, last: {}, gold: 2, split: true, age: 0, id: Math.random() }); w.ev.push({ t: 'split', i }); } }
    else if (p.t === 'f') { gain = 2; if (!chain) { w.ev.push({ t: 'boom', i }); for (let j = 0; j < S.pegs.length; j++) { const q = S.pegs[j]; if (j !== i && q.t !== 'f' && (q.x - p.x) ** 2 + (q.y - p.y) ** 2 < 62 * 62) touch(w, b, j, true); } } }
    if (gain) { b.pts += gain; w.ev.push({ t: 'hit', i, gain, chain }); } else if (!chain) w.ev.push({ t: 'hit', i, gain: 0 });
  }
  function step(w, dt, rnd) {
    const S = w.S; w.t += dt;
    for (let k = w.balls.length - 1; k >= 0; k--) {
      const b = w.balls[k]; b.age += dt; b.vy += G * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.x < BR) { b.x = BR; b.vx = Math.abs(b.vx) * .6; } if (b.x > W - BR) { b.x = W - BR; b.vx = -Math.abs(b.vx) * .6; }
      if (b.age < 14) for (let i = 0; i < S.pegs.length; i++) {
        const p = S.pegs[i], dx = b.x - p.x, dy = b.y - p.y, rr = BR + PR; if (dx * dx + dy * dy >= rr * rr) continue;
        const d = Math.sqrt(dx * dx + dy * dy) || .01, nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny;
        b.x = p.x + nx * rr; b.y = p.y + ny * rr;
        if (vn < 0) {
          if (p.t === 'u') { const sp = Math.max(430, Math.hypot(b.vx, b.vy)); b.vx = nx * sp * .8 + (rnd() - .5) * 60; b.vy = Math.min(ny * sp, -260); }
          else { b.vx -= 1.55 * vn * nx; b.vy -= 1.55 * vn * ny; b.vx += (rnd() - .5) * 26; }
          if ((b.hits[i] || 0) < 3 && w.t - (b.last[i] || -1) > .09) { b.hits[i] = (b.hits[i] || 0) + 1; b.last[i] = w.t; touch(w, b, i, false); }
        }
      }
      // 양동이 칸막이
      if (b.y > DIV_TOP - BR) for (let d = 1; d < NB; d++) {
        const dx0 = d * BW, ddx = b.x - dx0;
        if (b.y < DIV_TOP) { const dy = b.y - DIV_TOP, dd = Math.hypot(ddx, dy); if (dd < BR + 2) { const nx = ddx / (dd || .01), ny = dy / (dd || .01), vn = b.vx * nx + b.vy * ny; b.x = dx0 + nx * (BR + 2); b.y = DIV_TOP + ny * (BR + 2); if (vn < 0) { b.vx -= 1.4 * vn * nx; b.vy -= 1.4 * vn * ny; } } }
        else if (Math.abs(ddx) < BR + 2) { b.x = dx0 + (ddx >= 0 ? 1 : -1) * (BR + 2); b.vx = -b.vx * .4; }
      }
      if (b.y > FLOOR) {
        const bi = Math.max(0, Math.min(NB - 1, Math.floor(b.x / BW))), gain = Math.round(b.pts * b.mult * bucketMult(S, bi));
        S.score += gain; w.ev.push({ t: 'land', bucket: bi, gain, pts: b.pts, mult: b.mult, x: b.x }); w.balls.splice(k, 1);
      }
    }
    const ev = w.ev; w.ev = []; return ev;
  }
  // 라운드가 끝났을 때의 처리. 목표를 넘겼으면 상점으로, 아니면 패배
  function settle(S) {
    if (S.score >= quota(S)) { const left = S.balls; S.gold += 5 + left * 2; S.cleared = { left, pay: 5 + left * 2 }; if (S.round >= ROUNDS) { S.phase = 'won'; return 'won'; } S.phase = 'shop'; return 'shop'; }
    if (S.balls <= 0) { S.phase = 'lost'; return 'lost'; }
    return 'play';
  }
  function stock(S, rnd) {
    const keys = Object.keys(TYPES).filter(k => k !== 'n'), pegs = [];
    while (pegs.length < 3) { const k = keys[Math.floor(rnd() * keys.length)]; if (!pegs.includes(k)) pegs.push(k); }
    const uk = Object.keys(UPS).filter(k => up(S, k) < UPS[k].max), ups = []; while (ups.length < Math.min(2, uk.length)) { const k = uk[Math.floor(rnd() * uk.length)]; if (!ups.includes(k)) ups.push(k); }
    S.shop = { pegs: pegs.map(k => ({ k, sold: false })), ups: ups.map(k => ({ k, sold: false })), rerolls: 0 };
  }
  const pegCost = (S, k) => TYPES[k].cost + Math.floor((S.round - 1) / 4);
  const upCost = (S, k) => UPS[k].cost + 2 * up(S, k);
  function nextRound(S) { S.round++; S.score = 0; S.balls = ballsPer(S); S.phase = 'play'; S.shop = null; S.held = null; S.cleared = null; }
  const api = { W, H, BR, PR, FLOOR, DIV_TOP, NB, BW, TYPES, UPS, ROUNDS, BUCKETS, pegLayout, newRun, world, drop, step, settle, stock, pegCost, upCost, nextRound, quota, ballsPer, bucketMult, up, setQuota: q => { QUOTA = q; }, getQuota: () => QUOTA };
  if (typeof module !== 'undefined') module.exports = api; else root.MB = api;
})(this);
