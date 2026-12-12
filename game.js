const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const PITCH = {
  w: 1120,
  h: 680,
  pad: 46,
  goalH: 156,
  goalDepth: 32
};

canvas.width = PITCH.w;
canvas.height = PITCH.h;

let savedCoins = parseInt(localStorage.getItem("dls_web_coins") || "0", 10);
function updateCoinsDisplay() {
  document.getElementById("clubCoins").textContent = savedCoins;
  document.getElementById("startCoins").textContent = savedCoins;
}
updateCoinsDisplay();

// ================= TIMES POR COR & DIFICULDADES =================
const TEAM_COLORS = [
  { id: "blue",   name: "AZUL",     fill: "#2563eb", stroke: "#ffffff", text: "#ffffff", gk: "#059669" },
  { id: "white",  name: "BRANCO",   fill: "#f8fafc", stroke: "#1e293b", text: "#0f172a", gk: "#0284c7" },
  { id: "red",    name: "VERMELHO", fill: "#dc2626", stroke: "#ffffff", text: "#ffffff", gk: "#d97706" },
  { id: "green",  name: "VERDE",    fill: "#16a34a", stroke: "#ffffff", text: "#ffffff", gk: "#7c3aed" },
  { id: "black",  name: "PRETO",    fill: "#18181b", stroke: "#facc15", text: "#ffffff", gk: "#0d9488" },
  { id: "yellow", name: "AMARELO",  fill: "#eab308", stroke: "#1e293b", text: "#0f172a", gk: "#2563eb" },
  { id: "orange", name: "LARANJA",  fill: "#ea580c", stroke: "#ffffff", text: "#ffffff", gk: "#4f46e5" },
  { id: "purple", name: "ROXO",     fill: "#7e22ce", stroke: "#ffffff", text: "#ffffff", gk: "#059669" }
];

const DIFFICULTIES = {
  easy: {
    label: "EASY",
    aiSpeedMult: 0.78,
    aiPressRate: 0.70,
    aiShotPower: 12.5,
    aiStealChance: 0.025,
    awayGkSpeed: 3.3,
    awayGkSaveChance: 0.35,
    rewardMult: 0.8
  },
  medium: {
    label: "MEDIUM",
    aiSpeedMult: 1.00,
    aiPressRate: 0.90,
    aiShotPower: 15.2,
    aiStealChance: 0.06,
    awayGkSpeed: 4.5,
    awayGkSaveChance: 0.65,
    rewardMult: 1.0
  },
  hard: {
    label: "HARD",
    aiSpeedMult: 1.15,
    aiPressRate: 1.06,
    aiShotPower: 17.5,
    aiStealChance: 0.11,
    awayGkSpeed: 5.4,
    awayGkSaveChance: 0.85,
    rewardMult: 1.5
  }
};

const matchConfig = {
  homeTeam: TEAM_COLORS[0], // Azul
  awayTeam: TEAM_COLORS[2], // Vermelho
  difficulty: "medium"
};

// ================= TELA INICIAL (ESCOLHA DE TIMES) =================
function renderColorSwatches() {
  const homeContainer = document.getElementById("homeSwatches");
  const awayContainer = document.getElementById("awaySwatches");
  homeContainer.innerHTML = "";
  awayContainer.innerHTML = "";

  TEAM_COLORS.forEach(team => {
    const btnH = document.createElement("button");
    btnH.type = "button";
    btnH.className = "swatch-btn" +
      (matchConfig.homeTeam.id === team.id ? " selected" : "") +
      (matchConfig.awayTeam.id === team.id ? " disabled" : "");
    btnH.style.background = team.fill;
    btnH.title = team.name;
    btnH.addEventListener("click", () => {
      if (matchConfig.awayTeam.id === team.id) return;
      matchConfig.homeTeam = team;
      renderColorSwatches();
    });
    homeContainer.appendChild(btnH);

    const btnA = document.createElement("button");
    btnA.type = "button";
    btnA.className = "swatch-btn" +
      (matchConfig.awayTeam.id === team.id ? " selected" : "") +
      (matchConfig.homeTeam.id === team.id ? " disabled" : "");
    btnA.style.background = team.fill;
    btnA.title = team.name;
    btnA.addEventListener("click", () => {
      if (matchConfig.homeTeam.id === team.id) return;
      matchConfig.awayTeam = team;
      renderColorSwatches();
    });
    awayContainer.appendChild(btnA);
  });

  document.getElementById("homeTeamLabel").textContent = matchConfig.homeTeam.name;
  document.getElementById("awayTeamLabel").textContent = matchConfig.awayTeam.name;
}

document.querySelectorAll(".diff-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".diff-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    matchConfig.difficulty = btn.dataset.diff;
  });
});

renderColorSwatches();

// ================= MAPEAMENTO DE TECLAS =================
const DEFAULT_KEYBINDS = {
  tackle: "KeyZ",
  pass: "KeyX",
  longPass: "KeyC",
  shoot: "KeyV",
  switchPlayer: "KeyE"
};

let keybinds = { ...DEFAULT_KEYBINDS, ...JSON.parse(localStorage.getItem("dls_web_keybinds") || "{}") };
let listeningAction = null;

function formatKeyLabel(code) {
  if (!code) return "-";
  if (code.startsWith("Key")) return code.replace("Key", "");
  if (code.startsWith("Digit")) return code.replace("Digit", "");
  if (code === "Space") return "ESPAÇO";
  return code.toUpperCase();
}

