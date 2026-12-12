const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const PITCH = {
  w: 1000,
  h: 620,
  pad: 44,
  goalH: 146,
  goalDepth: 30
};

canvas.width = PITCH.w;
canvas.height = PITCH.h;

let savedCoins = parseInt(localStorage.getItem("dls_web_coins") || "0", 10);
document.getElementById("clubCoins").textContent = savedCoins;

// ================= MAPEAMENTO DE TECLAS CUSTOMIZÁVEL =================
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

  document.getElementById("keyboardHintText").innerHTML =
    `<strong>Setas / WASD:</strong> Mover • ` +
    `<strong>${formatKeyLabel(keybinds.tackle)}:</strong> Roubar • ` +
    `<strong>${formatKeyLabel(keybinds.pass)}:</strong> Passe • ` +
    `<strong>${formatKeyLabel(keybinds.longPass)}:</strong> Longo • ` +
    `<strong>${formatKeyLabel(keybinds.shoot)} / Espaço:</strong> Gol • ` +
    `<strong>${formatKeyLabel(keybinds.switchPlayer)}:</strong> Trocar`;
}

// Eventos do Modal de Teclas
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

// ================= ESTADO DA PARTIDA =================
const state = {
  scoreHome: 0,
  scoreAway: 0,
  matchMinutes: 0,
  half: 1,
  pausedEvent: false,
  matchEnded: false,
  controlledIdx: 3
};

const ball = {
  x: PITCH.w / 2,
  y: PITCH.h / 2,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  radius: 8,
  owner: null,
  lastTouchTeam: "home",
  ignoreOwner: null,
  ignoreTimer: 0,
  gkHoldTimer: 0
};

const players = [
  // TIME AZUL (Esquerda -> Ataca para Direita)
  { id: 0, team: "home", role: "gk",  x: 64,  y: PITCH.h / 2, homeX: 64,  homeY: PITCH.h / 2, vx: 0, vy: 0, speed: 4.5, diveTimer: 0, diveDirY: 0, dirX: 1, dirY: 0, number: 1 },
  { id: 1, team: "home", role: "def", x: 260, y: PITCH.h * 0.32, homeX: 260, homeY: PITCH.h * 0.32, vx: 0, vy: 0, speed: 3.9, dirX: 1, dirY: 0, number: 3 },
  { id: 2, team: "home", role: "def", x: 260, y: PITCH.h * 0.68, homeX: 260, homeY: PITCH.h * 0.68, vx: 0, vy: 0, speed: 3.9, dirX: 1, dirY: 0, number: 4 },
  { id: 3, team: "home", role: "atk", x: 450, y: PITCH.h * 0.34, homeX: 540, homeY: PITCH.h * 0.30, vx: 0, vy: 0, speed: 4.15, dirX: 1, dirY: 0, number: 9 },
  { id: 4, team: "home", role: "atk", x: 450, y: PITCH.h * 0.66, homeX: 540, homeY: PITCH.h * 0.70, vx: 0, vy: 0, speed: 4.10, dirX: 1, dirY: 0, number: 10 },

  // TIME VERMELHO (Direita -> Ataca para Esquerda)
  { id: 5, team: "away", role: "gk",  x: PITCH.w - 64,  y: PITCH.h / 2, homeX: PITCH.w - 64,  homeY: PITCH.h / 2, vx: 0, vy: 0, speed: 4.4, diveTimer: 0, diveDirY: 0, dirX: -1, dirY: 0, number: 1 },
  { id: 6, team: "away", role: "def", x: PITCH.w - 260, y: PITCH.h * 0.32, homeX: PITCH.w - 260, homeY: PITCH.h * 0.32, vx: 0, vy: 0, speed: 3.5, dirX: -1, dirY: 0, number: 2 },
  { id: 7, team: "away", role: "def", x: PITCH.w - 260, y: PITCH.h * 0.68, homeX: PITCH.w - 260, homeY: PITCH.h * 0.68, vx: 0, vy: 0, speed: 3.5, dirX: -1, dirY: 0, number: 5 },
  { id: 8, team: "away", role: "atk", x: PITCH.w - 450, y: PITCH.h * 0.34, homeX: PITCH.w - 540, homeY: PITCH.h * 0.30, vx: 0, vy: 0, speed: 3.7, dirX: -1, dirY: 0, number: 7 },
  { id: 9, team: "away", role: "atk", x: PITCH.w - 450, y: PITCH.h * 0.66, homeX: PITCH.w - 540, homeY: PITCH.h * 0.70, vx: 0, vy: 0, speed: 3.65, dirX: -1, dirY: 0, number: 11 }
];

