/* ===================== 基础工具 ===================== */
const $ = (id) => document.getElementById(id);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const shuffle = (a) => { const r = a.slice(); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const norm = (s) => String(s == null ? "" : s).toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]/g, "");
const cnNorm = (s) => String(s == null ? "" : s).replace(/[\s，,。.；;、：:！!？?（）()【】\[\]"'“”‘’]/g, "");
const fmtTime = (sec) => { sec = Math.max(0, Math.floor(sec)); const m = Math.floor(sec / 60), s = sec % 60; return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0"); };
const shortCn = (cn, max = 26) => {
  const parts = String(cn || "").split(/[；;]/).map(s => s.trim()).filter(Boolean);
  let out = parts.slice(0, 2).join("；");
  if (!out) out = String(cn || "").trim();
  if (out.length > max) out = out.slice(0, max - 1) + "…";
  return out;
};
const cnSenses = (cn) => String(cn || "").split(/[；;，,]/).map(s => s.trim()).filter(s => s.length >= 1);

const TYPE_DEF = {
  en2cn: { label: "英译中选择", short: "英译中" },
  cn2en: { label: "中译英选择", short: "中译英" },
  deriv: { label: "词性转换", short: "词性转换" },
  plural: { label: "名词复数", short: "名词复数" },
  past: { label: "动词过去式", short: "过去式" },
  pp: { label: "动词过去分词", short: "过去分词" },
  cloze: { label: "语法填空", short: "语法填空" },
  infl: { label: "词性变形", short: "词性变形" },
  letter: { label: "字母补全", short: "字母补全" }
};
const PLAY_TYPES = ["en2cn", "cn2en", "deriv", "plural", "past", "pp", "cloze"];
const DIFF = {
  easy: { label: "简单", acc: 0.55, delay: 4300, desc: "AI 思考慢，正确率约 55%" },
  normal: { label: "中等", acc: 0.72, delay: 3100, desc: "AI 节奏适中，正确率约 72%" },
  hard: { label: "困难", acc: 0.88, delay: 2050, desc: "AI 反应快，正确率约 88%" }
};
const HISTORY_KEY = "wordArenaHistory_v1";
const SOUND_KEY = "wordArenaSound_v1";
const RANK_KEY = "wordArenaRank_v2";
const PLAYER_KEY = "wordArenaPlayer_v2";
const USER_STORE_KEY = "vocab_quiz_data";
const USER_CURRENT_KEY = "wordArenaCurrentUser_v1";
const USER_NAME_MAX = 8;
const RANK_ENDPOINT = "https://vocab-rank-tuhqhfdecj.cn-hangzhou.fcapp.run";
const RANK_PREFIX = { easy: "【竞技场简单】", normal: "【竞技场中等】", hard: "【竞技场困难】" };

/* ===================== 全局状态 ===================== */
const state = {
  screen: "home",
  mode: "duo",
  difficulty: "normal",
  themeIndex: 0,
  lessonIndex: 0,
  lessonPicked: false,
  range: "unit",
  types: new Set(PLAY_TYPES),
  time: 300,
  hp: 500,
  sound: true,
  playerName: "未注册",
  rankLevel: "normal",
  rankToken: 0,
  pool: [],
  history: []
};
const battle = {
  active: false, over: false, phase: "idle", focusSide: 0,
  hp: [500, 500], maxHp: 500,
  gold: [0, 0], earned: [0, 0], deployCd: [0, 0],
  score: [0, 0], correct: [0, 0], wrong: [0, 0],
  streak: [0, 0], maxStreak: [0, 0],
  q: [null, null], locked: [true, true], qNo: [0, 0],
  typed: ["", ""],
  timeLeft: 300, elapsed: 0, timer: null, aiTimer: null, totalQ: 20,
  pool: [], seen: [new Set(), new Set()],
  units: [[], []], projectiles: [], nextUnitId: 1,
  stats: { spawned: [0, 0], kills: [0, 0], castleHits: [0, 0], castleDmg: [0, 0], goldEarned: [0, 0] },
  raf: null, lastFrame: 0, spawnCd: [0, 0], introTimers: [], msgTimer: null, overTimer: null,
  rankSubmitted: false
};

/* ===================== 音效 ===================== */
let AC = null;
function ac() {
  if (!state.sound) return null;
  try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === "suspended") AC.resume(); return AC; } catch (e) { return null; }
}
function tone(freq, dur = 0.12, type = "sine", vol = 0.08, delay = 0) {
  const c = ac(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, c.currentTime + delay);
  g.gain.exponentialRampToValueAtTime(vol, c.currentTime + delay + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + delay + dur);
  o.connect(g); g.connect(c.destination);
  o.start(c.currentTime + delay); o.stop(c.currentTime + delay + dur + 0.04);
}
let NOISE_BUF = null, NOISE_RATE = 0;
function noiseBurst(dur = 0.12, vol = 0.012, freq = 1400, q = 1.2, delay = 0) {
  const c = ac(); if (!c) return;
  if (!NOISE_BUF || NOISE_RATE !== c.sampleRate) {
    const len = Math.max(1, Math.floor(c.sampleRate * 0.4));
    NOISE_BUF = c.createBuffer(1, len, c.sampleRate);
    const data = NOISE_BUF.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    NOISE_RATE = c.sampleRate;
  }
  const src = c.createBufferSource(), filter = c.createBiquadFilter(), g = c.createGain();
  src.buffer = NOISE_BUF;
  filter.type = "bandpass"; filter.frequency.value = freq; filter.Q.value = q;
  const t = c.currentTime + delay;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter); filter.connect(g); g.connect(c.destination);
  src.start(t); src.stop(t + dur + 0.02);
}
const sfx = {
  _last: Object.create(null),
  _ok(name, gap) {
    if (!state.sound) return false;
    const now = performance.now();
    if ((this._last[name] || 0) + gap > now) return false;
    this._last[name] = now;
    return true;
  },
  hit() { tone(180, 0.12, "square", 0.07); tone(90, 0.18, "sawtooth", 0.04, 0.02); },
  wrong() { tone(140, 0.2, "sawtooth", 0.06); tone(100, 0.25, "square", 0.05, 0.06); },
  start() { tone(392, 0.12, "square", 0.06); tone(523, 0.12, "square", 0.06, 0.1); tone(659, 0.18, "square", 0.07, 0.2); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, "square", 0.07, i * 0.12)); },
  lose() { [392, 330, 262].forEach((f, i) => tone(f, 0.28, "sawtooth", 0.06, i * 0.15)); },
  castle() { tone(110, 0.3, "sawtooth", 0.1); tone(65, 0.42, "square", 0.08, 0.04); tone(220, 0.18, "square", 0.05, 0.02); },
  click() { tone(620, 0.05, "square", 0.03); startBgm(); },
  arrow() {
    if (!this._ok("arrow", 55)) return;
    tone(620, 0.035, "triangle", 0.018);
    tone(300, 0.09, "sawtooth", 0.01, 0.012);
    noiseBurst(0.065, 0.008, 2400, 1.6);
  },
  freeze() {
    if (!this._ok("freeze", 90)) return;
    tone(1568, 0.11, "sine", 0.016);
    tone(2093, 0.14, "sine", 0.01, 0.04);
    tone(784, 0.2, "triangle", 0.008, 0.02);
    noiseBurst(0.14, 0.006, 4600, 2.4);
  },
  burn() {
    if (!this._ok("burn", 100)) return;
    noiseBurst(0.22, 0.013, 820, 0.7);
    tone(98, 0.2, "sawtooth", 0.008);
    tone(62, 0.3, "sine", 0.007, 0.03);
    noiseBurst(0.1, 0.008, 1800, 1.5, 0.04);
  },
  heal() {
    if (!this._ok("heal", 160)) return;
    tone(659.25, 0.14, "sine", 0.018);
    tone(880, 0.16, "sine", 0.013, 0.07);
    tone(1318.5, 0.2, "sine", 0.008, 0.14);
  }
};

/* 轻量中世纪循环 BGM：全部用 WebAudio 合成，无需外部音频文件 */
const bgm = { playing: false, timer: null, step: 0, wanted: false };
const BGM_MELODY = [440, 523.25, 659.25, 587.33, 523.25, 493.88, 440, 392, 349.23, 440, 523.25, 659.25, 587.33, 523.25, 493.88, 392];
const BGM_BASS = [110, 87.31, 130.81, 98];
function bgmNote(freq, dur = 0.28, type = "triangle", vol = 0.016) {
  const c = ac(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.value = freq;
  const t = c.currentTime;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(c.destination);
  o.start(t); o.stop(t + dur + 0.05);
}
function bgmStep() {
  if (!bgm.playing || !state.sound) return;
  const c = ac(); if (!c) return;
  const i = bgm.step++ % 32;
  if (i % 8 === 0) bgmNote(BGM_BASS[(i / 8) | 0], 0.72, "triangle", 0.03);
  if (i % 2 === 0) bgmNote(BGM_MELODY[(i / 2) % 16], 0.24, "triangle", 0.018);
  if (i % 8 === 4) bgmNote(BGM_BASS[(i / 8) | 0] * 2, 0.18, "sine", 0.008);
  if (i % 8 === 0) bgmNote(70, 0.09, "sine", 0.016);
}
function startBgm() {
  if (!state.sound) return;
  bgm.wanted = true;
  const c = ac(); if (!c) return;
  if (bgm.playing) return;
  bgm.playing = true; bgm.step = 0;
  clearInterval(bgm.timer);
  bgm.timer = setInterval(bgmStep, 260);
  bgmStep();
}
function stopBgm() {
  bgm.playing = false;
  bgm.wanted = false;
  clearInterval(bgm.timer); bgm.timer = null;
}

/* ===================== 通用 UI ===================== */
let toastTimer = null;
function toast(msg) {
  const el = $("toast"); el.textContent = msg; el.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 1800);
}
let modalNoDismiss = false;
function openModal(html, opts) {
  modalNoDismiss = !!(opts && opts.noDismiss);
  $("modalBox").classList.toggle("no-close", modalNoDismiss);
  $("modalBody").innerHTML = html;
  $("modalMask").classList.add("open");
}
function closeModal() {
  modalNoDismiss = false;
  $("modalBox").classList.remove("no-close");
  $("modalMask").classList.remove("open");
  userModalAfter = null;
}
let screenTimer = null;
function showScreen(name) {
  state.screen = name;
  const target = document.getElementById("screen-" + name);
  const current = document.querySelector(".screen.active");
  $("worldHome").style.opacity = name === "battle" ? "0" : "1";
  if (!target) return;
  if (screenTimer) { clearTimeout(screenTimer); screenTimer = null; }
  document.querySelectorAll(".screen.screen-in").forEach(s => s.classList.remove("screen-in"));
  if (current === target) return;
  if (!current || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    $$(".screen").forEach(s => s.classList.remove("active", "screen-out", "screen-in"));
    target.classList.add("active");
    return;
  }
  document.querySelectorAll(".screen.screen-out").forEach(s => s.classList.remove("screen-out"));
  current.classList.add("screen-out");
  screenTimer = setTimeout(() => {
    $$(".screen").forEach(s => s.classList.toggle("active", s.id === target.id));
    current.classList.remove("screen-out");
    target.classList.add("screen-in");
    setTimeout(() => target.classList.remove("screen-in"), 20);
    screenTimer = null;
  }, 180);
}
window.addEventListener("pageshow", (e) => {
  if (e.persisted) document.body.classList.remove("page-leaving");
});
document.addEventListener("click", (e) => {
  const back = e.target.closest("#hubBack");
  if (!back || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault(); e.stopPropagation();
  const href = "https://4mfh55wbxs1ku.doubao.link/app/app_17keann35e6";
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { location.href = href; return; }
  document.body.classList.add("page-leaving");
  setTimeout(() => { location.href = href; }, 260);
}, true);
function goHome() {
  stopBattleTimers();
  stopCombat();
  battle.active = false; battle.over = true; battle.phase = "idle";
  battle.introTimers.forEach(clearTimeout); battle.introTimers = [];
  $("battleIntro").classList.remove("show");
  closeModal();
  showScreen("home");
}
/* ===================== 玩家注册 / 多用户 ===================== */
let userDB = { users: {} };
let currentUser = null;
let userModalAfter = null;
let deleteConfirmId = "";

function loadUserDB() {
  try {
    const d = JSON.parse(localStorage.getItem(USER_STORE_KEY) || '{"users":{}}');
    if (!d || typeof d !== "object" || !d.users || typeof d.users !== "object") return { users: {} };
    return d;
  } catch (e) { return { users: {} }; }
}
function saveUserDB() {
  try { localStorage.setItem(USER_STORE_KEY, JSON.stringify(userDB)); } catch (e) {}
}
function ensureArenaStats(u) {
  if (!u.arena || typeof u.arena !== "object") u.arena = {};
  const a = u.arena;
  a.games = Number(a.games) || 0;
  a.soloGames = Number(a.soloGames) || 0;
  a.duoGames = Number(a.duoGames) || 0;
  a.wins = Number(a.wins) || 0;
  a.bestStage = Number(a.bestStage) || 0;
  a.correct = Number(a.correct) || 0;
  a.wrong = Number(a.wrong) || 0;
  a.bestByLevel = a.bestByLevel && typeof a.bestByLevel === "object" ? a.bestByLevel : {};
  return a;
}
function arenaAccuracy(u) {
  const a = ensureArenaStats(u);
  const total = a.correct + a.wrong;
  return total ? Math.round(a.correct / total * 100) : 0;
}
function userName(u) { return String((u && u.name) || "").trim().slice(0, USER_NAME_MAX); }
function userAvatar(u) { return (userName(u)[0] || "?").toUpperCase(); }
function currentUserName() { return currentUser ? currentUser.name : "未注册"; }
function setCurrentUser(id, silent) {
  const u = userDB.users[id];
  if (!u) return false;
  u.name = userName(u) || String(u.name || id).slice(0, USER_NAME_MAX);
  currentUser = { id, name: u.name, avatar: userAvatar(u) };
  state.playerName = u.name;
  try { localStorage.setItem(USER_CURRENT_KEY, id); } catch (e) {}
  updateUserBar();
  if (!silent) toast("当前玩家：" + u.name);
  return true;
}
function updateUserBar() {
  const chip = $("userChip");
  if (!chip) return;
  const u = currentUser ? userDB.users[currentUser.id] : null;
  chip.classList.toggle("registered", !!u);
  if ($("userAvatar")) $("userAvatar").textContent = u ? userAvatar(u) : "?";
  if ($("userName")) $("userName").textContent = u ? u.name : "未注册";
  if ($("userStats")) {
    if (!u) $("userStats").textContent = "点击注册 / 选择玩家";
    else {
      const a = ensureArenaStats(u);
      $("userStats").textContent = a.games ? `最高 ${a.bestStage} 关 · ${a.games} 局 · ${arenaAccuracy(u)}%` : "已注册 · 点击切换";
    }
  }
  if ($("setupUserName")) $("setupUserName").textContent = u ? u.name : "未注册";
  if ($("setupAvatar")) $("setupAvatar").textContent = u ? userAvatar(u) : "?";
}
function initUsers() {
  userDB = loadUserDB();
  // 兼容旧版单昵称：只有明确存过旧昵称时才迁移，避免凭空生成“玩家一”
  if (!Object.keys(userDB.users).length) {
    let oldName = "";
    try { oldName = String(localStorage.getItem(PLAYER_KEY) || "").trim().slice(0, USER_NAME_MAX); } catch (e) {}
    if (oldName && oldName !== "玩家一") {
      userDB.users[oldName] = { name: oldName, totalScore: 0, totalCorrect: 0, totalQuestions: 0, maxCombo: 0, quizRecords: {}, arena: {} };
      saveUserDB();
    }
  }
  let saved = "";
  try { saved = localStorage.getItem(USER_CURRENT_KEY) || ""; } catch (e) {}
  if (saved && userDB.users[saved]) setCurrentUser(saved, true);
  else {
    const ids = Object.keys(userDB.users);
    if (ids.length) setCurrentUser(ids[0], true);
    else { currentUser = null; state.playerName = "未注册"; updateUserBar(); }
  }
}
function requireUser(fn) {
  if (currentUser) { if (typeof fn === "function") fn(); return true; }
  openUserModal(fn);
  toast("先注册或选择玩家，再开始对战");
  return false;
}
function openUserModal(after) {
  userModalAfter = typeof after === "function" ? after : null;
  deleteConfirmId = "";
  renderUserModal();
}
function renderUserModal() {
  const entries = Object.entries(userDB.users);
  const rows = entries.length ? entries.map(([id, u]) => {
    const a = ensureArenaStats(u);
    const on = currentUser && currentUser.id === id;
    return `<div class="user-row ${on ? "on" : ""}" data-user="${esc(id)}">
      <span class="ur-avatar pp-avatar">${esc(userAvatar(u))}</span>
      <span class="ur-main"><b>${esc(u.name)}${on ? " · 当前" : ""}</b><span>${a.games ? `最高 ${a.bestStage} 关 · ${a.games} 局 · 正确率 ${arenaAccuracy(u)}%` : "新玩家 · 还没有对战记录"}</span></span>
      <button class="ur-del" data-del="${esc(u.name)}" title="删除该玩家">✕</button>
    </div>`;
  }).join("") : '<div class="user-empty">还没有玩家，先注册一个昵称吧。</div>';
  openModal(`<h2>注册 / 选择玩家</h2><p class="m-sub">本机玩家档案 · 排行榜显示这里的昵称 · 同名会合并</p>
    <div class="user-list" id="userList">${rows}</div>
    <div class="user-form"><input id="newUserName" maxlength="${USER_NAME_MAX}" autocomplete="off" placeholder="新玩家昵称（最多 ${USER_NAME_MAX} 字）"><button id="addUserBtn">注册玩家</button></div>
    <div class="user-note">${deleteConfirmId ? `再点一次 ✕ 确认删除「${esc(deleteConfirmId)}」` : "昵称只存在这台设备；学生多时一人一个，排行榜才能对上号。"}</div>
    <div class="m-actions"><button class="btn-dark" id="userModalClose">取消</button></div>`);
  $$("#userList [data-user]").forEach(row => row.addEventListener("click", (e) => {
    if (e.target.closest("[data-del]")) return;
    selectUser(row.dataset.user);
  }));
  $$("#userList [data-del]").forEach(btn => btn.addEventListener("click", (e) => {
    e.stopPropagation(); deleteUser(btn.dataset.del);
  }));
  $("addUserBtn").addEventListener("click", addUser);
  $("newUserName").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); addUser(); } });
  $("userModalClose").addEventListener("click", closeModal);
}
function selectUser(id) {
  if (!setCurrentUser(id)) return;
  const after = userModalAfter;
  userModalAfter = null;
  closeModal();
  updateUserBar();
  if (typeof after === "function") setTimeout(after, 0);
}
function addUser() {
  const input = $("newUserName");
  if (!input) return;
  const name = userName({ name: input.value });
  if (!name) { toast("请输入玩家昵称"); input.focus(); return; }
  if (userDB.users[name]) { selectUser(name); toast("已有同名玩家，已直接进入"); return; }
  userDB.users[name] = { name, totalScore: 0, totalCorrect: 0, totalQuestions: 0, maxCombo: 0, quizRecords: {}, arena: {} };
  saveUserDB();
  selectUser(name);
  toast("已注册玩家：" + name);
}
function deleteUser(id) {
  if (!userDB.users[id]) return;
  if (Object.keys(userDB.users).length <= 1) { toast("至少保留一个玩家"); return; }
  if (deleteConfirmId !== id) {
    deleteConfirmId = id;
    renderUserModal();
    toast("再点一次 ✕ 确认删除「" + id + "」");
    return;
  }
  deleteConfirmId = "";
  delete userDB.users[id];
  saveUserDB();
  if (currentUser && currentUser.id === id) {
    currentUser = null;
    const next = Object.keys(userDB.users)[0];
    if (next) setCurrentUser(next, true);
  }
  updateUserBar();
  renderUserModal();
  toast("已删除玩家：" + id);
}
function recordArenaResult(winner, stage, draw) {
  if (!currentUser || !userDB.users[currentUser.id]) return;
  const u = userDB.users[currentUser.id];
  const a = ensureArenaStats(u);
  a.games++;
  const c = Number(battle.correct[0]) || 0, w = Number(battle.wrong[0]) || 0;
  a.correct += c; a.wrong += w;
  if (state.mode === "solo") {
    a.soloGames++;
    if (!draw && winner === 0) a.wins++;
    a.bestStage = Math.max(a.bestStage, Number(stage) || 1);
    a.bestByLevel[state.difficulty] = Math.max(Number(a.bestByLevel[state.difficulty]) || 0, Number(stage) || 1);
  } else a.duoGames++;
  u.arena = a;
  u.maxCombo = Math.max(Number(u.maxCombo) || 0, Number(battle.maxStreak[0]) || 0);
  saveUserDB();
  updateUserBar();
}