function refreshKeybindUI() {
  Object.keys(DEFAULT_KEYBINDS).forEach(action => {
    const label = formatKeyLabel(keybinds[action]);
    const bindBtn = document.getElementById(`bind-${action}`);
    if (bindBtn) {
      bindBtn.textContent = listeningAction === action ? "Aperte..." : label;
      bindBtn.classList.toggle("listening", listeningAction === action);
    }
    const hudLbl = document.getElementById(`lbl-${action}`);
    if (hudLbl) hudLbl.textContent = label;
  });

  const hint = document.getElementById("keyboardHintText");
  if (hint) {
    hint.innerHTML =
      `<strong>Setas / WASD:</strong> Mover • ` +
      `<strong>${formatKeyLabel(keybinds.tackle)}:</strong> Roubar • ` +
      `<strong>${formatKeyLabel(keybinds.pass)}:</strong> Passe • ` +
      `<strong>${formatKeyLabel(keybinds.longPass)}:</strong> Longo • ` +
      `<strong>${formatKeyLabel(keybinds.shoot)} / Espaço:</strong> Gol • ` +
      `<strong>${formatKeyLabel(keybinds.switchPlayer)}:</strong> Trocar`;
  }

  const kickoffHint = document.getElementById("kickoffHint");
  if (kickoffHint) {
    kickoffHint.innerHTML = `APERTE <strong>${formatKeyLabel(keybinds.pass)}</strong> (PASSE) PARA DAR O PRIMEIRO TOQUE NO MEIO-CAMPO`;
  }
}

const keysModal = document.getElementById("keysModal");
document.getElementById("btnOpenKeys").addEventListener("click", () => {
  listeningAction = null;
  refreshKeybindUI();
  keysModal.classList.add("open");
});

document.getElementById("btnCloseKeys").addEventListener("click", () => {
  listeningAction = null;
  keysModal.classList.remove("open");
});

document.getElementById("btnResetKeys").addEventListener("click", () => {
  keybinds = { ...DEFAULT_KEYBINDS };
  localStorage.setItem("dls_web_keybinds", JSON.stringify(keybinds));
  listeningAction = null;
  refreshKeybindUI();
});

document.querySelectorAll(".key-badge-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    listeningAction = btn.dataset.action;
    refreshKeybindUI();
  });
});

refreshKeybindUI();

// ================= ELENCO 11 VS 11 (FORMAÇÃO 4-3-3) =================
const state = {
  screen: "menu", // "menu" | "loading" | "playing"
  scoreHome: 0,
  scoreAway: 0,
  matchMinutes: 0,
  half: 1,
  waitingKickoff: true,
  kickoffTeam: "home",
  pausedEvent: false,
  matchEnded: false,
  controlledIdx: 9
};

const ball = {
  x: PITCH.w / 2,
  y: PITCH.h / 2,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  radius: 7.5,
  owner: null,
  lastTouchTeam: "home",
  ignoreOwner: null,
  ignoreTimer: 0,
  gkHoldTimer: 0
};

function build11v11Roster() {
  const midY = PITCH.h / 2;
  const W = PITCH.w;
  const H = PITCH.h;

  // 11 JOGADORES DO USUÁRIO (Esquerda -> Ataca para Direita)
  const homePlayers = [
    { id: 0,  team: "home", role: "gk",  homeX: 68,       homeY: midY,      baseSpeed: 4.6, number: 1 },
    // Linha de 4 Defensores (Zagueiros + Laterais)
    { id: 1,  team: "home", role: "def", homeX: 215,      homeY: H * 0.16,  baseSpeed: 4.1, number: 6 },
    { id: 2,  team: "home", role: "def", homeX: 195,      homeY: H * 0.39,  baseSpeed: 3.9, number: 4 },
    { id: 3,  team: "home", role: "def", homeX: 195,      homeY: H * 0.61,  baseSpeed: 3.9, number: 3 },
    { id: 4,  team: "home", role: "def", homeX: 215,      homeY: H * 0.84,  baseSpeed: 4.1, number: 2 },
    // Linha de 3 Meio-campistas
    { id: 5,  team: "home", role: "mid", homeX: 355,      homeY: H * 0.28,  baseSpeed: 4.05, number: 8 },
    { id: 6,  team: "home", role: "mid", homeX: 335,      homeY: midY,      baseSpeed: 4.00, number: 5 },
    { id: 7,  team: "home", role: "mid", homeX: 355,      homeY: H * 0.72,  baseSpeed: 4.05, number: 10 },
    // Linha de 3 Atacantes (Pontas + Centroavante)
    { id: 8,  team: "home", role: "atk", homeX: 485,      homeY: H * 0.20,  baseSpeed: 4.25, number: 11 },
    { id: 9,  team: "home", role: "atk", homeX: 500,      homeY: midY,      baseSpeed: 4.20, number: 9 },
    { id: 10, team: "home", role: "atk", homeX: 485,      homeY: H * 0.80,  baseSpeed: 4.25, number: 7 }
  ];

  // 11 JOGADORES ADVERSÁRIOS (Direita -> Ataca para Esquerda)
  const awayPlayers = [
    { id: 11, team: "away", role: "gk",  homeX: W - 68,   homeY: midY,      baseSpeed: 4.5, number: 1 },
    // 4 Defensores
    { id: 12, team: "away", role: "def", homeX: W - 215,  homeY: H * 0.16,  baseSpeed: 3.7, number: 2 },
    { id: 13, team: "away", role: "def", homeX: W - 195,  homeY: H * 0.39,  baseSpeed: 3.55, number: 3 },
    { id: 14, team: "away", role: "def", homeX: W - 195,  homeY: H * 0.61,  baseSpeed: 3.55, number: 4 },
    { id: 15, team: "away", role: "def", homeX: W - 215,  homeY: H * 0.84,  baseSpeed: 3.7, number: 6 },
    // 3 Meio-campistas
    { id: 16, team: "away", role: "mid", homeX: W - 355,  homeY: H * 0.28,  baseSpeed: 3.75, number: 10 },
    { id: 17, team: "away", role: "mid", homeX: W - 335,  homeY: midY,      baseSpeed: 3.70, number: 5 },
    { id: 18, team: "away", role: "mid", homeX: W - 355,  homeY: H * 0.72,  baseSpeed: 3.75, number: 8 },
    // 3 Atacantes
    { id: 19, team: "away", role: "atk", homeX: W - 485,  homeY: H * 0.20,  baseSpeed: 3.9, number: 7 },
    { id: 20, team: "away", role: "atk", homeX: W - 500,  homeY: midY,      baseSpeed: 3.85, number: 9 },
    { id: 21, team: "away", role: "atk", homeX: W - 485,  homeY: H * 0.80,  baseSpeed: 3.9, number: 11 }
  ];

  return [...homePlayers, ...awayPlayers].map(p => ({
    ...p,
    x: p.homeX,
    y: p.homeY,
    vx: 0,
    vy: 0,
    speed: p.baseSpeed,
    diveTimer: 0,
    dirX: p.team === "home" ? 1 : -1,
    dirY: 0
  }));
}