// ================= INPUT =================
const keys = {};
const joy = { x: 0, y: 0, active: false };

window.addEventListener("keydown", (e) => {
  // Se estiver remapeando tecla no menu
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

  if (keysModal.classList.contains("open")) return;

  if (e.code === keybinds.tackle) actionTackle();
  if (e.code === keybinds.pass) actionShortPass();
  if (e.code === keybinds.longPass) actionLongPass();
  if (e.code === keybinds.shoot || e.code === "Space") actionShootGoal();
  if (e.code === keybinds.switchPlayer) switchToClosestBlue();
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
function switchToClosestBlue() {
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
  ball.x = kicker.x + (vx / speed) * 20;
  ball.y = kicker.y + (vy / speed) * 20;
  ball.vx = vx;
  ball.vy = vy;
  ball.vz = vz;
}

function canControlledKick() {
  const c = players[state.controlledIdx];
  if (ball.owner === c) return true;
  return Math.hypot(ball.x - c.x, ball.y - c.y) <= 28 && ball.z < 18 && (!ball.owner || ball.owner.team === "home");
}

// Z: ROUBAR BOLA / BOTE
function actionTackle() {
  if (state.pausedEvent || state.matchEnded || keysModal.classList.contains("open")) return;
  const controlled = players[state.controlledIdx];

  // Se estiver longe da bola, primeiro seleciona o defensor mais próximo e dá o bote
  if (Math.hypot(ball.x - controlled.x, ball.y - controlled.y) > 95) {
    switchToClosestBlue();
  }

  const tackler = players[state.controlledIdx];
  const angle = Math.atan2(ball.y - tackler.y, ball.x - tackler.x);
  tackler.x += Math.cos(angle) * 32;
  tackler.y += Math.sin(angle) * 32;

  // Se alcançou a bola durante o bote, rouba imediatamente!
  if (Math.hypot(ball.x - tackler.x, ball.y - tackler.y) < 28 && ball.z < 16) {
    ball.owner = tackler;
    ball.lastTouchTeam = "home";
    ball.vx = 0;
    ball.vy = 0;
  }
}

// X: PASSE RASTEIRO CURTO
function actionShortPass() {
  if (state.pausedEvent || state.matchEnded || keysModal.classList.contains("open")) return;
  const controlled = players[state.controlledIdx];

  if (!canControlledKick()) {
    switchToClosestBlue();
    return;
  }

  let bestMate = null;
  let bestScore = -Infinity;

  players.forEach((mate) => {
    if (mate.team !== "home" || mate === controlled || mate.role === "gk") return;
    const dx = mate.x - controlled.x;
    const dy = mate.y - controlled.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 30) return;

    const dot = (dx / dist) * controlled.dirX + (dy / dist) * controlled.dirY;
    const score = dot * 220 - dist * 0.25;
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
    launchBallFrom(controlled, Math.cos(angle) * power, Math.sin(angle) * power, 0.6, 20);
    state.controlledIdx = bestMate.id;
  } else {
    launchBallFrom(controlled, controlled.dirX * 11, controlled.dirY * 11, 0.6, 20);
  }
}

// C: CHUTE LONGO / LANÇAMENTO ALTO (VIRADA DE JOGO OU PROFUNDIDADE)
function actionLongPass() {
  if (state.pausedEvent || state.matchEnded || keysModal.classList.contains("open")) return;
  const controlled = players[state.controlledIdx];

  if (!canControlledKick()) return;

  // Procura o companheiro mais adiantado no ataque
  let bestTarget = null;
  let bestX = -Infinity;
  players.forEach((mate) => {
    if (mate.team !== "home" || mate === controlled || mate.role === "gk") return;
    if (mate.x > bestX) {
      bestX = mate.x;
      bestTarget = mate;
    }
  });

  if (bestTarget && bestTarget !== controlled) {
    const targetX = Math.min(PITCH.w - PITCH.pad - 35, bestTarget.x + 85);
    const targetY = bestTarget.y;
    const angle = Math.atan2(targetY - controlled.y, targetX - controlled.x);
    const power = Math.min(16.5, Math.max(11.5, Math.hypot(targetX - controlled.x, targetY - controlled.y) * 0.036));
    launchBallFrom(controlled, Math.cos(angle) * power, Math.sin(angle) * power, 4.4, 22);
    state.controlledIdx = bestTarget.id;
  } else {
    // Chutão longo para frente na direção que está olhando
    launchBallFrom(controlled, controlled.dirX * 15.5, controlled.dirY * 15.5, 4.5, 22);
  }
}

// V (OU ESPAÇO): CHUTE DIRETO AO GOL
function actionShootGoal() {
  if (state.pausedEvent || state.matchEnded || keysModal.classList.contains("open")) return;
  const controlled = players[state.controlledIdx];

  if (!canControlledKick()) return;

  const goalX = PITCH.w - PITCH.pad + 10;
  // Mira no canto conforme a inclinação vertical do jogador
  const aimY = (PITCH.h / 2) + controlled.dirY * (PITCH.goalH * 0.43);
  const angle = Math.atan2(aimY - controlled.y, goalX - controlled.x);
  launchBallFrom(controlled, Math.cos(angle) * 16.5, Math.sin(angle) * 16.5, 2.7, 24);
}

// ================= REPOSIÇÕES & REGRAS =================
function resetKickoff(kickoffTeam = "home") {
  ball.x = PITCH.w / 2;
  ball.y = PITCH.h / 2;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.owner = null;
  ball.ignoreOwner = null;
  ball.ignoreTimer = 0;

  players.forEach(p => {
    p.x = p.homeX;
    p.y = p.homeY;
    p.vx = 0;
    p.vy = 0;
    if (p.role === "gk") p.diveTimer = 0;
  });

  if (kickoffTeam === "home") {
    players[3].x = PITCH.w / 2 - 14;
    players[3].y = PITCH.h / 2;
    ball.owner = players[3];
    state.controlledIdx = 3;
  } else {
    players[8].x = PITCH.w / 2 + 14;
    players[8].y = PITCH.h / 2;
    ball.owner = players[8];
  }
}

function handleBallOutOfBounds() {
  const goalTop = PITCH.h / 2 - PITCH.goalH / 2 - 4;
  const goalBot = PITCH.h / 2 + PITCH.goalH / 2 + 4;
  const inGoalY = ball.y >= goalTop && ball.y <= goalBot;

  // 1. GOL!
  if (ball.x <= PITCH.pad && inGoalY) {
    state.scoreAway++;
    document.getElementById("scoreAway").textContent = state.scoreAway;
    showEventBanner("GOOOOL DO VERMELHO!", 1400, () => resetKickoff("home"));
    return true;
  }
  if (ball.x >= PITCH.w - PITCH.pad && inGoalY) {
    state.scoreHome++;
    document.getElementById("scoreHome").textContent = state.scoreHome;
    showEventBanner("GOOOOL DO AZUL!", 1400, () => resetKickoff("away"));
    return true;
  }

  // 2. LATERAL
  if (ball.y < PITCH.pad || ball.y > PITCH.h - PITCH.pad) {
    const throwTeam = ball.lastTouchTeam === "home" ? "away" : "home";
    const clampY = ball.y < PITCH.pad ? PITCH.pad + 12 : PITCH.h - PITCH.pad - 12;
    const clampX = Math.max(PITCH.pad + 35, Math.min(PITCH.w - PITCH.pad - 35, ball.x));

    showEventBanner(`LATERAL (${throwTeam === "home" ? "AZUL" : "VERMELHO"})`, 750, () => {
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

  // 3. LINHA DE FUNDO ESQUERDA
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
        const taker = players[8];
        taker.x = PITCH.pad + 14;
        taker.y = cornerY;
        ball.owner = taker;
      });
    }
    return true;
  }

  // 4. LINHA DE FUNDO DIREITA
  if (ball.x > PITCH.w - PITCH.pad) {
    if (ball.lastTouchTeam === "home") {
      showEventBanner("TIRO DE META", 750, () => {
        const gk = players[5];
        gk.x = PITCH.w - PITCH.pad - 26;
        gk.y = PITCH.h / 2;
        ball.owner = gk;
        ball.gkHoldTimer = 24;
      });
    } else {
      const cornerY = ball.y < PITCH.h / 2 ? PITCH.pad + 14 : PITCH.h - PITCH.pad - 14;
      showEventBanner("ESCANTEIO AZUL", 750, () => {
        const taker = players[3];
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

  let title = "EMPATE";
  let matchReward = 25;
  if (h > a) {
    title = "VITÓRIA!";
    matchReward = 60;
  } else if (h < a) {
    title = "DERROTA";
    matchReward = 15;
  }

  const goalReward = h * 10;
  savedCoins += matchReward + goalReward;
  localStorage.setItem("dls_web_coins", String(savedCoins));
  document.getElementById("clubCoins").textContent = savedCoins;

  document.getElementById("ftResultTitle").textContent = title;
  document.getElementById("ftFinalScore").textContent = `${h} - ${a}`;
  document.getElementById("ftMatchReward").textContent = `+${matchReward}`;
  document.getElementById("ftGoalReward").textContent = `+${goalReward}`;
  document.getElementById("ftTotalCoins").textContent = `${savedCoins}`;
  document.getElementById("fullTimeModal").classList.add("open");
}

document.getElementById("btnNextMatch").addEventListener("click", () => {
  state.scoreHome = 0;
  state.scoreAway = 0;
  state.matchMinutes = 0;
  state.half = 1;
  state.matchEnded = false;
  document.getElementById("scoreHome").textContent = "0";
  document.getElementById("scoreAway").textContent = "0";
  document.getElementById("matchStatus").textContent = "1º TEMPO";
  document.getElementById("fullTimeModal").classList.remove("open");
  resetKickoff("home");
});

// ================= LOOP PRINCIPAL (60 FPS) =================
function update() {
  if (state.pausedEvent || state.matchEnded || keysModal.classList.contains("open")) return;

  if (ball.ignoreTimer > 0) {
    ball.ignoreTimer--;
    if (ball.ignoreTimer === 0) ball.ignoreOwner = null;
  }

  // TEMPO EM 2X (90' em ~45 segundos)
  state.matchMinutes += 2 / 60;
  const displayMin = Math.min(90, Math.floor(state.matchMinutes));
  document.getElementById("matchClock").textContent = `${displayMin.toString().padStart(2, "0")}'`;

  if (state.half === 1 && displayMin >= 45) {
    state.half = 2;
    document.getElementById("matchStatus").textContent = "2º TEMPO";
    showEventBanner("INTERVALO • 2º TEMPO", 1200, () => resetKickoff("away"));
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
          const mates = players.filter(m => m.team === p.team && m.role !== "gk");
          const targetMate = mates[Math.floor(Math.random() * mates.length)];
          const dir = p.team === "home" ? 1 : -1;

          if (targetMate) {
            const ang = Math.atan2(targetMate.y - p.y, targetMate.x - p.x);
            launchBallFrom(p, Math.cos(ang) * 14, Math.sin(ang) * 14, 3.2, 45);
          } else {
            launchBallFrom(p, dir * 13, (Math.random() - 0.5) * 4, 3.2, 45);
          }
        }
      } else {
        // IA DE GOLEIRO COM PREVISÃO DE TRAJETÓRIA DO CHUTE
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

        // Ativa mergulho (ponte) se a bola estiver chegando rápido perto do gol
        if (!ball.owner && Math.abs(ball.x - p.x) < 95 && Math.abs(dy) > 12 && p.diveTimer === 0) {
          p.diveTimer = 18;
          p.diveDirY = Math.sign(dy);
        }
      }
    } else {
      // IA de linha
      const isBlue = p.team === "home";
      const attackDir = isBlue ? 1 : -1;

      if (ball.owner === p) {
        const targetGoalX = isBlue ? PITCH.w - PITCH.pad : PITCH.pad;
        const targetGoalY = PITCH.h / 2 + Math.sin(state.matchMinutes * 0.25 + p.id) * 45;
        const ang = Math.atan2(targetGoalY - p.y, targetGoalX - p.x);
        moveX = Math.cos(ang);
        moveY = Math.sin(ang);

        if (Math.abs(targetGoalX - p.x) < 240 && Math.random() < 0.045) {
          const shotAng = Math.atan2((PITCH.h / 2 + (Math.random() - 0.5) * 95) - p.y, targetGoalX - p.x);
          launchBallFrom(p, Math.cos(shotAng) * 15, Math.sin(shotAng) * 15, 2.5, 22);
        }
      } else {
        let closestInTeam = true;
        const myDist = Math.hypot(ball.x - p.x, ball.y - p.y);
        players.forEach(other => {
          if (other.team === p.team && other.role !== "gk" && other !== p) {
            if (Math.hypot(ball.x - other.x, ball.y - other.y) < myDist) closestInTeam = false;
          }
        });

        const teamHasBall = ball.owner && ball.owner.team === p.team;

        if (!teamHasBall && closestInTeam) {
          const ang = Math.atan2(ball.y - p.y, ball.x - p.x);
          moveX = Math.cos(ang) * 0.92;
          moveY = Math.sin(ang) * 0.92;
        } else {
          const shiftX = (ball.x - PITCH.w / 2) * 0.45 + (teamHasBall ? attackDir * 70 : -attackDir * 40);
          const targetX = Math.max(PITCH.pad + 40, Math.min(PITCH.w - PITCH.pad - 40, p.homeX + shiftX));
          const targetY = p.homeY + (ball.y - PITCH.h / 2) * 0.35;
          const dx = targetX - p.x;
          const dy = targetY - p.y;
          const d = Math.hypot(dx, dy);
          if (d > 10) {
            moveX = (dx / d) * 0.78;
            moveY = (dy / d) * 0.78;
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
    const reachRadius = p.role === "gk" ? (p.diveTimer > 0 ? 36 : 26) : 18;
    const catchHeight = p.role === "gk" ? 32 : 16;

    if (distToBall < reachRadius && ball.z < catchHeight) {
      if (!ball.owner) {
        const ballSpeed = Math.hypot(ball.vx, ball.vy);

        // DEFESA DO GOLEIRO: Se o chute vier muito forte, rebate para fora/escanteio; senão encaixa!
        if (p.role === "gk" && ballSpeed > 13.5 && Math.random() < 0.65) {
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
      } else if (ball.owner.team !== p.team && ball.owner.role !== "gk" && Math.random() < 0.08) {
        ball.owner = p;
        ball.lastTouchTeam = p.team;
      }
    }
  });

  // Física da Bola
  if (ball.owner) {
    ball.x = ball.owner.x + ball.owner.dirX * 13;
    ball.y = ball.owner.y + ball.owner.dirY * 13;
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
  const stripeW = (PITCH.w - PITCH.pad * 2) / 10;
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 === 0 ? "#1f753c" : "#1b6935";
    ctx.fillRect(PITCH.pad + i * stripeW, PITCH.pad, stripeW, PITCH.h - PITCH.pad * 2);
  }

  ctx.strokeStyle = "rgba(255, 255, 255, 0.78)";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(PITCH.pad, PITCH.pad, PITCH.w - PITCH.pad * 2, PITCH.h - PITCH.pad * 2);

  ctx.beginPath();
  ctx.moveTo(PITCH.w / 2, PITCH.pad);
  ctx.lineTo(PITCH.w / 2, PITCH.h - PITCH.pad);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(PITCH.w / 2, PITCH.h / 2, 74, 0, Math.PI * 2);
  ctx.stroke();

  const areaW = 135;
  const areaH = 290;
  ctx.strokeRect(PITCH.pad, PITCH.h / 2 - areaH / 2, areaW, areaH);
  ctx.strokeRect(PITCH.w - PITCH.pad - areaW, PITCH.h / 2 - areaH / 2, areaW, areaH);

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

    if (isControlled) {
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 8, 18, 9, 0, 0, Math.PI * 2);
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 8, 12, 6, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0, 0, 0, 0.32)";
    ctx.fill();

    // Efeito visual de ponte do goleiro
    const isDiving = p.role === "gk" && p.diveTimer > 0;
    ctx.beginPath();
    if (isDiving) {
      ctx.ellipse(p.x, p.y - 2, 11, 18, 0, 0, Math.PI * 2);
    } else {
      ctx.arc(p.x, p.y - 2, 13, 0, Math.PI * 2);
    }
    ctx.fillStyle = p.role === "gk"
      ? (p.team === "home" ? "#059669" : "#d97706")
      : (p.team === "home" ? "#2563eb" : "#dc2626");
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 11px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(p.number, p.x, p.y - 2);
  });

  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 5, ball.radius, ball.radius * 0.55, 0, 0, Math.PI * 2);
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
  ctx.clearRect(0, 0, PITCH.w, PITCH.h);
  update();
  drawPitch();
  drawPlayersAndBall();
  requestAnimationFrame(loop);
}

resetKickoff("home");
loop();
