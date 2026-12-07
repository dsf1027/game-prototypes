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
        thorns: d.thorns ? Math.round(d.thorns * m) : 0, armor: d.armor ? Math.round(d.armor * m) : 0, grow: d.grow ? Math.round(d.grow * m) : 0,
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

  // 피해 처리: 갑옷만큼 줄고(최소 1), 폭발 특성은 쓰러질 때 상대 전원을 때린다
  function hurt(s, x, amt, ev, pierce) {
    const dmg = Math.max(1, amt - (pierce ? 0 : x.armor || 0));
    x.hp -= dmg; ev.push({ t: 'hit', id: x.id, dmg, hp: Math.max(0, x.hp) });
    if (x.hp <= 0 && !x.gone) {
      x.gone = true; ev.push({ t: 'die', id: x.id });
      if (x.boom) { ev.push({ t: 'boom', id: x.id }); for (const y of (x.side === 'a' ? s.e : s.a)) if (y.hp > 0 && !y.noboom) hurt(s, y, x.boom, ev); }
    }
  }
  // 0.1초 한 틱. 근접은 맨 앞, 저격은 맨 뒤, 사냥은 가장 약해진 적, 광역은 전원, 치유는 가장 다친 아군
  function step(s) {
    const ev = []; s.t++;
    for (const u of [...s.a, ...s.e]) {
      if (u.hp <= 0) continue;
      if (--u.cd > 0) continue;
      u.cd = u.int;
      if (u.kind === 'heal') {
        const hurtOnes = (u.side === 'a' ? s.a : s.e).filter(x => x.hp > 0 && x.hp < x.max);
        if (hurtOnes.length) {
          const x = hurtOnes.reduce((a, b) => a.hp / a.max <= b.hp / b.max ? a : b), amt = Math.min(u.atk, x.max - x.hp);
          x.hp += amt; ev.push({ t: 'atk', id: u.id, kind: 'heal', to: [x.id] }); ev.push({ t: 'heal', id: x.id, amt, hp: x.hp });
          continue;
        }
      }
      const opp = (u.side === 'a' ? s.e : s.a).filter(x => x.hp > 0);
      if (!opp.length) break;
      // 치료할 대상이 없으면 치유사도 절반의 힘으로 앞의 적을 친다
      if (u.kind === 'heal') { ev.push({ t: 'atk', id: u.id, kind: 'melee', to: [opp[0].id] }); hurt(s, opp[0], Math.ceil(u.atk / 2), ev); continue; }
      const targets = u.kind === 'aoe' ? opp : u.kind === 'ranged' ? [opp[opp.length - 1]] : u.kind === 'hunt' ? [opp.reduce((a, b) => a.hp <= b.hp ? a : b)] : opp.slice(0, u.hits || 1);
      const close = u.kind === 'melee' || u.kind === 'hunt';
      ev.push({ t: 'atk', id: u.id, kind: close ? 'melee' : u.kind, to: targets.map(x => x.id) });
      for (const x of targets) {
        if (x.hp <= 0) continue;
        hurt(s, x, u.atk, ev, u.pierce);
        if (x.thorns && close && u.hp > 0) hurt(s, u, x.thorns, ev);
      }
      if (u.grow && u.hp > 0) { u.atk += u.grow; ev.push({ t: 'buff', id: u.id, atk: u.atk }); }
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
      '<div class="tg">' + tagOf(f) + '</div><div class="hp"><i style="width:' + pct + '%"></i></div>' +
      '<div class="st">' + (f.kind === 'heal' ? '치유' : '공') + ' <b class="a">' + f.atk + '</b> · 체 <b class="h">' + f.hp + '</b></div></div>';
  }
  // 카드에 한 단어로 보여 주는 특성
  function tagOf(f) {
    return f.boss ? '보스' : f.armor ? '갑옷 ' + f.armor : f.boom ? '폭발 ' + f.boom : f.kind === 'heal' ? '치유' : f.thorns ? '가시 ' + f.thorns : f.kind === 'aoe' ? '광역' :
      f.kind === 'ranged' ? '저격' : f.kind === 'hunt' ? '사냥' : f.grow ? '성장 +' + f.grow : f.hits > 1 ? f.hits + '연타' : f.int <= 6 ? '속공' : '근접';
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
            if (e.kind === 'heal') {
              c.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.12) rotate(-4deg)' }, { transform: 'scale(1)' }], { duration: 300 * d });
            } else if (e.kind === 'melee') {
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
          } else if (e.t === 'heal') {
            const u = [...s.a, ...s.e].find(x => x.id === e.id);
            c.querySelector('.hp i').style.width = (100 * e.hp / u.max) + '%';
            c.querySelector('.h').textContent = e.hp;
            const d = document.createElement('span'); d.className = 'dmg heal'; d.textContent = '+' + e.amt;
            c.appendChild(d); setTimeout(() => d.remove(), 650);
          } else if (e.t === 'buff') { c.querySelector('.a').textContent = e.atk; }
          else if (e.t === 'boom') {
            if (still) continue;
            const a = mid(c), ring = document.createElement('i'); ring.className = 'ring boom'; ring.style.left = a.x + 'px'; ring.style.top = a.y + 'px'; fx.appendChild(ring);
            ring.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(12)', opacity: 0 }], { duration: 480, easing: 'ease-out' }).onfinish = () => ring.remove();
            bf.animate([{ transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }], { duration: 260 });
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

  const API = { MULT, addUnit, roster, wave, create, step, simulate, card, tagOf, run };
  if (typeof module !== 'undefined') module.exports = API; else window.Core = API;
})();