let players = build11v11Roster();

// ================= TELAS: INICIAL -> CARREGAMENTO -> PARTIDA =================
function showOnlyScreen(screenName) {
  state.screen = screenName;
  document.getElementById("startScreen").classList.toggle("active", screenName === "menu");
  document.getElementById("loadingScreen").classList.toggle("active", screenName === "loading");
  document.getElementById("gameContainer").classList.toggle("active", screenName === "playing");
}

function startWithLoadingScreen() {
  showOnlyScreen("loading");

  document.getElementById("loadHomeName").textContent = matchConfig.homeTeam.name;
  document.getElementById("loadAwayName").textContent = matchConfig.awayTeam.name;
  document.getElementById("loadHomeDot").style.background = matchConfig.homeTeam.fill;
  document.getElementById("loadAwayDot").style.background = matchConfig.awayTeam.fill;

  const bar = document.getElementById("loadingBar");
  const txt = document.getElementById("loadingText");
  bar.style.width = "10%";
  txt.textContent = "Preparando gramado e arbitragem...";

  setTimeout(() => {
    bar.style.width = "55%";
    txt.textContent = `Escalando ${matchConfig.homeTeam.name} vs ${matchConfig.awayTeam.name} (11 vs 11)...`;
  }, 300);

  setTimeout(() => {
    bar.style.width = "100%";
    txt.textContent = "Posicionando jogadores no meio-campo...";
  }, 650);

  setTimeout(() => {
    launchMatchIntoPitch();
  }, 950);
}

function launchMatchIntoPitch() {
  const diff = DIFFICULTIES[matchConfig.difficulty];
  players = build11v11Roster();

  document.getElementById("hudHomeName").textContent = matchConfig.homeTeam.name;
  document.getElementById("hudAwayName").textContent = matchConfig.awayTeam.name;
  document.getElementById("hudHomeBadge").style.background = matchConfig.homeTeam.fill;
  document.getElementById("hudAwayBadge").style.background = matchConfig.awayTeam.fill;
  document.getElementById("ftHomeName").textContent = matchConfig.homeTeam.name;
  document.getElementById("ftAwayName").textContent = matchConfig.awayTeam.name;

  players.forEach(p => {
    if (p.team === "away") {
      p.speed = p.role === "gk" ? diff.awayGkSpeed : p.baseSpeed * diff.aiSpeedMult;
    } else {
      p.speed = p.baseSpeed;
    }
  });

  state.scoreHome = 0;
  state.scoreAway = 0;
  state.matchMinutes = 0;
  state.half = 1;
  state.matchEnded = false;
  state.pausedEvent = false;

  document.getElementById("scoreHome").textContent = "0";
  document.getElementById("scoreAway").textContent = "0";
  document.getElementById("fullTimeModal").classList.remove("open");

  showOnlyScreen("playing");
  setupCenterKickoff("home");
}

function openStartMenu() {
  showOnlyScreen("menu");
  document.getElementById("fullTimeModal").classList.remove("open");
  updateCoinsDisplay();
  renderColorSwatches();
}

document.getElementById("btnStartMatch").addEventListener("click", startWithLoadingScreen);
document.getElementById("btnNextMatch").addEventListener("click", startWithLoadingScreen);
document.getElementById("btnBackMenu").addEventListener("click", openStartMenu);
document.getElementById("btnFtMenu").addEventListener("click", openStartMenu);

// ================= SAÍDA DE BOLA NO MEIO-CAMPO (KICK-OFF REAL) =================
function setupCenterKickoff(team = "home") {
  const diff = DIFFICULTIES[matchConfig.difficulty];
  state.waitingKickoff = true;
  state.kickoffTeam = team;

  // Bola exatamente no ponto central do gramado
  ball.x = PITCH.w / 2;
  ball.y = PITCH.h / 2;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.owner = null;
  ball.ignoreOwner = null;
  ball.ignoreTimer = 0;

  // Cada jogador volta para o seu lado do campo (ninguém invade o campo adversário)
  players.forEach(p => {
    p.x = p.homeX;
    p.y = p.homeY;
    p.vx = 0;
    p.vy = 0;
    p.dirX = p.team === "home" ? 1 : -1;
    p.dirY = 0;
    if (p.role === "gk") p.diveTimer = 0;
  });

  if (team === "home") {
    // Camisa 9 e Camisa 10 do seu time posicionados no círculo central para dar a saída
    const striker9 = players[9];
    const mid10 = players[7];
    striker9.x = PITCH.w / 2 - 12;
    striker9.y = PITCH.h / 2;
    mid10.x = PITCH.w / 2 - 38;
    mid10.y = PITCH.h / 2 + 52;

    ball.owner = striker9;
    ball.lastTouchTeam = "home";
    state.controlledIdx = 9;

    document.getElementById("matchStatus").textContent = `SAÍDA DE BOLA • ${diff.label}`;
    document.getElementById("kickoffHint").classList.add("show");
  } else {
    // Saída do adversário (dá o toque inicial após 0.9s)
    const awayStriker = players[20];
    awayStriker.x = PITCH.w / 2 + 12;
    awayStriker.y = PITCH.h / 2;
    ball.owner = awayStriker;
    ball.lastTouchTeam = "away";
    state.controlledIdx = 9;

    document.getElementById("kickoffHint").classList.remove("show");
    setTimeout(() => {
      if (state.waitingKickoff && state.kickoffTeam === "away" && state.screen === "playing") {
        state.waitingKickoff = false;
        document.getElementById("matchStatus").textContent = `${state.half}º TEMPO • ${diff.label}`;
        const awayMid = players[17];
        const ang = Math.atan2(awayMid.y - awayStriker.y, awayMid.x - awayStriker.x);
        launchBallFrom(awayStriker, Math.cos(ang) * 10, Math.sin(ang) * 10, 0.4, 20);
      }
    }, 900);
  }
}