function toggleSound() {
  state.sound = !state.sound;
  try { localStorage.setItem(SOUND_KEY, state.sound ? "1" : "0"); } catch (e) {}
  $("homeSound").textContent = state.sound ? "♪" : "✕";
  $("homeSound").setAttribute("aria-pressed", state.sound ? "true" : "false");
  if (state.sound) { sfx.click(); startBgm(); }
  else stopBgm();
}
function toggleFull() {
  try {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen();
    else document.exitFullscreen();
  } catch (e) { toast("当前浏览器不支持全屏"); }
}

/* ===================== 题库 / 选择 / 设置 ===================== */
function theme() { return DATA.themes[state.themeIndex]; }
function lesson() { const t = theme(); return t && t.lessons[state.lessonIndex]; }
function unitWords() { const l = lesson(); return l ? l.words : []; }
function selectedUnitLabel() {
  const t = theme(); if (!t) return "";
  if (state.range === "book") return t.name + " · 整册测试";
  const l = lesson(); return l ? l.name : "";
}
function bookWords() {
  const t = theme(); if (!t) return [];
  const seen = new Set(), out = [];
  t.lessons.forEach(l => l.words.forEach(w => { const k = w.en.toLowerCase(); if (!seen.has(k)) { seen.add(k); out.push(w); } }));
  return out;
}
function poolByRange() { return state.range === "book" ? bookWords() : unitWords(); }

function renderBooks() {
  const box = $("bookList");
  box.innerHTML = DATA.themes.map((t, i) => `<button class="book-item ${i === state.themeIndex ? "on" : ""}" data-book="${i}"><b>${esc(t.name)}</b><span>${t.lessons.length} 个单元</span></button>`).join("");
  $$("#bookList [data-book]").forEach(b => b.addEventListener("click", () => {
    state.themeIndex = Number(b.dataset.book);
    state.lessonIndex = 0; state.lessonPicked = false; state.range = "unit";
    renderBooks(); renderUnits(); updateSelectFoot();
    sfx.click();
  }));
}
function hasHistory(themeName, lessonName) {
  return state.history.some(r => r.theme === themeName && r.lesson === lessonName);
}
function renderUnits() {
  const t = theme(); if (!t) return;
  const wholeDone = hasHistory(t.name, t.name + " · 整册测试");
  const whole = `<button class="unit-card whole ${state.range === "book" ? "on" : ""}" data-whole="1">
    <span class="unit-no">册</span><span class="unit-check"></span>
    <span class="unit-watermark">ALL</span>
    <span class="unit-tag">WHOLE BOOK</span>
    <h3>${esc(t.name)}整册测试</h3>
    <span class="meta">${bookWords().length} 词 · ${t.lessons.length} 个单元合并出题</span>
    <span class="status ${wholeDone ? "done" : ""}">${wholeDone ? "已对战" : "暂无记录"}</span>
    <span class="pick-hint">${state.range === "book" ? "已选择 ✓" : "点击选择整册 →"}</span>
  </button>`;
  $("unitsGrid").innerHTML = whole + t.lessons.map((l, i) => {
    const done = hasHistory(t.name, l.name);
    return `<button class="unit-card ${state.range === "unit" && state.lessonPicked && i === state.lessonIndex ? "on" : ""}" data-unit="${i}">
      <span class="unit-no">${i + 1}</span><span class="unit-check"></span>
      <span class="unit-watermark">${String(i + 1).padStart(2, "0")}</span>
      <span class="unit-tag">UNIT ${i + 1}</span>
      <h3>${esc(l.name.replace(/^Unit\s*\d+\s*/i, ""))}</h3>
      <span class="meta">${l.words.length} 词 · 本单元独立出题</span>
      <span class="status ${done ? "done" : ""}">${done ? "已对战" : "暂无记录"}</span>
      <span class="pick-hint">${state.range === "unit" && state.lessonPicked && i === state.lessonIndex ? "已选择 ✓" : "点击选择此单元 →"}</span>
    </button>`;
  }).join("");
  $$("#unitsGrid [data-whole]").forEach(b => b.addEventListener("click", () => {
    state.range = "book"; state.lessonIndex = 0; state.lessonPicked = true;
    renderUnits(); updateSelectFoot(); sfx.click();
  }));
  $$("#unitsGrid [data-unit]").forEach(b => b.addEventListener("click", () => {
    state.range = "unit";
    state.lessonIndex = Number(b.dataset.unit);
    state.lessonPicked = true;
    renderUnits(); updateSelectFoot(); sfx.click();
  }));
}
function updateSelectFoot() {
  const btn = $("toSetup");
  btn.disabled = !state.lessonPicked;
  if (!state.lessonPicked) $("selectHint").textContent = "先选择一册教材，再选择整册或单元";
  else {
    const n = state.range === "book" ? bookWords().length : unitWords().length;
    $("selectHint").textContent = `已选择：${selectedUnitLabel()}（${n} 词）`;
  }
}
function goSelect() {
  state.lessonPicked = false; state.range = "unit";
  renderBooks(); renderUnits(); updateSelectFoot();
  $("selectSub").textContent = state.mode === "solo" ? `单人模式 · AI ${DIFF[state.difficulty].label}难度` : "双人模式 · 同屏对战";
  showScreen("select");
}
const DERIV_TYPES = ["名词", "形容词", "副词", "动词"];
function inflTypesFor(t) {
  if (t === "plural") return ["复数"];
  if (t === "past") return ["过去式"];
  if (t === "pp") return ["过去分词"];
  if (t === "deriv") return DERIV_TYPES;
  return null;
}
function derivFamily(w) {
  const seen = new Set(), out = [];
  const add = (v) => {
    const s = String(v || "").toLowerCase();
    if (!s || seen.has(s)) return;
    seen.add(s); out.push(s);
  };
  add(w.en);
  for (const x of (w.infl || [])) add(x.word);
  return out;
}
function hasDerivFamily(w) {
  return !!(w && derivFamily(w).length >= 3 && hasInflTypes(w, DERIV_TYPES));
}
function hasInflTypes(w, types) {
  return !!(w.infl && w.infl.some(x => types.includes(x.type)));
}
// 复数题只认词库审计过的真名词复数：responds 是第三人称单数，不是复数。
// plural_q_ok 由构建期词典审计写入；只有“辅音+y / +es / f→ves / 不规则”等
// 有难度的复数才出题，book→books 这种简单 +s 不再单独出题。
const NO_PLURAL={loss:1,beauty:1,strength:1,wisdom:1,confidence:1,patience:1,courage:1,happiness:1,sadness:1,anger:1,love:1,friendship:1,wealth:1,health:1,fun:1,education:1,literature:1,poetry:1,art:1,housework:1,bread:1,milk:1,tea:1,coffee:1,sugar:1,salt:1,paper:1,glass:1,wood:1,iron:1,steel:1,cotton:1,wool:1,silk:1,oil:1,gas:1,air:1,oxygen:1,electricity:1,light:1,heat:1,time:1,space:1,work:1,success:1,failure:1,experience:1};
function pluralEligible(w) {
  return !!(w && w.plural_q_ok === true && !NO_PLURAL[String(w.en||"").toLowerCase()] && hasInflTypes(w, ["复数"]));
}
function verbEligible(w, type) {
  return !!(w && w.verb_ok === true && hasInflTypes(w, inflTypesFor(type)));
}
function typeAvailable(t, pool) {
  if (t === "deriv") return pool.some(w => hasDerivFamily(w));
  if (t === "cloze") return pool.some(w => w.cl && w.cl.length);
  if (t === "plural") return pool.some(pluralEligible);
  if (t === "past" || t === "pp") return pool.some(w => verbEligible(w, t));
  if (t === "infl") return pool.some(w => w.infl && w.infl.length);
  if (t === "letter") return pool.some(w => /^[a-z]{4,12}$/i.test(w.en));
  return pool.length > 0;
}
function updateSetupSummary() {
  if (!$("briefTypes")) return;
  const active = [...state.types].filter(id => TYPE_DEF[id] && typeAvailable(id, poolByRange()));
  $("briefTypes").textContent = active.length;
  $("briefTime").textContent = state.time ? Math.round(state.time / 60) : "不限";
  $("briefTimeUnit").textContent = state.time ? "分钟" : "";
  $("briefHp").textContent = state.hp;
  $("briefTypeTags").textContent = active.map(id => TYPE_DEF[id].short).join(" · ");
}
function renderTypeChips() {
  const pool = poolByRange();
  const box = $("typeChips");
  box.innerHTML = PLAY_TYPES.map(id => {
    const d = TYPE_DEF[id], ok = typeAvailable(id, pool);
    const on = state.types.has(id) && ok;
    return `<button class="chip ${on ? "on" : ""} ${ok ? "" : "disabled"}" data-type="${id}" title="${d.label}"><i></i>${d.short}</button>`;
  }).join("");
  $$("#typeChips [data-type]").forEach(b => b.addEventListener("click", () => {
    const id = b.dataset.type;
    if (!typeAvailable(id, poolByRange())) { toast("本单元没有这种题型的数据"); return; }
    if (state.types.has(id)) {
      if (state.types.size <= 1) { toast("至少保留一种题型"); return; }
      state.types.delete(id);
    } else state.types.add(id);
    renderTypeChips(); sfx.click();
  }));
  updateSetupSummary();
}
function renderRange() {
  if (!$("rangeSeg")) return;
  const uw = unitWords().length, bw = bookWords().length;
  $("unitCount").textContent = uw + " 词";
  $("bookCount").textContent = bw + " 词";
  $("rangeCount").textContent = state.range === "unit" ? `本单元 ${uw} 词` : `整册 ${bw} 词`;
  $$("#rangeSeg button").forEach(b => b.classList.toggle("on", b.dataset.range === state.range));
}
function renderSetup() {
  $("setupSub").textContent = selectedUnitLabel();
  $("setupModeTip").textContent = state.mode === "solo" ? `单人模式 · AI ${DIFF[state.difficulty].label}` : "双人模式 · 同屏对战";
  $$("#rangeSeg button").forEach(b => b.classList.toggle("on", b.dataset.range === state.range));
  $$("#timeSeg button").forEach(b => b.classList.toggle("on", Number(b.dataset.time) === state.time));
  $$("#hpSeg button").forEach(b => b.classList.toggle("on", Number(b.dataset.hp) === state.hp));
  renderRange();
  renderTypeChips();
  const nameRow = $("nameRow");
  if (nameRow) nameRow.style.display = "";
  updateUserBar();
  $("setupNote").textContent = state.mode === "solo"
    ? `你答对赚金币、点兵营出兵；AI 按${DIFF[state.difficulty].label}难度自动答题并买兵。城堡先破或时间结束即结算。`
    : "双方同时作答，答对赚金币，点下方兵营自由出兵；近战自动前排，远程自动后排，清场后才攻城。";
}
function goSetup() {
  const pool = poolByRange();
  if (!pool.length) { toast("当前范围没有可用词条"); return; }
  state.pool = pool;
  renderSetup(); showScreen("setup");
}

