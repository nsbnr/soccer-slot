// 液晶演出（絵はすべて Canvas で自作）
(function () {
  'use strict';
  const W = 360, H = 220;
  const cv = document.getElementById('lcd');
  const g = cv.getContext('2d');
  const US = '#ff5a36', THEM = '#3a7bff';

  let hud = { mode: 'normal' };       // 常に表示する情報
  let scene = { name: 'idle', t0: 0, p: {} };

  const clamp = x => Math.max(0, Math.min(1, x));
  const lerp = (a, b, t) => a + (b - a) * clamp(t);

  function text(str, x, y, size, color = '#fff', align = 'center') {
    g.font = `900 ${size}px -apple-system, "Hiragino Sans", sans-serif`;
    g.textAlign = align; g.textBaseline = 'middle';
    g.lineJoin = 'round'; g.lineWidth = Math.max(3, size / 6); g.strokeStyle = 'rgba(0,0,0,.75)';
    g.strokeText(str, x, y);
    g.fillStyle = color; g.fillText(str, x, y);
  }
  function circle(x, y, r, color) { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }

  function ball(x, y, r = 6, spin = 0) {
    circle(x, y, r, '#fff');
    circle(x + Math.cos(spin) * r * .35, y + Math.sin(spin) * r * .35, r * .38, '#222');
  }
  // 選手。run: 走りの位相、pose: 'run' | 'stand' | 'cheer' | 'down' | 'kick'
  function player(x, y, color, run = 0, pose = 'run', s = 1, dir = 1) {
    g.save(); g.translate(x, y); g.scale(s * dir, s);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(0, 1, 11, 3, 0, 0, 7); g.fill();
    if (pose === 'down') { g.translate(0, 6); }
    const swing = pose === 'run' ? Math.sin(run) * 7 : 0;
    g.lineCap = 'round'; g.strokeStyle = '#f2c29b'; g.lineWidth = 4;
    const line = (a, b, c, d) => { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); };
    if (pose === 'down') { line(-3, -8, -10, -2); line(3, -8, 10, -2); }
    else if (pose === 'kick') { line(-2, -11, -6, -1); line(2, -11, 13, -8); }
    else { line(-3, -11, -3 - swing, -1); line(3, -11, 3 + swing, -1); }
    g.strokeStyle = color; g.lineWidth = 4;
    if (pose === 'cheer') { line(-5, -23, -12, -36); line(5, -23, 12, -36); }
    else if (pose === 'down') { line(-5, -18, -9, -8); line(5, -18, 9, -8); }
    else { line(-5, -22, -10 + swing, -15); line(5, -22, 10 - swing, -15); }
    const dy = pose === 'down' ? 5 : 0;
    g.fillStyle = color; g.fillRect(-7, -26 + dy, 14, 14);
    g.fillStyle = '#fff'; g.fillRect(-7, -14 + dy, 14, 4);
    circle(0, -33 + dy * 1.6, 8, '#f2c29b');
    g.fillStyle = '#35231a'; g.beginPath(); g.arc(0, -35 + dy * 1.6, 8.5, Math.PI, 0); g.fill();
    g.restore();
  }

  function sky(top, bottom) {
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, top); gr.addColorStop(1, bottom);
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }
  function pitch(y = 92) {
    for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#1f8a45' : '#249b4f'; g.fillRect(i * 40, y, 40, H - y); }
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2;
    g.strokeRect(10, y + 8, W - 20, H - y - 16);
    g.beginPath(); g.moveTo(W / 2, y + 8); g.lineTo(W / 2, H - 8); g.stroke();
    g.beginPath(); g.ellipse(W / 2, (y + H) / 2, 34, 22, 0, 0, 7); g.stroke();
  }
  function goalPost(x, y, dir, shake = 0) {
    g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 1;
    for (let i = 0; i <= 5; i++) {
      g.beginPath(); g.moveTo(x, y + i * 14); g.lineTo(x + dir * (26 + shake), y + i * 14); g.stroke();
      g.beginPath(); g.moveTo(x + dir * i * 5.2, y); g.lineTo(x + dir * i * 5.2, y + 70); g.stroke();
    }
    g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(dir > 0 ? x : x - 26, y, 26, 70);
  }
  function stadium(t, night, excite = 0) {
    sky(night ? '#070b22' : '#4a86d8', night ? '#1b2458' : '#b7dcff');
    g.fillStyle = night ? '#232c55' : '#6d7896'; g.fillRect(0, 34, W, 58);
    const colors = ['#ff5a36', '#ffd84d', '#fff', '#3a7bff', '#8ee07a'];
    for (let r = 0; r < 4; r++) for (let i = 0; i < 40; i++) {
      const hop = Math.max(0, Math.sin(t * (4 + excite * 8) + i * 1.7 + r)) * (1.5 + excite * 4);
      circle(i * 9 + (r % 2) * 4 + 3, 44 + r * 13 - hop, 3, colors[(i * 7 + r * 3) % 5]);
    }
    if (night) [30, W - 30].forEach(x => { circle(x, 18, 16, 'rgba(255,250,200,.18)'); circle(x, 18, 7, '#fffbe0'); g.fillStyle = '#556'; g.fillRect(x - 2, 24, 4, 12); });
    pitch();
  }
  function school(t) {
    sky('#2b2f77', '#ff9d5c');
    circle(290, 70, 22, '#ffe08a');
    g.fillStyle = '#3a2f55'; g.fillRect(24, 56, 170, 56); g.fillRect(86, 34, 46, 30);
    g.fillStyle = '#ffd98a';
    for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) g.fillRect(32 + i * 18, 66 + j * 20, 9, 10);
    circle(109, 48, 8, '#fff');
    g.fillStyle = '#b97f4e'; g.fillRect(0, 112, W, H - 112);
    goalPost(318, 110, 1);
  }
  function confetti(t, n = 60) {
    const colors = ['#ff5a36', '#ffd84d', '#fff', '#3ad6ff', '#ff6ad5'];
    for (let i = 0; i < n; i++) {
      const x = (i * 83 + Math.sin(t * 2 + i) * 18) % W, y = (i * 47 + t * (40 + i % 5 * 14)) % H;
      g.save(); g.translate(x, y); g.rotate(t * 3 + i);
      g.fillStyle = colors[i % 5]; g.fillRect(-3, -2, 6, 4); g.restore();
    }
  }
  function fireworks(t) {
    for (let k = 0; k < 3; k++) {
      const u = (t * .7 + k / 3) % 1, cx = [70, 290, 180][k], cy = [50, 60, 34][k];
      for (let i = 0; i < 14; i++) {
        const a = i / 14 * 6.283;
        circle(cx + Math.cos(a) * u * 52, cy + Math.sin(a) * u * 52, 3 * (1 - u), ['#ffd84d', '#ff6ad5', '#3ad6ff'][k]);
      }
    }
  }
  function rays(t, color) {
    g.save(); g.translate(W / 2, H / 2); g.rotate(t * .8); g.fillStyle = color;
    for (let i = 0; i < 12; i++) { g.rotate(Math.PI / 6); g.beginPath(); g.moveTo(0, 0); g.lineTo(320, -30); g.lineTo(320, 30); g.fill(); }
    g.restore();
  }
  function trophy(x, y, s, color) {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.fillStyle = color;
    g.beginPath(); g.moveTo(-18, -28); g.lineTo(18, -28); g.quadraticCurveTo(16, 2, 0, 6); g.quadraticCurveTo(-16, 2, -18, -28); g.fill();
    g.strokeStyle = color; g.lineWidth = 4;
    g.beginPath(); g.arc(-18, -18, 8, 1.5, 4.7); g.stroke();
    g.beginPath(); g.arc(18, -18, 8, -1.6, 1.6); g.stroke();
    g.fillRect(-4, 4, 8, 12); g.fillRect(-14, 16, 28, 7);
    g.restore();
  }

  /* ---- 場面 ---- */
  const scenes = {
    // 通常時の練習（practice.js）。p.drill は最初に見せる練習の番号
    idle(t, p) { (window.Practice3D || window.Practice).draw(g, t, p.drill || 0); }, // 3D版が読み込めたらそちらを使う

    // 試合の攻防。kind: 'attack' | 'defense'
    play(t, p) {
      if (window.Practice3D && window.Practice3D.drawMatch) return window.Practice3D.drawMatch(g, t, p); // 3D版
      stadium(t, p.night, t > .9 ? .5 : 0);
      const atk = p.kind === 'attack';
      const c = atk ? US : THEM, o = atk ? THEM : US, dir = atk ? 1 : -1;
      const X = x => atk ? x : W - x;
      goalPost(X(326), 112, dir);
      const u = clamp(t / 1.3);
      // パスを2本つないで、防がれるか流れる
      const pts = [[60, 190], [150, 138], [236, 182], [292, 150]];
      const seg = Math.min(2, Math.floor(u * 3)), f = u * 3 - seg;
      pts.slice(0, 3).forEach(([x, y], i) => player(X(x), y, c, t * 12 + i, u >= 1 ? 'stand' : seg === i && f < .25 ? 'kick' : 'run', 1.1, dir));
      player(X(lerp(230, 175, u)), lerp(130, 160, u), o, t * 13, 'run', 1.1, -dir);
      player(X(lerp(250, 270, u)), lerp(200, 172, u), o, t * 11, 'run', 1.1, -dir);
      player(X(318), lerp(172, 160, u), '#f4c20d', 0, 'stand', 1.1, -dir);
      ball(X(lerp(pts[seg][0] + 14, pts[seg + 1][0] + 8, f)), lerp(pts[seg][1], pts[seg + 1][1], f) - 6 - Math.sin(f * Math.PI) * 16, 6, t * 18);
      if (t > 1.35 && !p.quiet) text(atk ? (p.alt ? 'キーパー弾いた！' : 'おしい！') : (p.alt ? '体を張って守る！' : 'ナイスセーブ！'), W / 2, 66, 22);
    },

    goal(t, p) {
      if (window.Practice3D && window.Practice3D.drawGoal) return window.Practice3D.drawGoal(g, t, p); // 3D版
      stadium(t, p.night, 1);
      const us = p.us, dir = us ? 1 : -1;
      const X = x => us ? x : W - x;
      const u = clamp(t / .55);
      goalPost(X(326), 112, dir, t > .55 ? Math.sin(t * 40) * 6 * Math.max(0, 1.2 - t) : 0);
      player(X(190), 188, us ? US : THEM, 0, t < .55 ? 'kick' : 'cheer', 1.4, dir);
      player(X(320), 166 + (t > .4 ? 14 : 0), '#f4c20d', 0, t > .4 ? 'down' : 'stand', 1.1, -dir);
      ball(X(lerp(210, 342, u)), lerp(182, 134, u), 7, t * 25);
      if (t > .55) {
        const s = 34 + Math.sin(clamp((t - .55) * 4) * Math.PI) * 16;
        if (us) { confetti(t, 45); text(p.ace ? 'エースが決めた！！' : 'ゴーーール！！', W / 2, 78, p.ace ? s - 6 : s, '#ffd84d'); }
        else text('失点…', W / 2, 78, 30, '#9fc0ff');
      }
    },

    cutin(t, p) {
      if (window.Practice3D && window.Practice3D.drawCutin) return window.Practice3D.drawCutin(g, t, p); // 3D版
      sky('#1a0830', '#5a1040');
      rays(t, 'rgba(255,210,80,.18)');
      const x = lerp(-120, 110, t * 4);
      player(x, 250, US, 0, 'kick', 4.2);
      text(p.title, W - 130, 80, 28, '#ffd84d');
      if (p.sub) text(p.sub, W - 130, 122, 17);
    },

    notice(t, p) {
      sky('#000', p.win ? '#3b1d00' : '#101522');
      if (p.win) { rays(t, 'rgba(255,216,77,.3)'); confetti(t); }
      for (let i = 0; i < 5; i++) player(60 + i * 60, 205 - (p.win ? Math.abs(Math.sin(t * 6 + i)) * 12 : 0), US, 0, p.win ? 'cheer' : 'down', 1.4);
      const s = p.win ? 30 + Math.sin(t * 8) * 2 : 28;
      text(p.title, W / 2, 62, s, p.win ? '#ffd84d' : '#b9c4e8');
      if (p.sub) text(p.sub, W / 2, 104, 16);
    },

    // 都大会前の小イベント。id は logic.js の EVENTS の順
    event(t, p) {
      if (window.Practice3D && window.Practice3D.drawEvent) return window.Practice3D.drawEvent(g, t, p); // 3D版
      const run = i => ((t * 70 + i * 46) % 440) - 40;
      if (p.id === 0) { // 走り込み
        school(t);
        for (let i = 0; i < 5; i++) player(run(i), 188 + i % 2 * 10, US, t * 14 + i, 'run', 1.2);
      } else if (p.id === 1) { // 居残り練習（夜に一人でシュート）
        sky('#050818', '#1b2458');
        circle(60, 46, 16, '#fffbe0');
        for (let i = 0; i < 30; i++) circle((i * 97) % W, (i * 41) % 90 + 6, 1, '#cdd6ff');
        g.fillStyle = '#4a3526'; g.fillRect(0, 112, W, H - 112);
        goalPost(312, 110, 1);
        const u = (t * .9) % 1;
        player(110, 196, US, 0, u < .2 ? 'kick' : 'stand', 1.5);
        ball(lerp(132, 330, (u - .1) * 1.6), lerp(192, 132, (u - .1) * 1.6), 7, t * 20);
      } else if (p.id === 2 || p.id === 3) { // 紅白戦・練習試合
        const other = p.id === 2 ? '#f4f4f4' : THEM;
        sky('#4a86d8', '#b7dcff'); pitch();
        const bx = 180 + Math.sin(t * 2) * 90;
        [[70, 150], [120, 195], [160, 140]].forEach(([x, y], i) => player(x + Math.sin(t * 2 + i) * 28, y, US, t * 12 + i, 'run', 1.1));
        [[210, 185], [250, 145], [295, 190]].forEach(([x, y], i) => player(x + Math.sin(t * 2 + i + 1) * 28, y, other, t * 12 + i, 'run', 1.1, -1));
        ball(bx, 182 - Math.abs(Math.sin(t * 6)) * 14, 6, t * 14);
      } else { // 監督の呼び出し
        sky('#3b2c22', '#6b5340');
        g.fillStyle = '#c9e4ff'; g.fillRect(230, 36, 90, 60);
        g.fillStyle = '#5a3d28'; g.fillRect(0, 170, W, 50);
        player(100, 196, US, 0, 'stand', 2.2);
        player(255, 196, '#2e3440', 0, 'stand', 2.6, -1);
        if (t < 1.8) text(['…', '……', '………'][Math.floor(t * 2) % 3], 246, 92, 22);
      }
      // 結果はリールと関係なく、アニメの中で自動的に出る
      if (t < 1.8) return;
      if (p.win) {
        g.fillStyle = 'rgba(40,10,0,.55)'; g.fillRect(0, 0, W, H);
        rays(t, 'rgba(255,216,77,.3)'); confetti(t);
        player(W / 2, 200 - Math.abs(Math.sin(t * 7)) * 14, US, 0, 'cheer', 2);
        text('成功！', W / 2, 62, 34, '#ffd84d');
        text('都大会予選へ！', W / 2, 102, 20);
      } else {
        g.fillStyle = 'rgba(0,5,20,.7)'; g.fillRect(0, 0, W, H);
        player(W / 2, 196, US, 0, 'down', 2);
        text('まだまだ…', W / 2, 80, 28, '#b9c4e8');
      }
    },

    // PK戦（正面から）。phase: 'ready' は構え、'result' はシュートの結果
    pk(t, p) {
      if (window.Practice3D && window.Practice3D.drawPK) return window.Practice3D.drawPK(g, t, p); // 3D版
      stadium(t, p.night, p.phase === 'result' ? 1 : 0);
      g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 1;
      for (let x = 90; x <= 270; x += 15) { g.beginPath(); g.moveTo(x, 78); g.lineTo(x, 150); g.stroke(); }
      for (let y = 78; y <= 150; y += 12) { g.beginPath(); g.moveTo(90, y); g.lineTo(270, y); g.stroke(); }
      g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeRect(90, 78, 180, 72);
      const result = p.phase === 'result';
      const u = result ? clamp(t / .4) : 0;
      // 決まるときはキーパーが逆へ飛ぶ
      const kx = result ? lerp(180, p.scored ? 135 : 222, u) : 180 + Math.sin(t * 3) * 14;
      player(kx, 148 - (result ? u * 10 : 0), '#f4c20d', 0, result ? 'cheer' : 'stand', 1.3);
      player(148, 214, US, 0, result && t < .5 ? 'kick' : result && p.scored ? 'cheer' : 'stand', 1.4);
      const bx = result ? lerp(180, 226, u) : 180, by = result ? lerp(200, 112, u) : 200;
      ball(bx, by, result ? lerp(9, 6, u) : 9, result ? t * 20 : 0);
      if (result && t > .45) {
        if (p.scored) confetti(t, 30);
        text(p.scored ? 'ゴール！！' : '止められた…', W / 2, 64, 28, p.scored ? '#ffd84d' : '#9fc0ff');
      }
      if (result && t > 1.4) text(`相手のキックは… ${p.theirs ? '決まった' : '外れた！'}`, W / 2, 180, 16, p.theirs ? '#9fc0ff' : '#ffd84d');
    },

    // REG / BIG の表彰
    award(t, p) {
      if (window.Practice3D && window.Practice3D.drawAward) return window.Practice3D.drawAward(g, t, p); // 3D版
      const big = p.kind === 'big';
      sky(big ? '#12003a' : '#0a2140', big ? '#7a1f5c' : '#2a6fb0');
      rays(t, big ? 'rgba(255,216,77,.22)' : 'rgba(255,255,255,.12)');
      if (big) fireworks(t);
      g.fillStyle = '#d9d2c0'; g.fillRect(110, 178, 140, 42);
      player(180, 178, US, 0, 'cheer', 1.9);
      trophy(180, 92 - Math.sin(t * 3) * 4, big ? 1.35 : 1, big ? '#ffd84d' : '#d7dde8');
      [60, 100, 260, 300].forEach((x, i) => player(x, 210 - Math.abs(Math.sin(t * 5 + i)) * 14, US, 0, 'cheer', 1.3));
      confetti(t, big ? 90 : 35);
      text(big ? '全国優勝！！' : '東京都優勝！', W / 2, 40, big ? 34 : 28, '#ffd84d');
    },
  };

  function drawHud(t) {
    const h = hud;
    if (h.mode === 'at') {
      g.fillStyle = 'rgba(0,0,0,.65)'; g.fillRect(0, 0, W, 26);
      text(h.title, 8, 13, 13, '#ffd84d', 'left');
      text(`青山西 ${h.score[0]} - ${h.score[1]} ${h.rival}`, W / 2 + 22, 13, 13);
      text(`残${h.left}G`, W - 8, 13, 13, '#fff', 'right');
    }
    if (h.mode === 'event') {
      g.fillStyle = 'rgba(0,0,0,.65)'; g.fillRect(0, 0, W, 26);
      text(h.title, 8, 13, 14, '#ffd84d', 'left');
    }
    if (h.mode === 'qual') {
      g.fillStyle = 'rgba(0,0,0,.65)'; g.fillRect(0, 0, W, 26);
      text(h.title, 8, 13, 13, '#ffd84d', 'left');
      text(`揃った回数 ${h.hits}`, W / 2 + 20, 13, 14);
      text(`残${h.left}G`, W - 8, 13, 13, '#fff', 'right');
    }
    if (h.mode === 'pk') {
      g.fillStyle = 'rgba(0,0,0,.7)'; g.fillRect(0, 0, W, 46);
      text(h.title, 8, 12, 12, '#ffd84d', 'left');
      [['青山西', h.pk.us, US], [h.rival, h.pk.them, THEM]].forEach(([name, list, color], row) => {
        const y = 12 + row * 22;
        text(name, 236, y, 12, color === US ? '#ffb4a0' : '#a8c4ff', 'right');
        for (let i = 0; i < 5; i++) {
          const x = 252 + i * 22;
          circle(x, y, 8, '#2a3050');
          if (i < list.length) text(list[i] ? '○' : '×', x, y, 15, list[i] ? '#ffd84d' : '#8890b5');
        }
      });
    }
    if (h.mode === 'reg' || h.mode === 'big') {
      g.fillStyle = 'rgba(0,0,0,.65)'; g.fillRect(0, H - 26, W, 26);
      text(h.mode === 'big' ? 'BIG BONUS' : 'REG BONUS', 8, H - 13, 14, '#ffd84d', 'left');
      text(`獲得 ${h.gain}枚`, W / 2 + 20, H - 13, 14);
      text(`残${h.left}G`, W - 8, H - 13, 14, '#fff', 'right');
    }
    if (h.order) {
      // 押し順ナビ：左・中・右の順に、押す番号を出す
      [0, 1, 2].forEach(reel => {
        const n = h.order.indexOf(reel) + 1, x = 90 + reel * 90, y = h.mode === 'at' ? 52 : 180;
        if (h.done.includes(reel)) return;
        const next = h.order[h.done.length] === reel;
        circle(x, y, next ? 21 + Math.sin(t * 10) * 2 : 18, next ? '#ffd84d' : '#e8ecff');
        text(String(n), x, y + 1, 24, '#d92b4b');
      });
    }
    if (h.banner) text(h.banner, W / 2, h.mode === 'at' ? 90 : h.mode === 'pk' ? 56 : 34, 20 + Math.sin(t * 8), '#ffd84d');
  }

  function frame(now) {
    const t = Math.max(0, (now - scene.t0) / 1000); // rAFの時刻が show より少し前になることがある
    g.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
    try {
      (scenes[scene.name] || scenes.idle)(t, scene.p);
      drawHud(now / 1000);
    } catch (e) { console.error(e); } // 1つの描画の失敗で演出全体を止めない
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  window.LCD = {
    show(name, p = {}) { scene = { name, t0: performance.now(), p }; },
    hud(h) { hud = h; },
    get scene() { return scene.name; },
  };
})();