function releaseKickoffIfWaiting() {
  if (!state.waitingKickoff) return;
  const diff = DIFFICULTIES[matchConfig.difficulty];
  state.waitingKickoff = false;
  document.getElementById("kickoffHint").classList.remove("show");
  document.getElementById("matchStatus").textContent = `${state.half}º TEMPO • ${diff.label}`;
}

// ================= INPUT =================
const keys = {};
const joy = { x: 0, y: 0, active: false };

window.addEventListener("keydown", (e) => {
  if (listeningAction) {
    e.preventDefault();
    keybinds[listeningAction] = e.code;
    localStorage.setItem("dls_web_keybinds", JSON.stringify(keybinds));
    listeningAction = null;
    refreshKeybindUI();
    return;
  }

  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
    e.preventDefault();
  }
  keys[e.code] = true;

  if (state.screen !== "playing" || keysModal.classList.contains("open")) return;

  if (e.code === keybinds.tackle) actionTackle();
  if (e.code === keybinds.pass) actionShortPass();
  if (e.code === keybinds.longPass) actionLongPass();
  if (e.code === keybinds.shoot || e.code === "Space") actionShootGoal();
  if (e.code === keybinds.switchPlayer) switchToClosestHome();
});

window.addEventListener("keyup", (e) => {
  keys[e.code] = false;
});

const joyZone = document.getElementById("joystickZone");
const joyStick = document.getElementById("joystickStick");
const maxJoyDist = 26;

function updateJoystick(clientX, clientY) {
  const rect = joyZone.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  let dx = clientX - cx;
  let dy = clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > maxJoyDist) {
    dx = (dx / dist) * maxJoyDist;
    dy = (dy / dist) * maxJoyDist;
  }
  joyStick.style.transform = `translate(${dx}px, ${dy}px)`;
  joy.x = dx / maxJoyDist;
  joy.y = dy / maxJoyDist;
}

joyZone.addEventListener("touchstart", (e) => {
  joy.active = true;
  updateJoystick(e.touches[0].clientX, e.touches[0].clientY);
});
joyZone.addEventListener("touchmove", (e) => {
  if (!joy.active) return;
  updateJoystick(e.touches[0].clientX, e.touches[0].clientY);
});
joyZone.addEventListener("touchend", () => {
  joy.active = false;
  joy.x = 0;
  joy.y = 0;
  joyStick.style.transform = "translate(0px, 0px)";
});

document.getElementById("btnTackle").addEventListener("pointerdown", (e) => { e.preventDefault(); actionTackle(); });
document.getElementById("btnPass").addEventListener("pointerdown", (e) => { e.preventDefault(); actionShortPass(); });
document.getElementById("btnLong").addEventListener("pointerdown", (e) => { e.preventDefault(); actionLongPass(); });
document.getElementById("btnShoot").addEventListener("pointerdown", (e) => { e.preventDefault(); actionShootGoal(); });

function getInputVector() {
  let ix = joy.x;
  let iy = joy.y;
  if (keys["ArrowLeft"] || keys["KeyA"]) ix -= 1;
  if (keys["ArrowRight"] || keys["KeyD"]) ix += 1;
  if (keys["ArrowUp"] || keys["KeyW"]) iy -= 1;
  if (keys["ArrowDown"] || keys["KeyS"]) iy += 1;

  const len = Math.hypot(ix, iy);
  if (len > 1) {
    ix /= len;
    iy /= len;
  }
  return { x: ix, y: iy };
}

// ================= BANNER DE EVENTOS =================
let bannerTimeout = null;
function showEventBanner(text, duration = 1000, callback = null) {
  if (bannerTimeout) clearTimeout(bannerTimeout);
  state.pausedEvent = true;
  const banner = document.getElementById("eventBanner");
  banner.textContent = text;
  banner.classList.add("show");

  bannerTimeout = setTimeout(() => {
    banner.classList.remove("show");
    state.pausedEvent = false;
    if (callback) callback();
  }, duration);
}

// ================= AÇÕES DEDICADAS (Z, X, C, V, E) =================
function switchToClosestHome() {
  if (state.waitingKickoff) return;
  let bestIdx = state.controlledIdx;
  let bestDist = Infinity;
  players.forEach((p, idx) => {
    if (p.team !== "home" || p.role === "gk" || idx === state.controlledIdx) return;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = idx;
    }
  });
  state.controlledIdx = bestIdx;
}

function launchBallFrom(kicker, vx, vy, vz = 0, ignoreFrames = 22) {
  ball.owner = null;
  ball.ignoreOwner = kicker;
  ball.ignoreTimer = ignoreFrames;
  ball.lastTouchTeam = kicker.team;

  const speed = Math.hypot(vx, vy) || 1;
  ball.x = kicker.x + (vx / speed) * 18;
  ball.y = kicker.y + (vy / speed) * 18;
  ball.vx = vx;
  ball.vy = vy;
  ball.vz = vz;
}

function canControlledKick() {
  const c = players[state.controlledIdx];
  if (ball.owner === c) return true;
  return Math.hypot(ball.x - c.x, ball.y - c.y) <= 28 && ball.z < 18 && (!ball.owner || ball.owner.team === "home");
}

