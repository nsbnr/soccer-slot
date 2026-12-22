// 通常時の練習シーン（夕方のグラウンド）。液晶 360×220 の座標で描く。
// 関節のある選手と、5種類の練習（リフティング・パス・シュート・ダッシュ・コーンドリブル）。
(function () {
  'use strict';
  const W = 360, H = 220, HORIZON = 112;
  const DRILL_SECONDS = 7;
  const DRILLS = ['リフティング', 'パス練習', 'シュート練習', 'ダッシュ', 'コーンドリブル'];
  const PI = Math.PI;

  const clamp = x => Math.max(0, Math.min(1, x));
  const lerp = (a, b, t) => a + (b - a) * clamp(t);
  const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
  const rnd = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  // 選手の見た目。青山西は赤、色違いのユニフォームは相手や別チーム用
  const LOOKS = [
    { skin: '#f2c29b', hair: '#2a1b14', style: 0 },
    { skin: '#eab88f', hair: '#3a2a1d', style: 1 },
    { skin: '#f4cba8', hair: '#1c1c1f', style: 2 },
    { skin: '#e9b48a', hair: '#5a3b24', style: 3 },
    { skin: '#f0bd94', hair: '#241812', style: 1 },
    { skin: '#f6d0ae', hair: '#6b4a2e', style: 0 },
  ];
  const COACH = { skin: '#e8b48c', hair: '#555a66', style: 0, shirt: '#2e3a52', shorts: '#222a3a', socks: '#222a3a', shoe: '#111' };
  const HOME = { shirt: '#ff5a36', shorts: '#f4f4f4', socks: '#ff5a36', shoe: '#1b1b1f' };

  /* ---- 部品 ---- */
  function circle(g, x, y, r, c) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  function limb(g, x, y, ang, len, w, c) {
    const ex = x + Math.sin(ang) * len, ey = y + Math.cos(ang) * len;
    g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y); g.lineTo(ex, ey); g.stroke();
    return [ex, ey];
  }

  // pose: th/kn = 足（太もも角度・膝の曲がり）、ar/el = 腕、lean 前傾、crouch 腰の沈み
  // 角度は真下が0、前に振るほど正
  function person(g, o) {
    const p = Object.assign({ th1: 0, kn1: 0, th2: 0, kn2: 0, ar1: -.1, el1: .3, ar2: .1, el2: .3, lean: 0, crouch: 0, bob: 0 }, o.pose);
    const look = o.look, kit = o.kit || HOME, s = o.s || 1;
    g.save(); g.translate(o.x, o.y); g.scale(s * (o.dir || 1), s);
    // 影
    g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(2, 1, 12, 3, 0, 0, 7); g.fill();
    const hipY = -18 + p.crouch + p.bob;
    const sh = [Math.sin(p.lean) * 13, hipY - Math.cos(p.lean) * 13];
    const leg = (th, kn, far) => {
      const k = limb(g, 0, hipY, th, 9, 4.6, far ? '#c99d78' : look.skin);
      const a = limb(g, k[0], k[1], th - kn, 9, 4.2, far ? '#c99d78' : look.skin);
      // 靴下
      const s0 = [k[0] + (a[0] - k[0]) * .45, k[1] + (a[1] - k[1]) * .45];
      g.strokeStyle = kit.socks; g.lineWidth = 4.4; g.beginPath(); g.moveTo(s0[0], s0[1]); g.lineTo(a[0], a[1]); g.stroke();
      // 靴（足先は進行方向へ）
      g.fillStyle = kit.shoe; g.beginPath(); g.ellipse(a[0] + 2.2, a[1] + .5, 4.2, 2.3, (th - kn) * -.3, 0, 7); g.fill();
    };
    const arm = (ang, el, far) => {
      const e = limb(g, sh[0], sh[1] + 1.5, ang, 6.5, 3.6, far ? '#d9482b' : kit.shirt);
      const h = limb(g, e[0], e[1], ang + el, 6.2, 3, far ? '#c99d78' : look.skin);
      circle(g, h[0], h[1], 1.8, far ? '#c99d78' : look.skin);
    };
    arm(p.ar1, p.el1, true);
    leg(p.th1, p.kn1, true);
    // 胴体とパンツ
    g.strokeStyle = kit.shirt; g.lineWidth = 9; g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, hipY - 1); g.lineTo(sh[0], sh[1]); g.stroke();
    g.fillStyle = kit.shorts; g.beginPath(); g.roundRect(-5, hipY - 2, 10, 7, 2); g.fill();
    leg(p.th2, p.kn2, false);
    // 頭
    const hx = sh[0] + Math.sin(p.lean) * 7, hy = sh[1] - Math.cos(p.lean) * 7.5 + (p.headDip || 0);
    circle(g, hx, hy, 7.2, look.skin);
    g.fillStyle = look.hair;
    g.beginPath(); g.arc(hx - .4, hy - .6, 7.6, PI * 1.02, PI * 2.08); g.fill();
    if (look.style === 1) for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(hx - 5 + i * 4, hy - 5.5); g.lineTo(hx - 3 + i * 4, hy - 11); g.lineTo(hx - 1 + i * 4, hy - 5.5); g.fill(); }
    if (look.style === 3) { g.beginPath(); g.ellipse(hx - 5.6, hy + 1.5, 3.2, 5, 0, 0, 7); g.fill(); }
    if (look.style === 2) { g.globalAlpha = .55; circle(g, hx, hy - .5, 7.2, look.hair); g.globalAlpha = 1; }
    circle(g, hx + 3.6, hy + .2, 1.1, '#1b1410');
    g.strokeStyle = '#8a4a3a'; g.lineWidth = .9; g.beginPath(); g.moveTo(hx + 3.2, hy + 3.6); g.lineTo(hx + 5.2, hy + 3.4); g.stroke();
    arm(p.ar2, p.el2, false);
    g.restore();
  }

  function ball(g, x, y, r, rot, shadowY) {
    if (shadowY !== undefined) {
      const h = Math.max(0, shadowY - y);
      g.fillStyle = `rgba(0,0,0,${.28 - Math.min(.18, h / 260)})`;
      g.beginPath(); g.ellipse(x, shadowY + 1, r * (1.1 - Math.min(.4, h / 120)), r * .35, 0, 0, 7); g.fill();
    }
    g.save(); g.translate(x, y); g.rotate(rot || 0);
    circle(g, 0, 0, r, '#fdfdfd');
    g.fillStyle = '#25252b';
    g.beginPath(); for (let i = 0; i < 5; i++) { const a = i * PI * 2 / 5; g.lineTo(Math.cos(a) * r * .38, Math.sin(a) * r * .38); } g.fill();
    for (let i = 0; i < 5; i++) { const a = i * PI * 2 / 5 + PI / 5; circle(g, Math.cos(a) * r * .88, Math.sin(a) * r * .88, r * .26, '#25252b'); }
    g.restore();
  }

  function cone(g, x, y, s = 1) {
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(x, y + 1, 7 * s, 2.2 * s, 0, 0, 7); g.fill();
    g.fillStyle = '#ff9a1f'; g.beginPath(); g.moveTo(x - 5 * s, y); g.lineTo(x, y - 12 * s); g.lineTo(x + 5 * s, y); g.fill();
    g.fillStyle = '#fff'; g.fillRect(x - 3 * s, y - 6 * s, 6 * s, 2 * s);
  }

  /* ---- 動き ---- */
  function runPose(ph, speed = 1) {
    const th = Math.sin(ph) * .95;
    return {
      th1: th, kn1: Math.max(0, Math.cos(ph)) * 1.1, th2: -th, kn2: Math.max(0, -Math.cos(ph)) * 1.1,
      ar1: -th * .9, el1: 1.0, ar2: th * .9, el2: 1.0, lean: .16 * speed, bob: -Math.abs(Math.cos(ph)) * 1.6,
    };
  }
  // k: 0→1 で 振りかぶり → インパクト → 振り抜き。near 足で蹴る
  function kickPose(k, base = {}) {
    const wind = ease(k / .45), swing = ease((k - .45) / .25), follow = ease((k - .7) / .3);
    const th = lerp(lerp(0, -.95, wind), 1.15, swing) - follow * .15;
    const kn = lerp(lerp(0, 1.5, wind), .25, swing);
    return Object.assign({ th2: th, kn2: kn, th1: .1, kn1: .15, ar1: lerp(.5, .9, swing), el1: .5, ar2: -.7 * wind, el2: .6, lean: -.06 + swing * .12, crouch: wind * 1.5 }, base);
  }
  const stand = (i = 0, t = 0) => ({ ar1: -.12, el1: .3, ar2: .12, el2: .3, bob: Math.sin(t * 2 + i) * .5 });

  /* ---- 背景 ---- */
  function background(g, t) {
    const sky = g.createLinearGradient(0, 0, 0, HORIZON);
    sky.addColorStop(0, '#2a2d70'); sky.addColorStop(.55, '#c1567c'); sky.addColorStop(1, '#ffb066');
    g.fillStyle = sky; g.fillRect(0, 0, W, HORIZON + 2);
    // 夕日
    const glow = g.createRadialGradient(286, 92, 4, 286, 92, 70);
    glow.addColorStop(0, 'rgba(255,236,170,.95)'); glow.addColorStop(.25, 'rgba(255,200,120,.55)'); glow.addColorStop(1, 'rgba(255,170,100,0)');
    g.fillStyle = glow; g.fillRect(200, 20, 160, 100);
    circle(g, 286, 92, 15, '#fff3c4');
    // 雲
    [[0, 26, 1], [1, 52, .7], [2, 16, .85]].forEach(([i, y, sc]) => {
      const x = ((t * (4 + i * 2.5) + i * 130) % 440) - 40;
      g.fillStyle = `rgba(255,200,190,${.35 + i * .07})`;
      [[0, 0, 15], [14, -4, 12], [28, 1, 13], [-12, 3, 10]].forEach(([dx, dy, r]) => { g.beginPath(); g.ellipse(x + dx * sc, y + dy * sc, r * sc, r * .5 * sc, 0, 0, 7); g.fill(); });
    });
    // 鳥
    for (let i = 0; i < 3; i++) {
      const x = ((t * 24 + i * 70) % 420) - 30, y = 36 + i * 14 + Math.sin(t * 1.3 + i) * 5, f = Math.sin(t * 9 + i * 2) * 3;
      g.strokeStyle = '#3a2a52'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x - 5, y - f); g.quadraticCurveTo(x - 2, y - 2, x, y); g.quadraticCurveTo(x + 2, y - 2, x + 5, y - f); g.stroke();
    }
    // 遠くの木と校舎
    g.fillStyle = '#2b2150';
    [[10, 22], [44, 30], [330, 26], [352, 18]].forEach(([x, r]) => { g.beginPath(); g.ellipse(x, HORIZON - r * .6, r * .8, r, 0, 0, 7); g.fill(); g.fillRect(x - 1.5, HORIZON - 6, 3, 8); });
    g.fillStyle = '#33265c'; g.fillRect(70, 62, 190, 50); g.fillRect(132, 40, 52, 30);
    g.fillStyle = '#403069'; g.fillRect(70, 62, 190, 4);
    g.beginPath(); g.moveTo(128, 40); g.lineTo(158, 26); g.lineTo(188, 40); g.fill();
    for (let i = 0; i < 10; i++) for (let j = 0; j < 2; j++) {
      const on = rnd(i * 7 + j * 3 + Math.floor(t / 3)) > .22;
      g.fillStyle = on ? '#ffd98a' : '#4a3a78'; g.fillRect(78 + i * 18, 70 + j * 18, 10, 11);
    }
    circle(g, 158, 52, 8, '#f5f0e0'); g.strokeStyle = '#33265c'; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(158, 52); g.lineTo(158, 46); g.moveTo(158, 52); g.lineTo(162, 54); g.stroke();
    // フェンス
    g.fillStyle = '#241c44'; g.fillRect(0, HORIZON - 8, W, 2);
    g.strokeStyle = 'rgba(36,28,68,.9)'; g.lineWidth = 1;
    for (let x = 0; x < W; x += 7) { g.beginPath(); g.moveTo(x, HORIZON - 8); g.lineTo(x, HORIZON + 1); g.stroke(); }
    // グラウンド
    const gr = g.createLinearGradient(0, HORIZON, 0, H);
    gr.addColorStop(0, '#3f7a3a'); gr.addColorStop(1, '#2a5a2d');
    g.fillStyle = gr; g.fillRect(0, HORIZON, W, H - HORIZON);
    for (let i = 0; i < 14; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.04)'; g.fillRect(i * 28 - 8, HORIZON, 28, H - HORIZON); }
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(0, 138); g.lineTo(W, 138); g.stroke();
    g.beginPath(); g.moveTo(0, 215); g.lineTo(W, 213); g.stroke();
    // 夕日の照り返し
    const wash = g.createLinearGradient(W, 0, 0, 0);
    wash.addColorStop(0, 'rgba(255,170,90,.2)'); wash.addColorStop(.6, 'rgba(255,170,90,0)');
    g.fillStyle = wash; g.fillRect(0, HORIZON, W, H - HORIZON);
  }

  // 画面の端の備品: ボールかごとベンチ
  function props(g, t, basket) {
    g.fillStyle = '#6b4a2e'; g.fillRect(8, 128, 40, 4);
    g.fillRect(10, 132, 3, 8); g.fillRect(43, 132, 3, 8);
    [[16, 123, '#4aa3ff'], [24, 123, '#ffd84d'], [32, 123, '#fff']].forEach(([x, y, c]) => { circle(g, x, y + 2, 3.2, c); g.fillStyle = '#222'; g.fillRect(x - 1, y + 4, 2, 4); });
    if (!basket) return;
    // ボールかご
    g.fillStyle = '#3d6bb5'; g.beginPath(); g.moveTo(318, 130); g.lineTo(350, 130); g.lineTo(346, 148); g.lineTo(322, 148); g.fill();
    [[324, 128], [334, 126], [344, 128], [329, 122], [339, 122]].forEach(([x, y]) => ball(g, x, y, 5, x));
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1;
    for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(322 + i * 8, 130); g.lineTo(324 + i * 7, 148); g.stroke(); }
  }

  function coach(g, t, x, y, pose = {}) {
    person(g, { x, y, s: 1.05, dir: -1, look: COACH, kit: COACH, pose: Object.assign(stand(0, t), pose) });
    // 手に持つボード
    g.fillStyle = '#e8e8ee'; g.fillRect(x - 11, y - 31, 7, 9);
  }

  /* ---- 練習メニュー ---- */
  const drills = [
    // 0 リフティング
    function lifting(g, t, tt) {
      const x = 170, foot = 190, per = .72;
      const k = tt / per, n = Math.floor(k), u = k - n;
      const right = n % 2 === 0;
      const lift = Math.sin(clamp(u < .2 ? u / .2 : 1 - (u - .2) / .8) * PI / 2);
      const pose = Object.assign(stand(0, t), { ar1: .6, el1: .4, ar2: -.5, el2: .5, lean: -.04 });
      const legPose = { th: 1.1 * lift, kn: 1.2 * lift };
      if (right) { pose.th2 = legPose.th; pose.kn2 = legPose.kn; } else { pose.th1 = legPose.th; pose.kn1 = legPose.kn; }
      person(g, { x, y: foot, s: 1.55, look: LOOKS[0], pose });
      const h = 4 * u * (1 - u) * 44;
      ball(g, x + 17 + Math.sin(n * 2.3) * 2, foot - 24 - h * 1.15, 6.5, t * 7, foot + 1);
      const cnt = n % 40 + 1;
      g.font = '900 15px -apple-system, sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round';
      g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.6)'; g.strokeText(`${cnt}回`, x, foot - 100); g.fillStyle = '#ffd84d'; g.fillText(`${cnt}回`, x, foot - 100);
      // 離れて見ている仲間
      person(g, { x: 70, y: 150, s: .95, dir: 1, look: LOOKS[3], pose: Object.assign(stand(1, t), { crouch: 5, lean: .5, ar1: .1, ar2: .35, el1: .2, el2: .4 }) });
      person(g, { x: 300, y: 158, s: 1, dir: -1, look: LOOKS[4], pose: Object.assign(stand(2, t), { ar2: .9 + Math.sin(t * 3) * .1, el2: 0, ar1: .3, el1: .6 }) });
      coach(g, t, 244, 148);
    },

    // 1 パス練習
    function passing(g, t, tt) {
      const ax = 78, bx = 282, y = 192, per = 1.7;
      cone(g, 180, 150, .8); cone(g, 150, 186, .9); cone(g, 210, 186, .9);
      const k = tt / per, n = Math.floor(k), u = k - n;
      const fromA = n % 2 === 0;
      const kick = clamp(u / .22), recv = clamp((u - .62) / .38);
      const sx = fromA ? ax : bx, ex = fromA ? bx : ax;
      const roll = ease((u - .08) / .62);
      const poseFor = (isKicker, isReceiver) => {
        if (isKicker) return kickPose(kick, { ar1: .5 });
        if (isReceiver) return Object.assign(stand(0, t), { th2: .55 * Math.sin(recv * PI), kn2: .2, lean: .06, ar1: .7, ar2: -.5, el1: .3, el2: .3 });
        return stand(1, t);
      };
      person(g, { x: ax, y, s: 1.3, dir: 1, look: LOOKS[1], pose: poseFor(fromA && u < .3, !fromA && u > .55) });
      person(g, { x: bx, y, s: 1.3, dir: -1, look: LOOKS[2], pose: poseFor(!fromA && u < .3, fromA && u > .55) });
      const bxp = lerp(sx + (fromA ? 14 : -14), ex + (fromA ? -14 : 14), roll);
      const hop = Math.abs(Math.sin(roll * PI * 3)) * 5 * (1 - roll * .7);
      ball(g, bxp, y - 5 - hop, 5.6, roll * 18 * (fromA ? 1 : -1), y);
      // 後ろでも2人がパス（小さめ）
      const u2 = (t * .55) % 1, from2 = Math.floor(t * .55) % 2 === 0;
      person(g, { x: 110, y: 138, s: .72, dir: 1, look: LOOKS[4], pose: from2 && u2 < .2 ? kickPose(u2 / .2) : stand(2, t) });
      person(g, { x: 250, y: 138, s: .72, dir: -1, look: LOOKS[5], pose: stand(3, t) });
      ball(g, lerp(120, 240, from2 ? u2 : 1 - u2), 136, 3.6, t * 9, 138);
      coach(g, t, 296, 166, { ar2: .8 + Math.sin(t * 2) * .15, el2: -.2 });
    },

    // 2 シュート練習
    function shooting(g, t, tt) {
      const groundY = 190;
      // ゴール（横から）
      g.strokeStyle = '#f2f2f6'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(300, 150); g.lineTo(300, 118); g.lineTo(344, 118); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1;
      const shake = tt > 3.45 && tt < 4.5 ? Math.sin(tt * 40) * 2 * (1 - (tt - 3.45) / 1.05) : 0;
      for (let i = 0; i <= 6; i++) { g.beginPath(); g.moveTo(300, 118 + i * 5.3); g.lineTo(344 + shake, 118 + i * 5.3 + 2); g.stroke(); }
      for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(300 + i * 5.5, 118); g.lineTo(300 + i * 5.5 + shake, 150); g.stroke(); }
      // 動きの時刻
      const run = clamp(tt / 2.3), kk = clamp((tt - 2.3) / .5), fly = clamp((tt - 2.7) / .85);
      const sx = lerp(40, 188, ease(run) * .6 + run * .4);
      const phase = tt * 11;
      const shootY = groundY;
      let pose;
      if (tt < 2.3) pose = runPose(phase, 1);
      else if (tt < 3.1) pose = kickPose(kk);
      else if (tt < 5.2) pose = Object.assign(stand(0, t), { ar1: -.9 - Math.sin(tt * 6) * .1, ar2: .9, el1: -.2, el2: -.3, lean: -.1 });
      else pose = runPose(phase * .5, .3);
      person(g, { x: sx, y: shootY, s: 1.35, look: LOOKS[0], pose });
      // ボール
      if (tt < 2.3) ball(g, sx + 20 + Math.abs(Math.sin(phase)) * 4, shootY - 4 - Math.abs(Math.sin(phase * .5)) * 6, 6, sx * .3, shootY);
      else if (tt < 2.7) ball(g, sx + 18, shootY - 4, 6, 0, shootY);
      else if (tt < 3.55) { const bx = lerp(sx + 18, 322, fly), by = lerp(shootY - 4, 130, fly) - Math.sin(fly * PI) * 20; ball(g, bx, by, 6, tt * 22, shootY); }
      else if (tt < 5.5) { const rb = clamp((tt - 3.55) / 1.4); ball(g, lerp(326, 316, rb), lerp(134, 150 - 3, Math.min(1, rb * 2)), 6, tt * 6, 152); }
      else ball(g, sx + 18, shootY - 4, 6, 0, shootY);
      // キーパー
      const dive = ease((tt - 2.85) / .55);
      const gk = Object.assign({}, LOOKS[3], { hair: '#241812' });
      const gkKit = { shirt: '#f4c20d', shorts: '#222', socks: '#f4c20d', shoe: '#222' };
      person(g, { x: 314 - dive * 6, y: 156 - dive * 3, s: 1.15, dir: -1, look: gk, kit: gkKit, pose: tt < 2.85 ? Object.assign(stand(0, t), { crouch: 4, ar1: .6, ar2: .6, el1: .5, el2: .5, lean: .15 }) : Object.assign(stand(0, t), { ar1: 1.6, ar2: 1.7, el1: .1, el2: .1, lean: .5 + dive * .7, th1: -.5, th2: .4 }) });
      if (tt > 3.5 && tt < 4.7) { g.font = '900 17px -apple-system, sans-serif'; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.6)'; g.strokeText('ナイスシュート！', 200, 80); g.fillStyle = '#ffd84d'; g.fillText('ナイスシュート！', 200, 80); }
      // 並んで待つ選手
      [0, 1, 2].forEach(i => person(g, { x: 28 + i * 22, y: 150 + i * 2, s: .95, look: LOOKS[(i + 3) % 6], pose: Object.assign(stand(i, t), { ar1: .15, ar2: -.1 }) }));
    },

    // 3 ダッシュ
    function dash(g, t, tt) {
      const whistle = tt < .5;
      const rows = [[0, 150, 1.15, 62], [1, 163, 1.2, 70], [2, 176, 1.3, 78], [3, 189, 1.35, 66], [4, 202, 1.4, 74]];
      const start = 0.55;
      rows.forEach(([i, y, s, v]) => {
        const lt = Math.max(0, tt - start - i * .06);
        const x = -30 + lt * v * (1 + Math.min(1, lt / 1.2) * .5) * 1.1;
        const ph = lt * (13 + i * .6);
        const pose = lt > 0 ? runPose(ph, 1.1) : Object.assign(stand(i, t), { crouch: 6, lean: .55, th1: .5, th2: -.45, kn1: .6, kn2: .9, ar1: .9, ar2: -.8, el1: .2, el2: .3 });
        const px = lt > 0 ? x : 36 + i * 3;
        // 土ぼこり
        if (lt > 0) for (let k = 0; k < 5; k++) {
          const age = (lt * 6 + k * .22) % 1;
          g.fillStyle = `rgba(214,186,140,${.4 * (1 - age)})`;
          g.beginPath(); g.ellipse(px - 12 - k * 4 - age * 8, y - 3 - age * 6, 3 + age * 5, 2 + age * 3, 0, 0, 7); g.fill();
        }
        person(g, { x: px, y, s: s * .95, look: LOOKS[i], pose });
        // 汗
        if (lt > 1.2) { const a = (lt * 3 + i) % 1; circle(g, px - 8 - a * 10, y - 44 * s * .95 + a * 10, 1.4 * (1 - a), 'rgba(160,220,255,.9)'); }
      });
      coach(g, t, 296, 140, whistle ? { ar2: 1.8, el2: 0 } : { ar2: .2 });
      if (whistle) {
        g.font = '900 20px -apple-system, sans-serif'; g.textAlign = 'center'; g.lineWidth = 5; g.strokeStyle = 'rgba(0,0,0,.65)';
        g.strokeText('ピッ！', 300, 96); g.fillStyle = '#fff'; g.fillText('ピッ！', 300, 96);
      }
    },

    // 4 コーンドリブル
    function cones(g, t, tt) {
      const y0 = 188, xs = [70, 112, 154, 196, 238, 280];
      xs.forEach((x, i) => cone(g, x, y0 + (i % 2 ? 0 : 0) - 0, 1));
      const run = clamp((tt - .4) / 5.2);
      const x = lerp(20, 330, run);
      const weave = Math.sin(((x - 70) / 42) * PI);        // コーンの間を縫う
      const y = y0 + 8 + weave * 9;
      const dirTilt = Math.cos(((x - 70) / 42) * PI) * (Math.PI / 42) * 8;
      const ph = tt * 12;
      const pose = runPose(ph, .7); pose.lean += dirTilt * .02;
      const moving = tt > .4 && tt < 5.6;
      const idle = Object.assign(stand(0, t), { lean: .1 });
      person(g, { x, y, s: 1.4, look: LOOKS[0], pose: moving ? pose : idle });
      ball(g, x + 19 + Math.sin(ph * 2) * 3, y - 4, 6, ph * 1.2, y);
      // 待つ選手
      [[44, 150, 5], [76, 150, 2]].forEach(([px, py, li]) => person(g, { x: px, y: py, s: .9, look: LOOKS[li], pose: Object.assign(stand(li, t), { crouch: 3, ar1: .1 }) }));
      coach(g, t, 296, 152, { ar2: 1.2, el2: -.3 });
      if (tt > 5.7) { g.font = '900 17px -apple-system, sans-serif'; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.6)'; g.strokeText('もう一本！', 180, 76); g.fillStyle = '#fff'; g.fillText('もう一本！', 180, 76); }
    },
  ];

  function draw(g, t, start) {
    const idx = start % drills.length;   // レバーを回すまで同じ練習を繰り返す
    const tt = t % DRILL_SECONDS;
    background(g, t);
    props(g, t, idx !== 2); // シュート練習ではゴールがあるのでかごは出さない
    drills[idx](g, t, tt);
    g.textBaseline = 'alphabetic';
  }

  window.Practice = { draw, DRILLS: DRILLS.length };
})();
