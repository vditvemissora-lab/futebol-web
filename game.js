document.addEventListener("DOMContentLoaded", () => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  // Bloqueia pinch-zoom no Safari/Chrome mobile para jogar com dois dedos sem dar zoom acidental
  document.addEventListener("gesturestart", (e) => e.preventDefault(), { passive: false });
  document.addEventListener("gesturechange", (e) => e.preventDefault(), { passive: false });
  document.addEventListener("touchmove", (e) => {
    if (e.touches && e.touches.length > 1) e.preventDefault();
  }, { passive: false });

  // Dimensões lógicas do gramado (campo amplo estilo estádio 11v11)
  const PITCH = {
    w: 1400,
    h: 840,
    pad: 60,
    goalH: 184,
    goalDepth: 36
  };

  // Câmera responsiva que preenche 100% da tela e ajusta o zoom conforme a orientação (retrato/paisagem)
  const camera = {
    x: PITCH.w / 2,
    y: PITCH.h / 2,
    zoom: 1,
    viewW: window.innerWidth,
    viewH: window.innerHeight
  };

  function resizeViewport() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    camera.viewW = window.innerWidth;
    camera.viewH = window.innerHeight;
    canvas.width = Math.round(camera.viewW * dpr);
    canvas.height = Math.round(camera.viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  window.addEventListener("resize", resizeViewport);
  window.addEventListener("orientationchange", () => setTimeout(resizeViewport, 120));
  resizeViewport();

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

  // Ritmo realista de futebol de campo (cadência natural, sem corrida de futsal)
  const DIFFICULTIES = {
    easy: {
      label: "EASY",
      aiSpeedMult: 0.78,
      aiPressRate: 0.65,
      aiPassChance: 0.032,
      aiShotPower: 10.5,
      aiStealChance: 0.018,
      awayGkSpeed: 1.6,
      awayGkSaveChance: 0.22,
      rewardMult: 0.8
    },
    medium: {
      label: "MEDIUM",
      aiSpeedMult: 0.94,
      aiPressRate: 0.82,
      aiPassChance: 0.045,
      aiShotPower: 12.2,
      aiStealChance: 0.036,
      awayGkSpeed: 2.1,
      awayGkSaveChance: 0.35,
      rewardMult: 1.0
    },
    hard: {
      label: "HARD",
      aiSpeedMult: 1.06,
      aiPressRate: 0.96,
      aiPassChance: 0.058,
      aiShotPower: 13.8,
      aiStealChance: 0.065,
      awayGkSpeed: 2.6,
      awayGkSaveChance: 0.48,
      rewardMult: 1.5
    }
  };

  const matchConfig = {
    homeTeam: TEAM_COLORS[0],
    awayTeam: TEAM_COLORS[2],
    difficulty: "medium"
  };

  // ================= TELA INICIAL =================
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

  // ================= 3 BOTÕES DINÂMICOS (ATAQUE <-> DEFESA) =================
  const DEFAULT_KEYBINDS = {
    btn1: "KeyX", // Passe / Pressão
    btn2: "KeyC", // Longo / Carrinho
    btn3: "KeyV"  // Chute / Trocar
  };

  let keybinds = { ...DEFAULT_KEYBINDS, ...JSON.parse(localStorage.getItem("dls_web_keybinds") || "{}") };
  let listeningAction = null;
  let currentControlMode = "attack";
  let isPressingActive = false;

  function formatKeyLabel(code) {
    if (!code) return "-";
    if (code.startsWith("Key")) return code.replace("Key", "");
    if (code.startsWith("Digit")) return code.replace("Digit", "");
    if (code === "Space") return "ESPAÇO";
    return code.toUpperCase();
  }

  function refreshKeybindUI() {
    ["btn1", "btn2", "btn3"].forEach(action => {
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
        `<strong>${formatKeyLabel(keybinds.btn1)}:</strong> Passe / Pressão • ` +
        `<strong>${formatKeyLabel(keybinds.btn2)}:</strong> Longo / Carrinho • ` +
        `<strong>${formatKeyLabel(keybinds.btn3)} / Espaço:</strong> Chute / Trocar`;
    }
  }

  function syncActionButtonsMode() {
    const weHaveBall =
      (ball.owner && ball.owner.team === "home") ||
      (state.setPiece && state.setPiece.team === "home") ||
      (!ball.owner && ball.lastTouchTeam === "home" && Math.hypot(ball.x - players[state.controlledIdx].x, ball.y - players[state.controlledIdx].y) < 60);

    const newMode = weHaveBall ? "attack" : "defense";
    if (newMode === currentControlMode) return;
    currentControlMode = newMode;

    const b1 = document.getElementById("btnAction1");
    const b2 = document.getElementById("btnAction2");
    const b3 = document.getElementById("btnAction3");
    const t1 = document.getElementById("txt-btn1");
    const t2 = document.getElementById("txt-btn2");
    const t3 = document.getElementById("txt-btn3");

    if (newMode === "attack") {
      b1.className = "act-btn mode-atk-pass";
      b2.className = "act-btn mode-atk-long";
      b3.className = "act-btn mode-atk-shoot";
      t1.textContent = "PASSE";
      t2.textContent = "LONGO";
      t3.textContent = "CHUTE";
    } else {
      b1.className = "act-btn mode-def-press";
      b2.className = "act-btn mode-def-slide";
      b3.className = "act-btn mode-def-switch";
      t1.textContent = "PRESSÃO";
      t2.textContent = "CARRINHO";
      t3.textContent = "TROCAR";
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
    screen: "menu",
    scoreHome: 0,
    scoreAway: 0,
    matchMinutes: 0,
    half: 1,
    setPiece: null,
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
    ignoreTimer: 0
  };

  // Velocidades naturais de campo grande (2.4 a 2.75 px/frame)
  function build11v11Roster() {
    const midY = PITCH.h / 2;
    const W = PITCH.w;
    const H = PITCH.h;

    const homePlayers = [
      { id: 0,  team: "home", role: "gk",  homeX: 90,       homeY: midY,      baseSpeed: 2.2,  number: 1 },
      { id: 1,  team: "home", role: "def", homeX: 270,      homeY: H * 0.16,  baseSpeed: 2.6,  number: 6 },
      { id: 2,  team: "home", role: "def", homeX: 245,      homeY: H * 0.39,  baseSpeed: 2.48, number: 4 },
      { id: 3,  team: "home", role: "def", homeX: 245,      homeY: H * 0.61,  baseSpeed: 2.48, number: 3 },
      { id: 4,  team: "home", role: "def", homeX: 270,      homeY: H * 0.84,  baseSpeed: 2.6,  number: 2 },
      { id: 5,  team: "home", role: "mid", homeX: 445,      homeY: H * 0.26,  baseSpeed: 2.58, number: 8 },
      { id: 6,  team: "home", role: "mid", homeX: 415,      homeY: midY,      baseSpeed: 2.52, number: 5 },
      { id: 7,  team: "home", role: "mid", homeX: 445,      homeY: H * 0.74,  baseSpeed: 2.58, number: 10 },
      { id: 8,  team: "home", role: "atk", homeX: 605,      homeY: H * 0.19,  baseSpeed: 2.72, number: 11 },
      { id: 9,  team: "home", role: "atk", homeX: 625,      homeY: midY,      baseSpeed: 2.68, number: 9 },
      { id: 10, team: "home", role: "atk", homeX: 605,      homeY: H * 0.81,  baseSpeed: 2.72, number: 7 }
    ];

    const awayPlayers = [
      { id: 11, team: "away", role: "gk",  homeX: W - 90,   homeY: midY,      baseSpeed: 2.1,  number: 1 },
      { id: 12, team: "away", role: "def", homeX: W - 270,  homeY: H * 0.16,  baseSpeed: 2.42, number: 2 },
      { id: 13, team: "away", role: "def", homeX: W - 245,  homeY: H * 0.39,  baseSpeed: 2.34, number: 3 },
      { id: 14, team: "away", role: "def", homeX: W - 245,  homeY: H * 0.61,  baseSpeed: 2.34, number: 4 },
      { id: 15, team: "away", role: "def", homeX: W - 270,  homeY: H * 0.84,  baseSpeed: 2.42, number: 6 },
      { id: 16, team: "away", role: "mid", homeX: W - 445,  homeY: H * 0.26,  baseSpeed: 2.45, number: 10 },
      { id: 17, team: "away", role: "mid", homeX: W - 415,  homeY: midY,      baseSpeed: 2.40, number: 5 },
      { id: 18, team: "away", role: "mid", homeX: W - 445,  homeY: H * 0.74,  baseSpeed: 2.45, number: 8 },
      { id: 19, team: "away", role: "atk", homeX: W - 605,  homeY: H * 0.19,  baseSpeed: 2.56, number: 7 },
      { id: 20, team: "away", role: "atk", homeX: W - 625,  homeY: midY,      baseSpeed: 2.52, number: 9 },
      { id: 21, team: "away", role: "atk", homeX: W - 605,  homeY: H * 0.81,  baseSpeed: 2.56, number: 11 }
    ];

    return [...homePlayers, ...awayPlayers].map(p => ({
      ...p,
      x: p.homeX,
      y: p.homeY,
      vx: 0,
      vy: 0,
      speed: p.baseSpeed,
      holdTicks: 0,
      diveTimer: 0,
      slideTimer: 0,
      slideCooldown: 0,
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
    if (screenName === "playing") resizeViewport();
  }

  let isStarting = false;
  function startWithLoadingScreen() {
    if (isStarting) return;
    isStarting = true;

    showOnlyScreen("loading");

    document.getElementById("loadHomeName").textContent = matchConfig.homeTeam.name;
    document.getElementById("loadAwayName").textContent = matchConfig.awayTeam.name;
    document.getElementById("loadHomeDot").style.background = matchConfig.homeTeam.fill;
    document.getElementById("loadAwayDot").style.background = matchConfig.awayTeam.fill;

    const bar = document.getElementById("loadingBar");
    const txt = document.getElementById("loadingText");
    bar.style.width = "20%";
    txt.textContent = "Preparando gramado e arbitragem...";

    setTimeout(() => {
      bar.style.width = "65%";
      txt.textContent = `Escalando ${matchConfig.homeTeam.name} vs ${matchConfig.awayTeam.name} (11 vs 11)...`;
    }, 260);

    setTimeout(() => {
      bar.style.width = "100%";
      txt.textContent = "Posicionando jogadores no meio-campo...";
    }, 550);

    setTimeout(() => {
      isStarting = false;
      launchMatchIntoPitch();
    }, 820);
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
    document.getElementById("matchClock").textContent = "00'";
    document.getElementById("fullTimeModal").classList.remove("open");

    showOnlyScreen("playing");
    beginSetPiece("kickoff", "home", PITCH.w / 2, PITCH.h / 2);
  }

  function openStartMenu() {
    isStarting = false;
    showOnlyScreen("menu");
    document.getElementById("fullTimeModal").classList.remove("open");
    updateCoinsDisplay();
    renderColorSwatches();
  }

  const btnStart = document.getElementById("btnStartMatch");
  btnStart.addEventListener("click", startWithLoadingScreen);
  btnStart.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    startWithLoadingScreen();
  });

  document.getElementById("btnNextMatch").addEventListener("click", startWithLoadingScreen);
  document.getElementById("btnBackMenu").addEventListener("click", openStartMenu);
  document.getElementById("btnFtMenu").addEventListener("click", openStartMenu);

  // ================= BOLAS PARADAS OBRIGATÓRIAS =================
  function beginSetPiece(type, team, x, y) {
    const diff = DIFFICULTIES[matchConfig.difficulty];
    ball.x = x;
    ball.y = y;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.owner = null;
    ball.lastTouchTeam = team;
    ball.ignoreOwner = null;
    ball.ignoreTimer = 0;

    let taker = null;

    if (type === "kickoff") {
      players.forEach(p => {
        p.x = p.homeX;
        p.y = p.homeY;
        p.vx = 0;
        p.vy = 0;
        p.slideTimer = 0;
        p.holdTicks = 0;
        p.dirX = p.team === "home" ? 1 : -1;
        p.dirY = 0;
        if (p.role === "gk") p.diveTimer = 0;
      });

      if (team === "home") {
        taker = players[9];
        taker.x = PITCH.w / 2 - 12;
        taker.y = PITCH.h / 2;
        players[7].x = PITCH.w / 2 - 48;
        players[7].y = PITCH.h / 2 + 64;
        state.controlledIdx = 9;
      } else {
        taker = players[20];
        taker.x = PITCH.w / 2 + 12;
        taker.y = PITCH.h / 2;
        players[18].x = PITCH.w / 2 + 48;
        players[18].y = PITCH.h / 2 - 64;
        state.controlledIdx = 9;
      }
    } else if (type === "goalkick") {
      taker = team === "home" ? players[0] : players[11];
      taker.x = team === "home" ? PITCH.pad + 38 : PITCH.w - PITCH.pad - 38;
      taker.y = PITCH.h / 2;
      taker.dirX = team === "home" ? 1 : -1;
      taker.dirY = 0;
      ball.x = taker.x + taker.dirX * 12;
      ball.y = taker.y;

      if (team === "home") {
        players[2].x = PITCH.pad + 175;
        players[2].y = PITCH.h * 0.34;
        players[3].x = PITCH.pad + 175;
        players[3].y = PITCH.h * 0.66;
        state.controlledIdx = 2;
      } else {
        players[13].x = PITCH.w - PITCH.pad - 175;
        players[13].y = PITCH.h * 0.34;
        players[14].x = PITCH.w - PITCH.pad - 175;
        players[14].y = PITCH.h * 0.66;
      }
    } else if (type === "throwin") {
      let bestDist = Infinity;
      players.forEach(p => {
        if (p.team !== team || p.role === "gk") return;
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < bestDist) {
          bestDist = d;
          taker = p;
        }
      });

      const isTop = y <= PITCH.h / 2;
      taker.x = Math.max(PITCH.pad + 32, Math.min(PITCH.w - PITCH.pad - 32, x));
      taker.y = isTop ? PITCH.pad - 6 : PITCH.h - PITCH.pad + 6;
      taker.dirX = 0;
      taker.dirY = isTop ? 1 : -1;
      ball.x = taker.x;
      ball.y = isTop ? PITCH.pad + 4 : PITCH.h - PITCH.pad - 4;

      const mate = players.find(p => p.team === team && p.role !== "gk" && p !== taker);
      if (mate) {
        mate.x = Math.max(PITCH.pad + 65, Math.min(PITCH.w - PITCH.pad - 65, taker.x + (team === "home" ? 55 : -55)));
        mate.y = isTop ? PITCH.pad + 92 : PITCH.h - PITCH.pad - 92;
      }

      if (team === "home") state.controlledIdx = taker.id;
    } else if (type === "corner") {
      taker = team === "home" ? players[8] : players[19];
      const isTop = y <= PITCH.h / 2;
      taker.x = team === "home" ? PITCH.w - PITCH.pad + 4 : PITCH.pad - 4;
      taker.y = isTop ? PITCH.pad - 4 : PITCH.h - PITCH.pad + 4;
      taker.dirX = team === "home" ? -1 : 1;
      taker.dirY = isTop ? 1 : -1;
      ball.x = team === "home" ? PITCH.w - PITCH.pad - 4 : PITCH.pad + 4;
      ball.y = isTop ? PITCH.pad + 4 : PITCH.h - PITCH.pad - 4;
      if (team === "home") state.controlledIdx = taker.id;
    }

    ball.owner = taker;
    state.setPiece = { type, team, takerId: taker.id, x: ball.x, y: ball.y };
    syncActionButtonsMode();

    const hintEl = document.getElementById("kickoffHint");
    const statusMap = {
      kickoff: "SAÍDA DE BOLA",
      throwin: "LATERAL",
      goalkick: "TIRO DE META",
      corner: "ESCANTEIO"
    };
    document.getElementById("matchStatus").textContent = `${statusMap[type]} • ${diff.label}`;

    if (team === "home") {
      hintEl.innerHTML = `${statusMap[type]}: APERTE <strong>${formatKeyLabel(keybinds.btn1)}</strong> PARA COBRAR`;
      hintEl.classList.add("show");
    } else {
      hintEl.classList.remove("show");
      setTimeout(() => {
        if (state.setPiece && state.setPiece.team === "away" && state.screen === "playing") {
          executeSetPieceKick(taker, type, "away");
        }
      }, 950);
    }
  }

  function executeSetPieceKick(taker, type, team, useLong = false) {
    const diff = DIFFICULTIES[matchConfig.difficulty];
    state.setPiece = null;
    document.getElementById("kickoffHint").classList.remove("show");
    document.getElementById("matchStatus").textContent = `${state.half}º TEMPO • ${diff.label}`;

    if (type === "goalkick") {
      const defenders = players.filter(p => p.team === team && p.role === "def");
      const targetDef = defenders[Math.floor(Math.random() * defenders.length)] || players.find(p => p.team === team && p !== taker);
      if (targetDef) {
        const ang = Math.atan2(targetDef.y - taker.y, targetDef.x - taker.x);
        const pow = useLong ? 11.5 : 8.5;
        launchBallFrom(taker, Math.cos(ang) * pow, Math.sin(ang) * pow, useLong ? 3.2 : 0.3, 28);
        if (team === "home") state.controlledIdx = targetDef.id;
      }
      return;
    }

    const receiver = findBestPassTarget(taker, team === "home" ? getInputVector() : { x: -1, y: (Math.random() - 0.5) }, useLong ? 500 : 380);
    if (receiver) {
      const ang = Math.atan2(receiver.y - taker.y, receiver.x - taker.x);
      const dist = Math.hypot(receiver.x - taker.x, receiver.y - taker.y);
      const pow = useLong
        ? Math.min(12.8, Math.max(9.2, dist * 0.026))
        : Math.min(10.5, Math.max(7.2, dist * 0.025));
      launchBallFrom(taker, Math.cos(ang) * pow, Math.sin(ang) * pow, useLong ? 3.4 : 0.3, 24);
      if (team === "home") state.controlledIdx = receiver.id;
    } else {
      const dirX = team === "home" ? 1 : -1;
      launchBallFrom(taker, dirX * 8.8, 0, 0.3, 24);
    }

    taker.x = Math.max(PITCH.pad + 14, Math.min(PITCH.w - PITCH.pad - 14, taker.x));
    taker.y = Math.max(PITCH.pad + 14, Math.min(PITCH.h - PITCH.pad - 14, taker.y));
  }

  // ================= PASSE ORIENTADO INTELIGENTE =================
  function findBestPassTarget(passer, inputVec, maxRange = 430) {
    const aimX = Math.hypot(inputVec.x, inputVec.y) > 0.15 ? inputVec.x : passer.dirX;
    const aimY = Math.hypot(inputVec.x, inputVec.y) > 0.15 ? inputVec.y : passer.dirY;
    const aimLen = Math.hypot(aimX, aimY) || 1;
    const nx = aimX / aimLen;
    const ny = aimY / aimLen;

    let bestMate = null;
    let bestScore = -Infinity;

    players.forEach(mate => {
      if (mate.team !== passer.team || mate === passer || mate.role === "gk") return;
      const dx = mate.x - passer.x;
      const dy = mate.y - passer.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 30 || dist > maxRange) return;

      const dot = (dx / dist) * nx + (dy / dist) * ny;
      if (dot < -0.25) return;
      const score = dot * 280 - dist * 0.42;
      if (score > bestScore) {
        bestScore = score;
        bestMate = mate;
      }
    });

    if (!bestMate) {
      let minDist = Infinity;
      players.forEach(mate => {
        if (mate.team !== passer.team || mate === passer || mate.role === "gk") return;
        const d = Math.hypot(mate.x - passer.x, mate.y - passer.y);
        if (d < minDist) {
          minDist = d;
          bestMate = mate;
        }
      });
    }

    return bestMate;
  }

  // ================= INPUT & BOTÕES DINÂMICOS =================
  const keys = {};
  const joy = { x: 0, y: 0, active: false };

  function handleButton1Press() {
    if (state.screen !== "playing" || state.pausedEvent || state.matchEnded || keysModal.classList.contains("open")) return;
    if (state.setPiece) {
      if (state.setPiece.team === "home") {
        executeSetPieceKick(players[state.setPiece.takerId], state.setPiece.type, "home", false);
      }
      return;
    }
    if (currentControlMode === "attack") {
      actionOrientedPass();
    } else {
      isPressingActive = true;
      document.getElementById("btnAction1").classList.add("pressed");
      actionDefensivePress();
    }
  }

  function handleButton1Release() {
    isPressingActive = false;
    document.getElementById("btnAction1").classList.remove("pressed");
  }

  function handleButton2Press() {
    if (state.screen !== "playing" || state.pausedEvent || state.matchEnded || keysModal.classList.contains("open")) return;
    if (state.setPiece) {
      if (state.setPiece.team === "home") {
        executeSetPieceKick(players[state.setPiece.takerId], state.setPiece.type, "home", true);
      }
      return;
    }
    if (currentControlMode === "attack") {
      actionLongPass();
    } else {
      actionSlideTackle();
    }
  }

  function handleButton3Press() {
    if (state.screen !== "playing" || state.pausedEvent || state.matchEnded || keysModal.classList.contains("open")) return;
    if (state.setPiece) {
      if (state.setPiece.team === "home" && state.setPiece.type !== "throwin") {
        executeSetPieceKick(players[state.setPiece.takerId], state.setPiece.type, "home", true);
      }
      return;
    }
    if (currentControlMode === "attack") {
      actionShootGoal();
    } else {
      switchToClosestHome();
    }
  }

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

    if (e.code === keybinds.btn1) handleButton1Press();
    if (e.code === keybinds.btn2) handleButton2Press();
    if (e.code === keybinds.btn3 || e.code === "Space") handleButton3Press();
  });

  window.addEventListener("keyup", (e) => {
    keys[e.code] = false;
    if (e.code === keybinds.btn1) handleButton1Release();
  });

  const joyZone = document.getElementById("joystickZone");
  const joyStick = document.getElementById("joystickStick");
  const maxJoyDist = 28;
  let joyTouchId = null;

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
    e.preventDefault();
    const t = e.changedTouches[0];
    joyTouchId = t.identifier;
    joy.active = true;
    updateJoystick(t.clientX, t.clientY);
  }, { passive: false });

  joyZone.addEventListener("touchmove", (e) => {
    e.preventDefault();
    if (!joy.active) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joyTouchId) {
        updateJoystick(e.changedTouches[i].clientX, e.changedTouches[i].clientY);
        break;
      }
    }
  }, { passive: false });

  function resetJoystick(e) {
    if (e && e.changedTouches) {
      let found = false;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === joyTouchId) found = true;
      }
      if (!found) return;
    }
    joyTouchId = null;
    joy.active = false;
    joy.x = 0;
    joy.y = 0;
    joyStick.style.transform = "translate(0px, 0px)";
  }

  joyZone.addEventListener("touchend", resetJoystick);
  joyZone.addEventListener("touchcancel", resetJoystick);

  const btn1El = document.getElementById("btnAction1");
  btn1El.addEventListener("pointerdown", (e) => { e.preventDefault(); handleButton1Press(); });
  btn1El.addEventListener("pointerup", handleButton1Release);
  btn1El.addEventListener("pointerleave", handleButton1Release);

  document.getElementById("btnAction2").addEventListener("pointerdown", (e) => { e.preventDefault(); handleButton2Press(); });
  document.getElementById("btnAction3").addEventListener("pointerdown", (e) => { e.preventDefault(); handleButton3Press(); });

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

  // ================= BANNER DISCRETO APENAS PARA GOLS E INTERVALO =================
  let bannerTimeout = null;
  function showEventBanner(text, duration = 1100, callback = null) {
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

  // ================= AÇÕES OFENSIVAS E DEFENSIVAS =================
  function switchToClosestHome() {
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

  function launchBallFrom(kicker, vx, vy, vz = 0, ignoreFrames = 24) {
    ball.owner = null;
    ball.ignoreOwner = kicker;
    ball.ignoreTimer = ignoreFrames;
    ball.lastTouchTeam = kicker.team;

    const speed = Math.hypot(vx, vy) || 1;
    ball.x = kicker.x + (vx / speed) * 16;
    ball.y = kicker.y + (vy / speed) * 16;
    ball.vx = vx;
    ball.vy = vy;
    ball.vz = vz;
    syncActionButtonsMode();
  }

  function canControlledKick() {
    const c = players[state.controlledIdx];
    if (ball.owner === c) return true;
    return Math.hypot(ball.x - c.x, ball.y - c.y) <= 30 && ball.z < 18 && (!ball.owner || ball.owner.team === "home");
  }

  function actionOrientedPass() {
    const controlled = players[state.controlledIdx];
    if (!canControlledKick()) {
      switchToClosestHome();
      return;
    }

    const bestMate = findBestPassTarget(controlled, getInputVector(), 440);
    if (bestMate) {
      const targetX = bestMate.x + bestMate.vx * 8;
      const targetY = bestMate.y + bestMate.vy * 8;
      const angle = Math.atan2(targetY - controlled.y, targetX - controlled.x);
      const dist = Math.hypot(targetX - controlled.x, targetY - controlled.y);
      const power = Math.min(11.2, Math.max(7.0, dist * 0.025));
      launchBallFrom(controlled, Math.cos(angle) * power, Math.sin(angle) * power, 0.25, 22);
      state.controlledIdx = bestMate.id;
    } else {
      launchBallFrom(controlled, controlled.dirX * 9.0, controlled.dirY * 9.0, 0.25, 22);
    }
  }

  function actionLongPass() {
    const controlled = players[state.controlledIdx];
    if (!canControlledKick()) return;

    const bestTarget = findBestPassTarget(controlled, getInputVector(), 660);
    if (bestTarget && bestTarget !== controlled) {
      const targetX = Math.min(PITCH.w - PITCH.pad - 40, bestTarget.x + 70);
      const targetY = bestTarget.y;
      const angle = Math.atan2(targetY - controlled.y, targetX - controlled.x);
      const dist = Math.hypot(targetX - controlled.x, targetY - controlled.y);
      const power = Math.min(13.8, Math.max(9.8, dist * 0.026));
      launchBallFrom(controlled, Math.cos(angle) * power, Math.sin(angle) * power, 3.6, 24);
      state.controlledIdx = bestTarget.id;
    } else {
      launchBallFrom(controlled, controlled.dirX * 12.5, controlled.dirY * 12.5, 3.6, 24);
    }
  }

  function actionShootGoal() {
    const controlled = players[state.controlledIdx];
    if (!canControlledKick()) return;

    const input = getInputVector();
    const goalX = PITCH.w - PITCH.pad + 14;
    const aimOffsetY = Math.abs(input.y) > 0.1 ? input.y : controlled.dirY;
    const aimY = (PITCH.h / 2) + aimOffsetY * (PITCH.goalH * 0.44);
    const angle = Math.atan2(aimY - controlled.y, goalX - controlled.x);
    launchBallFrom(controlled, Math.cos(angle) * 14.5, Math.sin(angle) * 14.5, 2.0, 26);
  }

  function actionDefensivePress() {
    const controlled = players[state.controlledIdx];
    if (Math.hypot(ball.x - controlled.x, ball.y - controlled.y) > 150) {
      switchToClosestHome();
    }
    const presser = players[state.controlledIdx];
    const dist = Math.hypot(ball.x - presser.x, ball.y - presser.y);
    if (dist < 28 && ball.z < 16) {
      ball.owner = presser;
      ball.lastTouchTeam = "home";
      ball.vx = 0;
      ball.vy = 0;
      syncActionButtonsMode();
    }
  }

  function actionSlideTackle() {
    const controlled = players[state.controlledIdx];
    if (controlled.slideCooldown > 0) return;

    if (Math.hypot(ball.x - controlled.x, ball.y - controlled.y) > 140) {
      switchToClosestHome();
    }

    const slider = players[state.controlledIdx];
    const ang = Math.atan2(ball.y - slider.y, ball.x - slider.x);
    slider.dirX = Math.cos(ang);
    slider.dirY = Math.sin(ang);
    slider.slideTimer = 15;
    slider.slideCooldown = 42;
  }

  // ================= REPOSIÇÕES SEM POLUIÇÃO DE BANNER =================
  function handleBallOutOfBounds() {
    const goalTop = PITCH.h / 2 - PITCH.goalH / 2 - 4;
    const goalBot = PITCH.h / 2 + PITCH.goalH / 2 + 4;
    const inGoalY = ball.y >= goalTop && ball.y <= goalBot;

    if (ball.x <= PITCH.pad && inGoalY) {
      state.scoreAway++;
      document.getElementById("scoreAway").textContent = state.scoreAway;
      showEventBanner(`GOOOOL DO ${matchConfig.awayTeam.name}!`, 1300, () => beginSetPiece("kickoff", "home", PITCH.w / 2, PITCH.h / 2));
      return true;
    }
    if (ball.x >= PITCH.w - PITCH.pad && inGoalY) {
      state.scoreHome++;
      document.getElementById("scoreHome").textContent = state.scoreHome;
      showEventBanner(`GOOOOL DO ${matchConfig.homeTeam.name}!`, 1300, () => beginSetPiece("kickoff", "away", PITCH.w / 2, PITCH.h / 2));
      return true;
    }

    // Saiu pela lateral -> vai direto para a cobrança sem travar a tela com banner gigante
    if (ball.y < PITCH.pad || ball.y > PITCH.h - PITCH.pad) {
      const throwTeam = ball.lastTouchTeam === "home" ? "away" : "home";
      const outX = Math.max(PITCH.pad + 32, Math.min(PITCH.w - PITCH.pad - 32, ball.x));
      const outY = ball.y < PITCH.pad ? PITCH.pad : PITCH.h - PITCH.pad;
      beginSetPiece("throwin", throwTeam, outX, outY);
      return true;
    }

    // Saiu pela linha de fundo esquerda
    if (ball.x < PITCH.pad) {
      if (ball.lastTouchTeam === "away") {
        beginSetPiece("goalkick", "home", PITCH.pad + 38, PITCH.h / 2);
      } else {
        const cornerY = ball.y < PITCH.h / 2 ? PITCH.pad : PITCH.h - PITCH.pad;
        beginSetPiece("corner", "away", PITCH.pad, cornerY);
      }
      return true;
    }

    // Saiu pela linha de fundo direita
    if (ball.x > PITCH.w - PITCH.pad) {
      if (ball.lastTouchTeam === "home") {
        beginSetPiece("goalkick", "away", PITCH.w - PITCH.pad - 38, PITCH.h / 2);
      } else {
        const cornerY = ball.y < PITCH.h / 2 ? PITCH.pad : PITCH.h - PITCH.pad;
        beginSetPiece("corner", "home", PITCH.w - PITCH.pad, cornerY);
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

  // ================= CÂMERA DINÂMICA (RETRATO & PAISAGEM) =================
  function updateCamera() {
    const isPortrait = camera.viewH > camera.viewW;

    if (isPortrait) {
      // Modo Retrato (em pé): zoom maior focado na bola para visualizar os atletas com nitidez
      const targetZoom = Math.max(0.68, Math.min(1.05, camera.viewW / 620));
      camera.zoom += (targetZoom - camera.zoom) * 0.1;
    } else {
      // Modo Paisagem (deitado / notebook): preenche a tela inteira adaptando à proporção
      const fitZoomX = camera.viewW / (PITCH.w * 0.86);
      const fitZoomY = camera.viewH / (PITCH.h * 0.96);
      const targetZoom = Math.max(fitZoomX, fitZoomY);
      camera.zoom += (targetZoom - camera.zoom) * 0.1;
    }

    const halfW = (camera.viewW / 2) / camera.zoom;
    const halfH = (camera.viewH / 2) / camera.zoom;

    let desiredX = ball.x;
    let desiredY = ball.y;

    if (halfW * 2 >= PITCH.w) {
      desiredX = PITCH.w / 2;
    } else {
      desiredX = Math.max(halfW, Math.min(PITCH.w - halfW, desiredX));
    }

    if (halfH * 2 >= PITCH.h) {
      desiredY = PITCH.h / 2;
    } else {
      desiredY = Math.max(halfH, Math.min(PITCH.h - halfH, desiredY));
    }

    camera.x += (desiredX - camera.x) * 0.12;
    camera.y += (desiredY - camera.y) * 0.12;
  }

  // ================= LOOP PRINCIPAL (60 FPS) =================
  function update() {
    if (state.screen !== "playing" || state.pausedEvent || state.matchEnded || keysModal.classList.contains("open")) return;

    syncActionButtonsMode();
    updateCamera();

    if (state.setPiece) {
      return;
    }

    const diff = DIFFICULTIES[matchConfig.difficulty];

    if (ball.ignoreTimer > 0) {
      ball.ignoreTimer--;
      if (ball.ignoreTimer === 0) ball.ignoreOwner = null;
    }

    // Relógio cadenciado: 45 minutos do jogo duram 180 segundos reais (3 min cada tempo)
    state.matchMinutes += 45 / (180 * 60);
    const displayMin = Math.min(90, Math.floor(state.matchMinutes));
    document.getElementById("matchClock").textContent = `${displayMin.toString().padStart(2, "0")}'`;

    if (state.half === 1 && displayMin >= 45) {
      state.half = 2;
      showEventBanner("INTERVALO • 2º TEMPO", 1100, () => beginSetPiece("kickoff", "away", PITCH.w / 2, PITCH.h / 2));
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
      if (p.slideCooldown > 0) p.slideCooldown--;
      let moveX = 0;
      let moveY = 0;

      if (p.slideTimer > 0) {
        p.slideTimer--;
        moveX = p.dirX * 1.85;
        moveY = p.dirY * 1.85;
      } else if (p.team === "home" && idx === state.controlledIdx && ball.owner?.role !== "gk") {
        if (isPressingActive && currentControlMode === "defense") {
          const ang = Math.atan2(ball.y - p.y, ball.x - p.x);
          moveX = Math.cos(ang) * 1.05;
          moveY = Math.sin(ang) * 1.05;
        } else {
          moveX = input.x;
          moveY = input.y;
        }
      } else if (p.role === "gk") {
        if (p.diveTimer > 0) p.diveTimer--;

        if (ball.owner === p) {
          const defs = players.filter(m => m.team === p.team && m.role === "def");
          const targetDef = defs[Math.floor(Math.random() * defs.length)];
          if (targetDef) {
            const ang = Math.atan2(targetDef.y - p.y, targetDef.x - p.x);
            launchBallFrom(p, Math.cos(ang) * 8.8, Math.sin(ang) * 8.8, 0.3, 30);
            if (p.team === "home") state.controlledIdx = targetDef.id;
          }
        } else {
          let desiredY = PITCH.h / 2 + (ball.y - PITCH.h / 2) * 0.55;
          const minY = PITCH.h / 2 - PITCH.goalH / 2 + 20;
          const maxY = PITCH.h / 2 + PITCH.goalH / 2 - 20;
          const clampedY = Math.max(minY, Math.min(maxY, desiredY));
          const dy = clampedY - p.y;

          if (Math.abs(dy) > 4) {
            moveY = Math.sign(dy) * Math.min(0.85, Math.abs(dy) / 18);
          }

          if (!ball.owner && Math.abs(ball.x - p.x) < 95 && Math.abs(dy) > 18 && p.diveTimer === 0) {
            p.diveTimer = 16;
          }
        }
      } else {
        const isHome = p.team === "home";
        const attackDir = isHome ? 1 : -1;

        if (ball.owner === p) {
          p.holdTicks++;
          const targetGoalX = isHome ? PITCH.w - PITCH.pad : PITCH.pad;
          const distToGoal = Math.abs(targetGoalX - p.x);

          // Avança buscando espaço aberto pelas pontas ou pelo centro
          const laneY = p.homeY + Math.sin(state.matchMinutes * 0.2 + p.id) * 45;
          const ang = Math.atan2(laneY - p.y, targetGoalX - p.x);
          moveX = Math.cos(ang);
          moveY = Math.sin(ang);

          // 1. Chuta quando entra na zona de finalização
          if (distToGoal < 260 && p.holdTicks > 25 && Math.random() < 0.04) {
            p.holdTicks = 0;
            const shotPow = isHome ? 13.5 : diff.aiShotPower;
            const shotAng = Math.atan2((PITCH.h / 2 + (Math.random() - 0.5) * 125) - p.y, targetGoalX - p.x);
            launchBallFrom(p, Math.cos(shotAng) * shotPow, Math.sin(shotAng) * shotPow, 1.8, 25);
          }
          // 2. Adversário (e companheiros automáticos) trocam passes reais com frequência!
          else if (p.holdTicks > 35 && Math.random() < (isHome ? 0.035 : diff.aiPassChance)) {
            const mate = findBestPassTarget(p, { x: attackDir, y: (Math.random() - 0.5) * 1.4 }, 460);
            if (mate) {
              p.holdTicks = 0;
              const passAng = Math.atan2(mate.y - p.y, mate.x - p.x);
              const d = Math.hypot(mate.x - p.x, mate.y - p.y);
              const pow = Math.min(10.8, Math.max(7.2, d * 0.025));
              launchBallFrom(p, Math.cos(passAng) * pow, Math.sin(passAng) * pow, 0.25, 24);
            }
          }
        } else {
          p.holdTicks = 0;
          const myDist = Math.hypot(ball.x - p.x, ball.y - p.y);
          let closerCount = 0;
          players.forEach(other => {
            if (other.team === p.team && other.role !== "gk" && other !== p) {
              if (Math.hypot(ball.x - other.x, ball.y - other.y) < myDist) closerCount++;
            }
          });

          const teamHasBall = ball.owner && ball.owner.team === p.team;
          const pressFactor = isHome ? 0.90 : diff.aiPressRate;

          if (!teamHasBall && closerCount === 0 && myDist < 340) {
            const ang = Math.atan2(ball.y - p.y, ball.x - p.x);
            moveX = Math.cos(ang) * pressFactor;
            moveY = Math.sin(ang) * pressFactor;
          } else {
            // Estabilidade de formação 4-3-3 bem distribuída no campo
            const sectorShift = p.role === "atk" ? 110 : (p.role === "mid" ? 55 : 22);
            const ballInfluenceX = (ball.x - PITCH.w / 2) * 0.36;
            const ballInfluenceY = (ball.y - PITCH.h / 2) * 0.28;
            const rawX = p.homeX + ballInfluenceX + (teamHasBall ? attackDir * sectorShift : -attackDir * 25);
            const rawY = p.homeY + ballInfluenceY;

            const targetX = Math.max(PITCH.pad + 52, Math.min(PITCH.w - PITCH.pad - 52, rawX));
            const targetY = Math.max(PITCH.pad + 32, Math.min(PITCH.h - PITCH.pad - 32, rawY));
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

      p.vx = moveX * p.speed;
      p.vy = moveY * p.speed;
      p.x += p.vx;
      p.y += p.vy;

      if (p.slideTimer === 0 && Math.hypot(moveX, moveY) > 0.1) {
        const len = Math.hypot(moveX, moveY);
        p.dirX = moveX / len;
        p.dirY = moveY / len;
      }

      p.x = Math.max(PITCH.pad + 6, Math.min(PITCH.w - PITCH.pad - 6, p.x));
      p.y = Math.max(PITCH.pad + 6, Math.min(PITCH.h - PITCH.pad - 6, p.y));

      if (ball.ignoreOwner === p && ball.ignoreTimer > 0) return;

      const distToBall = Math.hypot(ball.x - p.x, ball.y - p.y);
      const reachRadius = p.role === "gk" ? 18 : (p.slideTimer > 0 ? 25 : 16);
      const catchHeight = p.role === "gk" ? 26 : 16;

      if (distToBall < reachRadius && ball.z < catchHeight) {
        if (!ball.owner) {
          const ballSpeed = Math.hypot(ball.vx, ball.vy);
          const saveChance = p.team === "home" ? 0.40 : diff.awayGkSaveChance;

          if (p.role === "gk" && ballSpeed > 10.8) {
            if (Math.random() < saveChance) {
              const deflectDirX = p.team === "home" ? 1 : -1;
              launchBallFrom(p, deflectDirX * 4.5, (Math.random() < 0.5 ? -1 : 1) * 7.5, 1.8, 28);
            }
          } else {
            ball.owner = p;
            ball.lastTouchTeam = p.team;
            ball.vx = 0;
            ball.vy = 0;
            syncActionButtonsMode();
          }
        } else if (ball.owner.team !== p.team && ball.owner.role !== "gk") {
          const stealProb = p.slideTimer > 0 ? 0.42 : (p.team === "away" ? diff.aiStealChance : (isPressingActive ? 0.14 : 0.045));
          if (Math.random() < stealProb) {
            ball.owner = p;
            ball.lastTouchTeam = p.team;
            syncActionButtonsMode();
          }
        }
      }
    });

    if (ball.owner) {
      ball.x = ball.owner.x + ball.owner.dirX * 12;
      ball.y = ball.owner.y + ball.owner.dirY * 12;
      ball.z = 0;
      ball.lastTouchTeam = ball.owner.team;

      ball.x = Math.max(PITCH.pad + 4, Math.min(PITCH.w - PITCH.pad - 4, ball.x));
      ball.y = Math.max(PITCH.pad + 4, Math.min(PITCH.h - PITCH.pad - 4, ball.y));
    } else {
      ball.x += ball.vx;
      ball.y += ball.vy;
      ball.z = Math.max(0, ball.z + ball.vz);

      if (ball.z > 0) {
        ball.vz -= 0.22;
      } else {
        ball.vz = 0;
        ball.vx *= 0.968;
        ball.vy *= 0.968;
      }

      handleBallOutOfBounds();
    }
  }

  // ================= DESENHO COM CÂMERA RESPONSIVA =================
  function drawPitch() {
    // Gramado externo além das linhas para preencher qualquer proporção de tela sem faixas pretas
    ctx.fillStyle = "#165c2f";
    ctx.fillRect(-400, -400, PITCH.w + 800, PITCH.h + 800);

    const stripeW = (PITCH.w - PITCH.pad * 2) / 14;
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = i % 2 === 0 ? "#1f7a3f" : "#1b6e38";
      ctx.fillRect(PITCH.pad + i * stripeW, PITCH.pad, stripeW, PITCH.h - PITCH.pad * 2);
    }

    ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
    ctx.lineWidth = 2.6;
    ctx.strokeRect(PITCH.pad, PITCH.pad, PITCH.w - PITCH.pad * 2, PITCH.h - PITCH.pad * 2);

    ctx.beginPath();
    ctx.moveTo(PITCH.w / 2, PITCH.pad);
    ctx.lineTo(PITCH.w / 2, PITCH.h - PITCH.pad);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(PITCH.w / 2, PITCH.h / 2, 95, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(PITCH.w / 2, PITCH.h / 2, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();

    const areaW = 175;
    const areaH = 360;
    ctx.strokeRect(PITCH.pad, PITCH.h / 2 - areaH / 2, areaW, areaH);
    ctx.strokeRect(PITCH.w - PITCH.pad - areaW, PITCH.h / 2 - areaH / 2, areaW, areaH);

    const sixW = 64;
    const sixH = 200;
    ctx.strokeRect(PITCH.pad, PITCH.h / 2 - sixH / 2, sixW, sixH);
    ctx.strokeRect(PITCH.w - PITCH.pad - sixW, PITCH.h / 2 - sixH / 2, sixW, sixH);

    ctx.fillStyle = "rgba(255, 255, 255, 0.2)";
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 3;
    ctx.fillRect(PITCH.pad - PITCH.goalDepth, PITCH.h / 2 - PITCH.goalH / 2, PITCH.goalDepth, PITCH.goalH);
    ctx.strokeRect(PITCH.pad - PITCH.goalDepth, PITCH.h / 2 - PITCH.goalH / 2, PITCH.goalDepth, PITCH.goalH);
    ctx.fillRect(PITCH.w - PITCH.pad, PITCH.h / 2 - PITCH.goalH / 2, PITCH.goalDepth, PITCH.goalH);
    ctx.strokeRect(PITCH.w - PITCH.pad, PITCH.h / 2 - PITCH.goalH / 2, PITCH.goalDepth, PITCH.goalH);
  }

  function drawPlayersAndBall() {
    const controlled = players[state.controlledIdx];
    if (controlled && (ball.owner === controlled || (state.setPiece && state.setPiece.team === "home"))) {
      const target = findBestPassTarget(controlled, getInputVector(), 440);
      if (target) {
        ctx.beginPath();
        ctx.arc(target.x, target.y, 18, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(56, 189, 248, 0.78)";
        ctx.lineWidth = 2.2;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    const renderList = [...players].sort((a, b) => a.y - b.y);

    renderList.forEach(p => {
      const isControlled = p.id === state.controlledIdx;
      const teamStyle = p.team === "home" ? matchConfig.homeTeam : matchConfig.awayTeam;

      if (p.slideTimer > 0) {
        ctx.beginPath();
        ctx.moveTo(p.x - p.dirX * 26, p.y - p.dirY * 26 + 5);
        ctx.lineTo(p.x, p.y + 5);
        ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
        ctx.lineWidth = 6;
        ctx.stroke();
      }

      if (isControlled) {
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + 7, 17, 8.5, 0, 0, Math.PI * 2);
        ctx.strokeStyle = "#facc15";
        ctx.lineWidth = 2.8;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 7, 11, 5.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(0, 0, 0, 0.32)";
      ctx.fill();

      const isSliding = p.slideTimer > 0;
      const isDiving = p.role === "gk" && p.diveTimer > 0;
      ctx.beginPath();
      if (isSliding || isDiving) {
        ctx.ellipse(p.x, p.y - 1, 16.5, 8.5, Math.atan2(p.dirY, p.dirX), 0, Math.PI * 2);
      } else {
        ctx.arc(p.x, p.y - 2, 12, 0, Math.PI * 2);
      }
      ctx.fillStyle = p.role === "gk" ? teamStyle.gk : teamStyle.fill;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = p.role === "gk" ? "#ffffff" : teamStyle.stroke;
      ctx.stroke();

      ctx.fillStyle = p.role === "gk" ? "#ffffff" : teamStyle.text;
      ctx.font = "bold 10.5px sans-serif";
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
      ctx.clearRect(0, 0, camera.viewW, camera.viewH);
      update();

      ctx.save();
      ctx.translate(camera.viewW / 2, camera.viewH / 2);
      ctx.scale(camera.zoom, camera.zoom);
      ctx.translate(-camera.x, -camera.y);

      drawPitch();
      drawPlayersAndBall();

      ctx.restore();
    }
    requestAnimationFrame(loop);
  }

  showOnlyScreen("menu");
  loop();
});