function actionTackle() {
  if (state.screen !== "playing" || state.pausedEvent || state.matchEnded || state.waitingKickoff || keysModal.classList.contains("open")) return;
  const controlled = players[state.controlledIdx];

  if (Math.hypot(ball.x - controlled.x, ball.y - controlled.y) > 95) {
    switchToClosestHome();
  }

  const tackler = players[state.controlledIdx];
  const angle = Math.atan2(ball.y - tackler.y, ball.x - tackler.x);
  tackler.x += Math.cos(angle) * 32;
  tackler.y += Math.sin(angle) * 32;

  if (Math.hypot(ball.x - tackler.x, ball.y - tackler.y) < 28 && ball.z < 16) {
    ball.owner = tackler;
    ball.lastTouchTeam = "home";
    ball.vx = 0;
    ball.vy = 0;
  }
}

function actionShortPass() {
  if (state.screen !== "playing" || state.pausedEvent || state.matchEnded || keysModal.classList.contains("open")) return;
  if (state.waitingKickoff && state.kickoffTeam !== "home") return;

  const controlled = players[state.controlledIdx];
  if (!canControlledKick()) {
    switchToClosestHome();
    return;
  }

  // Se for a saída de bola no meio-campo, toca para trás/lado para o companheiro próximo
  if (state.waitingKickoff) {
    releaseKickoffIfWaiting();
    const receiver = players[7]; // Camisa 10 no círculo central
    const ang = Math.atan2(receiver.y - controlled.y, receiver.x - controlled.x);
    launchBallFrom(controlled, Math.cos(ang) * 10.5, Math.sin(ang) * 10.5, 0.3, 20);
    state.controlledIdx = receiver.id;
    return;
  }

  let bestMate = null;
  let bestScore = -Infinity;

  players.forEach((mate) => {
    if (mate.team !== "home" || mate === controlled || mate.role === "gk") return;
    const dx = mate.x - controlled.x;
    const dy = mate.y - controlled.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 30 || dist > 380) return;

    const dot = (dx / dist) * controlled.dirX + (dy / dist) * controlled.dirY;
    const score = dot * 230 - dist * 0.25;
    if (score > bestScore) {
      bestScore = score;
      bestMate = mate;
    }
  });

  if (bestMate) {
    const targetX = bestMate.x + bestMate.vx * 8;
    const targetY = bestMate.y + bestMate.vy * 8;
    const angle = Math.atan2(targetY - controlled.y, targetX - controlled.x);
    const power = Math.min(13.5, Math.max(8.5, Math.hypot(targetX - controlled.x, targetY - controlled.y) * 0.032));
    launchBallFrom(controlled, Math.cos(angle) * power, Math.sin(angle) * power, 0.5, 20);
    state.controlledIdx = bestMate.id;
  } else {
    launchBallFrom(controlled, controlled.dirX * 11, controlled.dirY * 11, 0.5, 20);
  }
}

function actionLongPass() {
  if (state.screen !== "playing" || state.pausedEvent || state.matchEnded || keysModal.classList.contains("open")) return;
  if (state.waitingKickoff && state.kickoffTeam !== "home") return;

  const controlled = players[state.controlledIdx];
  if (!canControlledKick()) return;
  releaseKickoffIfWaiting();

  let bestTarget = null;
  let bestScore = -Infinity;
  players.forEach((mate) => {
    if (mate.team !== "home" || mate === controlled || mate.role === "gk") return;
    const dist = Math.hypot(mate.x - controlled.x, mate.y - controlled.y);
    if (dist < 140) return;
    const score = mate.x * 1.2 + dist * 0.2;
    if (score > bestScore) {
      bestScore = score;
      bestTarget = mate;
    }
  });

  if (bestTarget) {
    const targetX = Math.min(PITCH.w - PITCH.pad - 35, bestTarget.x + 80);
    const targetY = bestTarget.y;
    const angle = Math.atan2(targetY - controlled.y, targetX - controlled.x);
    const power = Math.min(16.8, Math.max(12.0, Math.hypot(targetX - controlled.x, targetY - controlled.y) * 0.035));
    launchBallFrom(controlled, Math.cos(angle) * power, Math.sin(angle) * power, 4.5, 22);
    state.controlledIdx = bestTarget.id;
  } else {
    launchBallFrom(controlled, controlled.dirX * 15.5, controlled.dirY * 15.5, 4.5, 22);
  }
}

function actionShootGoal() {
  if (state.screen !== "playing" || state.pausedEvent || state.matchEnded || keysModal.classList.contains("open")) return;
  if (state.waitingKickoff && state.kickoffTeam !== "home") return;

  const controlled = players[state.controlledIdx];
  if (!canControlledKick()) return;
  releaseKickoffIfWaiting();

  const goalX = PITCH.w - PITCH.pad + 10;
  const aimY = (PITCH.h / 2) + controlled.dirY * (PITCH.goalH * 0.43);
  const angle = Math.atan2(aimY - controlled.y, goalX - controlled.x);
  launchBallFrom(controlled, Math.cos(angle) * 16.8, Math.sin(angle) * 16.8, 2.7, 24);
}

