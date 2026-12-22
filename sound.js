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
  // 打撃音（ボタンやリールの「カチッ」「タンッ」）。短いノイズをフィルタに通す
  let noiseBuf = null;
  function noise(at, dur, freq, vol, type = 'bandpass') {
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.3, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t = ctx.currentTime + at;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(master);
    s.start(t);
    s.stop(t + dur + 0.02);
  }
  // メダルが払い出されるような金属音を枚数ぶん鳴らす
  function coins(n, at = 0) {
    for (let i = 0; i < n; i++) {
      const t = at + i * 0.065;
      tone(100, t, 0.07, 'square', 0.05); tone(107, t + 0.012, 0.09, 'sine', 0.1);
      noise(t, 0.03, 7000, 0.12, 'highpass');
    }
  }
  const seq = (notes, step, type, vol) => notes.forEach((n, i) => n && tone(n, i * step, step * 1.4, type, vol));

  // レバーの曲（C → Am → F → G）
  const BARS = [
    { lead: [72, 76, 79, 84], chord: [60, 64, 67], bass: 48 },
    { lead: [81, 76, 72, 76], chord: [57, 60, 64], bass: 45 },
    { lead: [77, 81, 84, 81], chord: [57, 60, 65], bass: 53 },
    { lead: [79, 83, 86, 83], chord: [59, 62, 67], bass: 55 },
  ];
  let barNo = -1;

  const SE = {
    // レバー: 手応えの「ガコッ」に続けて、1小節ぶんの短い曲。回すたびに次の小節へ進み、続けて打つと1曲になる
    lever: () => {
      noise(0, 0.06, 900, 0.4); tone(43, 0, 0.09, 'sine', 0.35, 31);
      const bar = BARS[barNo = (barNo + 1) % BARS.length];
      bar.lead.forEach((n, i) => tone(n, 0.05 + i * 0.11, 0.17, 'square', 0.07));
      bar.chord.forEach(n => tone(n, 0.05, 0.5, 'triangle', 0.07));
      tone(bar.bass, 0.05, 0.2, 'triangle', 0.22); tone(bar.bass + 7, 0.27, 0.22, 'triangle', 0.18);
    },
    // 停止ボタン: 「タンッ」
    stop: () => { noise(0, 0.045, 2200, 0.55); tone(62, 0, 0.06, 'square', 0.14, 38); tone(91, 0, 0.035, 'sine', 0.12); },
    // 揃った: 上昇フレーズのあとに払い出し音
    bell: n => { seq([84, 88, 91, 96], 0.055, 'square', 0.1); coins(Math.min(n || 9, 15), 0.26); },
    pay: n => { seq([79, 84, 91], 0.06, 'square', 0.1); coins(Math.min(n || 2, 15), 0.2); },
    replay: () => { seq([79, 84, 79, 84, 88], 0.065, 'square', 0.09); seq([67, 72, 67, 72, 76], 0.065, 'triangle', 0.18); },
    // 揃わなかった: いまの小節の和音に合わせて、ゆるく下がる短いフレーズ
    miss: () => {
      const bar = BARS[Math.max(0, barNo)];
      [2, 1, 0].forEach((k, i) => tone(bar.chord[k] + 12, i * 0.14, i === 2 ? 0.45 : 0.2, 'square', 0.07));
      bar.chord.forEach(n => tone(n, 0.28, 0.45, 'triangle', 0.08));
      tone(bar.bass, 0, 0.26, 'triangle', 0.2); tone(bar.bass - 5, 0.28, 0.45, 'triangle', 0.2);
    },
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
    play(name, arg) { if (ctx && enabled && SE[name]) SE[name](arg); },
    setEnabled(v) { enabled = v; if (master) master.gain.value = v ? 0.5 : 0; },
  };
})();