/* ===================== 题干生成 ===================== */
function wordPoolFor(side, excludeEn) {
  let pool = battle.pool.filter(w => !excludeEn || w.en.toLowerCase() !== excludeEn);
  if (!pool.length) pool = battle.pool;
  return pool;
}
function pickWordFor(side, type, excludeEn) {
  let pool = wordPoolFor(side, excludeEn);
  const inflTypes = inflTypesFor(type);
  if (type === "plural") pool = pool.filter(pluralEligible);
  else if (inflTypes) pool = pool.filter(w => verbEligible(w, type));
  if (type === "deriv") pool = pool.filter(w => hasDerivFamily(w));
  else if (type === "cloze") pool = pool.filter(w => w.cl && w.cl.length);
  else if (type === "infl") pool = pool.filter(w => w.infl && w.infl.length);
  if (type === "letter") pool = pool.filter(w => /^[a-z]{4,12}$/i.test(w.en));
  if (!pool.length) pool = wordPoolFor(side, excludeEn);
  // avoid repeats per side when possible
  const fresh = pool.filter(w => !battle.seen[side].has(w.en.toLowerCase()));
  const chosen = fresh.length ? pick(fresh) : pick(pool);
  if (battle.seen[side].size > Math.max(20, battle.pool.length - 2)) battle.seen[side].clear();
  battle.seen[side].add(chosen.en.toLowerCase());
  return chosen;
}
function choiceQuestion(type, word, pool) {
  const isEn2Cn = type === "en2cn";
  const answer = isEn2Cn ? shortCn(word.cn) : word.en;
  const key = isEn2Cn ? "cn" : "en";
  const seen = new Set([norm(answer)]);
  const distractors = [];
  for (const w of shuffle(pool)) {
    if (w.en.toLowerCase() === word.en.toLowerCase()) continue;
    const v = isEn2Cn ? shortCn(w.cn) : w.en;
    if (!v || seen.has(norm(v))) continue;
    seen.add(norm(v)); distractors.push(v);
    if (distractors.length >= 3) break;
  }
  while (distractors.length < 3) distractors.push(["以上都不是", "—", "?"][distractors.length]);
  const options = shuffle([answer, ...distractors]);
  return { type, label: TYPE_DEF[type].label, stem: isEn2Cn ? word.en : shortCn(word.cn), sub: isEn2Cn ? "选出正确的中文释义" : "选出正确的英文单词", options, answer, word };
}
const VALID_ALT_PLURALS = {
  index: ["indexes", "indices"], appendix: ["appendixes", "appendices"],
  cactus: ["cactuses", "cacti"], focus: ["focuses", "foci"],
  fungus: ["funguses", "fungi"], nucleus: ["nucleuses", "nuclei"],
  syllabus: ["syllabuses", "syllabi"], curriculum: ["curriculums", "curricula"],
  formula: ["formulas", "formulae"], person: ["people", "persons"],
  die: ["dice", "dies"], penny: ["pence", "pennies"], fish: ["fish", "fishes"],
  deer: ["deer"], sheep: ["sheep"], series: ["series"], species: ["species"],
  aircraft: ["aircraft"], means: ["means"], medium: ["media", "mediums"],
  datum: ["data"], bacterium: ["bacteria"], criterion: ["criteria"],
  phenomenon: ["phenomena"], analysis: ["analyses"], crisis: ["crises"],
  thesis: ["theses"], axis: ["axes"], larva: ["larvae"], alumnus: ["alumni"],
};
const VALID_ALT_VERB_FORMS = {
  learn: ["learned", "learnt"], dream: ["dreamed", "dreamt"],
  burn: ["burned", "burnt"], spell: ["spelled", "spelt"],
  smell: ["smelled", "smelt"], spill: ["spilled", "spilt"],
  leap: ["leaped", "leapt"], plead: ["pleaded", "pled"],
  hang: ["hung", "hanged"], lie: ["lay", "lain", "lied"],
  shine: ["shone", "shined"], wake: ["woke", "waked"],
  fit: ["fit", "fitted"], bet: ["bet", "betted"], quit: ["quit", "quitted"],
  wet: ["wet", "wetted"], wed: ["wed", "wedded"], bid: ["bid", "bade", "bidden"],
  broadcast: ["broadcast", "broadcasted"], forecast: ["forecast", "forecasted"],
  cost: ["cost", "costed"], cut: ["cut"], hit: ["hit"], hurt: ["hurt"],
  let: ["let"], put: ["put"], read: ["read"], set: ["set"], shut: ["shut"],
  split: ["split"], spread: ["spread"], burst: ["burst"], cast: ["cast"],
  thrust: ["thrust"], tear: ["teared"],
};
function wrongInflForms(base, type, correct, word) {
  const b = String(base).toLowerCase(), c = String(correct).toLowerCase(), out = [];
  const add = (s) => {
    const v = String(s || "").toLowerCase();
    if (!v || v === c || out.includes(v) || !/^[a-z][a-z'-]*$/.test(v)) return;
    if (type === "复数") {
      const alts = VALID_ALT_PLURALS[b];
      if (alts && alts.includes(v)) return;
    } else {
      const alts = VALID_ALT_VERB_FORMS[b];
      if (alts && alts.includes(v)) return;
    }
    out.push(v);
  };
  if (type === "复数") {
    add(b + "s"); add(b + "es");
    if (/[^aeiou]y$/.test(b)) { add(b.slice(0, -1) + "ys"); add(b.slice(0, -1) + "yes"); }
    if (/fe$/.test(b)) { add(b.slice(0, -2) + "ves"); add(b.slice(0, -1) + "ves"); }
    else if (/f$/.test(b)) { add(b.slice(0, -1) + "ves"); add(b + "ves"); }
    if (["child", "man", "woman", "tooth", "foot", "mouse", "goose", "ox", "person"].includes(b)) {
      add(b + "en"); add(b + "ren");
    }
    add(b + "ies");
    if (/(s|x|ch|sh)$/.test(b)) { add(b + "ses"); add(b + "shes"); add(b + "ches"); add(b + "xes"); }
    if (/o$/.test(b)) add(b + "os");
    if (/is$/.test(b)) { add(b.slice(0, -2) + "es"); add(b + "ises"); }
    add(b);
  } else if (type === "过去式" || type === "过去分词") {
    add(b + "ed");
    if (/(s|x|ch|sh|o)$/.test(b)) add(b + "es");
    if (/[^aeiou][aeiou][^aeiouwxy]$/.test(b)) add(b + b.slice(-1) + "ing");
    else if (/e$/.test(b)) add(b.slice(0, -1) + "ing");
    else add(b + "ing");
    add(b + "s");
    add(b);
    add(b + "d"); add(b + "ied");
    if (/[^aeiou]y$/.test(b)) add(b.slice(0, -1) + "ied");
    if (/[^aeiou][aeiou][^aeiouwxy]$/.test(b)) add(b + b.slice(-1) + "ed");
    add(b + "es");
  } else {
    return [];
  }
  // Same-root siblings (past/pp/plural) are allowed as distractors; never
  // pull a real form from another word.
  for (const x of ((word && word.infl) || [])) {
    if (x.type === type || !["过去式", "过去分词", "复数"].includes(x.type)) continue;
    add(x.word);
  }
  return out;
}
function clozePosOf(v) {
  const s = String(v || "").toLowerCase();
  if (!s) return "";
  if (/ly$/.test(s)) return "副词";
  if (/ed$/.test(s)) return "过去式";
  if (/ing$/.test(s)) return "现在分词";
  if (/s$/.test(s)) return "复数";
  if (/(tion|sion|ment|ness|ity|ance|ence|ship|hood)$/.test(s)) return "名词";
  if (/(ful|ous|ive|able|ible|al|ic|less)$/.test(s)) return "形容词";
  return "";
}
function clozeFormList(word, answer, base) {
  const seen = new Set([String(answer || "").toLowerCase()]);
  const out = [];
  const add = (type, v) => {
    const s = String(v || "").toLowerCase();
    if (!s || seen.has(s) || !/^[a-z][a-z'-]*$/.test(s)) return;
    seen.add(s); out.push({ type: String(type || ""), word: s });
  };
  for (const x of (word.clForms || [])) add(x.type, x.word);
  for (const x of (word.infl || [])) add(x.type, x.word);
  add("原词", word.en);
  add("提示", base);
  return out;
}
function clozeTypeOf(word, form) {
  const f = String(form || "").toLowerCase();
  for (const list of [word.clForms || [], word.infl || []]) {
    const hit = list.find(x => String(x.word).toLowerCase() === f);
    if (hit && hit.type && !["原词", "答案", "提示"].includes(hit.type)) return hit.type;
  }
  return clozePosOf(f);
}
function clozePlural(b) {
  if (/[^aeiou]y$/.test(b)) return b.slice(0, -1) + "ies";
  if (/(s|x|ch|sh)$/.test(b)) return b + "es";
  return b + "s";
}
// 只生成英语里常见的同源词形，避免 potentialily / improveive 这类假词。
function clozeMorphForms(base, baseType, answer, answerType) {
  const b = String(base || "").toLowerCase();
  const a = String(answer || "").toLowerCase();
  const out = [];
  const add = (v) => {
    const s = String(v || "").toLowerCase();
    if (!s || s === a || out.includes(s) || !/^[a-z][a-z'-]*$/.test(s)) return;
    out.push(s);
  };
  const isVerb = ["动词", "过去式", "过去分词", "现在分词"].includes(baseType);
  if (isVerb) {
    add(clozePlural(b));
    add(/e$/.test(b) ? b.slice(0, -1) + "ing" : b + "ing");
    add(/e$/.test(b) ? b + "d" : /[^aeiou]y$/.test(b) ? b.slice(0, -1) + "ied" : b + "ed");
    add(b + "ment");
    add(b + "er");
  } else if (baseType === "形容词") {
    add(/y$/.test(b) ? b.slice(0, -1) + "ily" : b + "ly");
    add(b + "ness");
    add(/al$/.test(b) ? b.slice(0, -2) + "ality" : b + "ity");
  } else if (baseType === "名词") {
    add(clozePlural(b));
    add(b + "al");
    add(b + "ous");
    add(b + "ive");
    add(b + "ity");
  } else {
    add(clozePlural(b));
    add(/e$/.test(b) ? b.slice(0, -1) + "ing" : b + "ing");
    add(/e$/.test(b) ? b + "d" : b + "ed");
    add(b + "ly");
    add(b + "ness");
    add(b + "ment");
  }
  // distant → distantly 这类由答案本身派生的真实形式，补足第四个选项。
  if (answerType === "形容词" && !["动词", "过去式", "过去分词", "现在分词"].includes(baseType)) add(a + "ly");
  if (answerType === "名词") add(clozePlural(a));
  return out;
}
function clozeQuestion(word, pool) {
  const c = pick(word.cl || []);
  if (!c) return choiceQuestion("en2cn", word, pool);
  const answer = String(c[1] || "").toLowerCase();
  const base = String(c[2] || word.en).toLowerCase();
  if (!answer || !base) return choiceQuestion("en2cn", word, pool);
  if (NO_PLURAL[String(word.en||"").toLowerCase()] && (word.infl||[]).some(x => x.type === "复数" && String(x.word||"").toLowerCase() === answer)) return choiceQuestion("en2cn", word, pool);
  const answerType = clozeTypeOf(word, answer) || clozePosOf(answer);
  const seen = new Set([answer]);
  const distractors = [];
  const push = (v) => {
    const s = String(v || "").toLowerCase();
    if (!s || s === answer || seen.has(s) || distractors.length >= 3) return;
    if (!/^[a-z][a-z'-]*$/.test(s)) return;
    seen.add(s); distractors.push(s);
  };
  // 只用同一词族里真实存在的词形，保证选项都是同源词且不是生造词。
  for (const x of shuffle(clozeFormList(word, answer, base))) push(x.word);
  // 极少数词族只有三个词形时，允许三选一；不硬塞无关词。
  if (distractors.length < 2) {
    for (const w of shuffle(pool)) {
      if (distractors.length >= 2) break;
      for (const x of shuffle(w.infl || [])) {
        if (answerType && x.type !== answerType) continue;
        push(x.word);
        if (distractors.length >= 2) break;
      }
    }
  }
  while (distractors.length < 2) distractors.push(["—", "?"][distractors.length]);
  return {
    type: "cloze", label: TYPE_DEF.cloze.label,
    stem: `${c[0]}（${base}）`,
    sub: "用正确形式填空 · 选出同源的正确词形",
    options: shuffle([answer, ...distractors]), answer, word, cloze: c
  };
}
const REAL_FORM_CACHE = Object.create(null);
function realFormPool(type) {
  if (REAL_FORM_CACHE[type]) return REAL_FORM_CACHE[type];
  const seen = new Set(), out = [];
  DATA.themes.forEach(t => t.lessons.forEach(l => l.words.forEach(w => {
    if (type === "复数" && !pluralEligible(w)) return;
    (w.infl || []).forEach(x => {
      if (x.type !== type) return;
      const v = String(x.word || "").toLowerCase();
      if (!v || seen.has(v)) return;
      seen.add(v); out.push(v);
    });
  })));
  REAL_FORM_CACHE[type] = out;
  return out;
}
function inflQuestion(word, pool, forcedTypes = null, typeId = "infl") {
  if (typeId === "plural" && !pluralEligible(word)) return choiceQuestion("en2cn", word, pool);
  if ((typeId === "past" || typeId === "pp") && !verbEligible(word, typeId)) return choiceQuestion("en2cn", word, pool);
  const countByType = {};
  for (const w of pool) for (const x of (w.infl || [])) countByType[x.type] = (countByType[x.type] || 0) + 1;
  const candidates = (word.infl || []).filter(x => !forcedTypes || forcedTypes.includes(x.type));
  if (!candidates.length) return choiceQuestion("en2cn", word, pool);
  const good = candidates.filter(x => (countByType[x.type] || 0) >= 4);
  const f = pick(good.length ? good : candidates);
  const answer = f.word;
  const isDeriv = typeId === "deriv";
  // 词族太小的词不出词性转换，避免只剩两个选项。
  if (isDeriv && derivFamily(word).length < 3) return choiceQuestion("en2cn", word, pool);
  const seen = new Set([answer.toLowerCase()]);
  const distractors = [];
  const allowedTypes = forcedTypes || null;
  const push = (v) => {
    const s = String(v || "").toLowerCase();
    if (!s || s === answer.toLowerCase() || seen.has(s) || distractors.length >= 3) return;
    seen.add(s); distractors.push(s);
  };
  if (isDeriv) {
    // 词性转换只从同一个词的词族里出选项：success / successful / succeed / successfully。
    // 同一种词性只保留正确答案，避免出现两个都算对的选项（如 focused / unfocused）。
    const formType = new Map((word.infl || []).map(x => [String(x.word).toLowerCase(), x.type]));
    for (const v of shuffle(derivFamily(word))) {
      const t = formType.get(v);
      if (t && t === f.type) continue;
      push(v);
    }
  } else {
    // 只从当前词的词根生成形近错误项：stop → stopped / stoped / stops。
    // 不再从全库拉 boned、abused、cured 这类与题干无关的词。
    wrongInflForms(word.en, f.type, answer, word).forEach(push);
    for (const x of (word.infl || [])) {
      if (x.type !== f.type) push(x.word);
    }
    while (distractors.length < 3) distractors.push(["—", "?", "…"][distractors.length]);
  }
  const sub = isDeriv ? "选出同源的正确词形"
    : typeId === "plural" ? "选出正确的复数形式"
    : typeId === "past" ? "选出正确的过去式"
    : typeId === "pp" ? "选出正确的过去分词"
    : "选出正确的词形";
  return { type: typeId, label: TYPE_DEF[typeId].label, stem: `${word.en} 的${f.type}是？`, sub, options: shuffle([answer, ...distractors]), answer, word, inflType: f.type };
}
function letterQuestion(word, pool) {
  const raw = word.en;
  const len = raw.length;
  const chunkLen = len >= 6 && Math.random() < 0.42 ? 2 : 1;
  const pos = 1 + Math.floor(Math.random() * Math.max(1, len - chunkLen - 1));
  const correct = raw.slice(pos, pos + chunkLen).toLowerCase();
  const mask = raw.slice(0, pos) + "?".repeat(chunkLen) + raw.slice(pos + chunkLen);
  const seen = new Set([correct.toLowerCase()]);
  const distractors = [];
  const bank = ["a", "e", "i", "o", "u", "ea", "ee", "oo", "ou", "ai", "ay", "ck", "th", "sh", "ch", "ph", "wh", "er", "or", "ed", "ing", "tion", "sion"];
  for (const v of shuffle(bank)) {
    if (v.length !== chunkLen || seen.has(v)) continue;
    seen.add(v); distractors.push(v);
    if (distractors.length >= 2) break;
  }
  for (const w of shuffle(pool)) {
    if (distractors.length >= 3 || w.en.length !== len) continue;
    const v = w.en.slice(pos, pos + chunkLen).toLowerCase();
    if (!v || seen.has(v)) continue;
    seen.add(v); distractors.push(v);
  }
  while (distractors.length < 3) distractors.push("—");
  return { type: "letter", label: TYPE_DEF.letter.label, stem: mask, sub: `补全单词 · ${shortCn(word.cn, 22)}`, options: shuffle([correct, ...distractors]), answer: correct, word, mask };
}
function writeQuestion(type, word) {
  const isEn = type === "cn2en-write";
  const answer = isEn ? word.en : shortCn(word.cn);
  return {
    type, label: TYPE_DEF[type].label,
    stem: isEn ? shortCn(word.cn) : word.en,
    sub: isEn ? "写出对应的英文单词" : "写出任意一个中文释义",
    options: null, answer, accept: isEn ? [word.en] : cnSenses(word.cn),
    mode: isEn ? "en" : "zh", word
  };
}
function makeQuestion(side) {
  // 与《单词拳皇》一致：英译中、中译英、词性转换、名词复数、语法填空，全部四选一，默认自动混合。
  const other = battle.q[1 - side];
  const exclude = other ? other.word.en : null;
  const available = [...state.types].filter(t => typeAvailable(t, battle.pool));
  const type = available.length ? pick(available) : "en2cn";
  const word = pickWordFor(side, type, exclude);
  if (type === "cloze") return clozeQuestion(word, battle.pool);
  if (type === "deriv" || type === "plural" || type === "past" || type === "pp") return inflQuestion(word, battle.pool, inflTypesFor(type), type);
  return choiceQuestion(type, word, battle.pool);
}

/* ===================== 渲染战场 ===================== */
const UNIT_DEF = {
  // 近战：血厚、伤害低，靠身板和特效抗线
  swordsman: { name: "剑士", short: "剑", sym: "unitInfantry", role: "melee", cost: 40, hp: 150, atk: 9, range: 4.9, speed: 5.4, cd: 1.05, castleRange: 4.8, fx: "none", fxLabel: "廉价抗线" },
  guardian: { name: "盾卫", short: "盾", sym: "unitGuardian", role: "melee", cost: 75, hp: 320, atk: 6, range: 4.7, speed: 4.0, cd: 1.35, castleRange: 4.6, aura: 9, auraReduce: 0.15, fx: "aura", fxLabel: "护盾光环" },
  berserker: { name: "狂战士", short: "狂", sym: "unitBerserker", role: "melee", cost: 110, hp: 190, atk: 26, range: 4.9, speed: 5.8, cd: 0.95, castleRange: 4.8, lifesteal: 0.3, enrage: 0.25, fx: "lifesteal", fxLabel: "吸血 · 残血狂暴" },
  // 远程：血少、伤害高，贵的有减速 / 灼烧
  archer: { name: "弓手", short: "弓", sym: "unitArcher", role: "ranged", cost: 55, hp: 55, atk: 24, range: 13, speed: 4.4, cd: 1.15, castleRange: 10.5, projectile: "arrow", fx: "none", fxLabel: "单体高伤" },
  frost: { name: "冰法师", short: "冰", sym: "unitFrost", role: "ranged", cost: 120, hp: 60, atk: 30, range: 15, speed: 3.3, cd: 1.85, castleRange: 11.5, projectile: "orb", slow: 0.3, slowTime: 1.6, fx: "slow", fxLabel: "命中减速" },
  pyro: { name: "火法师", short: "火", sym: "unitPyro", role: "ranged", cost: 150, hp: 75, atk: 40, range: 17, speed: 3.0, cd: 2.1, castleRange: 14.5, projectile: "orb", splash: 5.5, burn: 6, burnTime: 3, fx: "burn", fxLabel: "灼烧 · 溅射" }
};
const UNIT_KEYS = ["swordsman", "guardian", "berserker", "archer", "frost", "pyro"];
const GOLD_BASE = 45, GOLD_STEP = 5, GOLD_MAX_BONUS = 30;
const LANE_TOP = [63, 63, 63];
function goldGain(side) { return GOLD_BASE + Math.min(GOLD_MAX_BONUS, battle.streak[side] * GOLD_STEP); }
function activeUnits(side) { return battle.units[side].filter(u => !u.dead); }
function renderHp() {
  [0, 1].forEach(i => {
    const ratio = clamp(battle.hp[i] / battle.maxHp, 0, 1);
    $("hpFill" + (i + 1)).style.width = (ratio * 100) + "%";
    $("hpNum" + (i + 1)).textContent = Math.ceil(battle.hp[i]);
    $("hpBar" + (i + 1)).classList.toggle("low", ratio <= 0.28);
    const castle = $(i === 0 ? "castleA" : "castleB");
    if (castle) {
      castle.classList.toggle("damaged", ratio <= 0.6);
      castle.classList.toggle("critical", ratio <= 0.28);
    }
  });
}
function renderScore() {
  [0, 1].forEach(i => {
    const el = $("score" + (i + 1));
    if (el) el.textContent = battle.score[i] + " 分";
  });
}
function renderArmy(full = false) {
  [0, 1].forEach(i => {
    const el = $("combo" + (i + 1));
    if (el) el.innerHTML = `<b>${battle.streak[i]}</b> 连击 · 答对 +${goldGain(i)} 金币`;
    const g = $("gold" + (i + 1));
    if (g) { const b = g.querySelector("b"); if (b) b.textContent = battle.gold[i]; }
  });
  // 出兵时只更新“买得起/买不起”的状态，不重建整个兵营。
  // 重建按钮会打断连续点击，也会在单位多时制造大量无谓 DOM 开销。
  if (full) renderBarracks();
  else syncBarracks();
}
function syncBarracks() {
  [0, 1].forEach(side => {
    const box = $("barracks" + (side + 1));
    if (!box) return;
    box.querySelectorAll(".ucard").forEach(btn => {
      const d = UNIT_DEF[btn.dataset.kind];
      if (d) btn.classList.toggle("poor", battle.gold[side] < d.cost);
    });
  });
}
function renderBarracks() {
  [0, 1].forEach(side => {
    const box = $("barracks" + (side + 1));
    if (!box) return;
    box.classList.toggle("ai", side === 1 && state.mode === "solo");
    box.innerHTML = UNIT_KEYS.map(k => {
      const d = UNIT_DEF[k];
      const poor = battle.gold[side] < d.cost;
      return `<button class="ucard ${d.role} ${poor ? "poor" : ""}" type="button" data-kind="${k}" title="${d.name}｜${d.hp} HP · ${d.atk} 攻｜${d.fxLabel}">
        <span class="uc-ico"><svg viewBox="0 0 100 100" aria-hidden="true"><use href="#${d.sym}"/></svg></span>
        <span class="uc-txt"><b>${d.name}</b><small>${d.fxLabel}</small></span>
        <span class="uc-cost"><i></i>${d.cost}</span>
      </button>`;
    }).join("");
    box.querySelectorAll(".ucard").forEach(btn => {
      btn.addEventListener("click", () => deployUnit(side, btn.dataset.kind));
    });
  });
}
function deployUnit(side, kind, auto = false) {
  if (!battle.active || battle.over || battle.phase !== "fight") { toast("开战后才能出兵"); return false; }
  if (side === 1 && state.mode === "solo" && !auto) return false;
  const def = UNIT_DEF[kind]; if (!def) return false;
  const now = performance.now();
  if (now < (battle.deployCd[side] || 0)) return false;
  if (battle.gold[side] < def.cost) { toast(`金币不足：${def.name}需要 ${def.cost}`); return false; }
  const u = spawnUnit(side, kind);
  if (!u) return false;
  battle.gold[side] -= def.cost;
  battle.deployCd[side] = now + 160;
  setBattleMsg(`${side === 0 ? "A" : "B"} 队花 ${def.cost} 金币，派出${def.name}`, 1500);
  renderArmy();
  return true;
}
function maybeAiDeploy() {
  if (state.mode !== "solo" || !battle.active || battle.over || battle.phase !== "fight") return;
  const affordable = UNIT_KEYS.filter(k => battle.gold[1] >= UNIT_DEF[k].cost);
  if (!affordable.length) return;
  let pool = affordable;
  if (battle.difficulty === "hard") pool = affordable.filter(k => UNIT_DEF[k].role === "ranged");
  else if (battle.difficulty === "easy") pool = affordable.filter(k => UNIT_DEF[k].cost <= 75);
  if (!pool.length) pool = affordable;
  const kind = pool[Math.floor(Math.random() * pool.length)];
  deployUnit(1, kind, true);
  if (battle.gold[1] >= 90 && Math.random() < 0.55) setTimeout(maybeAiDeploy, 950);
}
function renderProgress() {
  const n = Math.max(1, battle.qNo[0], battle.qNo[1]);
  const pct = clamp(n / battle.totalQ * 100, 4, 100);
  $("progressFill").style.width = pct + "%";
  const t0 = battle.q[0] ? TYPE_DEF[battle.q[0].type].label : "准备中";
  const t1 = battle.q[1] ? TYPE_DEF[battle.q[1].type].label : "准备中";
  const a0 = activeUnits(0).length, a1 = activeUnits(1).length;
  $("progressTxt").textContent = state.mode === "duo"
    ? `第 ${n} / ${battle.totalQ} 题 · A ${t0} · B ${t1} · 场上 A ${a0} / B ${a1} 兵`
    : `第 ${Math.max(1, battle.qNo[0] || 1)} 关 · ${t0} · 答对 ${battle.correct[0]} · 场上 ${a0} / ${a1} 兵`;
}
function setBattleMsg(msg, ms = 1700) {
  const el = $("progressTxt");
  if (!el) return;
  el.textContent = msg;
  clearTimeout(battle.msgTimer);
  battle.msgTimer = setTimeout(() => { if (battle.active && !battle.over) renderProgress(); }, ms);
}
function floatText(x, y, text, cls = "") {
  const layer = $("effectLayer");
  if (!layer) return;
  const el = document.createElement("div");
  el.className = "dmg-float " + cls;
  el.textContent = text;
  el.style.left = x + "%"; el.style.top = y + "%";
  layer.appendChild(el);
  setTimeout(() => el.remove(), 1000);
}
function placeUnit(u) {
  if (!u || !u.el) return;
  u.el.style.left = u.x + "%";
  u.el.style.top = u.y + "%";
  u.el.style.zIndex = String(Math.round(u.y * 10));
}
function unitEl(u) {
  const def = UNIT_DEF[u.kind];
  const el = document.createElement("div");
  el.className = `unit walking spawn ${u.side === 0 ? "side-a" : "side-b"} kind-${u.kind}`;
  el.innerHTML = `<div class="unit-inner"><span class="unit-tier">${UNIT_DEF[u.kind].short}</span>
    <svg viewBox="0 0 100 100" aria-hidden="true"><use href="#${def.sym}"/></svg>
    <span class="unit-hp"><i></i></span></div>`;
  // 先把 el 挂到单位对象上，再 placeUnit；否则 placeUnit 会在 u.el 为空时直接 return，
  // 新兵就会停在左上角 (0,0) 不落到出生点。
  u.el = el;
  $("unitsLayer").appendChild(el);
  placeUnit(u);
  u.mode = "walk";
  setTimeout(() => { if (u.el) u.el.classList.remove("spawn"); }, 420);
  return el;
}
function setUnitMode(u, mode) {
  if (!u || u.mode === mode) return;
  u.mode = mode;
  if (!u.el) return;
  if (!u.el.style.left) placeUnit(u);
  u.el.classList.toggle("walking", mode === "walk");
  u.el.classList.toggle("fighting", mode === "fight");
  u.el.classList.toggle("siege", mode === "siege");
}
function unitDust(u) {
  if (!u || !u.el) return;
  const now = performance.now();
  if (now - (u.lastDust || 0) < 230) return;
  u.lastDust = now;
  const layer = $("effectLayer"); if (!layer) return;
  const d = document.createElement("i");
  d.className = "dust";
  d.style.left = (u.x + (Math.random() * 2.4 - 1.2)) + "%";
  d.style.top = (u.y + 8) + "%";
  layer.appendChild(d);
  setTimeout(() => d.remove(), 700);
}
function gatePulse(side) {
  const el = $(side === 0 ? "castleA" : "castleB");
  if (!el) return;
  el.classList.remove("gate-open"); void el.offsetWidth; el.classList.add("gate-open");
  clearTimeout(el._gateT);
  el._gateT = setTimeout(() => el.classList.remove("gate-open"), 760);
}
function slashFx(u, target) {
  const layer = $("effectLayer"); if (!layer || !target) return;
  // 重剑挥砍：主弧光 + 0.06s 后的余波，形成米拉奇式大剑劈砍
  [0, 1].forEach(i => {
    const fx = document.createElement("i");
    fx.className = "slash-fx " + (u.side === 0 ? "a" : "b") + (i ? " echo" : "");
    fx.style.left = clamp(target.x, 8, 92) + "%";
    fx.style.top = clamp(target.y - 1, 20, 88) + "%";
    if (i) fx.style.animationDelay = ".06s";
    layer.appendChild(fx);
    setTimeout(() => fx.remove(), 380);
  });
}
function hitSpark(target) {
  const layer = $("effectLayer"); if (!layer || !target) return;
  const fx = document.createElement("i");
  fx.className = "hit-spark " + (target.side === 0 ? "a" : "b");
  fx.style.left = target.x + "%";
  fx.style.top = target.y + "%";
  layer.appendChild(fx);
  setTimeout(() => fx.remove(), 380);
}
function muzzleFx(u, magic = false) {
  const layer = $("effectLayer"); if (!layer || !u) return;
  const fx = document.createElement("i");
  fx.className = "muzzle" + (magic ? " magic kind-" + u.kind : "");
  fx.style.left = clamp(u.x + (u.side === 0 ? 4.5 : -4.5), 8, 92) + "%";
  fx.style.top = (u.y - 7) + "%";
  layer.appendChild(fx);
  setTimeout(() => fx.remove(), magic ? 420 : 300);
}
function updateUnitBar(u) {
  if (!u.el) return;
  const bar = u.el.querySelector(".unit-hp i");
  if (bar) bar.style.width = clamp(u.hp / u.maxHp, 0, 1) * 100 + "%";
  u.el.classList.toggle("hurt", u.hp / u.maxHp <= 0.35);
  u.el.classList.toggle("enraged", u.kind === "berserker" && u.hp / u.maxHp < 0.4);
}
function spawnUnit(side, kindOverride) {
  const kind = UNIT_DEF[kindOverride] ? kindOverride : "swordsman";
  const def = UNIT_DEF[kind];
  // 大草坪：完全不设固定路线。出生点只在城门前，之后按敌我位置自由走位。
  const base = side === 0 ? 15.8 : 84.2;
  const offset = Math.random() * 1.6 - 0.8;
  let y = 46 + Math.random() * 33;
  // 尽量避免一出生就叠在同一条线上，但不再使用固定站位带。
  for (let i = 0; i < 12; i++) {
    const cand = 46 + Math.random() * 33;
    const minGap = activeUnits(side).reduce((m, u) => Math.min(m, Math.abs(u.y - cand)), 99);
    if (minGap > 7.2) { y = cand; break; }
  }
  const u = {
    id: battle.nextUnitId++, side, kind,
    x: clamp(base + offset, 12, 88), y,
    hp: def.hp, maxHp: def.hp,
    atk: def.atk, range: def.range, speed: def.speed, cd: 0.25 + Math.random() * 0.35,
    castleRange: def.castleRange, lifesteal: def.lifesteal || 0, dead: false, el: null, born: performance.now(),
    slow: 0, slowFactor: 0, burn: 0, burnDps: 0, burnBy: null, burnAcc: 0
  };
  u.el = unitEl(u);
  battle.units[side].push(u);
  battle.stats.spawned[side]++;
  updateUnitBar(u);
  gatePulse(side);
  renderProgress();
  return u;
}
function showComboBanner(side, kind) {
  const el = $("comboBanner"); if (!el) return;
  const def = UNIT_DEF[kind];
  const team = side === 0 ? "A 队" : "B 队";
  el.className = "combo-banner show " + (side === 0 ? "a" : "b") + " tier-" + kind;
  el.innerHTML = `<b>${team} · ${battle.streak[side]} 连击</b><span>${def.name}出击</span>`;
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove("show"), 1500);
}
function killUnit(u, bySide) {
  if (!u || u.dead) return;
  u.dead = true;
  battle.stats.kills[bySide] = (battle.stats.kills[bySide] || 0) + 1;
  renderProgress();
  if (u.el) {
    u.el.classList.add("dead");
    setTimeout(() => { u.el && u.el.remove(); u.el = null; }, 620);
  }
  const idx = battle.units[u.side].indexOf(u);
  if (idx >= 0) setTimeout(() => { const j = battle.units[u.side].indexOf(u); if (j >= 0) battle.units[u.side].splice(j, 1); }, 650);
}
function damageUnit(target, dmg, bySide, source = null, dot = false) {
  if (!target || target.dead) return 0;
  if (!dot) hitSpark(target);
  let crit = false;
  if (!dot && Math.random() < 0.15) { crit = true; dmg = Math.round(dmg * 1.55); }
  // 盾卫光环：附近友军受到的伤害降低；盾卫自己也有 10% 格挡
  let guard = 0;
  if (target.kind === "guardian") guard = 0.10;
  else {
    const g = activeUnits(target.side).find(u => u.kind === "guardian" && Math.abs(u.x - target.x) <= (UNIT_DEF.guardian.aura || 9));
    if (g) guard = UNIT_DEF.guardian.auraReduce || 0.15;
  }
  if (guard) dmg = Math.max(1, Math.round(dmg * (1 - guard)));
  target.hp -= dmg;
  updateUnitBar(target);
  if (target.el) {
    target.el.classList.add("hit");
    setTimeout(() => target.el && target.el.classList.remove("hit"), 180);
  }
  const fx = (Math.random() * 2 - 1) * 1.6;
  if (dot) floatText(target.x + fx, target.y - 6, "-" + dmg, "unit-dmg burn-dmg");
  else floatText(target.x + fx, target.y - 6 - Math.random() * 3, (crit ? "暴击 -" : "-") + dmg, crit ? "unit-dmg crit" : "unit-dmg");
  if (!dot) sfx.hit();
  // 狂战士吸血：造成多少伤害，按比例回复自身
  if (source && !source.dead && source.lifesteal && dmg > 0) {
    const heal = Math.round(dmg * source.lifesteal);
    if (heal > 0) {
      const before = source.hp;
      source.hp = Math.min(source.maxHp, source.hp + heal);
      const gained = Math.round(source.hp - before);
      if (gained > 0) {
        updateUnitBar(source);
        floatText(source.x, source.y - 8, "+" + gained, "heal-dmg");
        sfx.heal();
      }
    }
  }
  if (target.hp <= 0) killUnit(target, bySide);
  return dmg;
}
function applyProjectileEffect(p, target) {
  if (!target || target.dead) return;
  const def = UNIT_DEF[p.kind]; if (!def) return;
  if (def.slow) {
    target.slow = Math.max(target.slow || 0, def.slowTime || 2);
    target.slowFactor = Math.max(target.slowFactor || 0, def.slow);
    if (target.el) target.el.classList.add("chilled");
    floatText(target.x, target.y - 12, "减速", "slow-txt");
  }
  if (def.burn) {
    target.burn = Math.max(target.burn || 0, def.burnTime || 3);
    target.burnDps = Math.max(target.burnDps || 0, def.burn);
    target.burnBy = p.side;
    target.burnAcc = 0;
    if (target.el) target.el.classList.add("burning");
  }
}
function spawnProjectile(from, target, side, kind, dmg) {
  const def = UNIT_DEF[kind];
  const ptype = def.projectile || "arrow";
  const p = {
    side, kind, ptype, source: from, x: from.x, y: from.y - 2, x1: from.x, y1: from.y - 2,
    x2: target.x, y2: target.y, target, t: 0, dur: ptype === "orb" ? 0.46 : 0.28,
    dmg: dmg == null ? def.atk : dmg, splash: def.splash || 0
  };
  const el = document.createElement("div");
  el.className = "projectile " + ptype + " kind-" + kind;
  el.style.left = p.x + "%"; el.style.top = p.y + "%";
  $("projectileLayer").appendChild(el);
  p.el = el;
  battle.projectiles.push(p);
  if (ptype === "arrow") sfx.arrow();
}
function impactProjectile(p) {
  if (p.el) { p.el.remove(); p.el = null; }
  if (p.kind === "frost") sfx.freeze();
  else if (p.kind === "pyro") sfx.burn();
  const idx = battle.projectiles.indexOf(p); if (idx >= 0) battle.projectiles.splice(idx, 1);
  if (p.ptype === "orb") {
    if (p.target && !p.target.dead) {
      applyProjectileEffect(p, p.target);
      damageUnit(p.target, p.dmg, p.side, p.source);
    }
    if (p.splash > 0) activeUnits(1 - p.side).forEach(u => {
      if (u === p.target || u.dead) return;
      if (Math.abs(u.x - p.x2) <= p.splash && Math.abs(u.y - p.y2) <= 20) {
        applyProjectileEffect(p, u);
        damageUnit(u, Math.max(5, Math.round(p.dmg * 0.45)), p.side, p.source);
      }
    });
    const el = document.createElement("div"); el.className = "blast magic kind-" + p.kind; el.style.left = p.x2 + "%"; el.style.top = p.y2 + "%";
    $("effectLayer").appendChild(el); setTimeout(() => el.remove(), 520);
  } else if (p.target && !p.target.dead) {
    damageUnit(p.target, p.dmg, p.side, p.source);
  }
}
function castleHit(side, dmg, bySide) {
  battle.hp[side] = Math.max(0, battle.hp[side] - dmg);
  battle.stats.castleHits[bySide]++;
  battle.stats.castleDmg[bySide] += dmg;
  renderHp();
  const fx = $(side === 0 ? "castleHitA" : "castleHitB");
  if (fx) { fx.classList.remove("on"); void fx.offsetWidth; fx.classList.add("on"); }
  const c = $(side === 0 ? "castleA" : "castleB");
  if (c) { c.classList.remove("shake"); void c.offsetWidth; c.classList.add("shake"); }
  floatText(side === 0 ? 12 : 88, 28, "-" + dmg, "castle-dmg");
  shakeField();
  sfx.castle();
  setBattleMsg(`${bySide === 0 ? "A" : "B"} 队小兵攻到城门，${side === 0 ? "A" : "B"} 队城堡 -${dmg} HP`, 1600);
  if (battle.hp[side] <= 0 && !battle.over) {
    battle.phase = "ending";
    battle.locked = [true, true];
    stopBattleTimers();
    clearTimeout(battle.overTimer);
    battle.overTimer = setTimeout(() => endBattle("ko"), 1100);
  }
}
function attackUnit(u, target) {
  if (!target || target.dead) return;
  if (u.el) { u.el.classList.add("atk"); setTimeout(() => u.el && u.el.classList.remove("atk"), 420); }
  const def = UNIT_DEF[u.kind];
  const dmg = u.kind === "berserker" && u.hp / u.maxHp < 0.4 ? Math.round(u.atk * (1 + (def.enrage || 0))) : u.atk;
  if (def.role === "melee") {
    slashFx(u, target);
    damageUnit(target, dmg, u.side, u);
  } else {
    if (def.projectile === "orb") muzzleFx(u, true);
    spawnProjectile(u, target, u.side, u.kind, dmg);
  }
}
function attackCastle(u, side) {
  if (u.el) { u.el.classList.add("atk"); setTimeout(() => u.el && u.el.classList.remove("atk"), 420); }
  const def = UNIT_DEF[u.kind];
  const dmg = u.kind === "berserker" && u.hp / u.maxHp < 0.4 ? Math.round(u.atk * (1 + (def.enrage || 0))) : u.atk;
  if (def.role === "melee") {
    slashFx(u, { x: side === 0 ? 12 : 88, y: 40 });
    castleHit(side, dmg, u.side);
  } else {
    const ptype = def.projectile || "arrow";
    if (ptype === "orb") muzzleFx(u, true);
    // 目标城堡在左侧时 x=12，在右侧时 x=88；不能反过来，否则子弹会飞回自己家
    const fake = { x: side === 0 ? 12 : 88, y: 34, dead: false };
    const p = { side: u.side, kind: u.kind, ptype, source: u, x: u.x, y: u.y - 2, x1: u.x, y1: u.y - 2, x2: fake.x, y2: fake.y, target: null, t: 0, dur: ptype === "orb" ? 0.5 : 0.3, dmg, splash: 0, castleSide: side };
    const el = document.createElement("div"); el.className = "projectile " + ptype + " kind-" + u.kind; el.style.left = p.x + "%"; el.style.top = p.y + "%";
    $("projectileLayer").appendChild(el); p.el = el; battle.projectiles.push(p);
    if (ptype === "arrow") sfx.arrow();
  }
}
function thunderStrike(side) {
  const layer = $("effectLayer"); if (!layer) return;
  const comboEl = $("comboBanner");
  if (comboEl) { comboEl.classList.remove("show"); clearTimeout(comboEl._t); }
  const flash = document.createElement("div");
  flash.className = "thunder-flash";
  layer.appendChild(flash); setTimeout(() => flash.remove(), 620);
  const foes = activeUnits(1 - side).slice(0, 5);
  foes.forEach((u, i) => {
    const bolt = document.createElement("i");
    bolt.className = "thunder-bolt";
    bolt.style.left = u.x + "%"; bolt.style.top = Math.max(18, u.y - 24) + "%";
    bolt.style.animationDelay = (i * 55) + "ms";
    layer.appendChild(bolt); setTimeout(() => bolt.remove(), 780);
    setTimeout(() => damageUnit(u, 14 + battle.streak[side] * 2, side), 150 + i * 55);
  });
  const title = document.createElement("div");
  title.className = "thunder-title " + (side === 0 ? "a" : "b");
  title.innerHTML = `<b>${side === 0 ? "A" : "B"} 队 · ${battle.streak[side]} 连击</b><span>雷霆一击</span>`;
  layer.appendChild(title); setTimeout(() => title.remove(), 2100);
  setBattleMsg(`${side === 0 ? "A" : "B"} 队 ${battle.streak[side]} 连击 · 雷霆一击，敌军前线受创！`, 1900);
  shakeField(); sfx.castle();
}
const Y_WEIGHT = 0.62;
const Y_SPEED = 1.9;
const FIELD_Y_MIN = 46, FIELD_Y_MAX = 80;
function weightedDist(a, b) { return Math.hypot(b.x - a.x, (b.y - a.y) * Y_WEIGHT); }
function moveUnitToward(u, tx, ty, dt, speed, stop = 0) {
  const dx = tx - u.x, dy = ty - u.y;
  const d = Math.hypot(dx, dy * Y_WEIGHT);
  if (d <= stop + .04) return false;
  const ux = dx / (d || 1), uy = (dy * Y_WEIGHT) / (d || 1);
  u.x = clamp(u.x + ux * speed * dt, 10, 90);
  u.y = clamp(u.y + uy * speed * Y_SPEED * dt, FIELD_Y_MIN, FIELD_Y_MAX);
  placeUnit(u);
  return true;
}
function separateUnits() {
  // 无固定路线：只做二维软分离，让同一方的小兵自然散成 3～5 排。
  [0, 1].forEach(side => {
    const arr = activeUnits(side);
    const minX = 3.25, minY = 7.0;
    for (let i = 0; i < arr.length; i++) {
      for (let j = i + 1; j < arr.length; j++) {
        const a = arr[i], b = arr[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const sameRole = UNIT_DEF[a.kind].role === UNIT_DEF[b.kind].role;
        const gapX = sameRole ? minX : 0.9;
        if (Math.abs(dx) >= gapX || Math.abs(dy) >= minY) continue;
        const px = (gapX - Math.abs(dx)) / 2;
        const py = (minY - Math.abs(dy)) / 2;
        const sx = dx === 0 ? (a.id % 2 ? 1 : -1) : Math.sign(dx);
        const sy = dy === 0 ? (b.id % 2 ? 1 : -1) : Math.sign(dy);
        a.y = clamp(a.y - sy * py, FIELD_Y_MIN, FIELD_Y_MAX);
        b.y = clamp(b.y + sy * py, FIELD_Y_MIN, FIELD_Y_MAX);
        // 近战和远程只做纵向错位，避免把远程横向推到近战前面。
        if (sameRole) {
          a.x = clamp(a.x - sx * px, 10, 90);
          b.x = clamp(b.x + sx * px, 10, 90);
        }
      }
    }
  });
  // 敌我双方也做一层很轻的软分离：可以绕后，但不能两个小人完全重叠站在一起。
  const left = activeUnits(0), right = activeUnits(1);
  for (const a of left) for (const b of right) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const minX = 2.6, minY = 5.4;
    if (Math.abs(dx) >= minX || Math.abs(dy) >= minY) continue;
    const px = (minX - Math.abs(dx)) / 2, py = (minY - Math.abs(dy)) / 2;
    const sx = dx === 0 ? (a.id % 2 ? 1 : -1) : Math.sign(dx);
    const sy = dy === 0 ? (b.id % 2 ? 1 : -1) : Math.sign(dy);
    a.x = clamp(a.x - sx * px, 10, 90); b.x = clamp(b.x + sx * px, 10, 90);
    a.y = clamp(a.y - sy * py, FIELD_Y_MIN, FIELD_Y_MAX); b.y = clamp(b.y + sy * py, FIELD_Y_MIN, FIELD_Y_MAX);
  }
  // 位置全部算完后再统一写 DOM。原来每处理一对就写两次 left/top，
  // 单位一多会触发大量同步布局，帧率会明显下降。
  left.concat(right).forEach(placeUnit);
}
function updateCombat(dt) {
  [0, 1].forEach(side => {
    const own = activeUnits(side), foes = activeUnits(1 - side);
    const castleX = side === 0 ? 86.5 : 13.5;
    const melee = own.filter(u => UNIT_DEF[u.kind].role === "melee" && !u.dead);
    // 远程以“最前排近战”为基准。新兵从城门出生，不会改变最前排，所以远程不会突然后退。
    let frontX = null;
    for (const u of melee) {
      if (frontX == null || (side === 0 ? u.x > frontX : u.x < frontX)) frontX = u.x;
    }
    // 近战打二维距离最近的敌人：敌人扎堆时自然聚成一团，也不会绕开贴脸的敌人。
    own.forEach(u => {
      if (u.dead) return;
      const def = UNIT_DEF[u.kind];
      // 减速：降低移动速度与攻击速度，但不会定身。
      if (u.slow > 0) {
        u.slow = Math.max(0, u.slow - dt);
        if (u.slow <= 0) { u.slowFactor = 0; if (u.el) u.el.classList.remove("chilled"); }
      }
      const slowMul = u.slow > 0 ? Math.max(.35, 1 - (u.slowFactor || 0)) : 1;
      u.cd = Math.max(0, u.cd - dt * slowMul);
      // 灼烧：每 0.6 秒跳一次伤害
      if (u.burn > 0) {
        u.burn = Math.max(0, u.burn - dt);
        u.burnAcc = (u.burnAcc || 0) + dt;
        if (u.burnAcc >= 0.6) {
          u.burnAcc -= 0.6;
          damageUnit(u, Math.max(1, Math.round((u.burnDps || 0) * 0.6)), u.burnBy, null, true);
          if (u.dead) return;
        }
        if (u.burn <= 0 && u.el) u.el.classList.remove("burning");
      }
      let target = null;
      if (foes.length) {
        target = foes.reduce((best, e) => {
          const d = weightedDist(u, e);
          return !best || d < best.d ? { e, d } : best;
        }, null).e;
      }
      // 远程尽量站在近战身后；但如果“后排位置”本身够不到目标，就不能死守后排，否则会站着不动。
      const hold = (def.role === "ranged" && frontX != null) ? (side === 0 ? frontX - 5.2 : frontX + 5.2) : null;
      const targetDist = target ? weightedDist(u, target) : null;
      const holdDist = (hold != null && target) ? weightedDist({ x: hold, y: u.y }, target) : Infinity;
      const holdCanHit = holdDist <= def.range - .25;
      if (hold != null && target) {
        const tooFarForward = side === 0 ? u.x > hold + .12 : u.x < hold - .12;
        if (tooFarForward && holdCanHit) {
          setUnitMode(u, "walk"); unitDust(u);
          moveUnitToward(u, hold, target.y, dt, u.speed * slowMul * 1.15, 0);
          return;
        }
      }
      if (target) {
        const dist = targetDist;
        if (dist > def.range + .08) {
          setUnitMode(u, "walk"); unitDust(u);
          let tx = target.x;
          // 后排站位在射程内才遵守；否则先往前走，直到目标进射程，避免卡死在后方。
          if (hold != null && holdCanHit) tx = side === 0 ? Math.min(tx, hold) : Math.max(tx, hold);
          moveUnitToward(u, tx, target.y, dt, u.speed * slowMul, 0);
        } else {
          setUnitMode(u, "fight");
          if (u.cd <= 0) { u.cd = def.cd; attackUnit(u, target); }
        }
      } else {
        const dist = Math.abs(castleX - u.x);
        if (dist > u.castleRange + .08) {
          setUnitMode(u, "walk"); unitDust(u);
          let tx = castleX;
          if (hold != null) tx = side === 0 ? Math.min(tx, hold) : Math.max(tx, hold);
          moveUnitToward(u, tx, u.y, dt, u.speed * slowMul, 0);
        } else {
          setUnitMode(u, "siege");
          if (u.cd <= 0) { u.cd = def.cd; attackCastle(u, 1 - side); }
        }
      }
    });
  });
  separateUnits();
  battle.projectiles.slice().forEach(p => {
    p.t += dt;
    if (p.t >= p.dur) {
      if (p.castleSide != null) {
        if (p.el) { p.el.remove(); p.el = null; }
        const idx = battle.projectiles.indexOf(p); if (idx >= 0) battle.projectiles.splice(idx, 1);
        if (p.kind === "frost") sfx.freeze();
        else if (p.kind === "pyro") sfx.burn();
        castleHit(p.castleSide, p.dmg, p.side);
      } else impactProjectile(p);
      return;
    }
    const k = p.t / p.dur;
    p.x = p.x1 + (p.x2 - p.x1) * k;
    p.y = p.y1 + (p.y2 - p.y1) * k - Math.sin(k * Math.PI) * (p.ptype === "orb" ? 4 : 2.5);
    if (p.el) {
      p.el.style.left = p.x + "%"; p.el.style.top = p.y + "%";
      const ang = Math.atan2(p.y2 - p.y1, (p.x2 - p.x1) * 1.6) * 180 / Math.PI;
      p.el.style.transform = `translate(-50%,-50%) rotate(${ang}deg)`;
    }
  });
}
function combatLoop(now) {
  if (!battle.active) return;
  if (!battle.lastFrame) battle.lastFrame = now;
  const dt = Math.min(0.05, (now - battle.lastFrame) / 1000);
  battle.lastFrame = now;
  if (battle.phase === "fight") {
    // 单帧异常不能让整个 RAF 循环断掉，否则战场会永久停住。
    try { updateCombat(dt); } catch (err) { console.error("combat frame error", err); }
  }
  battle.raf = requestAnimationFrame(combatLoop);
}
function startCombatLoop() {
  cancelAnimationFrame(battle.raf);
  battle.lastFrame = 0;
  battle.raf = requestAnimationFrame(combatLoop);
}
function stopCombat() {
  cancelAnimationFrame(battle.raf); battle.raf = null;
  battle.projectiles.forEach(p => p.el && p.el.remove());
  battle.projectiles = [];
}

function renderPanel(side) {
  const q = battle.q[side]; if (!q) return;
  const n = side + 1;
  $("tag" + n).textContent = q.label;
  $("no" + n).textContent = "Q" + battle.qNo[side];
  const goldEl = $("gold" + n);
  if (goldEl) { const gb = goldEl.querySelector("b"); if (gb) gb.textContent = battle.gold[side]; }
  const stem = $("stem" + n);
  if (q.type === "letter") {
    const mask = esc(q.mask).replace(/\?/g, "<b>?</b>");
    stem.innerHTML = `<div class="en mask">${mask}</div><div class="cn">${esc(q.sub)}</div>`;
  } else if (q.type === "cloze") {
    const sentence = esc(q.stem).replace(/_{2,}/g, "<b>___</b>");
    stem.innerHTML = `<div class="en cloze">${sentence}</div><div class="cn">${esc(q.sub || "")}</div>`;
  } else {
    stem.innerHTML = `<div class="en">${esc(q.stem)}</div><div class="cn">${esc(q.sub || "")}</div>`;
  }
  const box = $("opts" + n);
  box.innerHTML = "";
  box.classList.remove("writing", "three");
  if (q.options && q.options.length === 3) box.classList.add("three");
  const panel = $("panel" + n);
  panel.classList.remove("locked");
  panel.classList.toggle("ai", side === 1 && state.mode === "solo");
  if (q.options) {
    q.options.forEach((text, idx) => {
      const b = document.createElement("button");
      b.className = "opt"; b.type = "button";
      b.innerHTML = `<span class="k">${String.fromCharCode(65 + idx)}</span><span class="txt">${esc(text)}</span>`;
      b.addEventListener("click", () => answer(side, idx));
      box.appendChild(b);
    });
    if (side === 1 && state.mode === "solo") $$(".opt", box).forEach(b => b.disabled = true);
  } else {
    renderWrite(side, q);
  }
  // AI thinking pill
  const old = panel.querySelector(".ai-think"); if (old) old.remove();
  if (side === 1 && state.mode === "solo" && !battle.over) {
    const pill = document.createElement("div");
    pill.className = "ai-think"; pill.innerHTML = `<i></i><i></i><i></i><span>AI 思考中</span>`;
    panel.appendChild(pill);
  }
  panel.onpointerdown = () => { battle.focusSide = side; renderProgress(); };
}
function renderWrite(side, q) {
  const n = side + 1;
  const box = $("opts" + n);
  box.classList.add("writing");
  if (q.mode === "zh") {
    box.innerHTML = `<div class="write-wrap zh-write">
      <input id="writeInput${n}" lang="zh-CN" autocomplete="off" placeholder="输入中文释义，回车提交" value="${esc(battle.typed[side])}">
      <div class="write-hint">写对任意一个释义即可 · 可用系统中文输入法</div>
      <button class="btn-gold write-submit" id="writeSubmit${n}">提交</button>
    </div>`;
    const inp = $("writeInput" + n);
    inp.addEventListener("input", () => { battle.typed[side] = inp.value; });
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); submitWrite(side); } });
    $("writeSubmit" + n).addEventListener("click", () => submitWrite(side));
    setTimeout(() => { try { inp.focus({ preventScroll: true }); } catch (e) {} }, 50);
  } else {
    const rows = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
    box.innerHTML = `<div class="write-wrap">
      <div class="write-display ${battle.typed[side] ? "" : "empty"}" id="writeDisp${n}">${battle.typed[side] ? esc(battle.typed[side]) : "点击字母或直接用键盘输入"}<span class="caret"></span></div>
      <div class="write-hint">拼写英文单词 · Enter 提交 · Backspace 删除</div>
      <div class="keyboard">${rows.map(r => `<div class="krow">${r.split("").map(ch => `<button class="key" data-k="${ch}">${ch}</button>`).join("")}${r === "zxcvbnm" ? `<button class="key wide" data-k="__back">⌫</button><button class="key wide" data-k="__enter">↵</button>` : ""}</div>`).join("")}</div>
      <button class="btn-gold write-submit" id="writeSubmit${n}">提交</button>
    </div>`;
    $$(".key", box).forEach(k => k.addEventListener("click", () => {
      const v = k.dataset.k;
      if (v === "__back") battle.typed[side] = battle.typed[side].slice(0, -1);
      else if (v === "__enter") { submitWrite(side); return; }
      else if (battle.typed[side].length < 32) battle.typed[side] += v;
      updateWriteDisplay(side);
    }));
    $("writeSubmit" + n).addEventListener("click", () => submitWrite(side));
  }
}
function updateWriteDisplay(side) {
  const el = $("writeDisp" + (side + 1)); if (!el) return;
  const v = battle.typed[side];
  el.classList.toggle("empty", !v);
  el.innerHTML = v ? esc(v) + '<span class="caret"></span>' : "点击字母或直接用键盘输入" + '<span class="caret"></span>';
}
function submitWrite(side) {
  if (battle.locked[side] || !battle.q[side] || battle.q[side].options) return;
  const v = String(battle.typed[side] || "").trim();
  if (!v) { toast("先写出答案再提交"); return; }
  answer(side, v);
}
function checkWrite(q, value) {
  if (q.mode === "en") {
    const a = norm(value), b = norm(q.answer);
    return a === b || a === norm(q.word.en);
  }
  const a = cnNorm(value);
  if (!a) return false;
  if (cnNorm(q.answer) === a) return true;
  return (q.accept || []).some(x => cnNorm(x) === a);
}

/* ===================== 作答 / 伤害 / 结算 ===================== */
function panelFeedback(side, text, ok) {
  const el = $("fb" + (side + 1));
  el.textContent = text;
  el.style.borderColor = ok ? "#16a34a" : "#e11d48";
  el.style.color = ok ? "#d9f99d" : "#fecdd3";
  el.classList.add("show");
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove("show"), 950);
}
function shakeField() {
  const f = $("battlefield");
  f.style.animation = "none"; void f.offsetWidth; f.style.animation = "fieldShake .35s";
}
function answer(side, value) {
  if (!battle.active || battle.over || battle.phase !== "fight" || battle.locked[side] || !battle.q[side]) return;
  const q = battle.q[side];
  let ok = false, chosenText = "";
  if (q.options) {
    const idx = typeof value === "number" ? value : q.options.findIndex(x => norm(x) === norm(value));
    if (idx < 0) return;
    chosenText = q.options[idx];
    ok = norm(chosenText) === norm(q.answer);
    const box = $("opts" + (side + 1));
    $$(".opt", box).forEach((b, i) => {
      b.disabled = true;
      if (norm(q.options[i]) === norm(q.answer)) b.classList.add("correct");
      else if (i === idx) b.classList.add("wrong");
      else b.classList.add("dim");
    });
    $("panel" + (side + 1)).classList.add("locked");
  } else {
    chosenText = String(value || "");
    ok = checkWrite(q, chosenText);
    const panel = $("panel" + (side + 1));
    panel.classList.add("locked");
    const disp = $("writeDisp" + (side + 1));
    if (disp) disp.innerHTML = `<span style="color:${ok ? "#16a34a" : "#e11d48"}">${esc(chosenText)}</span>`;
  }
  battle.locked[side] = true;
  if (ok) {
    battle.correct[side]++;
    battle.streak[side]++;
    battle.maxStreak[side] = Math.max(battle.maxStreak[side], battle.streak[side]);
    battle.score[side] += 100 + battle.streak[side] * 10;
    const gain = goldGain(side);
    battle.gold[side] = Math.min(999, battle.gold[side] + gain);
    battle.earned[side] += gain;
    battle.stats.goldEarned[side] += gain;
    if (battle.streak[side] > 0 && battle.streak[side] % 5 === 0) setTimeout(() => thunderStrike(side), 260);
    setBattleMsg(`${side === 0 ? "A" : "B"} 队答对，金币 +${gain}！点下方兵营出兵`, 1700);
    panelFeedback(side, `答对！金币 +${gain}`, true);
    renderScore(); renderArmy();
    if (side === 1 && state.mode === "solo") setTimeout(maybeAiDeploy, 520);
  } else {
    battle.wrong[side]++;
    battle.streak[side] = 0;
    battle.score[side] = Math.max(0, battle.score[side] - 20);
    setBattleMsg(`${side === 0 ? "A" : "B"} 队答错，连击中断，这题没有金币`, 1500);
    sfx.wrong();
    panelFeedback(side, `答错，正确答案：${q.answer}`, false);
    renderArmy(); renderScore();
  }
  renderProgress();
  const delay = ok ? 900 : 1100;
  setTimeout(() => {
    if (!battle.active || battle.over) return;
    newQuestion(side);
  }, delay);
}
function newQuestion(side) {
  if (!battle.active || battle.over) return;
  battle.locked[side] = false;
  battle.qNo[side]++;
  battle.typed[side] = "";
  battle.q[side] = makeQuestion(side);
  renderPanel(side);
  renderProgress();
  if (side === 1 && state.mode === "solo") scheduleAI();
}

/* ===================== AI ===================== */
function scheduleAI() {
  clearTimeout(battle.aiTimer);
  if (!battle.active || battle.over || state.mode !== "solo") return;
  const cfg = DIFF[state.difficulty];
  const delay = Math.round(cfg.delay * (0.82 + Math.random() * 0.4));
  battle.aiTimer = setTimeout(() => {
    if (!battle.active || battle.over || battle.locked[1] || !battle.q[1]) return;
    const q = battle.q[1];
    const correct = Math.random() < cfg.acc;
    let value;
    if (q.options) {
      if (correct) value = q.options.indexOf(q.answer);
      else {
        const wrongs = q.options.map((x, i) => i).filter(i => norm(q.options[i]) !== norm(q.answer));
        value = wrongs.length ? pick(wrongs) : 0;
      }
    } else {
      value = correct ? q.answer : "__wrong__";
    }
    answer(1, value);
  }, delay);
}

/* ===================== 计时 / 开始 / 结算 ===================== */
function updateTimer() {
  const medal = $("timerMedal"), num = $("timerNum");
  if (state.time === 0) {
    num.textContent = fmtTime(battle.elapsed);
    medal.classList.remove("urgent");
    return;
  }
  num.textContent = fmtTime(battle.timeLeft);
  medal.classList.toggle("urgent", battle.timeLeft <= 30);
}
function startTimer() {
  clearInterval(battle.timer);
  battle.timeLeft = state.time || 0;
  battle.elapsed = 0;
  updateTimer();
  battle.timer = setInterval(() => {
    if (!battle.active || battle.over) return;
    if (state.time === 0) { battle.elapsed++; updateTimer(); return; }
    battle.timeLeft--;
    if (battle.timeLeft <= 0) { battle.timeLeft = 0; updateTimer(); endBattle("time"); return; }
    updateTimer();
  }, 1000);
}
function stopBattleTimers() {
  clearInterval(battle.timer); battle.timer = null;
  clearTimeout(battle.aiTimer); battle.aiTimer = null;
  clearTimeout(battle.msgTimer); battle.msgTimer = null;
  clearTimeout(battle.overTimer); battle.overTimer = null;
}
function startBattle() {
  if (!currentUser) { openUserModal(() => startBattle()); toast("请先注册或选择玩家"); return; }
  state.playerName = currentUser.name;
  stopBattleTimers();
  stopCombat();
  battle.introTimers.forEach(clearTimeout); battle.introTimers = [];
  battle.active = true; battle.over = false; battle.phase = "countdown";
  battle.maxHp = state.hp; battle.hp = [state.hp, state.hp];
  battle.gold = [0, 0]; battle.earned = [0, 0]; battle.deployCd = [0, 0];
  battle.score = [0, 0]; battle.correct = [0, 0]; battle.wrong = [0, 0];
  battle.streak = [0, 0]; battle.maxStreak = [0, 0];
  battle.q = [null, null]; battle.locked = [true, true];
  battle.qNo = [0, 0]; battle.typed = ["", ""]; battle.seen = [new Set(), new Set()];
  battle.totalQ = state.time ? clamp(Math.round(state.time / 15), 12, 30) : 30;
  battle.pool = state.pool.length ? state.pool : poolByRange();
  battle.focusSide = 0;
  battle.difficulty = state.difficulty;
  battle.rankSubmitted = false;
  battle.units = [[], []]; battle.nextUnitId = 1;
  battle.stats = { spawned: [0, 0], kills: [0, 0], castleHits: [0, 0], castleDmg: [0, 0], goldEarned: [0, 0] };
  $("unitsLayer").innerHTML = ""; $("effectLayer").innerHTML = ""; $("projectileLayer").innerHTML = "";
  $("comboBanner").classList.remove("show");
  $("battlefield").classList.remove("over");
  [1, 2].forEach(n => {
    $("stem" + n).innerHTML = `<div class="en">准备中…</div><div class="cn">题目加载</div>`;
    $("opts" + n).innerHTML = ""; $("panel" + n).classList.remove("locked", "ai");
    $("fb" + n).classList.remove("show"); $("tag" + n).textContent = "准备中"; $("no" + n).textContent = "Q1";
  });
  $("team1").textContent = state.mode === "solo" ? currentUser.name : "A 队";
  $("team2").textContent = state.mode === "solo" ? "B 队 · AI" : "B 队";
  $("p2Name").textContent = state.mode === "solo" ? `B 队 · AI ${DIFF[state.difficulty].label}` : "B 队 · 深紫";
  renderHp(); renderScore(); renderArmy(true); renderProgress();
  showScreen("battle");
  startCombatLoop();
  startBgm();
  sfx.start();
  runIntro();
}
function runIntro() {
  const intro = $("battleIntro"), num = $("introNum"), sub = $("introSub");
  intro.classList.add("show");
  const seq = [
    ["3", "准备赚金币"], ["2", "小兵先交战"], ["1", "清场再攻城"], ["开战！", "答对赚金币 · 点兵营出兵"]
  ];
  seq.forEach((item, i) => {
    battle.introTimers.push(setTimeout(() => {
      if (!battle.active || battle.over) return;
      num.textContent = item[0]; sub.textContent = item[1];
      num.classList.remove("pop"); void num.offsetWidth; num.classList.add("pop");
      if (i === seq.length - 1) sfx.start(); else sfx.click();
    }, i * 620));
  });
  battle.introTimers.push(setTimeout(() => {
    if (!battle.active || battle.over) return;
    intro.classList.remove("show");
    battle.phase = "fight";
    startTimer();
    newQuestion(0); newQuestion(1);
  }, seq.length * 620 + 260));
}
function endBattle(reason) {
  if (!battle.active || battle.phase === "result") return;
  battle.over = true; battle.active = false; battle.phase = "result";
  stopBattleTimers(); stopCombat();
  battle.introTimers.forEach(clearTimeout); battle.introTimers = [];
  $("battleIntro").classList.remove("show");
  const hp = battle.hp, score = battle.score;
  let winner = null;
  if (hp[0] <= 0 && hp[1] > 0) winner = 1;
  else if (hp[1] <= 0 && hp[0] > 0) winner = 0;
  else if (hp[0] !== hp[1]) winner = hp[0] > hp[1] ? 0 : 1;
  else if (score[0] !== score[1]) winner = score[0] > score[1] ? 0 : 1;
  const draw = winner === null;
  const stage = Math.max(1, Number(battle.qNo[0]) || 1);
  const names = state.mode === "solo" ? [currentUser ? currentUser.name : "你", `AI（${DIFF[state.difficulty].label}）`] : ["A 队", "B 队"];
  const title = draw ? "平局" : state.mode === "solo" ? (winner === 0 ? "你赢了！" : "AI 赢了") : (winner === 0 ? "A 队胜利" : "B 队胜利");
  const sub = reason === "time" ? (draw ? "时间到，双方血量与得分相同" : "时间到，按城堡剩余血量判定") : "城堡被攻破，战斗结束";
  if (draw) sfx.click(); else if (winner === 0) sfx.win(); else sfx.lose();
  const rec = {
    theme: theme().name, lesson: selectedUnitLabel(), range: state.range, mode: state.mode,
    difficulty: state.mode === "solo" ? state.difficulty : "", winner: draw ? "平局" : names[winner],
    hp: battle.hp.slice(), score: battle.score.slice(), correct: battle.correct.slice(),
    wrong: battle.wrong.slice(), maxStreak: battle.maxStreak.slice(), stage,
    stats: JSON.parse(JSON.stringify(battle.stats)),
    date: new Date().toLocaleString("zh-CN", { hour12: false })
  };
  state.history.unshift(rec); state.history = state.history.slice(0, 40);
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify(state.history)); } catch (e) {}
  recordArenaResult(winner, stage, draw);
  if (state.mode === "solo") submitArenaRank(stage);
  const sideHtml = [0, 1].map(i => `<div class="result-side"><h3><span>${esc(names[i])}</span><span>${battle.hp[i]} HP</span></h3>
    <div class="row"><span>得分</span><b>${battle.score[i]}</b></div>
    <div class="row"><span>答对 / 答错</span><b>${battle.correct[i]} / ${battle.wrong[i]}</b></div>
    <div class="row"><span>最高连击</span><b>${battle.maxStreak[i]}</b></div>
    <div class="row"><span>获得金币</span><b>${battle.stats.goldEarned[i] || 0}</b></div>
    <div class="row"><span>出兵 / 击杀</span><b>${battle.stats.spawned[i]} / ${battle.stats.kills[i]}</b></div>
    <div class="row"><span>攻城伤害</span><b>${battle.stats.castleDmg[i]}</b></div>
    <div class="row"><span>正确率</span><b>${battle.correct[i] + battle.wrong[i] ? Math.round(battle.correct[i] / (battle.correct[i] + battle.wrong[i]) * 100) : 0}%</b></div></div>`).join("");
  openModal(`<div class="result-hero"><svg class="crown" viewBox="0 0 120 90"><use href="#crown"/></svg><h2>${esc(title)}</h2><p>${esc(sub)} · ${esc(selectedUnitLabel())}</p>
      <div class="result-stage">${state.mode === "solo" ? `到达第 ${stage} 关 · 答对 ${battle.correct[0]} 题` : `本局 ${battle.qNo[0]} 题`}</div></div>
    <div class="result-grid">${sideHtml}</div>
    <div class="m-actions"><button class="btn-dark" id="resHome">返回首页</button>${state.mode === "solo" ? '<button class="btn-dark" id="resRank">看排行榜</button>' : ''}<button class="btn-gold" id="resAgain">再来一局</button></div>`, { noDismiss: true });
  $("resAgain").addEventListener("click", () => { closeModal(); startBattle(); });
  $("resHome").addEventListener("click", goHome);
  if ($("resRank")) $("resRank").addEventListener("click", () => { goHome(); openRank(state.difficulty); });
}