// ================= REPOSIÇÕES & REGRAS =================
function handleBallOutOfBounds() {
  const goalTop = PITCH.h / 2 - PITCH.goalH / 2 - 4;
  const goalBot = PITCH.h / 2 + PITCH.goalH / 2 + 4;
  const inGoalY = ball.y >= goalTop && ball.y <= goalBot;

  if (ball.x <= PITCH.pad && inGoalY) {
    state.scoreAway++;
    document.getElementById("scoreAway").textContent = state.scoreAway;
    showEventBanner(`GOOOOL DO ${matchConfig.awayTeam.name}!`, 1400, () => setupCenterKickoff("home"));
    return true;
  }
  if (ball.x >= PITCH.w - PITCH.pad && inGoalY) {
    state.scoreHome++;
    document.getElementById("scoreHome").textContent = state.scoreHome;
    showEventBanner(`GOOOOL DO ${matchConfig.homeTeam.name}!`, 1400, () => setupCenterKickoff("away"));
    return true;
  }

  if (ball.y < PITCH.pad || ball.y > PITCH.h - PITCH.pad) {
    const throwTeam = ball.lastTouchTeam === "home" ? "away" : "home";
    const teamLabel = throwTeam === "home" ? matchConfig.homeTeam.name : matchConfig.awayTeam.name;
    const clampY = ball.y < PITCH.pad ? PITCH.pad + 12 : PITCH.h - PITCH.pad - 12;
    const clampX = Math.max(PITCH.pad + 35, Math.min(PITCH.w - PITCH.pad - 35, ball.x));

    showEventBanner(`LATERAL (${teamLabel})`, 750, () => {
      const taker = players.find(p => p.team === throwTeam && p.role !== "gk");
      if (taker) {
        taker.x = clampX;
        taker.y = clampY;
        ball.x = clampX;
        ball.y = clampY;
        ball.z = 0;
        ball.vx = 0;
        ball.vy = 0;
        ball.owner = taker;
        if (throwTeam === "home") state.controlledIdx = taker.id;
      }
    });
    return true;
  }

  if (ball.x < PITCH.pad) {
    if (ball.lastTouchTeam === "away") {
      showEventBanner("TIRO DE META", 750, () => {
        const gk = players[0];
        gk.x = PITCH.pad + 26;
        gk.y = PITCH.h / 2;
        ball.owner = gk;
        ball.gkHoldTimer = 24;
      });
    } else {
      const cornerY = ball.y < PITCH.h / 2 ? PITCH.pad + 14 : PITCH.h - PITCH.pad - 14;
      showEventBanner("ESCANTEIO", 750, () => {
        const taker = players[19];
        taker.x = PITCH.pad + 14;
        taker.y = cornerY;
        ball.owner = taker;
      });
    }
    return true;
  }

  if (ball.x > PITCH.w - PITCH.pad) {
    if (ball.lastTouchTeam === "home") {
      showEventBanner("TIRO DE META", 750, () => {
        const gk = players[11];
        gk.x = PITCH.w - PITCH.pad - 26;
        gk.y = PITCH.h / 2;
        ball.owner = gk;
        ball.gkHoldTimer = 24;
      });
    } else {
      const cornerY = ball.y < PITCH.h / 2 ? PITCH.pad + 14 : PITCH.h - PITCH.pad - 14;
      showEventBanner(`ESCANTEIO ${matchConfig.homeTeam.name}`, 750, () => {
        const taker = players[8];
        taker.x = PITCH.w - PITCH.pad - 14;
        taker.y = cornerY;
        ball.owner = taker;
        state.controlledIdx = taker.id;
      });
    }
    return true;
  }

  return false;
}

// ================= FIM DE PARTIDA =================
function finishMatch() {
  state.matchEnded = true;
  const h = state.scoreHome;
  const a = state.scoreAway;
  const diff = DIFFICULTIES[matchConfig.difficulty];

  let title = "EMPATE";
  let baseReward = 25;
  if (h > a) {
    title = "VITÓRIA!";
    baseReward = 60;
  } else if (h < a) {
    title = "DERROTA";
    baseReward = 15;
  }

  const matchReward = Math.round(baseReward * diff.rewardMult);
  const goalReward = Math.round(h * 10 * diff.rewardMult);
  savedCoins += matchReward + goalReward;
  localStorage.setItem("dls_web_coins", String(savedCoins));
  updateCoinsDisplay();

  document.getElementById("ftResultTitle").textContent = title;
  document.getElementById("ftFinalScore").textContent = `${h} - ${a}`;
  document.getElementById("ftMatchReward").textContent = `+${matchReward}`;
  document.getElementById("ftGoalReward").textContent = `+${goalReward}`;
  document.getElementById("ftTotalCoins").textContent = `${savedCoins}`;
  document.getElementById("fullTimeModal").classList.add("open");
}

