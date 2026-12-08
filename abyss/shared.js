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
      const at = (x, y, z, r) => 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) translate(-50%,-50%) scale(' + z + ') rotate(' + r + 'deg)';
      // 카드 속 캐릭터를 카드 밖으로 꺼내 움직인다. 그동안 카드 안 그림은 흐려진다
      const pop = (c, frames, dur, easing) => {
        const ic = c.querySelector('.ic'), sp = document.createElement('span');
        sp.className = 'spr'; sp.textContent = ic.textContent; sp.style.fontSize = getComputedStyle(ic).fontSize; fx.appendChild(sp); ic.classList.add('out');
        const an = sp.animate(frames.map(f => typeof f === 'string' ? { transform: f } : f), { duration: dur, easing: easing || 'ease-out' });
        an.onfinish = () => { sp.remove(); ic.classList.remove('out'); }; return an;
      };
      const burst = (x, y) => { const h = document.createElement('i'); h.className = 'hitfx'; h.style.left = x + 'px'; h.style.top = y + 'px'; fx.appendChild(h); setTimeout(() => h.remove(), 260); };
      const apply = ev => {
        let lag = 0;
        const acts = ev.filter(e => e.t === 'atk'), rest = ev.filter(e => e.t !== 'atk');
        for (const e of acts) { if (opt.on) opt.on(e); const c = q(e.id); if (c) strike(e, c); }
        const after = () => { for (const e of rest) { if (opt.on) opt.on(e); const c = q(e.id); if (c) react(e, c); } };
        if (lag && !still) setTimeout(after, lag); else after();
        function strike(e, c) {
          if (e.t === 'atk') {
            const t = q(e.to[0]); if (!t || still) return;
            const a = mid(c.querySelector('.ic')), b = mid(t.querySelector('.ic')), d = 1 / Math.sqrt(spd()), side = c.parentNode.className.split(' ')[1], up = side === 'ally' ? -1 : 1;
            lag = 150 * d;
            if (e.kind === 'heal') {
              // 카드에서 나와 빛을 보내고 돌아간다
              pop(c, [at(a.x, a.y, 1, 0), at(a.x, a.y + up * 16, 1.6, -10), at(a.x, a.y + up * 16, 1.7, 10), at(a.x, a.y, 1, 0)], 420 * d);
              const sp = document.createElement('i'); sp.className = 'spark'; fx.appendChild(sp);
              sp.animate([{ transform: at(a.x, a.y + up * 16, .6, 0), opacity: 1 }, { transform: at(b.x, b.y, 1.5, 180), opacity: .2 }], { duration: 300 * d, delay: 90 * d, fill: 'backwards', easing: 'ease-in' }).onfinish = () => sp.remove();
            } else if (e.kind === 'melee' || e.kind === 'hunt') {
              // 카드에서 튀어나와 상대에게 달려들어 들이받고 제자리로 돌아온다
              const far = e.kind === 'hunt' ? .92 : .8, hx = a.x + (b.x - a.x) * far, hy = a.y + (b.y - a.y) * far, tilt = (b.x >= a.x ? 1 : -1) * 22;
              pop(c, [at(a.x, a.y, 1, 0), { transform: at(a.x, a.y + up * 22, 1.7, -tilt * .6), offset: .22 }, { transform: at(hx, hy, 1.9, tilt), offset: .5 }, { transform: at(hx - (b.x - a.x) * .08, hy - (b.y - a.y) * .08, 1.7, tilt * .4), offset: .62 }, at(a.x, a.y, 1, 0)], 440 * d, 'ease-in-out');
              setTimeout(() => burst(b.x, b.y), 220 * d); lag = 220 * d;
            } else if (e.kind === 'ranged') {
              // 카드에서 나와 움찔하며 쏜다
              pop(c, [at(a.x, a.y, 1, 0), { transform: at(a.x, a.y + up * 20, 1.7, 0), offset: .3 }, { transform: at(a.x, a.y + up * 8, 1.5, -12), offset: .5 }, { transform: at(a.x, a.y + up * 20, 1.6, 0), offset: .7 }, at(a.x, a.y, 1, 0)], 420 * d);
              const sh = document.createElement('i'); sh.className = 'shot ' + side; fx.appendChild(sh);
              sh.animate([{ transform: 'translate(' + a.x + 'px,' + (a.y + up * 20) + 'px)' }, { transform: 'translate(' + b.x + 'px,' + b.y + 'px)' }], { duration: 170 * d, delay: 150 * d, fill: 'backwards', easing: 'ease-in' }).onfinish = () => { sh.remove(); burst(b.x, b.y); };
              lag = 320 * d;
            } else {
              // 한가운데로 뛰어나와 몸을 돌리며 전체를 휩쓴다
              const m = { x: (a.x + bf.clientWidth / 2) / 2, y: a.y + (bf.clientHeight / 2 - a.y) * .75 };
              pop(c, [at(a.x, a.y, 1, 0), { transform: at(m.x, m.y, 2.1, 0), offset: .3 }, { transform: at(m.x, m.y, 2.3, 360), offset: .7 }, at(a.x, a.y, 1, 0)], 560 * d);
              const ring = document.createElement('i'); ring.className = 'ring ' + side; ring.style.left = m.x + 'px'; ring.style.top = m.y + 'px'; fx.appendChild(ring);
              ring.animate([{ transform: 'translate(-50%,-50%) scale(.2)', opacity: .9 }, { transform: 'translate(-50%,-50%) scale(10)', opacity: 0 }], { duration: 460 * d, delay: 170 * d, fill: 'backwards', easing: 'ease-out' }).onfinish = () => ring.remove();
              lag = 300 * d;
            }
          }
        }
        function react(e, c) {
          if (e.t === 'hit') {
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
            if (still) return;
            const a = mid(c), ring = document.createElement('i'); ring.className = 'ring boom'; ring.style.left = a.x + 'px'; ring.style.top = a.y + 'px'; fx.appendChild(ring);
            ring.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(12)', opacity: 0 }], { duration: 480, easing: 'ease-out' }).onfinish = () => ring.remove();
            bf.animate([{ transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }], { duration: 260 });
          } else if (e.t === 'die') { if (!still) { const m = mid(c.querySelector('.ic')), dir = c.parentNode.className.indexOf('ally') >= 0 ? 1 : -1; pop(c, [{ transform: at(m.x, m.y, 1.2, 0), opacity: 1 }, { transform: at(m.x + 14, m.y - 34, 1.7, 120), opacity: 1, offset: .35 }, { transform: at(m.x + 40, m.y + dir * 60, 1.1, 420), opacity: 0 }], 620, 'ease-in'); } c.classList.add('dead'); if (u_boss(s, e.id) && !still) bf.animate([{ transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-3px)' }, { transform: 'none' }], { duration: 380 }); }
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