/* ===================== 单人 AI 排行榜 ===================== */
function loadRankRows() {
  try { const rows = JSON.parse(localStorage.getItem(RANK_KEY) || "[]"); return Array.isArray(rows) ? rows : []; }
  catch (e) { return []; }
}
function saveRankRows(rows) {
  try { localStorage.setItem(RANK_KEY, JSON.stringify(rows.slice(0, 300))); } catch (e) {}
}
function rankLocalRows(level) {
  return loadRankRows().filter(r => r.level === level)
    .sort((a, b) => Number(b.stage || 0) - Number(a.stage || 0) || Number(a.at || 0) - Number(b.at || 0))
    .slice(0, 80);
}
function rankName() {
  return currentUser ? currentUser.name : "未注册";
}
function rankRowHTML(r, i) {
  const me = !!currentUser && r.name === currentUser.name;
  return `<div class="rank-row${me ? " me" : ""}">
    <div class="rank-no">${i < 3 ? ["🥇", "🥈", "🥉"][i] : i + 1}</div>
    <div class="rank-name">${esc(r.name)}<em>${r.online ? "在线" : "本机"}</em></div>
    <div class="rank-stage">${Number(r.stage || 0)} 关</div>
  </div>`;
}
function paintRank(rows, status) {
  const list = $("rankList"); if (!list) return;
  list.innerHTML = rows.length ? rows.map(rankRowHTML).join("") : '<div class="rank-empty">还没有记录。先打一局单人 AI，答得越多关卡越高。</div>';
  if ($("rankStatus")) $("rankStatus").textContent = status || "";
}
async function fetchArenaRank(level) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 6000);
  try {
    const res = await fetch(RANK_ENDPOINT + "/top?limit=200", { cache: "no-store", signal: ctl.signal });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    const arr = Array.isArray(data) ? data : (data && (data.data || data.list) || []);
    const prefix = RANK_PREFIX[level] || RANK_PREFIX.normal;
    return arr.map(x => {
      const nick = String(x.nick || "");
      if (!nick.startsWith(prefix)) return null;
      const name = nick.slice(prefix.length).trim();
      if (!name) return null;
      return {
        name,
        level,
        stage: Number(x.best || x.bestTotal || x.correct || 0) || 0,
        at: Number(x.at || 0) || 0,
        online: true
      };
    }).filter(x => x && x.stage > 0)
      .sort((a, b) => b.stage - a.stage || a.at - b.at)
      .slice(0, 80);
  } finally { clearTimeout(timer); }
}
function mergeRankRows(online, local) {
  const merged = online.slice();
  local.forEach(r => { if (!merged.some(x => x.name === r.name)) merged.push(r); });
  return merged.sort((a, b) => Number(b.stage || 0) - Number(a.stage || 0) || Number(a.at || 0) - Number(b.at || 0)).slice(0, 60);
}
async function loadRank(level) {
  const token = ++state.rankToken;
  const local = rankLocalRows(level);
  paintRank(local, local.length ? "本机记录 · 正在连接在线榜…" : "正在连接在线榜…");
  try {
    const online = await fetchArenaRank(level);
    if (token !== state.rankToken || !$("rankList")) return;
    paintRank(mergeRankRows(online, local), "在线榜已连接 · " + online.length + " 人 · 每题一关");
  } catch (e) {
    if (token !== state.rankToken || !$("rankList")) return;
    paintRank(local, "在线榜暂不可用 · 仅显示本机记录");
  }
}
function openRank(level) {
  const lv = level || state.rankLevel || state.difficulty || "normal";
  state.rankLevel = lv;
  const tabs = Object.entries(DIFF).map(([id, d]) => `<button class="rank-tab ${id === lv ? "on" : ""}" data-level="${id}">${d.label}难度</button>`).join("");
  openModal(`<h2>AI 对战排行榜</h2>
    <p class="m-sub">单人模式 · 每答一题推进一关 · 三个难度独立排行 · 在线昵称公开</p>
    <div class="rank-tabs" id="rankTabs">${tabs}</div>
    <div class="rank-current"><label>当前玩家</label><b>${esc(rankName())}</b><button id="rankUserBtn">${currentUser ? "切换玩家" : "注册玩家"}</button></div>
    <div class="rank-status" id="rankStatus">准备读取…</div>
    <div class="rank-list" id="rankList"></div>
    <div class="m-actions"><button class="btn-gold" id="rankClose">关闭</button></div>`);
  $$("#rankTabs [data-level]").forEach(b => b.addEventListener("click", () => {
    state.rankLevel = b.dataset.level;
    $$("#rankTabs [data-level]").forEach(x => x.classList.toggle("on", x === b));
    loadRank(state.rankLevel);
  }));
  $("rankUserBtn").addEventListener("click", () => {
    openUserModal(() => openRank(state.rankLevel));
  });
  $("rankClose").addEventListener("click", () => { state.rankToken++; closeModal(); });
  loadRank(lv);
}
function submitArenaRank(stage) {
  if (state.mode !== "solo" || battle.rankSubmitted || !currentUser) return;
  battle.rankSubmitted = true;
  const name = currentUser.name;
  const rows = loadRankRows();
  rows.push({ name, level: state.difficulty, stage, at: Date.now() });
  saveRankRows(rows);
  const duration = state.time ? Math.max(1, state.time - battle.timeLeft) : Math.max(1, battle.elapsed);
  const prefix = RANK_PREFIX[state.difficulty] || RANK_PREFIX.normal;
  const params = new URLSearchParams({
    nick: (prefix + name).slice(0, 20),
    theme: "wordarena",
    lesson: "第" + stage + "关",
    total: String(Math.max(stage, 1)),
    correct: String(Math.max(stage, 0)),
    duration: String(duration)
  });
  fetch(RANK_ENDPOINT + "/submit?" + params.toString(), { cache: "no-store" })
    .then(res => { if (!res.ok) throw new Error("HTTP " + res.status); return res.json(); })
    .then(() => { if ($("rankList")) loadRank(state.rankLevel); })
    .catch(() => {});
}