// ================= LOOP PRINCIPAL (60 FPS) =================
function update() {
  if (state.screen !== "playing" || state.pausedEvent || state.matchEnded || keysModal.classList.contains("open")) return;

  // Enquanto aguarda o primeiro toque no meio-campo, o relógio e os jogadores ficam posicionados aguardando o kick-off
  if (state.waitingKickoff) {
    const kicker = ball.owner;
    if (kicker) {
      ball.x = kicker.x + kicker.dirX * 12;
      ball.y = kicker.y;
    }
    return;
  }

  const diff = DIFFICULTIES[matchConfig.difficulty];

  if (ball.ignoreTimer > 0) {
    ball.ignoreTimer--;
    if (ball.ignoreTimer === 0) ball.ignoreOwner = null;
  }

  state.matchMinutes += 2 / 60;
  const displayMin = Math.min(90, Math.floor(state.matchMinutes));
  document.getElementById("matchClock").textContent = `${displayMin.toString().padStart(2, "0")}'`;

  if (state.half === 1 && displayMin >= 45) {
    state.half = 2;
    showEventBanner("INTERVALO • 2º TEMPO", 1200, () => setupCenterKickoff("away"));
    return;
  }

  if (displayMin >= 90) {
    finishMatch();
    return;
  }

  if (ball.owner && ball.owner.team === "home" && ball.owner.role !== "gk") {
    state.controlledIdx = ball.owner.id;
  }

  const input = getInputVector();

  players.forEach((p, idx) => {
    let moveX = 0;
    let moveY = 0;

    if (p.team === "home" && idx === state.controlledIdx && ball.owner?.role !== "gk") {
      moveX = input.x;
      moveY = input.y;
    } else if (p.role === "gk") {
      if (p.diveTimer > 0) p.diveTimer--;

      if (ball.owner === p) {
        if (ball.gkHoldTimer > 0) {
          ball.gkHoldTimer--;
        } else {
          const mates = players.filter(m => m.team === p.team && m.role === "mid");
          const targetMate = mates[Math.floor(Math.random() * mates.length)];
          const dir = p.team === "home" ? 1 : -1;

          if (targetMate) {
            const ang = Math.atan2(targetMate.y - p.y, targetMate.x - p.x);
            launchBallFrom(p, Math.cos(ang) * 14.5, Math.sin(ang) * 14.5, 3.4, 45);
          } else {
            launchBallFrom(p, dir * 13.5, (Math.random() - 0.5) * 4, 3.4, 45);
          }
        }
      } else {
        let desiredY = ball.y;
        const shotComingToHome = p.team === "home" && ball.vx < -2;
        const shotComingToAway = p.team === "away" && ball.vx > 2;

        if (!ball.owner && (shotComingToHome || shotComingToAway)) {
          const framesToGoal = Math.abs((p.x - ball.x) / ball.vx);
          if (framesToGoal < 45) {
            desiredY = ball.y + ball.vy * framesToGoal;
          }
        }

        const minY = PITCH.h / 2 - PITCH.goalH / 2 + 12;
        const maxY = PITCH.h / 2 + PITCH.goalH / 2 - 12;
        const clampedY = Math.max(minY, Math.min(maxY, desiredY));
        const dy = clampedY - p.y;

        if (Math.abs(dy) > 2) {
          moveY = Math.sign(dy) * Math.min(1, Math.abs(dy) / 10);
        }

        if (!ball.owner && Math.abs(ball.x - p.x) < 100 && Math.abs(dy) > 12 && p.diveTimer === 0) {
          p.diveTimer = 18;
        }
      }
    } else {
      const isHome = p.team === "home";
      const attackDir = isHome ? 1 : -1;

      if (ball.owner === p) {
        const targetGoalX = isHome ? PITCH.w - PITCH.pad : PITCH.pad;
        const targetGoalY = PITCH.h / 2 + Math.sin(state.matchMinutes * 0.25 + p.id) * 50;
        const ang = Math.atan2(targetGoalY - p.y, targetGoalX - p.x);
        moveX = Math.cos(ang);
        moveY = Math.sin(ang);

        // IA passa ou chuta ao gol
        const shootDist = !isHome && matchConfig.difficulty === "hard" ? 290 : 250;
        const shotPow = isHome ? 15.5 : diff.aiShotPower;
        if (Math.abs(targetGoalX - p.x) < shootDist && Math.random() < 0.05) {
          const shotAng = Math.atan2((PITCH.h / 2 + (Math.random() - 0.5) * 100) - p.y, targetGoalX - p.x);
          launchBallFrom(p, Math.cos(shotAng) * shotPow, Math.sin(shotAng) * shotPow, 2.5, 22);
        } else if (Math.random() < 0.018) {
          const aheadMates = players.filter(m => m.team === p.team && m.role !== "gk" && m !== p && (m.x - p.x) * attackDir > 40);
          if (aheadMates.length > 0) {
            const mate = aheadMates[Math.floor(Math.random() * aheadMates.length)];
            const passAng = Math.atan2(mate.y - p.y, mate.x - p.x);
            launchBallFrom(p, Math.cos(passAng) * 12, Math.sin(passAng) * 12, 0.5, 20);
          }
        }
      } else {
        // Apenas os 2 jogadores mais próximos da bola de cada time pressionam (evita bolinho de 22 jogadores)
        const myDist = Math.hypot(ball.x - p.x, ball.y - p.y);
        let closerCount = 0;
        players.forEach(other => {
          if (other.team === p.team && other.role !== "gk" && other !== p) {
            if (Math.hypot(ball.x - other.x, ball.y - other.y) < myDist) closerCount++;
          }
        });

        const teamHasBall = ball.owner && ball.owner.team === p.team;
        const pressFactor = isHome ? 0.92 : diff.aiPressRate;
        const maxPressers = teamHasBall ? 0 : 1;

        if (closerCount <= maxPressers && myDist < 340) {
          const ang = Math.atan2(ball.y - p.y, ball.x - p.x);
          moveX = Math.cos(ang) * pressFactor;
          moveY = Math.sin(ang) * pressFactor;
        } else {
          // Mantém estrutura tática 4-3-3 acompanhando o bloco da bola
          const rolePush = p.role === "atk" ? 110 : (p.role === "mid" ? 55 : 15);
          const shiftX = (ball.x - PITCH.w / 2) * 0.48 + (teamHasBall ? attackDir * rolePush : -attackDir * 35);
          const targetX = Math.max(PITCH.pad + 42, Math.min(PITCH.w - PITCH.pad - 42, p.homeX + shiftX));
          const targetY = p.homeY + (ball.y - PITCH.h / 2) * 0.32;
          const dx = targetX - p.x;
          const dy = targetY - p.y;
          const d = Math.hypot(dx, dy);
          if (d > 10) {
            moveX = (dx / d) * 0.80;
            moveY = (dy / d) * 0.80;
          }
        }
      }
    }

    const boost = (p.role === "gk" && p.diveTimer > 0) ? 1.45 : 1;
    p.vx = moveX * p.speed * boost;
    p.vy = moveY * p.speed * boost;
    p.x += p.vx;
    p.y += p.vy;

    if (Math.hypot(moveX, moveY) > 0.1) {
      const len = Math.hypot(moveX, moveY);
      p.dirX = moveX / len;
      p.dirY = moveY / len;
    }

    p.x = Math.max(PITCH.pad, Math.min(PITCH.w - PITCH.pad, p.x));
    p.y = Math.max(PITCH.pad, Math.min(PITCH.h - PITCH.pad, p.y));

    if (ball.ignoreOwner === p && ball.ignoreTimer > 0) return;

    const distToBall = Math.hypot(ball.x - p.x, ball.y - p.y);
    const reachRadius = p.role === "gk" ? (p.diveTimer > 0 ? 36 : 26) : 16;
    const catchHeight = p.role === "gk" ? 32 : 16;

    if (distToBall < reachRadius && ball.z < catchHeight) {
      if (!ball.owner) {
        const ballSpeed = Math.hypot(ball.vx, ball.vy);
        const saveChance = p.team === "home" ? 0.68 : diff.awayGkSaveChance;

        if (p.role === "gk" && ballSpeed > 13.0 && Math.random() < saveChance) {
          const deflectDirX = p.team === "home" ? 1 : -1;
          launchBallFrom(p, deflectDirX * 5.5, (Math.random() < 0.5 ? -1 : 1) * 9.5, 2.2, 25);
          showEventBanner("DEFESAAÇA DO GOLEIRO!", 650);
        } else {
          ball.owner = p;
          ball.lastTouchTeam = p.team;
          ball.vx = 0;
          ball.vy = 0;
          if (p.role === "gk") ball.gkHoldTimer = 28;
        }
      } else if (ball.owner.team !== p.team && ball.owner.role !== "gk") {
        const stealProb = p.team === "away" ? diff.aiStealChance : 0.08;
        if (Math.random() < stealProb) {
          ball.owner = p;
          ball.lastTouchTeam = p.team;
        }
      }
    }
  });

  if (ball.owner) {
    ball.x = ball.owner.x + ball.owner.dirX * 12;
    ball.y = ball.owner.y + ball.owner.dirY * 12;
    ball.z = 0;
    ball.lastTouchTeam = ball.owner.team;
  } else {
    ball.x += ball.vx;
    ball.y += ball.vy;
    ball.z = Math.max(0, ball.z + ball.vz);

    if (ball.z > 0) {
      ball.vz -= 0.28;
    } else {
      ball.vz = 0;
      ball.vx *= 0.968;
      ball.vy *= 0.968;
    }

    handleBallOutOfBounds();
  }
}

