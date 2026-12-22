// 抽選・リール制御・状態遷移（画面に依存しない。Node でもテストできる）
(function (root) {
  'use strict';

  const FRAMES = 21;
  const SLIP = 4; // 最大すべりコマ数
  const BET = 3;

  // H:ホイッスル S:スパイク B:ボール F:コーナー旗 A:エース T:トロフィー V:優勝旗
  // S と H は最大5コマ間隔なので、どこで押しても必ず引き込める
  function buildStrip(others, rotate) {
    const s = new Array(FRAMES).fill(null);
    [0, 4, 8, 12, 17].forEach(i => (s[i] = 'S'));
    [2, 6, 10, 15, 19].forEach(i => (s[i] = 'H'));
    let k = 0;
    for (let i = 0; i < FRAMES; i++) if (!s[i]) s[i] = others[k++];
    return s.slice(rotate).concat(s.slice(0, rotate));
  }
  const STRIPS = [
    buildStrip('VBFTBAFVBFT', 0),
    buildStrip('FTBVFBATFVB', 1),
    buildStrip('TFVBAFVBTFB', 3),
  ];

  const ORDERS = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  const TARGET = { replay: 'H', bell: 'S', ball: 'B', flag: 'F', ace: 'A', reg: 'T', big: 'V', goal: 'B', pk: 'B' };
  const PAY = { S: 9, F: 5, A: 2 };

  const P = { replay: 1 / 7.3, bell: 0.5, ball: 1 / 40, flag: 1 / 90, ace: 1 / 400 };
  const ENTRY = { ball: 0.2, flag: 0.4, ace: 1, none: 0.003 };   // 都大会決勝への当選率
  const DEBUG_GOAL = 0.4;   // デバッグ設定の試合中に得点する確率
  const GOAL = 0.08;     // 試合中に青山西が得点する（ボールが揃う）確率
  const PK_SKILL = 0.8;  // 相手の強さを決めるときに想定する、PKの目押し成功率

  // match: 1試合の勝率（PK戦は目押し成功率が PK_SKILL のときの勝率）
  // 都大会の前の小イベント。1Gで完結する演出。win / lose は当落ごとの選ばれやすさ
  const EVENTS = [
    { name: '走り込み', win: 0.10, lose: 0.35 },
    { name: '居残り練習', win: 0.15, lose: 0.30 },
    { name: '紅白戦', win: 0.25, lose: 0.20 },
    { name: '練習試合', win: 0.30, lose: 0.12 },
    { name: '監督の呼び出し', win: 0.20, lose: 0.03 },
  ];
  const EVENT_RATE = 0.3;   // 当たっていないゲームで小イベント（失敗）が起きる確率。当たりと合わせて通常時の約3割で発生

  // 都大会予選: 5Gのうち何か役が揃った回数（0, 1, 2, 3回以上）で決勝へ進む確率が決まる
  const QUAL_GAMES = 5;
  const QUAL_ADVANCE = [0.05, 0.3, 0.6, 1];

  const SETTINGS = {
    1: { reg: 260, match: 0.768 },
    2: { reg: 240, match: 0.768 },
    3: { reg: 217, match: 0.768 },
    4: { reg: 192, match: 0.768 },
    5: { reg: 168, match: 0.768 },
    6: { reg: 146, match: 0.768 },
    // デバッグ用: 通常時の2回に1回、当たりのイベントへ。試合は5Gで得点しやすく失点なし、PKの相手は必ず外す
    D: { debug: true, entry: 0.5, matchGames: 5 },
  };

  const MATCH_GAMES = 20;
  const KICKS = 5;
  const REG_GAMES = 10;
  const REG_HIT = 0.7;   // REG中にトロフィーが揃う確率（残りはベル）
  const REG_PAY = 18;    // トロフィーが揃ったときの払い出し
  const BIG_GAMES = 50;
  const BIG_HIT = 0.9;    // BIG中に優勝旗が揃う確率（残りはベル）
  const BIG_PAY = 20;    // 優勝旗が揃ったときの払い出し（全役で最高）
  const ROUNDS = ['1回戦', '2回戦', '準々決勝', '準決勝', '決勝'];
  const RIVALS = ['北嶺学園', '潮見商業', '赤城第一', '浪花東', '桜島実業', '白樺大附属', '瀬戸内工業', '鳳翔館'];

  function newState() {
    return { mode: 'normal', replay: false, left: 0, round: 0, game: 0, total: MATCH_GAMES, score: [0, 0], stage: '', pk: { us: [], them: [] }, rival: '', bonusGain: 0 };
  }

  // a: 得点、b: 失点の確率。games ゲーム後に得点が上回る確率（引き分けは負け）
  function leadChance(a, b, games) {
    let dist = new Array(games * 2 + 1).fill(0);
    dist[games] = 1;
    for (let g = 0; g < games; g++) {
      const next = new Array(dist.length).fill(0);
      dist.forEach((v, i) => {
        if (!v) return;
        next[i + 1] += v * a;
        next[i - 1] += v * b;
        next[i] += v * (1 - a - b);
      });
      dist = next;
    }
    return dist.slice(games + 1).reduce((x, y) => x + y, 0);
  }
  // 勝率 chance(x) が target になる x を探す（x が大きいほど勝率は下がる）
  function solve(chance, target) {
    let lo = 0, hi = 1;
    for (let i = 0; i < 30; i++) {
      const mid = (lo + hi) / 2;
      if (chance(mid) > target) lo = mid;
      else hi = mid;
    }
    return lo;
  }
  const cache = {};
  const memo = (key, fn) => (key in cache ? cache[key] : (cache[key] = fn()));

  // 失点の確率（得点しなかったゲームのうち）
  // 全国大会は都大会より強い相手なので、勝ち進むほど失点しやすい（round: 0=1回戦 … 3=準決勝）
  const NATIONAL_CONCEDE = [1.5, 2, 2.5, 3];
  function concedeRate(setting, round = -1) {
    if (SETTINGS[setting].debug) return 0;
    const a = GOAL + P.ace;
    const base = memo('c' + setting, () => solve(c => leadChance(a, (1 - a) * c, MATCH_GAMES), SETTINGS[setting].match));
    return round < 0 ? base : Math.min(0.5, base * NATIONAL_CONCEDE[Math.min(round, NATIONAL_CONCEDE.length - 1)]);
  }
  // 相手のPK成功率
  function opponentPkRate(setting) {
    if (SETTINGS[setting].debug) return 0;
    const chance = q => leadChance(PK_SKILL * (1 - q), q * (1 - PK_SKILL), KICKS);
    return memo('q' + setting, () => solve(chance, SETTINGS[setting].match));
  }
  // 予選から決勝へ進める確率（通常時は押し順ナビがないので、ベルは1/6で揃う）
  function qualPassRate() {
    const hit = P.replay + P.bell / 6 + P.ball + P.flag + P.ace;
    let total = 0, comb = 1;
    for (let k = 0; k <= QUAL_GAMES; k++) {
      total += comb * Math.pow(hit, k) * Math.pow(1 - hit, QUAL_GAMES - k) * QUAL_ADVANCE[Math.min(k, 3)];
      comb = comb * (QUAL_GAMES - k) / (k + 1);
    }
    return total;
  }
  // イベント成功の確率の倍率。reg は計算上の目安で、実際の REG 確率は test/sim.js で測る
  function entryScale(setting) {
    return memo('e' + setting, () => {
      const none = 1 - Object.values(P).reduce((a, b) => a + b, 0);
      const base = P.ball * ENTRY.ball + P.flag * ENTRY.flag + P.ace * ENTRY.ace + none * ENTRY.none;
      const r = 1 / SETTINGS[setting].reg;
      return r / (SETTINGS[setting].match - KICKS * r) / base / qualPassRate();
    });
  }

  function drawFlag(st, rng) {
    if (st.mode === 'reg') return rng() < REG_HIT ? { type: 'reg', auto: true } : { type: 'bell', free: true };
    if (st.mode === 'big') return rng() < BIG_HIT ? { type: 'big', auto: true } : { type: 'bell', free: true };
    if (st.mode === 'pk') return { type: 'pk' };
    // 予選も目押しはいらない。ベルはナビがないので押し順を当てる
    const qual = st.mode === 'qual';
    // 試合中は目押しがいらない（auto: どこで押しても揃う）。弱レアの代わりに得点を抽選する
    const match = st.mode === 'at';
    if (match && st.debug && rng() < DEBUG_GOAL) return { type: 'goal', auto: true };   // デバッグでも毎回は揃えず、他のゲームは通常の抽選
    const types = match ? ['replay', 'bell', 'goal', 'flag', 'ace'] : ['replay', 'bell', 'ball', 'flag', 'ace'];
    let r = rng();
    for (const type of types) {
      const p = type === 'goal' ? GOAL : P[type];
      if (r < p) {
        if (type === 'bell') return { type, order: Math.floor(rng() * 6) };
        return match || (qual && type !== 'replay') ? { type, auto: true } : { type };
      }
      r -= p;
    }
    return { type: 'none' };
  }

  // press: ボタンを押した瞬間に中段へ来るコマ番号
  // stopped: [左, 中, 右] 停止済みの絵柄（未停止は null）
  // pushed: これまでに押したリール番号の順
  function control(reel, press, flag, stopped, pushed) {
    const strip = STRIPS[reel];
    const others = [0, 1, 2].filter(i => i !== reel);
    const isLast = others.every(i => stopped[i] !== null);
    let target = TARGET[flag.type] || null;
    if (flag.type === 'ball' && reel !== 0) target = null;
    if (flag.type === 'bell' && !flag.free && isLast) {
      const order = ORDERS[flag.order];
      if (!pushed.concat(reel).every((r, i) => r === order[i])) target = null;
    }
    const safe = sym => {
      if (reel === 0 && sym === 'B' && !['ball', 'goal', 'pk'].includes(flag.type)) return false;
      return !(isLast && sym !== 'B' && stopped[others[0]] === sym && stopped[others[1]] === sym);
    };
    if (target) {
      const slip = flag.auto ? FRAMES - 1 : SLIP;
      for (let d = 0; d <= slip; d++) if (strip[(press + d) % FRAMES] === target) return (press + d) % FRAMES;
    }
    for (let d = 0; d <= SLIP; d++) {
      const i = (press + d) % FRAMES;
      if (safe(strip[i])) return i;
    }
    return press % FRAMES;
  }

  function judge(symbols, flag) {
    const res = { pay: 0, replay: false, bonus: null, win: null, goal: false };
    if (flag.type === 'ball' && symbols[0] === 'B') { res.pay = 2; res.win = 'B'; return res; }
    const [a, b, c] = symbols;
    if (a !== b || b !== c) return res;
    res.win = a;
    if (a === 'B') { res.goal = flag.type === 'goal' || flag.type === 'pk'; res.pay = flag.type === 'goal' ? 2 : 0; }
    else if (a === 'H') res.replay = true;
    else if (a === 'T' && flag.type === 'reg') res.pay = REG_PAY;
    else if (a === 'V' && flag.type === 'big') res.pay = BIG_PAY;
    else res.pay = PAY[a] || 0;
    return res;
  }

  const pickRival = rng => RIVALS[Math.floor(rng() * RIVALS.length)];

  function startPk(st, stage, rng) {
    st.mode = 'pk';
    st.stage = stage;
    st.pk = { us: [], them: [] };
    st.rival = pickRival(rng);
  }
  // 次の試合へ。最後の決勝は PK 戦だけ
  function startMatch(st, setting, rng) {
    if (st.round === ROUNDS.length - 1) return startPk(st, 'national', rng);
    st.mode = 'at';
    st.game = 0;
    st.total = SETTINGS[setting].matchGames || MATCH_GAMES;
    st.debug = !!SETTINGS[setting].debug;
    st.score = [0, 0];
    st.rival = pickRival(rng);
  }

  function pickEvent(win, rng) {
    const key = win ? 'win' : 'lose';
    let r = rng(), id = 0;
    while (id < EVENTS.length - 1 && r >= EVENTS[id][key]) r -= EVENTS[id++][key];
    return { id, win };
  }

  // PK戦の決着。true: 勝ち / false: 負け / null: まだ続く（5本で同点は負け）
  function pkResult(pk) {
    const sum = a => a.filter(Boolean).length;
    const us = sum(pk.us), them = sum(pk.them), rest = KICKS - pk.us.length;
    if (us > them + rest) return true;
    if (them >= us + rest) return false;
    return null;
  }

  // 成功した小イベントの結果を反映して、都大会予選に入る
  function applyPending(st, setting) {
    if (!st.pending) return false;
    st.pending = false;
    st.mode = 'qual';
    st.game = 0;
    st.total = QUAL_GAMES;
    st.hits = 0;
    st.debug = !!SETTINGS[setting].debug;
    return true;
  }

  // レバーを引いたときの処理
  // busy: 小イベントのアニメがまだ流れている。成功の結果は流れ終わってから反映する
  function lever(st, setting, rng, busy = false) {
    if (!busy) applyPending(st, setting);
    const flag = drawFlag(st, rng);
    const cost = st.replay ? 0 : BET;
    st.replay = false;
    if (st.mode === 'at' || st.mode === 'qual') st.game++;
    // 通常時はレバーの時点でイベントと当落を抽選する
    st.event = null;
    if (st.mode === 'normal' && !st.pending) {
      const entry = SETTINGS[setting].entry || (ENTRY[flag.type] || 0) * entryScale(setting);
      if (entry && rng() < entry) st.event = pickEvent(true, rng);
      else if (!busy && !SETTINGS[setting].debug && rng() < EVENT_RATE) st.event = pickEvent(false, rng);
    }
    if (st.mode === 'reg' || st.mode === 'big') st.left--;
    return { flag, cost };
  }

  // 3リール停止後の処理
  function settle(st, setting, flag, symbols, rng) {
    const res = judge(symbols, flag);
    const events = [];
    st.replay = res.replay;
    if (st.mode === 'reg' || st.mode === 'big') st.bonusGain += res.pay - BET;

    if (st.mode === 'normal') {
      if (st.event) {
        if (st.event.win) {
          st.pending = true; // 予選に入るのは、アニメが終わった後（applyPending）
          events.push('eventWin', 'qualStart');
        } else events.push('eventLose');
        st.event = null;
      }
    } else if (st.mode === 'qual') {
      if (res.win) { st.hits++; events.push('hit'); }
      if (st.game >= st.total) {
        if (st.debug || rng() < QUAL_ADVANCE[Math.min(st.hits, 3)]) {
          startPk(st, 'tokyo', rng);
          events.push('qualWin', 'finalStart');
        } else {
          st.mode = 'normal';
          events.push('qualLose');
        }
      }
    } else if (st.mode === 'pk') {
      st.pk.us.push(res.goal);
      st.pk.them.push(rng() < opponentPkRate(setting));
      const won = pkResult(st.pk);
      if (won !== null) {
        if (st.stage === 'tokyo') {
          if (won) { // 都大会優勝は、そのままREGへ
            st.mode = 'reg';
            st.left = REG_GAMES;
            st.bonusGain = 0;
            res.bonus = 'reg';
            events.push('finalWin', 'regStart');
          } else {
            st.mode = 'normal';
            events.push('finalLose');
          }
        } else {
          if (won) { // 全国優勝は、そのままBIGへ
            st.mode = 'big';
            st.left = BIG_GAMES;
            st.bonusGain = 0;
            res.bonus = 'big';
            events.push('champion', 'bigStart');
          } else {
            st.mode = 'normal';
            events.push('matchLose');
          }
        }
      }
    } else if (st.mode === 'at') {
      if (res.goal || flag.type === 'ace') { st.score[0]++; events.push('goal'); }
      else if (rng() < concedeRate(setting, st.round)) { st.score[1]++; events.push('concede'); }
      if (st.game >= st.total) {
        if (st.score[0] > st.score[1]) {
          st.round++;
          startMatch(st, setting, rng);
          events.push('matchWin');
        } else {
          st.mode = 'normal';
          events.push('matchLose');
        }
      }
    } else if (st.mode === 'reg' && st.left <= 0) {
      st.round = 0;
      startMatch(st, setting, rng);
      events.push('regEnd');
    } else if (st.mode === 'big' && st.left <= 0) {
      st.mode = 'normal';
      events.push('bigEnd');
    }
    return Object.assign(res, { events });
  }

  const Slot = {
    FRAMES, SLIP, BET, STRIPS, ORDERS, SETTINGS, ROUNDS, MATCH_GAMES, KICKS, REG_GAMES, BIG_GAMES,
    EVENTS, QUAL_GAMES, QUAL_ADVANCE, qualPassRate, newState, lever, applyPending, control, settle, judge, pkResult, concedeRate, opponentPkRate, entryScale,
  };
  if (typeof module !== 'undefined') module.exports = Slot;
  else root.Slot = Slot;
})(this);