/* ===================== 弹窗内容 ===================== */
function openBank() {
  const rows = DATA.themes.map(t => {
    const words = t.lessons.reduce((a, l) => a + l.words.length, 0);
    const units = t.lessons.map(l => `${esc(l.name.replace(/^Unit\s*\d+\s*/i, ""))}（${l.words.length}）`).join(" · ");
    return `<div class="book-row"><b>${esc(t.name)}</b><span>${t.lessons.length} 单元 · ${words} 词</span><em>${units}</em></div>`;
  }).join("");
  openModal(`<h2>题库</h2><p class="m-sub">译林版高中英语七册 · 已排除 pending 词条 · 共 ${DATA.themes.reduce((a, t) => a + t.lessons.reduce((b, l) => b + l.words.length, 0), 0)} 词</p>${rows}
    <div class="m-actions"><button class="btn-gold" id="bankClose">知道了</button></div>`);
  $("bankClose").addEventListener("click", closeModal);
}
function openHistory() {
  const html = state.history.length ? state.history.map(r => `<div class="record-row"><b>${esc(r.theme)}</b><span>${esc(r.lesson)}</span><span class="${r.winner === "平局" ? "draw" : "win"}">${esc(r.winner)}</span><span>${r.score[0]} : ${r.score[1]}</span><time>${esc(r.date)}</time></div>`).join("") : `<p class="rules">还没有对战记录。开一局，打完会自动保存在本机。</p>`;
  openModal(`<h2>对战记录</h2><p class="m-sub">只保存在本机浏览器 · 最近 ${state.history.length} 场</p>${html}
    <div class="m-actions"><button class="btn-dark" id="histClear">清空记录</button><button class="btn-gold" id="histClose">关闭</button></div>`);
  $("histClose").addEventListener("click", closeModal);
  $("histClear").addEventListener("click", () => { state.history = []; try { localStorage.removeItem(HISTORY_KEY); } catch (e) {} closeModal(); toast("记录已清空"); });
}
function openRules() {
  openModal(`<h2>玩法说明</h2><p class="m-sub">课堂横屏 · 双人同屏 / 学生 VS AI</p><div class="rules">
    <p><b>目标</b>：答对单词题赚金币，再花金币从下方兵营点兵；小兵先与敌方小兵交战，清空对方小兵后才推进攻城。先把对方城堡血量打到 0，或时间结束时血量/得分领先即获胜。</p>
    <p><b>金币</b>：答对一题获得 45 金币，连击每高 1 多 5 金币（最高 +30）。答错没有金币，连击中断，但金币不会清零。</p>
    <p><b>六兵种</b>：近战是剑士（40）、盾卫（75，团队减伤）、狂战士（110，吸血+残血狂暴）；远程是弓手（55，单体高伤）、冰法师（120，命中减速）、火法师（150，灼烧+溅射）。近战血厚伤害低，远程血少伤害高；冰法师只降低移速和攻速，不会定身。</p>
    <p><b>站位</b>：大草坪不设固定路线，小兵会在草坪上自由走位；近战自动贴近敌方阵线、聚成一团，远程自动留在己方近战队伍后方输出，不再分三条路线。</p>
    <p><b>题型</b>：与《单词拳皇》一样，默认自动混合英译中、中译英、词性转换、名词复数，全部四选一；可在设置页勾选想练的题型，不出现默写、拼写或字母填空。</p>
    <p><b>操作</b>：点选 A/B/C/D 四个选项；双人模式两边可同时作答；点兵营卡片花金币出兵。</p>
    <p><b>隐私</b>：不联网、不上传；对战记录只存本机 localStorage。</p>
  </div><div class="m-actions"><button class="btn-gold" id="rulesClose">开始吧</button></div>`);
  $("rulesClose").addEventListener("click", closeModal);
}
function openDifficulty() {
  openModal(`<h2>选择 AI 难度</h2><p class="m-sub">单人模式 · 学生 VS AI</p><div class="diff-grid">
    ${Object.entries(DIFF).map(([id, d]) => `<button class="diff-card" data-diff="${id}"><b>${d.label}</b><span>${d.desc}</span></button>`).join("")}
  </div><div class="m-actions"><button class="btn-dark" id="diffCancel">取消</button></div>`);
  $$(".diff-card").forEach(b => b.addEventListener("click", () => {
    state.difficulty = b.dataset.diff; state.mode = "solo"; closeModal(); goSelect();
  }));
  $("diffCancel").addEventListener("click", closeModal);
}

