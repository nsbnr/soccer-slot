// 効果音と曲（すべて自作。Web Audio で鳴らす）
(function () {
  'use strict';
  let ctx = null, master = null, enabled = true, bgmTimer = null, bgmName = null;

  function unlock() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = enabled ? 0.5 : 0;
      master.connect(ctx.destination);
    }
    if (ctx.state !== 'running') ctx.resume();
  }

  function tone(midi, at, dur, type = 'square', vol = 0.12, slideTo) {
    const t = ctx.currentTime + at;
    const o = ctx.createOscillator(), g = ctx.createGain();
    const hz = m => 440 * Math.pow(2, (m - 69) / 12);
    o.type = type;
    o.frequency.setValueAtTime(hz(midi), t);
    if (slideTo !== undefined) o.frequency.exponentialRampToValueAtTime(hz(slideTo), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  const seq = (notes, step, type, vol) => notes.forEach((n, i) => n && tone(n, i * step, step * 1.4, type, vol));

  const SE = {
    lever: () => tone(48, 0, 0.12, 'sawtooth', 0.15, 72),
    stop: () => tone(40, 0, 0.07, 'square', 0.18, 28),
    bell: () => seq([84, 88, 91, 96], 0.05),
    pay: () => seq([79, 84, 88], 0.06),
    replay: () => seq([72, 79, 72, 79], 0.07, 'triangle', 0.2),
    rare: () => seq([67, 71, 74, 79, 83, 86], 0.06, 'sawtooth', 0.1),
    whistle: () => { [0, 0.2].forEach((a, i) => { tone(98, a, i ? 0.45 : 0.12, 'sine', 0.2); tone(99, a, i ? 0.45 : 0.12, 'sine', 0.15); }); },
    kick: () => tone(36, 0, 0.15, 'sine', 0.5, 20),
    goal: () => { SE.kick(); seq([0, 72, 76, 79, 84, 0, 79, 84], 0.09); },
    lose: () => seq([67, 66, 65, 0, 60], 0.18, 'triangle', 0.2),
    confirm: () => seq([60, 67, 72, 76, 79, 84, 88, 91], 0.06, 'square', 0.12),
    fanfare: () => { seq([72, 72, 72, 76, 0, 74, 76, 79, 79, 79], 0.11); seq([48, 0, 48, 52, 0, 50, 52, 55, 55], 0.11, 'triangle', 0.25); },
  };

  // [主旋律, ベース] の8分音符ループ
  const BGM = {
    reg: { step: 0.16, lead: [72, 76, 79, 76, 81, 79, 76, 0, 74, 77, 81, 77, 79, 77, 74, 0], bass: [48, 0, 55, 0, 53, 0, 55, 0, 50, 0, 57, 0, 55, 0, 43, 0] },
    big: { step: 0.14, lead: [79, 0, 79, 84, 83, 79, 81, 0, 77, 0, 77, 81, 79, 76, 74, 0, 76, 79, 84, 88, 86, 84, 83, 0, 81, 83, 84, 0, 86, 0, 88, 0], bass: [48, 60, 48, 60, 53, 65, 53, 65, 50, 62, 50, 62, 55, 67, 55, 67, 48, 60, 48, 60, 52, 64, 52, 64, 53, 65, 53, 65, 55, 67, 43, 55] },
    at: { step: 0.2, lead: [69, 0, 72, 0, 74, 76, 0, 74, 72, 0, 74, 0, 72, 69, 67, 0], bass: [45, 45, 0, 45, 41, 41, 0, 41, 43, 43, 0, 43, 45, 45, 40, 43] },
  };
  function bgm(name) {
    if (name === bgmName) return;
    bgmName = name;
    clearInterval(bgmTimer);
    const b = BGM[name];
    if (!b || !ctx) { if (!ctx) bgmName = null; return; }
    let i = 0;
    bgmTimer = setInterval(() => {
      if (!enabled || document.hidden) return;
      const l = b.lead[i % b.lead.length], s = b.bass[i % b.bass.length];
      if (l) tone(l, 0, b.step * 0.9, 'square', 0.05);
      if (s) tone(s, 0, b.step * 0.9, 'triangle', 0.12);
      i++;
    }, b.step * 1000);
  }

  window.Sound = {
    unlock, bgm,
    play(name) { if (ctx && enabled && SE[name]) SE[name](); },
    setEnabled(v) { enabled = v; if (master) master.gain.value = v ? 0.5 : 0; },
  };
})();
