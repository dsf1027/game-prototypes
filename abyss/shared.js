/* 두 프로토타입이 같이 쓰는 핵심 규칙: 합체, 전투 계산, 전투 화면 */
(function () {
  const MULT = [0, 1, 2.5, 6.25, 15, 36];
  const WAVES = [null, 'AA', 'AAF', 'AAFR', 'AAAFFR', '1AA', 'AAAFFRR', 'AAAAFFRR', 'AAAAFFFRRR', 'AAAAAFFFRRR', '2AARR'];

  // 같은 종류·같은 등급 3개가 모이면 한 등급 위 1개로 합친다
  function addUnit(squad, k, lvl, cap) {
    const res = { merges: 0, overflow: false };
    let u = { k, lvl };
    for (;;) {
      const same = squad.filter(x => x.k === u.k && x.lvl === u.lvl);
      if (same.length >= 2 && u.lvl < 5) {
        squad.splice(squad.indexOf(same[0]), 1);
        squad.splice(squad.indexOf(same[1]), 1);
        u = { k: u.k, lvl: u.lvl + 1 };
        res.merges++;
      } else break;
    }
    if (squad.length >= cap) { res.overflow = true; return res; }
    squad.push(u); res.unit = u; return res;
  }

  function roster(squad, DEFS, ORDER, g) {
    return squad.map(u => {
      const d = DEFS[u.k], m = MULT[u.lvl];
      return {
        k: u.k, name: d.name, icon: d.icon, lvl: u.lvl, kind: d.kind, int: d.int, hits: d.hits,
        thorns: d.thorns ? Math.round(d.thorns * m) : 0,
        hp: Math.round(d.hp * m) + g.hp, atk: Math.round(d.atk * m) + g.atk
      };
    }).sort((a, b) => ORDER.indexOf(a.k) - ORDER.indexOf(b.k) || b.lvl - a.lvl);
  }

  function wave(r, F, k) {
    const s = Math.pow(1 + k, r - 1);
    return [...WAVES[r]].map(c => {
      const d = F[c], boss = c === '1' || c === '2';
      return Object.assign({}, d, { lvl: 1, boss, hp: Math.round(d.hp * (boss ? 1 : s)), atk: Math.round(d.atk * (boss ? 1 : s)) });
    });
  }

  function create(allies, foes) {
    let id = 0;
    const mk = (f, side, i, n) => Object.assign({}, f, { id: ++id, side, max: f.hp, cd: Math.max(1, Math.round(f.int * (0.4 + 0.6 * (i + 1) / (n + 1)))) });
    return { a: allies.map((f, i) => mk(f, 'a', i, allies.length)), e: foes.map((f, i) => mk(f, 'e', i, foes.length)), t: 0, done: null };
  }

  // 0.1초 한 틱. 근접은 맨 앞, 원거리는 맨 뒤, 광역은 전원을 때린다
  function step(s) {
    const ev = []; s.t++;
    for (const u of [...s.a, ...s.e]) {
      if (u.hp <= 0) continue;
      if (--u.cd > 0) continue;
      u.cd = u.int;
      const opp = (u.side === 'a' ? s.e : s.a).filter(x => x.hp > 0);
      if (!opp.length) break;
      const targets = u.kind === 'aoe' ? opp : u.kind === 'ranged' ? [opp[opp.length - 1]] : opp.slice(0, u.hits || 1);
      ev.push({ t: 'atk', id: u.id, kind: u.kind, to: targets.map(x => x.id) });
      for (const x of targets) {
        x.hp -= u.atk;
        ev.push({ t: 'hit', id: x.id, dmg: u.atk, hp: Math.max(0, x.hp) });
        if (x.hp <= 0) ev.push({ t: 'die', id: x.id });
        if (x.thorns && u.kind === 'melee' && u.hp > 0) {
          u.hp -= x.thorns;
          ev.push({ t: 'hit', id: u.id, dmg: x.thorns, hp: Math.max(0, u.hp) });
          if (u.hp <= 0) ev.push({ t: 'die', id: u.id });
        }
      }
    }
    const al = s.a.some(x => x.hp > 0), el = s.e.some(x => x.hp > 0);
    if (!el) s.done = 'win'; else if (!al || s.t >= 900) s.done = 'lose';
    return ev;
  }

  function simulate(allies, foes) {
    const s = create(allies, foes);
    if (!allies.length) return 'lose';
    while (!s.done) step(s);
    return s.done;
  }

  function card(f) {
    const pct = Math.max(0, 100 * f.hp / (f.max || f.hp));
    return '<div class="u' + (f.boss ? ' boss' : '') + '" data-id="' + (f.id || '') + '" data-k="' + (f.k || '') + '" data-lvl="' + f.lvl + '">' +
      '<span class="lv">' + (f.lvl > 1 ? '★'.repeat(f.lvl - 1) : '') + '</span>' +
      '<div class="ic">' + f.icon + '</div><div class="nm">' + f.name + '</div>' +
      '<div class="hp"><i style="width:' + pct + '%"></i></div>' +
      '<div class="st">공 <b>' + f.atk + '</b> · 체 <b class="h">' + f.hp + '</b></div></div>';
  }

  // 전투를 화면에 재생한다: 근접은 달려들고, 원거리는 탄을 쏘고, 광역은 파동을 퍼뜨린다
  function run(el, allies, foes, opt) {
    return new Promise(resolve => {
      const s = create(allies, foes);
      const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
      const stag = (u, i) => card(u).replace('class="u', 'style="--i:' + i + '" class="u in');
      el.innerHTML = '<div class="bf"><div class="row foe">' + s.e.map(stag).join('') + '</div><div class="vs">' + (opt.vs || '전투') +
        '</div><div class="row ally">' + s.a.map(stag).join('') + '</div><div class="fx"></div></div>';
      const bf = el.firstChild, fx = bf.querySelector('.fx');
      const q = id => bf.querySelector('.u[data-id="' + id + '"]');
      const spd = () => opt.speed ? opt.speed() : 1;
      const mid = c => { const r = c.getBoundingClientRect(), b = bf.getBoundingClientRect(); return { x: r.left - b.left + r.width / 2, y: r.top - b.top + r.height / 2 }; };
      const finish = res => {
        if (opt.on) opt.on({ t: 'end', res });
        const b = document.createElement('div'); b.className = 'banner ' + res; b.textContent = res === 'win' ? (opt.win || '승리') : (opt.lose || '패배');
        bf.appendChild(b); setTimeout(() => resolve(res), 1300);
      };
      if (!s.a.length) { setTimeout(() => finish('lose'), 700); return; }
      const apply = ev => {
        for (const e of ev) {
          if (opt.on) opt.on(e);
          const c = q(e.id); if (!c) continue;
          if (e.t === 'atk') {
            const t = q(e.to[0]); if (!t || still) continue;
            const a = mid(c), b = mid(t), d = 1 / Math.sqrt(spd());
            if (e.kind === 'melee') {
              c.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(' + (b.x - a.x) * .45 + 'px,' + (b.y - a.y) * .45 + 'px) scale(1.1)', offset: .4 }, { transform: 'translate(0,0)' }], { duration: 300 * d, easing: 'ease-out' });
            } else if (e.kind === 'ranged') {
              const sh = document.createElement('i'); sh.className = 'shot ' + c.parentNode.className.split(' ')[1]; fx.appendChild(sh);
              sh.animate([{ transform: 'translate(' + a.x + 'px,' + a.y + 'px)' }, { transform: 'translate(' + b.x + 'px,' + b.y + 'px)' }], { duration: 240 * d, easing: 'ease-in' }).onfinish = () => sh.remove();
              c.animate([{ transform: 'scale(1)' }, { transform: 'scale(.92)' }, { transform: 'scale(1)' }], { duration: 200 * d });
            } else {
              const ring = document.createElement('i'); ring.className = 'ring ' + c.parentNode.className.split(' ')[1]; ring.style.left = a.x + 'px'; ring.style.top = a.y + 'px'; fx.appendChild(ring);
              ring.animate([{ transform: 'translate(-50%,-50%) scale(.2)', opacity: .9 }, { transform: 'translate(-50%,-50%) scale(9)', opacity: 0 }], { duration: 520 * d, easing: 'ease-out' }).onfinish = () => ring.remove();
              c.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.15)' }, { transform: 'scale(1)' }], { duration: 300 * d });
            }
          } else if (e.t === 'hit') {
            const u = [...s.a, ...s.e].find(x => x.id === e.id);
            c.querySelector('.hp i').style.width = (100 * e.hp / u.max) + '%';
            c.querySelector('.h').textContent = e.hp;
            const d = document.createElement('span'); d.className = 'dmg'; d.textContent = '-' + e.dmg;
            c.appendChild(d); setTimeout(() => d.remove(), 650);
            c.classList.add('hurt'); setTimeout(() => c.classList.remove('hurt'), 140);
            if (!still) c.querySelector('.ic').animate([{ transform: 'translateX(-5px) rotate(-6deg)' }, { transform: 'translateX(5px) rotate(6deg)' }, { transform: 'none' }], { duration: 200 });
          } else if (e.t === 'die') { c.classList.add('dead'); if (u_boss(s, e.id) && !still) bf.animate([{ transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-3px)' }, { transform: 'none' }], { duration: 380 }); }
        }
      };
      setTimeout(() => {
        const timer = setInterval(() => {
          const n = spd();
          for (let i = 0; i < n && !s.done; i++) apply(step(s));
          if (s.done) { clearInterval(timer); setTimeout(() => finish(s.done), 500); }
        }, 90);
      }, still ? 100 : 750);
    });
  }
  function u_boss(s, id) { const u = [...s.a, ...s.e].find(x => x.id === id); return u && u.boss; }

  const API = { MULT, addUnit, roster, wave, create, step, simulate, card, run };
  if (typeof module !== 'undefined') module.exports = API; else window.Core = API;
})();