/* ===================== 事件绑定 ===================== */
function bind() {
  $$(".mode-card").forEach(card => card.addEventListener("click", () => {
    sfx.click();
    if (card.dataset.mode === "solo") requireUser(() => { state.mode = "solo"; openDifficulty(); });
    else requireUser(() => { state.mode = "duo"; state.difficulty = "normal"; goSelect(); });
  }));
  if ($("userChip")) $("userChip").addEventListener("click", () => openUserModal());
  if ($("setupUserBtn")) $("setupUserBtn").addEventListener("click", () => openUserModal());
  $("openBank").addEventListener("click", openBank);
  $("openHistory").addEventListener("click", openHistory);
  $("openRank").addEventListener("click", () => openRank(state.mode === "solo" ? state.difficulty : "normal"));
  $("openRules").addEventListener("click", openRules);
  $("homeSound").addEventListener("click", toggleSound);
  $("homeFull").addEventListener("click", toggleFull);
  $("backHome").addEventListener("click", goHome);
  $("backSelect").addEventListener("click", () => { goSelect(); });
  $("toSetup").addEventListener("click", () => requireUser(goSetup));
  $("startBattle").addEventListener("click", startBattle);
  $("modalClose").addEventListener("click", () => { if (!modalNoDismiss) closeModal(); });
  $("modalMask").addEventListener("click", (e) => { if (e.target === $("modalMask") && !modalNoDismiss) closeModal(); });
  $$("#rangeSeg button").forEach(b => b.addEventListener("click", () => {
    state.range = b.dataset.range; renderRange(); sfx.click();
  }));
  $$("#timeSeg button").forEach(b => b.addEventListener("click", () => {
    state.time = Number(b.dataset.time);
    $$("#timeSeg button").forEach(x => x.classList.toggle("on", x === b));
    updateSetupSummary(); sfx.click();
  }));
  $$("#hpSeg button").forEach(b => b.addEventListener("click", () => {
    state.hp = Number(b.dataset.hp);
    $$("#hpSeg button").forEach(x => x.classList.toggle("on", x === b));
    updateSetupSummary(); sfx.click();
  }));
  document.addEventListener("keydown", (e) => {
    if (state.screen !== "battle" || !battle.active || battle.over) return;
    if (e.target && e.target.tagName === "INPUT") return;
    const side = battle.focusSide;
    const q = battle.q[side];
    if (!q || q.options || q.mode !== "en" || battle.locked[side]) return;
    if (/^[a-zA-Z]$/.test(e.key)) {
      if (battle.typed[side].length < 32) battle.typed[side] += e.key.toLowerCase();
      updateWriteDisplay(side); e.preventDefault();
    } else if (e.key === "Backspace") {
      battle.typed[side] = battle.typed[side].slice(0, -1); updateWriteDisplay(side); e.preventDefault();
    } else if (e.key === "Enter") {
      submitWrite(side); e.preventDefault();
    }
  });
}
function init() {
  try { state.sound = localStorage.getItem(SOUND_KEY) !== "0"; } catch (e) {}
  try { state.history = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]") || []; } catch (e) { state.history = []; }
  if (!Array.isArray(state.history)) state.history = [];
  initUsers();
  $("homeSound").textContent = state.sound ? "♪" : "✕";
  bind();
  if (/[?&]test=1/.test(location.search)) window.__WA = { battle, state, userDB, get currentUser(){ return currentUser; }, openUserModal, addUser, selectUser, deleteUser, recordArenaResult, answer, spawnUnit, deployUnit, maybeAiDeploy, UNIT_DEF, UNIT_KEYS, renderPanel, renderArmy, renderBarracks, thunderStrike, bgm, attackCastle, attackUnit, separateUnits, makeQuestion, newQuestion, inflQuestion, openRank, loadRank, submitArenaRank, realFormPool, selectedUnitLabel, renderUnits, goSetup, startBattle, endBattle };
}
init();