// ================= DESENHO =================
function drawPitch() {
  const stripeW = (PITCH.w - PITCH.pad * 2) / 12;
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? "#1f753c" : "#1b6935";
    ctx.fillRect(PITCH.pad + i * stripeW, PITCH.pad, stripeW, PITCH.h - PITCH.pad * 2);
  }

  ctx.strokeStyle = "rgba(255, 255, 255, 0.80)";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(PITCH.pad, PITCH.pad, PITCH.w - PITCH.pad * 2, PITCH.h - PITCH.pad * 2);

  // Linha do meio-campo
  ctx.beginPath();
  ctx.moveTo(PITCH.w / 2, PITCH.pad);
  ctx.lineTo(PITCH.w / 2, PITCH.h - PITCH.pad);
  ctx.stroke();

  // Círculo central e marca do meio-campo
  ctx.beginPath();
  ctx.arc(PITCH.w / 2, PITCH.h / 2, 82, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(PITCH.w / 2, PITCH.h / 2, 4, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();

  // Grandes áreas
  const areaW = 145;
  const areaH = 310;
  ctx.strokeRect(PITCH.pad, PITCH.h / 2 - areaH / 2, areaW, areaH);
  ctx.strokeRect(PITCH.w - PITCH.pad - areaW, PITCH.h / 2 - areaH / 2, areaW, areaH);

  // Pequenas áreas
  const sixW = 54;
  const sixH = 176;
  ctx.strokeRect(PITCH.pad, PITCH.h / 2 - sixH / 2, sixW, sixH);
  ctx.strokeRect(PITCH.w - PITCH.pad - sixW, PITCH.h / 2 - sixH / 2, sixW, sixH);

  // Traves e redes
  ctx.fillStyle = "rgba(255, 255, 255, 0.18)";
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 3;
  ctx.fillRect(PITCH.pad - PITCH.goalDepth, PITCH.h / 2 - PITCH.goalH / 2, PITCH.goalDepth, PITCH.goalH);
  ctx.strokeRect(PITCH.pad - PITCH.goalDepth, PITCH.h / 2 - PITCH.goalH / 2, PITCH.goalDepth, PITCH.goalH);
  ctx.fillRect(PITCH.w - PITCH.pad, PITCH.h / 2 - PITCH.goalH / 2, PITCH.goalDepth, PITCH.goalH);
  ctx.strokeRect(PITCH.w - PITCH.pad, PITCH.h / 2 - PITCH.goalH / 2, PITCH.goalDepth, PITCH.goalH);
}

function drawPlayersAndBall() {
  const renderList = [...players].sort((a, b) => a.y - b.y);

  renderList.forEach(p => {
    const isControlled = p.id === state.controlledIdx;
    const teamStyle = p.team === "home" ? matchConfig.homeTeam : matchConfig.awayTeam;

    if (isControlled) {
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 7, 16, 8, 0, 0, Math.PI * 2);
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 2.8;
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 7, 10.5, 5.2, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0, 0, 0, 0.32)";
    ctx.fill();

    const isDiving = p.role === "gk" && p.diveTimer > 0;
    ctx.beginPath();
    if (isDiving) {
      ctx.ellipse(p.x, p.y - 2, 10, 17, 0, 0, Math.PI * 2);
    } else {
      ctx.arc(p.x, p.y - 2, 11.5, 0, Math.PI * 2);
    }
    ctx.fillStyle = p.role === "gk" ? teamStyle.gk : teamStyle.fill;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = p.role === "gk" ? "#ffffff" : teamStyle.stroke;
    ctx.stroke();

    ctx.fillStyle = p.role === "gk" ? "#ffffff" : teamStyle.text;
    ctx.font = "bold 10px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(p.number, p.x, p.y - 2);
  });

  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 4, ball.radius, ball.radius * 0.55, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
  ctx.fill();

  const visualRadius = ball.radius + ball.z * 0.14;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y - ball.z, visualRadius, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "#111827";
  ctx.stroke();
}

function loop() {
  if (state.screen === "playing") {
    ctx.clearRect(0, 0, PITCH.w, PITCH.h);
    update();
    drawPitch();
    drawPlayersAndBall();
  }
  requestAnimationFrame(loop);
}

// Inicia estritamente na tela de escolha de times e dificuldade
showOnlyScreen("menu");
loop();
