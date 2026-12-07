/* 소리: 파일 없이 브라우저에서 바로 합성한다. 첫 클릭 뒤에야 소리가 난다(브라우저 규칙). */
(function () {
  let ctx, master, on = true, lastHit = 0, loop = null, drone = null, mode = 'off';
  try { on = localStorage.getItem('abyss-sound') !== 'off'; } catch (e) {}
  function init() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    try { ctx = new AC(); master = ctx.createGain(); master.gain.value = on ? .5 : 0; master.connect(ctx.destination); } catch (e) { ctx = null; return false; }
    return true;
  }
  function tone(f, dur, o) {
    o = o || {}; const t = ctx.currentTime + (o.delay || 0), osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(o.vol || .25, t + (o.att || .012)); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    osc.connect(g); g.connect(master); osc.start(t); osc.stop(t + dur + .03);
  }
  function noise(dur, o) {
    o = o || {}; const t = ctx.currentTime + (o.delay || 0), n = Math.floor(ctx.sampleRate * dur), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = buf; fl.type = o.type || 'lowpass'; fl.frequency.setValueAtTime(o.f || 900, t);
    if (o.to) fl.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    g.gain.setValueAtTime(o.vol || .2, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    src.connect(fl); fl.connect(g); g.connect(master); src.start(t);
  }
  const seq = (notes, step, o) => notes.forEach((f, i) => tone(f, (o && o.dur) || .22, Object.assign({ delay: i * step }, o)));
  const SOUNDS = {
    tick() { tone(660, .05, { type: 'triangle', vol: .08 }); },
    cast() { tone(700, .16, { to: 240, vol: .16 }); noise(.22, { f: 2400, to: 500, vol: .14, delay: .14 }); },
    sink() { tone(300, .3, { to: 150, vol: .16 }); noise(.25, { f: 700, to: 250, vol: .07 }); },
    bite() { tone(880, .06, { type: 'triangle', vol: .14 }); tone(1040, .07, { type: 'triangle', vol: .14, delay: .09 }); },
    snap() { noise(.09, { type: 'highpass', f: 2500, vol: .35 }); tone(420, .4, { to: 70, type: 'sawtooth', vol: .16, delay: .03 }); },
    reel() { seq([330, 392, 494, 587], .07, { type: 'triangle', vol: .12, dur: .12 }); },
    catch() { noise(.2, { f: 1800, to: 600, vol: .14 }); tone(660, .18, { type: 'triangle', vol: .16, delay: .05 }); },
    big() { seq([784, 988, 1175, 1568], .07, { vol: .16, dur: .3 }); },
    merge() { seq([392, 494, 587, 784, 988], .08, { type: 'triangle', vol: .17, dur: .35 }); },
    hit() { noise(.07, { f: 500, vol: .22 }); tone(150, .08, { to: 70, vol: .16 }); },
    shot() { tone(1300, .11, { to: 500, type: 'square', vol: .05 }); },
    wave() { noise(.45, { type: 'bandpass', f: 300, to: 1800, vol: .16 }); },
    die() { tone(240, .32, { to: 55, type: 'triangle', vol: .16 }); },
    night() { tone(98, 1.3, { to: 62, type: 'sawtooth', vol: .09, att: .3 }); noise(.9, { f: 350, vol: .07 }); },
    boss() { tone(65, 1.8, { type: 'sawtooth', vol: .15, att: .4 }); tone(69, 1.8, { type: 'sawtooth', vol: .1, att: .4 }); noise(1.2, { f: 220, vol: .12 }); },
    win() { seq([523, 659, 784, 1047], .13, { type: 'triangle', vol: .19, dur: .45 }); },
    lose() { seq([392, 330, 262, 196], .17, { type: 'triangle', vol: .17, dur: .5 }); },
    open() { seq([587, 880], .08, { vol: .11, dur: .25 }); },
    pick() { seq([659, 988], .06, { type: 'triangle', vol: .14, dur: .2 }); },
    event() { seq([294, 349, 440], .15, { vol: .12, dur: .6 }); },
    heal() { seq([523, 784], .07, { vol: .09, dur: .22 }); },
    boom() { noise(.4, { f: 900, to: 120, vol: .35 }); tone(110, .35, { to: 40, type: 'sawtooth', vol: .2 }); },
    coin() { seq([1175, 1568], .07, { type: 'square', vol: .06, dur: .16 }); }
  };
  function play(name) {
    if (!on || !init()) return;
    if (ctx.state === 'suspended') ctx.resume();
    if (name === 'hit') { const now = performance.now(); if (now - lastHit < 55) return; lastHit = now; }
    try { SOUNDS[name] && SOUNDS[name](); } catch (e) {}
  }
  // 배경음: 낮은 지속음 위에 음이 드문드문 떨어진다. 낮과 밤의 음계가 다르다
  const SCALES = { day: { root: 110, notes: [220, 247, 294, 330, 392, 440] }, night: { root: 82.4, notes: [165, 196, 220, 247, 294, 330] } };
  function music(m) {
    mode = m; if (!on || !init()) return;
    if (ctx.state === 'suspended') ctx.resume();
    if (m === 'off') { if (drone) drone.g.gain.setTargetAtTime(.0001, ctx.currentTime, .4); clearInterval(loop); loop = null; return; }
    const sc = SCALES[m];
    if (!drone) {
      const g = ctx.createGain(), fl = ctx.createBiquadFilter(), a = ctx.createOscillator(), b = ctx.createOscillator();
      fl.type = 'lowpass'; fl.frequency.value = 320; a.type = 'sawtooth'; b.type = 'sine'; g.gain.value = .0001;
      a.connect(fl); b.connect(fl); fl.connect(g); g.connect(master); a.start(); b.start(); drone = { g, a, b };
    }
    drone.a.frequency.setTargetAtTime(sc.root, ctx.currentTime, .8); drone.b.frequency.setTargetAtTime(sc.root * 1.498, ctx.currentTime, .8);
    drone.g.gain.setTargetAtTime(m === 'night' ? .075 : .05, ctx.currentTime, 1.2);
    clearInterval(loop);
    loop = setInterval(() => { if (!on || document.hidden) return; const s = SCALES[mode]; if (!s || Math.random() < .3) return;
      tone(s.notes[Math.floor(Math.random() * s.notes.length)], 2.2, { vol: .05, att: .05 }); }, 1500);
  }
  function toggle() {
    on = !on; try { localStorage.setItem('abyss-sound', on ? 'on' : 'off'); } catch (e) {}
    if (on) { init(); if (master) master.gain.value = .5; music(mode === 'off' ? 'day' : mode); } else if (master) master.gain.value = 0;
    return on;
  }
  window.Sfx = { play, music, toggle, isOn: () => on };
})();
