// 画面の操作・リール描画・演出の呼び出し
(function () {
  'use strict';
  const S = window.Slot;
  const KEY = 'soccer-slot-v1';
  const FRAME_MS = 800 / S.FRAMES; // 1周0.8秒
  const START_MEDALS = 1000;
  const EVENT_RESULT_MS = 8000; // 小イベントの結果が出るまで（lcd.js の演出と合わせる）
  const EVENT_MS = 10000;       // 小イベントのアニメ全体
  const $ = id => document.getElementById(id);
  const stopButtons = [...document.querySelectorAll('.stop')];

  const freshData = () => ({ total: 0, since: 0, reg: 0, big: 0, history: [], graph: [0], diff: 0 });
  let save = { medals: START_MEDALS, setting: 1, sound: true, st: S.newState(), data: freshData() };
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    if (raw && raw.st && raw.data) {
      save = raw;
      if (save.st.mode === 'regWait') Object.assign(save.st, { mode: 'reg', left: S.REG_GAMES, bonusGain: 0 });
      if (save.st.mode === 'bigWait') Object.assign(save.st, { mode: 'big', left: S.BIG_GAMES, bonusGain: 0 });
      const old = save.st.mode === 'final' || save.st.mode === 'event' || (save.st.mode === 'at' && !save.st.score);
      if (old) save.st = S.newState();
      else if (!save.st.pk) Object.assign(save.st, { pk: { us: [], them: [] }, stage: '' });
    }
  } catch (e) { /* 壊れた保存は捨てる */ }
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 保存できなくても遊べる */ } };

  let spin = null; // 回転中のゲーム
  let locked = false;
  const reels = [0, 1, 2].map(i => ({ pos: i * 4, state: 'stopped', target: 0 }));

  /* ---- リール描画 ---- */
  const rc = $('reels'), r = rc.getContext('2d');
  const CW = 240, CH = 110;

  function symbol(s, x, y) {
    r.save(); r.translate(x, y);
    r.lineJoin = 'round'; r.lineCap = 'round';
    const dot = (a, b, rad, c) => { r.fillStyle = c; r.beginPath(); r.arc(a, b, rad, 0, 7); r.fill(); };
    const poly = (pts, c) => { r.fillStyle = c; r.beginPath(); pts.forEach(([a, b], i) => i ? r.lineTo(a, b) : r.moveTo(a, b)); r.closePath(); r.fill(); };
    const label = (str, a, b, size, c) => { r.font = `900 ${size}px -apple-system, sans-serif`; r.textAlign = 'center'; r.textBaseline = 'middle'; r.fillStyle = c; r.fillText(str, a, b); };
    if (s === 'H') { // ホイッスル
      r.fillStyle = '#1668d8'; r.fillRect(-8, -24, 62, 24);
      dot(-8, 8, 34, '#1668d8'); dot(-8, 8, 13, '#cfe2ff'); r.fillRect(20, -24, 6, 8);
      label('再', -8, 9, 18, '#1668d8');
    } else if (s === 'S') { // スパイク
      poly([[-58, -20], [-24, -26], [-6, -4], [46, 4], [60, 20], [56, 30], [-58, 30]], '#f2a900');
      r.strokeStyle = '#fff'; r.lineWidth = 5;
      [0, 14, 28].forEach(d => { r.beginPath(); r.moveTo(-30 + d, -10 + d / 5); r.lineTo(-18 + d, 8); r.stroke(); });
      [-44, -16, 12, 42].forEach(a => { r.fillStyle = '#333'; r.fillRect(a, 30, 9, 9); });
    } else if (s === 'B') { // ボール
      dot(0, 0, 40, '#222'); dot(0, 0, 36, '#fff');
      poly([[0, -15], [14, -5], [9, 12], [-9, 12], [-14, -5]], '#222');
      r.strokeStyle = '#222'; r.lineWidth = 4;
      [[0, -15, 0, -36], [14, -5, 34, -11], [9, 12, 21, 30], [-9, 12, -21, 30], [-14, -5, -34, -11]].forEach(([a, b, c, d]) => { r.beginPath(); r.moveTo(a, b); r.lineTo(c, d); r.stroke(); });
    } else if (s === 'F') { // コーナー旗
      r.fillStyle = '#555'; r.fillRect(-30, -40, 7, 80);
      poly([[-23, -40], [46, -20], [-23, 4]], '#e32b3d');
      r.strokeStyle = '#2a9d55'; r.lineWidth = 6; r.beginPath(); r.arc(-26, 40, 36, -1.57, 0); r.stroke();
    } else if (s === 'A') { // エース
      poly([[-26, -40], [-50, -22], [-38, -6], [-28, -12], [-28, 40], [28, 40], [28, -12], [38, -6], [50, -22], [26, -40], [10, -32], [-10, -32]], '#7b2ff2');
      label('10', 0, 8, 34, '#fff');
    } else if (s === 'T') { // トロフィー (REG)
      poly([[-30, -40], [30, -40], [22, -2], [8, 10], [8, 22], [28, 26], [28, 40], [-28, 40], [-28, 26], [-8, 22], [-8, 10], [-22, -2]], '#8b97ad');
      r.strokeStyle = '#8b97ad'; r.lineWidth = 6;
      r.beginPath(); r.arc(-30, -24, 14, 1.6, 4.7); r.stroke(); r.beginPath(); r.arc(30, -24, 14, -1.6, 1.6); r.stroke();
      label('REG', 0, -22, 18, '#fff');
    } else if (s === 'V') { // 優勝旗 (BIG)
      r.fillStyle = '#9a6a12'; r.fillRect(-58, -44, 7, 90); dot(-55, -44, 6, '#f2c230');
      poly([[-50, -38], [56, -34], [50, 26], [-50, 30]], '#c4102f');
      r.strokeStyle = '#ffd84d'; r.lineWidth = 6; r.stroke();
      label('優勝', 2, -4, 34, '#ffd84d');
    }
    r.restore();
  }

  function drawReels() {
    r.clearRect(0, 0, rc.width, rc.height);
    reels.forEach((reel, i) => {
      const x = i * CW;
      r.save(); r.beginPath(); r.rect(x + 5, 0, CW - 10, CH * 3); r.clip();
      r.fillStyle = '#fbfaf4'; r.fillRect(x, 0, CW, CH * 3);
      const base = Math.floor(reel.pos);
      for (let k = -2; k <= 2; k++) {
        const idx = base + k;
        const y = CH * 1.5 - (idx - reel.pos) * CH; // 絵柄は上から下へ流れる
        symbol(S.STRIPS[i][((idx % S.FRAMES) + S.FRAMES) % S.FRAMES], x + CW / 2, y);
      }
      const shade = r.createLinearGradient(0, 0, 0, CH * 3);
      shade.addColorStop(0, 'rgba(0,0,30,.5)'); shade.addColorStop(.33, 'rgba(0,0,30,0)');
      shade.addColorStop(.67, 'rgba(0,0,30,0)'); shade.addColorStop(1, 'rgba(0,0,30,.5)');
      r.fillStyle = shade; r.fillRect(x, 0, CW, CH * 3);
      r.restore();
    });
    // 有効ラインは中段の1本
    r.strokeStyle = 'rgba(255,45,117,.55)'; r.lineWidth = 3;
    [CH, CH * 2].forEach(y => { r.beginPath(); r.moveTo(0, y); r.lineTo(rc.width, y); r.stroke(); });
  }

  let prev = performance.now();
  function tick(now) {
    const dt = Math.min(50, now - prev); prev = now;
    reels.forEach(reel => {
      if (reel.state === 'spinning') reel.pos += dt / FRAME_MS;
      else if (reel.state === 'stopping') {
        reel.pos = Math.min(reel.target, reel.pos + dt / FRAME_MS);
        if (reel.pos >= reel.target) { reel.state = 'stopped'; Sound.play('stop'); reel.done(); }
      }
    });
    drawReels();
    requestAnimationFrame(tick);
  }

  /* ---- 表示 ---- */
  const inBonus = m => m === 'reg' || m === 'big';
  function message(str) { $('message').textContent = str; }

  const settingName = n => (n === 'D' ? 'デバッグ' : `設定 ${n}`);

  /* ---- CREDIT の表示: 獲得は1枚ずつ増やす（払い出し音と同じ間隔） ---- */
  let shown = null, countTimer = null;
  function showMedals() {
    const diff = save.medals - shown;
    // 減るとき（ベット・リセット）と、補充のような大きな増加はすぐ反映
    if (shown === null || diff <= 0 || diff > 100) { clearInterval(countTimer); countTimer = null; shown = save.medals; }
    else if (!countTimer) countTimer = setInterval(() => {
      if (shown < save.medals) shown++;
      if (shown >= save.medals) { clearInterval(countTimer); countTimer = null; shown = save.medals; }
      $('medals').textContent = shown;
    }, 65);
    $('medals').textContent = shown;
  }

  function refresh() {
    const st = save.st, d = save.data;
    showMedals();
    $('total').textContent = d.total;
    $('regCount').textContent = d.reg;
    $('bigCount').textContent = d.big;
    $('settingBtn').textContent = settingName(save.setting);
    $('soundBtn').textContent = save.sound ? '音 ON' : '音 OFF';
    $('lamp').classList.toggle('on', ['reg', 'big'].includes(st.mode));
    const lever = $('lever');
    const need = st.replay ? 0 : S.BET;
    lever.disabled = !!spin || locked;
    lever.innerHTML = '<span class="knob"></span>'; lever.setAttribute('aria-label', save.medals < need ? 'メダル補充' : 'レバー');
  }

  function hud(extra = {}) {
    const st = save.st;
    const h = { mode: st.mode, done: [] };
    if (st.mode === 'at') {
      h.title = `全国 ${S.ROUNDS[st.round]}`;
      h.score = st.score.slice();
      h.rival = st.rival;
      h.left = st.total - st.game;
    }
    if (st.mode === 'qual') {
      h.title = '都大会 予選';
      h.hits = st.hits;
      h.left = st.total - st.game;
    }
    if (st.mode === 'pk') {
      h.title = st.stage === 'tokyo' ? '都大会決勝 PK戦' : '全国決勝 PK戦';
      h.rival = st.rival;
      h.pk = { us: st.pk.us.slice(), them: st.pk.them.slice() };
      h.banner = 'ボールを狙え！';
    }
    if (inBonus(st.mode)) { h.left = st.left; h.gain = st.bonusGain; }
    LCD.hud(Object.assign(h, extra));
    return h;
  }

  // いまの状態にふさわしい背景
  let lastDrill = -1;
  function nextDrill() {
    let d;
    do { d = Math.floor(Math.random() * Practice.DRILLS); } while (d === lastDrill && Practice.DRILLS > 1);
    return (lastDrill = d);
  }
  function restScene() {
    const m = save.st.mode;
    if (m === 'normal') LCD.show('idle', { drill: nextDrill() });
    else if (m === 'at') LCD.show('play', { kind: 'attack', night: true, quiet: true });
    else if (m === 'qual') LCD.show('play', { kind: 'attack', quiet: true });
    else if (m === 'pk') LCD.show('pk', { phase: 'ready', night: save.st.stage === 'national' });
    else LCD.show('award', { kind: m });
    Sound.bgm(m === 'at' || m === 'reg' || m === 'big' ? m : null);
  }

  /* ---- 1ゲームの流れ ---- */
  const HINT = { ball: '左リールにボールを狙え！', flag: 'コーナー旗を狙え！', ace: 'エース「10」を狙え！！' };

  /* ---- 小イベントは1ゲームで完結。アニメ中にレバーを引くとスキップする ---- */
  let event_ = null; // 流れているアニメ { id, win, startedAt, timers }
  function startEvent(id, win) {
    if (event_) event_.timers.forEach(clearTimeout);
    event_ = { id, win, startedAt: performance.now(), timers: [
      setTimeout(() => Sound.play(win ? 'confirm' : 'lose'), EVENT_RESULT_MS),
      setTimeout(endEvent, EVENT_MS),
    ] };
  }
  function endEvent() {
    event_ = null;
    if (!spin && S.applyPending(save.st, save.setting)) { persist(); hud(); restScene(); refresh(); }
  }
  // アニメを打ち切る。返り値は結果（流れていなければ null）
  function skipEvent() {
    if (!event_) return null;
    const { win, startedAt, timers } = event_;
    timers.forEach(clearTimeout);
    event_ = null;
    if (performance.now() - startedAt < EVENT_RESULT_MS) Sound.play(win ? 'confirm' : 'lose');
    return win ? '成功！ 都大会予選へ' : 'まだまだ…';
  }
  const eventHud = () => (event_ ? { mode: 'event', title: S.EVENTS[event_.id].name } : {});

  function pullLever() {
    if (spin || locked) return;
    Sound.unlock();
    const lv = $('lever'); lv.classList.remove('pulled'); void lv.offsetWidth; lv.classList.add('pulled');   // レバーを下げる演出
    if (!save.st.replay && save.medals < S.BET) {
      save.medals += START_MEDALS; persist(); refresh(); message('メダルを補充しました'); return;
    }
    const skipped = skipEvent();
    const before = save.st.mode;
    const st = JSON.parse(JSON.stringify(save.st)); // 途中で閉じたらレバー前に戻る
    const { flag, cost } = S.lever(st, save.setting, Math.random);
    const committed = save.st;
    save.st = st;
    save.medals -= cost;
    spin = { score: (committed.score || [0, 0]).slice(), flag, cost, committed, stopped: [null, null, null], pushed: [], ready: false, before, startedAt: performance.now() };
    message(skipped || '');
    Sound.play('lever');
    Sound.bgm(st.mode === 'at' || inBonus(st.mode) ? st.mode : null);

    const navOn = flag.type === 'bell' && !flag.free && st.mode === 'at';
    spin.order = navOn ? S.ORDERS[flag.order] : null;
    const extra = spin.order ? { order: spin.order, done: spin.pushed } : {};
    if (HINT[flag.type] && !flag.auto) extra.banner = HINT[flag.type];
    if (st.event) startEvent(st.event.id, st.event.win);
    hud(Object.assign(extra, eventHud()));
    stageLever(st, flag);
    if (spin.order) spin.order.forEach((reel, i) => (stopButtons[reel].querySelector('i').textContent = i + 1));

    reels.forEach(reel => { reel.state = 'spinning'; });
    setTimeout(() => { if (spin) { spin.ready = true; stopButtons.forEach(b => (b.disabled = false)); } }, 300);
    refresh();
  }

  // レバーを引いた瞬間の演出
  function stageLever(st, flag) {
    if (st.mode === 'pk') {
      LCD.show('pk', { phase: 'ready', night: st.stage === 'national' });
      Sound.play('whistle');
      return;
    }
    if (st.event) { // 小イベントはこの1Gで結果まで出る
      const { id, win } = st.event;
      LCD.show('event', { id, win });
      Sound.play('whistle');
      return;
    }
    if (flag.type === 'ace') { LCD.show('cutin', { title: 'エース登場！', sub: st.mode === 'at' ? '1点確定だ！' : '大チャンス！' }); Sound.play('rare'); return; }
    if (flag.type === 'flag') { LCD.show('cutin', { title: 'セットプレー！', sub: 'チャンス！' }); Sound.play('rare'); return; }
    if (st.mode === 'normal') {
      LCD.show('idle', { drill: nextDrill() }); // レバーを回すたびに別の練習に変わり、次のレバーまで同じ練習が続く
      return;
    }
    if (st.mode === 'qual') {
      Sound.play('kick');
      LCD.show('play', { kind: Math.random() < .6 ? 'attack' : 'defense', alt: Math.random() < .5, quiet: true });
      return;
    }
    if (st.mode === 'at') {
      Sound.play('kick');
      const attack = flag.type === 'goal' || Math.random() < .6;
      LCD.show('play', { kind: attack ? 'attack' : 'defense', alt: Math.random() < .5, night: true, quiet: flag.type === 'goal' });
    }
  }

  function pressStop(i) {
    if (!spin || !spin.ready || reels[i].state !== 'spinning') return;
    const reel = reels[i];
    const press = Math.ceil(reel.pos);
    const stop = S.control(i, press % S.FRAMES, spin.flag, spin.stopped, spin.pushed);
    const slip = (stop - press % S.FRAMES + S.FRAMES) % S.FRAMES;
    spin.stopped[i] = S.STRIPS[i][stop];
    spin.pushed.push(i);
    reel.target = press + slip;
    reel.state = 'stopping';
    reel.done = () => {
      reel.pos = ((reel.target % S.FRAMES) + S.FRAMES) % S.FRAMES;
      if (spin && reels.every(x => x.state === 'stopped')) finish();
    };
    stopButtons[i].disabled = true;
    stopButtons[i].querySelector('i').textContent = '';
  }

  function finish() {
    const game = spin; spin = null;
    stopButtons.forEach(b => { b.disabled = true; b.querySelector('i').textContent = ''; });
    const st = save.st, d = save.data;
    const playedMode = st.mode, round = st.round, rival = st.rival, stage = st.stage;
    const res = S.settle(st, save.setting, game.flag, game.stopped, Math.random);
    const ev = res.events;

    save.medals += res.pay;
    d.total++; d.since++;
    d.diff += res.pay - game.cost;
    if (d.total % 10 === 0) { d.graph.push(d.diff); if (d.graph.length > 500) d.graph.shift(); }
    if (res.bonus) {
      d[res.bonus]++;
      d.history.unshift({ kind: res.bonus.toUpperCase(), games: d.since });
      d.history.length = Math.min(d.history.length, 20);
      d.since = 0;
    }
    persist();

    if (res.replay) { message('リプレイ'); Sound.play('replay'); }
    else if (res.pay) { message(`${res.pay}枚 獲得`); Sound.play(res.pay >= 9 ? 'bell' : 'pay', res.pay); }
    else if (HINT[game.flag.type] && !res.win) message('取りこぼし…');
    if (!res.replay && !res.pay && !res.win && playedMode !== 'pk') Sound.play('miss'); // 何も揃わなかった

    let wait = 120;
    // 結果発表を見せてから、次の状態の表示に切り替える
    const announce = (delay, won, title, sub) => {
      Sound.bgm(null);
      setTimeout(() => {
        LCD.hud({ mode: 'result', done: [] });
        LCD.show('notice', { win: won, title, sub });
        Sound.play(won ? 'confirm' : 'lose');
      }, delay);
      setTimeout(() => {
        hud(); Sound.bgm(st.mode === 'at' ? 'at' : null);
        if (st.mode === 'pk') restScene(); // 発表の上にPKの表示が重ならないようにする
      }, delay + 2100);
      wait = delay + 2100;
    };
    const nextSub = score => (st.mode === 'pk' ? `${score}　次は決勝のPK戦！` : `${score}　次は${S.ROUNDS[st.round]}`);

    if (playedMode === 'pk') {
      // この1本の結果を見せる。決着していても ○× はそのまま出す
      const last = st.pk.us.length - 1;
      const scored = st.pk.us[last], theirs = st.pk.them[last];
      const shown = { mode: 'pk', done: [], rival, title: stage === 'tokyo' ? '都大会決勝 PK戦' : '全国決勝 PK戦' };
      LCD.hud(Object.assign({}, shown, { pk: { us: st.pk.us.slice(), them: st.pk.them.slice(0, last) } }));
      LCD.show('pk', { phase: 'result', scored, theirs, night: stage === 'national' });
      message(scored ? 'ゴール！' : 'はずれた…');
      Sound.play('kick');
      setTimeout(() => Sound.play(scored ? 'goal' : 'lose'), 350);
      setTimeout(() => LCD.hud(Object.assign({}, shown, { pk: { us: st.pk.us.slice(), them: st.pk.them.slice() } })), 1400);
      wait = 2000;
      const sum = list => list.filter(Boolean).length;
      const score = `PK ${sum(st.pk.us)} - ${sum(st.pk.them)} ${rival}`;
      if (res.bonus) {
        // 相手のキックまで見せてから、REG・BIG（表彰）へ
        Sound.bgm(null);
        setTimeout(() => { hud(); LCD.show('award', { kind: res.bonus }); Sound.play('fanfare'); }, 2200);
        setTimeout(() => { if (save.st.mode === res.bonus) Sound.bgm(res.bonus); }, 3600);
        wait = 3000;
      } else if (ev.includes('finalLose')) announce(2200, false, '決勝敗退…', `${score}　また練習だ`);
      else if (ev.includes('matchLose')) announce(2200, false, '決勝敗退…', `${score}　また練習だ`);
    } else if (playedMode === 'at') {
      const over = ev.includes('matchWin') || ev.includes('matchLose');
      const scored = ev.includes('goal'), conceded = ev.includes('concede');
      // 試合終了時は、次の状態ではなく終わった試合の得点を出す
      const final = game.score.slice();
      if (scored) final[0]++;
      if (conceded) final[1]++;
      LCD.hud({ mode: 'at', done: [], title: `全国 ${S.ROUNDS[round]}`, score: final, rival, left: over ? 0 : st.total - st.game });
      if (scored || conceded) {
        LCD.show('goal', { us: scored, ace: game.flag.type === 'ace', night: true });
        Sound.play(scored ? 'goal' : 'lose');
        wait = 700;
      }
      if (over) {
        const score = `${final[0]} - ${final[1]} ${rival}`;
        const delay = scored || conceded ? 1400 : 700;
        Sound.play('whistle');
        if (ev.includes('matchWin')) announce(delay, true, `${S.ROUNDS[round]} 突破！`, nextSub(score));
        else announce(delay, false, `${S.ROUNDS[round]} 敗退…`, `${score}　${final[0] === final[1] ? '引き分けは敗退' : 'また練習だ'}`);
      }
    } else if (playedMode === 'qual') {
      const over = st.mode !== 'qual';
      const hits = st.hits;
      LCD.hud({ mode: 'qual', done: [], title: '都大会 予選', hits, left: st.total - st.game });
      if (ev.includes('hit')) {
        LCD.show('goal', { us: true });
        Sound.play('goal');
        wait = 700;
      }
      if (over) {
        const delay = ev.includes('hit') ? 1400 : 700;
        const sub = `${st.total}Gで${hits}回揃った`;
        Sound.play('whistle');
        if (ev.includes('qualWin')) announce(delay, true, '予選突破！', `${sub}　決勝のPK戦へ`);
        else announce(delay, false, '予選敗退…', `${sub}　また練習だ`);
      }
    } else if (st.pending && !event_) { // アニメが終わってから止めた場合は、ここで予選へ
      S.applyPending(st, save.setting); persist(); hud(); restScene();
    } else if (st.pending || ev.includes('eventLose')) {
      hud(eventHud()); // 結果はアニメの終わりに反映する
    } else if (ev.includes('regEnd')) {
      hud();
      announce(0, true, '全国大会 出場！', `1回戦の相手は ${st.rival}`);
    } else if (ev.includes('bigEnd')) {
      hud();
      Sound.bgm(null);
      LCD.show('notice', { win: true, title: '伝説の世代', sub: 'BIG終了　次の大会へ向けて練習だ' });
      setTimeout(restScene, 2400);
      wait = 1500;
    } else hud();

    locked = true;
    setTimeout(() => { locked = false; refresh(); }, wait);
    refresh();
  }

  /* ---- モーダル ---- */
  function openModal(html) { $('modalBody').innerHTML = html; $('modal').hidden = false; }
  $('modalClose').onclick = () => ($('modal').hidden = true);

  function showSettings() {
    if (spin) return;
    openModal(`<h2>設定を選ぶ</h2>
      <p>数字が大きいほど当たりやすくなります。変更するとデータ表示はリセットされます（メダルはそのまま）。</p>
      <div class="grid">${[1, 2, 3, 4, 5, 6, 'D'].map(n => `<button data-set="${n}" class="${n === save.setting ? 'sel' : ''}">${settingName(n)}</button>`).join('')}</div>
      <p>デバッグ: 通常時の2回に1回、当たりのイベントが始まり、予選は必ず突破します。試合は5Gで得点しやすく（1Gで約40%）失点せず、PKの相手は必ず外します。</p>`);
    $('modalBody').querySelectorAll('[data-set]').forEach(b => (b.onclick = () => {
      const n = b.dataset.set === 'D' ? 'D' : Number(b.dataset.set);
      if (n !== save.setting) {
        save.setting = n; save.data = freshData(); save.st = S.newState(); persist();
        hud(); restScene(); refresh(); message(`${settingName(n)}で打ち始めます`);
      }
      $('modal').hidden = true;
    }));
  }

  function showData() {
    const d = save.data;
    openModal(`<h2>データ</h2>
      <p>総 ${d.total}G ／ 現在 ${d.since}G ／ 差枚 ${d.diff > 0 ? '+' : ''}${d.diff}</p>
      <canvas id="graph" width="600" height="260"></canvas>
      <table>${d.history.map(h => `<tr><td>${h.kind === 'BIG' ? 'BIG' : 'REG'}</td><td>${Number(h.games)}G</td></tr>`).join('') || '<tr><td>まだ当たりはありません</td></tr>'}</table>
      <p>遊び方：通常時は練習の日々。走り込みや紅白戦などの小イベントが成功すると都大会予選へ。予選は5Gで役が揃うほど決勝に進みやすく、決勝のPK戦に勝つとトロフィーが揃いやすいREG（10G）へ。続いて全国大会です。試合中は目押し不要で、ナビの順に止めるとメダルが増え、ボールが揃うと1点。引き分けは敗退です。決勝のPK戦は5本勝負で、ボールを目押しします。全国優勝で、優勝旗が揃いやすい一番大きいBIG（50G）です。役が揃うのは中段だけ。</p>
      <p><button class="danger" id="reset">すべてリセット</button></p>`);
    const c = $('graph').getContext('2d');
    const pts = d.graph.concat(d.diff);
    const max = Math.max(200, ...pts.map(Math.abs));
    c.strokeStyle = '#46538c'; c.beginPath(); c.moveTo(0, 130); c.lineTo(600, 130); c.stroke();
    c.strokeStyle = '#ffd84d'; c.lineWidth = 3; c.beginPath();
    pts.forEach((v, i) => c[i ? 'lineTo' : 'moveTo'](i / Math.max(1, pts.length - 1) * 600, 130 - v / max * 120));
    c.stroke();
    c.fillStyle = '#aab'; c.font = '20px sans-serif'; c.fillText(`±${max}枚`, 8, 22);
    let armed = false;
    $('reset').onclick = e => {
      if (spin) return;
      if (!armed) { armed = true; e.target.textContent = 'もう一度押すと、メダルとデータを消します'; return; }
      save = { medals: START_MEDALS, setting: save.setting, sound: save.sound, st: S.newState(), data: freshData() };
      persist(); $('modal').hidden = true; hud(); restScene(); refresh(); message('');
    };
  }

  /* ---- 入力 ---- */
  // 目押しのため、指が触れた瞬間に反応させる
  function press(el, fn) {
    el.addEventListener('pointerdown', e => { e.preventDefault(); if (!el.disabled) fn(); });
    el.addEventListener('click', e => { if (e.detail === 0 && !el.disabled) fn(); }); // キーボード操作
  }
  press($('lever'), pullLever);
  stopButtons.forEach(b => press(b, () => pressStop(Number(b.dataset.reel))));
  document.addEventListener('keydown', e => {
    if (!$('modal').hidden || e.repeat) return;
    const k = { ArrowLeft: 0, ArrowDown: 1, ArrowRight: 2, 1: 0, 2: 1, 3: 2 }[e.key];
    if (k !== undefined) { e.preventDefault(); pressStop(k); }
    else if (e.key === ' ' || e.key === 'ArrowUp') { e.preventDefault(); pullLever(); }
  });
  // iOS は指を離したタイミングでないと音を有効にできないことがある
  document.addEventListener('touchend', () => Sound.unlock(), { passive: true });
  $('settingBtn').onclick = showSettings;
  $('dataBar').onclick = showData;
  $('soundBtn').onclick = () => {
    save.sound = !save.sound; Sound.unlock(); Sound.setEnabled(save.sound); persist(); refresh();
  };

  const first = !localStorage.getItem(KEY);
  Sound.setEnabled(save.sound);
  hud(); restScene(); refresh();
  requestAnimationFrame(tick);
  if (first) { persist(); showSettings(); }

  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
})();
