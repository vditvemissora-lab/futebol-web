document.addEventListener("DOMContentLoaded", () => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  // Bloqueia pinch-zoom no Safari/Chrome mobile
  document.addEventListener("gesturestart", (e) => e.preventDefault(), { passive: false });
  document.addEventListener("gesturechange", (e) => e.preventDefault(), { passive: false });
  document.addEventListener("touchmove", (e) => {
    if (e.touches && e.touches.length > 1) e.preventDefault();
  }, { passive: false });

  const PITCH = {
    w: 1400,
    h: 840,
    pad: 60,
    goalH: 184,
    goalDepth: 36
  };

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

  // ================= ESTADO DO CLUBE (CARREIRA DLS: MOEDAS, ELENCO, MERCADO, ESTÁDIO) =================
  const DEFAULT_CLUB = {
    coins: 250,
    stadiumLevel: 1,
    squad: [
      { slot: 0,  pos: "GOL", role: "gk",  name: "R. Silva",    ovr: 71, stamina: 100, number: 1 },
      { slot: 1,  pos: "LE",  role: "def", name: "L. Martins",  ovr: 72, stamina: 100, number: 6 },
      { slot: 2,  pos: "ZAG", role: "def", name: "G. Rocha",    ovr: 73, stamina: 100, number: 4 },
      { slot: 3,  pos: "ZAG", role: "def", name: "M. Costa",    ovr: 72, stamina: 100, number: 3 },
      { slot: 4,  pos: "LD",  role: "def", name: "A. Dias",     ovr: 71, stamina: 100, number: 2 },
      { slot: 5,  pos: "MEI", role: "mid", name: "T. Alves",    ovr: 74, stamina: 100, number: 8 },
      { slot: 6,  pos: "VOL", role: "mid", name: "B. Mendes",   ovr: 73, stamina: 100, number: 5 },
      { slot: 7,  pos: "MEI", role: "mid", name: "D. Pereira",  ovr: 75, stamina: 100, number: 10 },
      { slot: 8,  pos: "PE",  role: "atk", name: "K. Santos",   ovr: 74, stamina: 100, number: 11 },
      { slot: 9,  pos: "CA",  role: "atk", name: "V. Moura",    ovr: 76, stamina: 100, number: 9 },
      { slot: 10, pos: "PD",  role: "atk", name: "J. Ribeiro",  ovr: 73, stamina: 100, number: 7 }
    ]
  };

  let clubData = {
    ...DEFAULT_CLUB,
    ...JSON.parse(localStorage.getItem("dls_web_club_v10") || "{}")
  };

  function saveClubData() {
    localStorage.setItem("dls_web_club_v10", JSON.stringify(clubData));
  }

  const TRANSFER_POOL = [
    { name: "E. Valverde", pos: "MEI", role: "mid", ovr: 86, price: 320, number: 15 },
    { name: "V. Júnior",   pos: "PE",  role: "atk", ovr: 89, price: 420, number: 20 },
    { name: "R. Dias",     pos: "ZAG", role: "def", ovr: 87, price: 340, number: 14 },
    { name: "Alisson B.",  pos: "GOL", role: "gk",  ovr: 88, price: 310, number: 12 },
    { name: "K. Mbappé",   pos: "CA",  role: "atk", ovr: 91, price: 500, number: 19 },
    { name: "J. Bellingham",pos:"MEI", role: "mid", ovr: 89, price: 430, number: 22 },
    { name: "T. Hernandez",pos: "LE",  role: "def", ovr: 85, price: 280, number: 19 },
    { name: "Rodrygo G.",  pos: "PD",  role: "atk", ovr: 86, price: 330, number: 17 },
    { name: "Casemiro",    pos: "VOL", role: "mid", ovr: 84, price: 240, number: 18 },
    { name: "Marquinhos",  pos: "ZAG", role: "def", ovr: 85, price: 270, number: 13 },
    { name: "L. Yamal",    pos: "PD",  role: "atk", ovr: 87, price: 370, number: 27 },
    { name: "A. Hakimi",   pos: "LD",  role: "def", ovr: 85, price: 275, number: 16 }
  ];

  let currentMarketOffers = TRANSFER_POOL.slice(0, 4);

  function getClubOverall() {
    const sum = clubData.squad.reduce((acc, p) => acc + p.ovr, 0);
    return Math.round(sum / clubData.squad.length);
  }

  function getAverageStamina() {
    const sum = clubData.squad.reduce((acc, p) => acc + p.stamina, 0);
    return Math.round(sum / clubData.squad.length);
  }

  function refreshHubUI() {
    document.getElementById("startCoins").textContent = clubData.coins;
    document.getElementById("clubOverallTag").textContent = `OVR ${getClubOverall()}`;
    document.getElementById("avgStaminaBadge").textContent = `${getAverageStamina()}%`;
    document.getElementById("hubStadiumLvl").textContent = clubData.stadiumLevel;

    // Lista de Elenco
    const squadEl = document.getElementById("hubSquadList");
    squadEl.innerHTML = "";
    clubData.squad.forEach(p => {
      const stamColor = p.stamina > 65 ? "#22c55e" : (p.stamina > 35 ? "#facc15" : "#ef4444");
      const item = document.createElement("div");
      item.className = "squad-item";
      item.innerHTML = `
        <div class="sq-left">
          <span class="sq-pos">${p.pos}</span>
          <div>
            <strong>${p.name}</strong>
            <div class="stamina-bar"><div class="stamina-fill" style="width:${p.stamina}%; background:${stamColor};"></div></div>
          </div>
        </div>
        <span class="sq-ovr">OVR ${p.ovr}</span>
      `;
      squadEl.appendChild(item);
    });

    // Mercado
    const marketEl = document.getElementById("marketList");
    marketEl.innerHTML = "";
    currentMarketOffers.forEach((offer, idx) => {
      const card = document.createElement("div");
      card.className = "market-card";
      const canAfford = clubData.coins >= offer.price;
      card.innerHTML = `
        <div class="mc-info">
          <strong>${offer.name} (${offer.pos})</strong>
          <small>Overall ${offer.ovr} • Custo: ${offer.price} moedas</small>
        </div>
        <button type="button" class="btn-buy-player" ${canAfford ? "" : "disabled"} data-idx="${idx}">Contratar</button>
      `;
      card.querySelector("button").addEventListener("click", () => {
        if (clubData.coins < offer.price) return;
        clubData.coins -= offer.price;
        // Substitui o jogador de menor OVR da mesma função
        let targetSlot = clubData.squad.findIndex(s => s.role === offer.role);
        if (targetSlot === -1) targetSlot = 9;
        let lowestOvr = 999;
        clubData.squad.forEach((s, i) => {
          if (s.role === offer.role && s.ovr < lowestOvr) {
            lowestOvr = s.ovr;
            targetSlot = i;
          }
        });
        clubData.squad[targetSlot] = {
          ...clubData.squad[targetSlot],
          name: offer.name,
          ovr: offer.ovr,
          stamina: 100
        };
        currentMarketOffers.splice(idx, 1);
        saveClubData();
        refreshHubUI();
      });
      marketEl.appendChild(card);
    });

    // Estádio
    const lvl = clubData.stadiumLevel;
    const cap = 12000 + (lvl - 1) * 14000;
    const bonus = 15 + (lvl - 1) * 15;
    const upgradeCost = lvl * 150;
    document.getElementById("stadiumTitle").textContent = `Arena Dream Pitch — Nível ${lvl}`;
    document.getElementById("stadiumDesc").textContent = `Capacidade: ${cap.toLocaleString("pt-BR")} torcedores • Bônus de bilheteria: +${bonus} moedas por jogo.`;
    document.getElementById("stadiumCap").textContent = cap.toLocaleString("pt-BR");
    document.getElementById("stadiumBonus").textContent = `+${bonus} Moedas`;
    const upBtn = document.getElementById("btnUpgradeStadium");
    if (lvl >= 5) {
      upBtn.textContent = "Estádio no Nível Máximo (5)";
      upBtn.disabled = true;
    } else {
      upBtn.textContent = `Expandir Estádio (${upgradeCost} Moedas)`;
      upBtn.disabled = clubData.coins < upgradeCost;
    }
  }

  // Abas do Hub
  document.querySelectorAll(".hub-tab").forEach(tab => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".hub-tab").forEach(t => t.classList.remove("active"));
      document.querySelectorAll(".hub-panel").forEach(p => p.classList.remove("active"));
      tab.classList.add("active");
      document.getElementById(tab.dataset.tab).classList.add("active");
    });
  });

  document.getElementById("btnHealSquad").addEventListener("click", () => {
    if (clubData.coins < 60) return;
    clubData.coins -= 60;
    clubData.squad.forEach(p => { p.stamina = 100; });
    saveClubData();
    refreshHubUI();
  });

  document.getElementById("btnRefreshMarket").addEventListener("click", () => {
    if (clubData.coins < 20) return;
    clubData.coins -= 20;
    const shuffled = [...TRANSFER_POOL].sort(() => Math.random() - 0.5);
    currentMarketOffers = shuffled.slice(0, 4);
    saveClubData();
    refreshHubUI();
  });

  document.getElementById("btnUpgradeStadium").addEventListener("click", () => {
    const cost = clubData.stadiumLevel * 150;
    if (clubData.stadiumLevel >= 5 || clubData.coins < cost) return;
    clubData.coins -= cost;
    clubData.stadiumLevel++;
    saveClubData();
    refreshHubUI();
  });

  // ================= TAMANHO DOS BOTÕES E DO ANALÓGICO =================
  let uiPrefs = {
    btnScale: 100,
    joyScale: 100,
    ...JSON.parse(localStorage.getItem("dls_web_uiprefs") || "{}")
  };

  function applyControlSizes() {
    document.documentElement.style.setProperty("--btn-scale", (uiPrefs.btnScale / 100).toFixed(2));
    document.documentElement.style.setProperty("--joy-scale", (uiPrefs.joyScale / 100).toFixed(2));
    const btnSlider = document.getElementById("btnScaleSlider");
    const joySlider = document.getElementById("joyScaleSlider");
    if (btnSlider) btnSlider.value = uiPrefs.btnScale;
    if (joySlider) joySlider.value = uiPrefs.joyScale;
    document.getElementById("btnScaleVal").textContent = `${uiPrefs.btnScale}%`;
    document.getElementById("joyScaleVal").textContent = `${uiPrefs.joyScale}%`;
  }

  document.getElementById("btnScaleSlider").addEventListener("input", (e) => {
    uiPrefs.btnScale = parseInt(e.target.value, 10);
    localStorage.setItem("dls_web_uiprefs", JSON.stringify(uiPrefs));
    applyControlSizes();
  });

  document.getElementById("joyScaleSlider").addEventListener("input", (e) => {
    uiPrefs.joyScale = parseInt(e.target.value, 10);
    localStorage.setItem("dls_web_uiprefs", JSON.stringify(uiPrefs));
    applyControlSizes();
  });

  applyControlSizes();

  // ================= TIMES, FORMAÇÕES E DIFICULDADES =================
  const TEAM_COLORS = [
    { id: "blue",   name: "AZUL",     fill: "#2563eb", shorts: "#ffffff", stroke: "#1e3a8a", text: "#ffffff", gk: "#059669" },
    { id: "white",  name: "BRANCO",   fill: "#f8fafc", shorts: "#1e293b", stroke: "#334155", text: "#0f172a", gk: "#0284c7" },
    { id: "red",    name: "VERMELHO", fill: "#dc2626", shorts: "#ffffff", stroke: "#7f1d1d", text: "#ffffff", gk: "#d97706" },
    { id: "green",  name: "VERDE",    fill: "#16a34a", shorts: "#ffffff", stroke: "#14532d", text: "#ffffff", gk: "#7c3aed" },
    { id: "black",  name: "PRETO",    fill: "#18181b", shorts: "#facc15", stroke: "#000000", text: "#ffffff", gk: "#0d9488" },
    { id: "yellow", name: "AMARELO",  fill: "#eab308", shorts: "#1d4ed8", stroke: "#854d0e", text: "#0f172a", gk: "#2563eb" },
    { id: "orange", name: "LARANJA",  fill: "#ea580c", shorts: "#18181b", stroke: "#7c2d12", text: "#ffffff", gk: "#4f46e5" },
    { id: "purple", name: "ROXO",     fill: "#7e22ce", shorts: "#ffffff", stroke: "#4c1d95", text: "#ffffff", gk: "#059669" }
  ];

  const FORMATIONS = {
    "4-3-3": [
      [90, 0.50], [270, 0.16], [245, 0.39], [245, 0.61], [270, 0.84],
      [445, 0.26], [415, 0.50], [445, 0.74], [605, 0.19], [625, 0.50], [605, 0.81]
    ],
    "4-4-2": [
      [90, 0.50], [270, 0.16], [245, 0.39], [245, 0.61], [270, 0.84],
      [460, 0.16], [430, 0.39], [430, 0.61], [460, 0.84], [620, 0.37], [620, 0.63]
    ],
    "3-5-2": [
      [90, 0.50], [250, 0.24], [240, 0.50], [250, 0.76], [455, 0.14],
      [425, 0.34], [410, 0.50], [425, 0.66], [455, 0.86], [620, 0.37], [620, 0.63]
    ],
    "4-2-3-1": [
      [90, 0.50], [270, 0.16], [245, 0.39], [245, 0.61], [270, 0.84],
      [405, 0.37], [405, 0.63], [525, 0.20], [535, 0.50], [525, 0.80], [635, 0.50]
    ]
  };

  const DIFFICULTIES = {
    easy: {
      label: "EASY",
      aiSpeedMult: 0.84,
      aiPressRate: 0.72,
      aiPassChance: 0.042,
      aiShotPower: 11.4,
      aiStealChance: 0.025,
      awayGkSpeed: 2.1,
      awayGkSaveBase: 0.42,
      rewardMult: 0.8
    },
    medium: {
      label: "MEDIUM",
      aiSpeedMult: 0.96,
      aiPressRate: 0.86,
      aiPassChance: 0.055,
      aiShotPower: 13.0,
      aiStealChance: 0.045,
      awayGkSpeed: 2.6,
      awayGkSaveBase: 0.55,
      rewardMult: 1.0
    },
    hard: {
      label: "HARD",
      aiSpeedMult: 1.07,
      aiPressRate: 0.98,
      aiPassChance: 0.068,
      aiShotPower: 14.6,
      aiStealChance: 0.075,
      awayGkSpeed: 3.1,
      awayGkSaveBase: 0.68,
      rewardMult: 1.5
    }
  };

  const matchConfig = {
    homeTeam: TEAM_COLORS[0],
    awayTeam: TEAM_COLORS[2],
    difficulty: "medium",
    formation: "4-3-3",
    mentality: "balanced"
  };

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
      btnH.addEventListener("click", () => {
        if (matchConfig.awayTeam.id === team.id) return;
        matchConfig.homeTeam = team;
        document.getElementById("hubClubBadge").style.background = team.fill;
        renderColorSwatches();
      });
      homeContainer.appendChild(btnH);

      const btnA = document.createElement("button");
      btnA.type = "button";
      btnA.className = "swatch-btn" +
        (matchConfig.awayTeam.id === team.id ? " selected" : "") +
        (matchConfig.homeTeam.id === team.id ? " disabled" : "");
      btnA.style.background = team.fill;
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

  document.querySelectorAll("#formationGroup .pill-opt").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#formationGroup .pill-opt").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      matchConfig.formation = btn.dataset.form;
    });
  });

  function setMentality(ment) {
    matchConfig.mentality = ment;
    document.querySelectorAll("#mentalityGroup .pill-opt, #inGameMentalityGroup .pill-opt").forEach(b => {
      b.classList.toggle("active", b.dataset.ment === ment);
    });
  }

  document.querySelectorAll("#mentalityGroup .pill-opt, #inGameMentalityGroup .pill-opt").forEach(btn => {
    btn.addEventListener("click", () => setMentality(btn.dataset.ment));
  });

  document.querySelectorAll(".diff-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".diff-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      matchConfig.difficulty = btn.dataset.diff;
    });
  });

  renderColorSwatches();
  refreshHubUI();

  // ================= 3 BOTÕES DINÂMICOS & PAUSA =================
  const DEFAULT_KEYBINDS = { btn1: "KeyX", btn2: "KeyC", btn3: "KeyV" };
  let keybinds = { ...DEFAULT_KEYBINDS, ...JSON.parse(localStorage.getItem("dls_web_keybinds") || "{}") };
  let listeningAction = null;
  let currentControlMode = "attack";
  let isPressingActive = false;

  const chargeState = { active: false, type: null, power: 0 };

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
  }

  function syncActionButtonsMode() {
    const controlled = players[state.controlledIdx];
    const distControlled = controlled ? Math.hypot(ball.x - controlled.x, ball.y - controlled.y) : 999;

    const weHaveBall =
      (ball.owner && ball.owner.team === "home") ||
      (state.setPiece && state.setPiece.team === "home") ||
      (!ball.owner && distControlled < 55);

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
      b1.className = "act-btn mode-atk-pass pos-bottom-left";
      b2.className = "act-btn mode-atk-long pos-top-right";
      b3.className = "act-btn mode-atk-shoot pos-bottom-right";
      t1.textContent = "PASSE";
      t2.textContent = "LONGO";
      t3.textContent = "CHUTE";
    } else {
      b1.className = "act-btn mode-def-press pos-bottom-left";
      b2.className = "act-btn mode-def-slide pos-top-right";
      b3.className = "act-btn mode-def-switch pos-bottom-right";
      t1.textContent = "PRESSÃO";
      t2.textContent = "CARRINHO";
      t3.textContent = "TROCAR";
    }
  }

  const pauseModal = document.getElementById("pauseModal");
  const keysModal = document.getElementById("keysModal");

  function openPauseMenu() {
    if (state.screen !== "playing" || state.matchEnded) return;
    state.userPaused = true;
    chargeState.active = false;
    chargeState.power = 0;
    isPressingActive = false;
    document.getElementById("subsLeftCount").textContent = state.subsLeft;
    pauseModal.classList.add("open");
  }

  function closePauseMenu() {
    state.userPaused = false;
    pauseModal.classList.remove("open");
    keysModal.classList.remove("open");
  }

  document.getElementById("btnPauseGame").addEventListener("click", openPauseMenu);
  document.getElementById("btnResumeMatch").addEventListener("click", closePauseMenu);

  document.getElementById("btnQuickSub").addEventListener("click", () => {
    if (state.subsLeft <= 0) return;
    // Substitui os 2 jogadores mais cansados do time da casa por reservas descansados
    const candidates = players
      .filter(p => p.team === "home" && p.role !== "gk")
      .sort((a, b) => a.stamina - b.stamina)
      .slice(0, 2);

    candidates.forEach(p => {
      p.stamina = 100;
      p.speed = p.baseSpeed * 1.03;
      p.number += 11;
    });

    state.subsLeft--;
    document.getElementById("subsLeftCount").textContent = state.subsLeft;
    closePauseMenu();
    showEventBanner("SUBSTITUIÇÃO REALIZADA!", 1000);
  });

  document.getElementById("btnOpenSettingsFromPause").addEventListener("click", () => {
    listeningAction = null;
    refreshKeybindUI();
    pauseModal.classList.remove("open");
    keysModal.classList.add("open");
  });

  document.getElementById("btnRestartMatch").addEventListener("click", () => {
    closePauseMenu();
    startWithLoadingScreen();
  });

  document.getElementById("btnQuitMatch").addEventListener("click", () => {
    closePauseMenu();
    openStartMenu();
  });

  document.getElementById("btnCloseKeys").addEventListener("click", () => {
    listeningAction = null;
    keysModal.classList.remove("open");
    pauseModal.classList.add("open");
  });

  document.getElementById("btnResetKeys").addEventListener("click", () => {
    keybinds = { ...DEFAULT_KEYBINDS };
    uiPrefs = { btnScale: 100, joyScale: 100 };
    localStorage.setItem("dls_web_keybinds", JSON.stringify(keybinds));
    localStorage.setItem("dls_web_uiprefs", JSON.stringify(uiPrefs));
    listeningAction = null;
    applyControlSizes();
    refreshKeybindUI();
  });

  document.querySelectorAll(".key-badge-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      listeningAction = btn.dataset.action;
      refreshKeybindUI();
    });
  });

  refreshKeybindUI();

  // ================= ELENCO 11 VS 11 COM OVERALL, STAMINA E FORMAÇÃO =================
  const state = {
    screen: "menu",
    scoreHome: 0,
    scoreAway: 0,
    matchMinutes: 0,
    half: 1,
    subsLeft: 3,
    setPiece: null,
    pausedEvent: false,
    userPaused: false,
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
    spin: 0,
    radius: 7.5,
    owner: null,
    lastTouchTeam: "home",
    ignoreOwner: null,
    ignoreTimer: 0
  };

  const SKIN_TONES = ["#f1c27d", "#e0ac69", "#c68642", "#8d5524", "#ffdbac"];
  const HAIR_COLORS = ["#18181b", "#3f2a1d", "#78350f", "#eab308", "#27272a"];

  function build11v11Roster() {
    const W = PITCH.w;
    const H = PITCH.h;
    const coords = FORMATIONS[matchConfig.formation] || FORMATIONS["4-3-3"];

    const homePlayers = coords.map(([hx, hyPct], idx) => {
      const sq = clubData.squad[idx] || { role: "mid", ovr: 72, stamina: 100, number: idx + 1, name: `Jogador ${idx + 1}` };
      const ovrBonus = 1 + (sq.ovr - 70) * 0.008;
      const baseSpd = (sq.role === "gk" ? 2.2 : 2.55) * ovrBonus;
      return {
        id: idx,
        team: "home",
        role: sq.role,
        name: sq.name,
        ovr: sq.ovr,
        stamina: sq.stamina,
        homeX: hx,
        homeY: H * hyPct,
        baseSpeed: baseSpd,
        number: sq.number
      };
    });

    const awayCoords = FORMATIONS["4-3-3"];
    const awayPlayers = awayCoords.map(([hx, hyPct], idx) => {
      const role = idx === 0 ? "gk" : (idx <= 4 ? "def" : (idx <= 7 ? "mid" : "atk"));
      const baseSpd = role === "gk" ? 2.1 : 2.45;
      return {
        id: 11 + idx,
        team: "away",
        role,
        name: `Rival ${idx + 1}`,
        ovr: 75,
        stamina: 100,
        homeX: W - hx,
        homeY: H * hyPct,
        baseSpeed: baseSpd,
        number: idx + 1
      };
    });

    return [...homePlayers, ...awayPlayers].map((p, idx) => ({
      ...p,
      x: p.homeX,
      y: p.homeY,
      vx: 0,
      vy: 0,
      speed: p.baseSpeed * (0.85 + (p.stamina / 100) * 0.15),
      skin: SKIN_TONES[idx % SKIN_TONES.length],
      hair: HAIR_COLORS[(idx * 2) % HAIR_COLORS.length],
      stridePhase: idx * 0.9,
      kickAnim: 0,
      holdTicks: 0,
      diveTimer: 0,
      slideTimer: 0,
      slideCooldown: 0,
      yellowCards: 0,
      dirX: p.team === "home" ? 1 : -1,
      dirY: 0
    }));
  }

  let players = build11v11Roster();

  // ================= TELAS: HUB -> CARREGAMENTO -> PARTIDA =================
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
    txt.textContent = `Aplicando formação ${matchConfig.formation} e arbitragem...`;

    setTimeout(() => {
      bar.style.width = "65%";
      txt.textContent = `Escalando ${matchConfig.homeTeam.name} vs ${matchConfig.awayTeam.name} (11 vs 11)...`;
    }, 240);

    setTimeout(() => {
      bar.style.width = "100%";
      txt.textContent = "Apito inicial autorizado!";
    }, 520);

    setTimeout(() => {
      isStarting = false;
      launchMatchIntoPitch();
    }, 780);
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
      }
    });

    state.scoreHome = 0;
    state.scoreAway = 0;
    state.matchMinutes = 0;
    state.half = 1;
    state.subsLeft = 3;
    state.matchEnded = false;
    state.pausedEvent = false;
    state.userPaused = false;

    document.getElementById("scoreHome").textContent = "0";
    document.getElementById("scoreAway").textContent = "0";
    document.getElementById("matchClock").textContent = "00'";
    document.getElementById("fullTimeModal").classList.remove("open");
    pauseModal.classList.remove("open");
    keysModal.classList.remove("open");

    showOnlyScreen("playing");
    beginSetPiece("kickoff", "home", PITCH.w / 2, PITCH.h / 2);
  }

  function openStartMenu() {
    isStarting = false;
    state.userPaused = false;
    showOnlyScreen("menu");
    document.getElementById("fullTimeModal").classList.remove("open");
    pauseModal.classList.remove("open");
    keysModal.classList.remove("open");
    refreshHubUI();
    renderColorSwatches();
  }

  const btnStart = document.getElementById("btnStartMatch");
  btnStart.addEventListener("click", startWithLoadingScreen);

  document.getElementById("btnNextMatch").addEventListener("click", startWithLoadingScreen);
  document.getElementById("btnFtMenu").addEventListener("click", openStartMenu);

  // ================= BOLAS PARADAS (SAÍDA, LATERAL, TIRO DE META, ESCANTEIO, FALTA E PÊNALTI) =================
  function beginSetPiece(type, team, x, y) {
    const diff = DIFFICULTIES[matchConfig.difficulty];
    ball.x = x;
    ball.y = y;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.spin = 0;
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

      if (team === "home") {
        players[9].x = PITCH.w - PITCH.pad - 115;
        players[9].y = PITCH.h / 2 - 20;
        players[10].x = PITCH.w - PITCH.pad - 105;
        players[10].y = PITCH.h / 2 + 45;
        state.controlledIdx = taker.id;
      } else {
        players[20].x = PITCH.pad + 115;
        players[20].y = PITCH.h / 2 - 20;
        players[21].x = PITCH.pad + 105;
        players[21].y = PITCH.h / 2 + 45;
      }
    } else if (type === "freekick") {
      taker = team === "home" ? players[7] : players[16];
      const fx = Math.max(PITCH.pad + 55, Math.min(PITCH.w - PITCH.pad - 55, x));
      const fy = Math.max(PITCH.pad + 55, Math.min(PITCH.h - PITCH.pad - 55, y));
      taker.x = fx - (team === "home" ? 14 : -14);
      taker.y = fy;
      taker.dirX = team === "home" ? 1 : -1;
      taker.dirY = 0;
      ball.x = fx;
      ball.y = fy;
      // Afasta marcadores da bola na cobrança de falta
      players.forEach(opp => {
        if (opp.team !== team && opp.role !== "gk" && Math.hypot(opp.x - fx, opp.y - fy) < 85) {
          opp.x += (team === "home" ? 75 : -75);
        }
      });
      if (team === "home") state.controlledIdx = taker.id;
    } else if (type === "penalty") {
      const penX = team === "home" ? PITCH.w - PITCH.pad - 115 : PITCH.pad + 115;
      const penY = PITCH.h / 2;
      taker = team === "home" ? players[9] : players[20];
      taker.x = penX - (team === "home" ? 18 : -18);
      taker.y = penY;
      taker.dirX = team === "home" ? 1 : -1;
      taker.dirY = 0;
      ball.x = penX;
      ball.y = penY;

      const gk = team === "home" ? players[11] : players[0];
      gk.x = team === "home" ? PITCH.w - PITCH.pad - 8 : PITCH.pad + 8;
      gk.y = penY;

      // Demais jogadores fora da área
      players.forEach(p => {
        if (p === taker || p === gk) return;
        p.x = PITCH.w / 2 + (Math.random() - 0.5) * 120;
      });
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
      corner: "ESCANTEIO",
      freekick: "FALTA",
      penalty: "PÊNALTI"
    };
    document.getElementById("matchStatus").textContent = `${statusMap[type]} • ${diff.label}`;

    if (team === "home") {
      const actionLabel = type === "penalty" ? `APERTE <strong>${formatKeyLabel(keybinds.btn3)}</strong> PARA BATER O PÊNALTI` :
        `${statusMap[type]}: <strong>${formatKeyLabel(keybinds.btn1)}</strong> (PASSE) OU <strong>${formatKeyLabel(keybinds.btn3)}</strong> (CHUTE)`;
      hintEl.innerHTML = actionLabel;
      hintEl.classList.add("show");
    } else {
      hintEl.classList.remove("show");
      setTimeout(() => {
        if (state.setPiece && state.setPiece.team === "away" && state.screen === "playing" && !state.userPaused) {
          executeSetPieceKick(taker, type, "away", type === "corner" || type === "penalty");
        }
      }, 1000);
    }
  }

  function executeSetPieceKick(taker, type, team, usePower = false) {
    const diff = DIFFICULTIES[matchConfig.difficulty];
    state.setPiece = null;
    document.getElementById("kickoffHint").classList.remove("show");
    document.getElementById("matchStatus").textContent = `${state.half}º TEMPO • ${diff.label}`;

    if (type === "penalty") {
      const goalX = team === "home" ? PITCH.w - PITCH.pad + 14 : PITCH.pad - 14;
      const input = team === "home" ? getInputVector() : { x: 0, y: (Math.random() < 0.5 ? -0.75 : 0.75) };
      const aimY = PITCH.h / 2 + (Math.abs(input.y) > 0.1 ? input.y : 0.55) * (PITCH.goalH * 0.43);
      const ang = Math.atan2(aimY - taker.y, goalX - taker.x);
      launchBallFrom(taker, Math.cos(ang) * 14.5, Math.sin(ang) * 14.5, 1.4, 28, 0);
      return;
    }

    if (type === "freekick" && usePower) {
      const goalX = team === "home" ? PITCH.w - PITCH.pad + 14 : PITCH.pad - 14;
      const input = team === "home" ? getInputVector() : { x: 0, y: (Math.random() - 0.5) * 0.8 };
      const aimY = PITCH.h / 2 + input.y * (PITCH.goalH * 0.45);
      const ang = Math.atan2(aimY - taker.y, goalX - taker.x);
      launchBallFrom(taker, Math.cos(ang) * 14.2, Math.sin(ang) * 14.2, 2.2, 26, -input.y * 0.05);
      return;
    }

    if (type === "goalkick") {
      const defenders = players.filter(p => p.team === team && p.role === "def");
      const targetDef = defenders[Math.floor(Math.random() * defenders.length)] || players.find(p => p.team === team && p !== taker);
      if (targetDef) {
        const ang = Math.atan2(targetDef.y - taker.y, targetDef.x - taker.x);
        const pow = usePower ? 9.5 : 6.8;
        launchBallFrom(taker, Math.cos(ang) * pow, Math.sin(ang) * pow, usePower ? 3.0 : 0.2, 28, 0);
        if (team === "home") state.controlledIdx = targetDef.id;
      }
      return;
    }

    if (type === "corner") {
      const boxTarget = team === "home" ? players[9] : players[20];
      const ang = Math.atan2(boxTarget.y - taker.y, boxTarget.x - taker.x);
      const dist = Math.hypot(boxTarget.x - taker.x, boxTarget.y - taker.y);
      const pow = Math.min(10.5, Math.max(7.2, dist * 0.025));
      launchBallFrom(taker, Math.cos(ang) * pow, Math.sin(ang) * pow, usePower ? 3.3 : 1.4, 24, 0);
      if (team === "home") state.controlledIdx = boxTarget.id;
      taker.x = Math.max(PITCH.pad + 14, Math.min(PITCH.w - PITCH.pad - 14, taker.x));
      taker.y = Math.max(PITCH.pad + 14, Math.min(PITCH.h - PITCH.pad - 14, taker.y));
      return;
    }

    const receiver = findBestPassTarget(taker, team === "home" ? getInputVector() : { x: -1, y: 0 }, usePower ? 500 : 380, true, false);
    if (receiver) {
      const ang = Math.atan2(receiver.y - taker.y, receiver.x - taker.x);
      const dist = Math.hypot(receiver.x - taker.x, receiver.y - taker.y);
      const pow = usePower
        ? Math.min(10.8, Math.max(7.8, dist * 0.022))
        : Math.min(8.4, Math.max(5.8, dist * 0.021));
      launchBallFrom(taker, Math.cos(ang) * pow, Math.sin(ang) * pow, usePower ? 3.2 : 0.2, 24, 0);
      if (team === "home") state.controlledIdx = receiver.id;
    } else {
      const dirX = team === "home" ? 1 : -1;
      launchBallFrom(taker, dirX * 7.2, 0, 0.2, 24, 0);
    }

    taker.x = Math.max(PITCH.pad + 14, Math.min(PITCH.w - PITCH.pad - 14, taker.x));
    taker.y = Math.max(PITCH.pad + 14, Math.min(PITCH.h - PITCH.pad - 14, taker.y));
  }

  // ================= VERIFICAÇÃO DE IMPEDIMENTO (OFFSIDE) =================
  function checkOffside(passer, receiver) {
    if (!receiver || receiver.role === "gk") return false;
    const isHome = passer.team === "home";
    // Só existe impedimento no campo de ataque
    if (isHome && receiver.x <= PITCH.w / 2) return false;
    if (!isHome && receiver.x >= PITCH.w / 2) return false;
    // Jogador precisa estar à frente da linha da bola
    if (isHome && receiver.x <= passer.x + 8) return false;
    if (!isHome && receiver.x >= passer.x - 8) return false;

    const opponents = players.filter(p => p.team !== passer.team);
    if (isHome) {
      opponents.sort((a, b) => b.x - a.x); // Do mais próximo da linha de fundo direita para trás
      const secondLastDefX = opponents[1] ? opponents[1].x : PITCH.w - PITCH.pad;
      return receiver.x > secondLastDefX + 12;
    } else {
      opponents.sort((a, b) => a.x - b.x);
      const secondLastDefX = opponents[1] ? opponents[1].x : PITCH.pad;
      return receiver.x < secondLastDefX - 12;
    }
  }

  // ================= VERIFICAÇÃO DE LINHA DE PASSE & PASSE ORIENTADO =================
  function isPassLaneBlocked(passer, receiver) {
    const ax = passer.x;
    const ay = passer.y;
    const bx = receiver.x;
    const by = receiver.y;
    const abx = bx - ax;
    const aby = by - ay;
    const abLenSq = abx * abx + aby * aby;
    if (abLenSq < 1) return false;

    for (let i = 0; i < players.length; i++) {
      const opp = players[i];
      if (opp.team === passer.team || opp.role === "gk") continue;
      const t = ((opp.x - ax) * abx + (opp.y - ay) * aby) / abLenSq;
      if (t > 0.12 && t < 0.92) {
        const projX = ax + t * abx;
        const projY = ay + t * aby;
        if (Math.hypot(opp.x - projX, opp.y - projY) < 26) {
          return true;
        }
      }
    }
    return false;
  }

  function findBestPassTarget(passer, inputVec, maxRange = 430, checkObstacles = false, throughMode = false) {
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
      const minDist = throughMode ? 150 : 35;
      if (dist < minDist || dist > maxRange) return;

      const dot = (dx / dist) * nx + (dy / dist) * ny;
      if (dot < -0.25) return;

      const blockedPenalty = (checkObstacles && isPassLaneBlocked(passer, mate)) ? -500 : 0;
      const distWeight = throughMode ? 0.18 : -0.58;
      const score = dot * 290 + dist * distWeight + blockedPenalty;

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

  function findAiTeammateToPass(passer) {
    const attackDir = passer.team === "away" ? -1 : 1;
    let bestMate = null;
    let bestScore = -Infinity;

    players.forEach(mate => {
      if (mate.team !== passer.team || mate === passer || mate.role === "gk") return;
      const dx = mate.x - passer.x;
      const dy = mate.y - passer.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 65 || dist > 430) return;
      if (isPassLaneBlocked(passer, mate)) return;

      const progress = dx * attackDir;
      const centerBonus = (PITCH.h / 2 - Math.abs(mate.y - PITCH.h / 2)) * 0.15;
      const score = progress * 0.95 + centerBonus - Math.abs(dist - 185) * 0.35 + (Math.random() * 45);
      if (score > bestScore) {
        bestScore = score;
        bestMate = mate;
      }
    });

    return bestMate;
  }

  // ================= INPUT & BOTÕES =================
  const keys = {};
  const joy = { x: 0, y: 0, active: false };

  function handleButton1Down() {
    if (state.screen !== "playing" || state.pausedEvent || state.userPaused || state.matchEnded || keysModal.classList.contains("open")) return;
    if (state.setPiece) {
      if (state.setPiece.team === "home") {
        executeSetPieceKick(players[state.setPiece.takerId], state.setPiece.type, "home", false);
      }
      return;
    }
    if (currentControlMode === "attack" || canControlledKick()) {
      if (!canControlledKick()) {
        switchToClosestHome();
        return;
      }
      chargeState.active = true;
      chargeState.type = "pass";
      chargeState.power = 0.15;
      document.getElementById("btnAction1").classList.add("pressed");
    } else {
      isPressingActive = true;
      document.getElementById("btnAction1").classList.add("pressed");
      actionDefensivePress();
    }
  }

  function handleButton1Up() {
    document.getElementById("btnAction1").classList.remove("pressed");
    isPressingActive = false;
    if (chargeState.active && chargeState.type === "pass") {
      const pwr = chargeState.power;
      chargeState.active = false;
      chargeState.power = 0;
      actionOrientedPass(pwr);
    }
  }

  function handleButton2Down() {
    if (state.screen !== "playing" || state.pausedEvent || state.userPaused || state.matchEnded || keysModal.classList.contains("open")) return;
    if (state.setPiece) {
      if (state.setPiece.team === "home") {
        executeSetPieceKick(players[state.setPiece.takerId], state.setPiece.type, "home", true);
      }
      return;
    }
    if (currentControlMode === "attack" || canControlledKick()) {
      actionLongPass();
    } else {
      actionSlideTackle();
    }
  }

  function handleButton3Down() {
    if (state.screen !== "playing" || state.pausedEvent || state.userPaused || state.matchEnded || keysModal.classList.contains("open")) return;
    if (state.setPiece) {
      if (state.setPiece.team === "home" && state.setPiece.type !== "throwin") {
        executeSetPieceKick(players[state.setPiece.takerId], state.setPiece.type, "home", true);
      }
      return;
    }
    if (currentControlMode === "attack" || canControlledKick()) {
      chargeState.active = true;
      chargeState.type = "shoot";
      chargeState.power = 0.32;
      document.getElementById("btnAction3").classList.add("pressed");
    } else {
      switchToClosestHome();
    }
  }

  function handleButton3Up() {
    document.getElementById("btnAction3").classList.remove("pressed");
    if (chargeState.active && chargeState.type === "shoot") {
      const pwr = chargeState.power;
      chargeState.active = false;
      chargeState.power = 0;
      actionShootGoal(pwr);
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

    if (e.code === "Escape" || e.code === "KeyP") {
      if (state.screen === "playing" && !state.matchEnded) {
        if (state.userPaused) closePauseMenu();
        else openPauseMenu();
      }
      return;
    }

    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
      e.preventDefault();
    }
    if (e.repeat) return;
    keys[e.code] = true;

    if (state.screen !== "playing" || state.userPaused || keysModal.classList.contains("open")) return;

    if (e.code === keybinds.btn1) handleButton1Down();
    if (e.code === keybinds.btn2) handleButton2Down();
    if (e.code === keybinds.btn3 || e.code === "Space") handleButton3Down();
  });

  window.addEventListener("keyup", (e) => {
    keys[e.code] = false;
    if (e.code === keybinds.btn1) handleButton1Up();
    if (e.code === keybinds.btn3 || e.code === "Space") handleButton3Up();
  });

  const joyZone = document.getElementById("joystickZone");
  const joyStick = document.getElementById("joystickStick");
  let joyTouchId = null;

  function updateJoystick(clientX, clientY) {
    const maxJoyDist = 28 * (uiPrefs.joyScale / 100);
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
  btn1El.addEventListener("pointerdown", (e) => { e.preventDefault(); handleButton1Down(); });
  btn1El.addEventListener("pointerup", handleButton1Up);
  btn1El.addEventListener("pointerleave", handleButton1Up);
  btn1El.addEventListener("pointercancel", handleButton1Up);

  document.getElementById("btnAction2").addEventListener("pointerdown", (e) => { e.preventDefault(); handleButton2Down(); });

  const btn3El = document.getElementById("btnAction3");
  btn3El.addEventListener("pointerdown", (e) => { e.preventDefault(); handleButton3Down(); });
  btn3El.addEventListener("pointerup", handleButton3Up);
  btn3El.addEventListener("pointerleave", handleButton3Up);
  btn3El.addEventListener("pointercancel", handleButton3Up);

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

  function launchBallFrom(kicker, vx, vy, vz = 0, ignoreFrames = 24, spin = 0) {
    kicker.kickAnim = 14;
    ball.owner = null;
    ball.ignoreOwner = kicker;
    ball.ignoreTimer = ignoreFrames;
    ball.lastTouchTeam = kicker.team;
    ball.spin = spin;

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
    if (!c) return false;
    if (ball.owner === c) return true;
    if (ball.owner && ball.owner.team === "away") return false;
    return Math.hypot(ball.x - c.x, ball.y - c.y) <= 44 && ball.z < 20;
  }

  function actionOrientedPass(chargePower = 0.15) {
    const controlled = players[state.controlledIdx];
    if (!canControlledKick()) {
      switchToClosestHome();
      return;
    }

    const isThroughPass = chargePower > 0.42;
    const maxRange = isThroughPass ? 620 : 340;
    const bestMate = findBestPassTarget(controlled, getInputVector(), maxRange, false, isThroughPass);

    if (bestMate) {
      // Verifica impedimento no passe em profundidade
      if (isThroughPass && checkOffside(controlled, bestMate)) {
        showEventBanner("IMPEDIMENTO!", 1050, () => beginSetPiece("freekick", "away", bestMate.x, bestMate.y));
        return;
      }

      const lead = isThroughPass ? 34 : 6;
      const targetX = Math.max(PITCH.pad + 25, Math.min(PITCH.w - PITCH.pad - 25, bestMate.x + bestMate.dirX * lead));
      const targetY = Math.max(PITCH.pad + 25, Math.min(PITCH.h - PITCH.pad - 25, bestMate.y + bestMate.dirY * lead));
      const angle = Math.atan2(targetY - controlled.y, targetX - controlled.x);
      const dist = Math.hypot(targetX - controlled.x, targetY - controlled.y);

      const baseSpeed = isThroughPass ? 7.8 + chargePower * 3.8 : 5.4 + dist * 0.015;
      const power = Math.min(11.4, Math.max(5.2, baseSpeed));
      launchBallFrom(controlled, Math.cos(angle) * power, Math.sin(angle) * power, 0.12, 22, 0);
      state.controlledIdx = bestMate.id;
    } else {
      const spd = 6.5 + chargePower * 4.2;
      launchBallFrom(controlled, controlled.dirX * spd, controlled.dirY * spd, 0.12, 22, 0);
    }
  }

  function actionLongPass() {
    const controlled = players[state.controlledIdx];
    if (!canControlledKick()) return;

    const bestTarget = findBestPassTarget(controlled, getInputVector(), 680, false, true);
    if (bestTarget && bestTarget !== controlled) {
      if (checkOffside(controlled, bestTarget)) {
        showEventBanner("IMPEDIMENTO!", 1050, () => beginSetPiece("freekick", "away", bestTarget.x, bestTarget.y));
        return;
      }
      const targetX = Math.min(PITCH.w - PITCH.pad - 40, bestTarget.x + 65);
      const targetY = bestTarget.y;
      const angle = Math.atan2(targetY - controlled.y, targetX - controlled.x);
      const dist = Math.hypot(targetX - controlled.x, targetY - controlled.y);
      const power = Math.min(13.2, Math.max(9.2, dist * 0.025));
      launchBallFrom(controlled, Math.cos(angle) * power, Math.sin(angle) * power, 3.6, 24, 0);
      state.controlledIdx = bestTarget.id;
    } else {
      launchBallFrom(controlled, controlled.dirX * 11.8, controlled.dirY * 11.8, 3.6, 24, 0);
    }
  }

  function actionShootGoal(chargePower = 0.35) {
    const controlled = players[state.controlledIdx];
    if (!canControlledKick()) return;

    const input = getInputVector();
    const goalX = PITCH.w - PITCH.pad + 14;
    const goalCenterY = PITCH.h / 2;
    const dxGoal = goalX - controlled.x;
    const dyGoal = goalCenterY - controlled.y;
    const distToGoal = Math.hypot(dxGoal, dyGoal);

    const viewAngleRatio = dxGoal / (distToGoal || 1);
    const aimOffsetY = Math.abs(input.y) > 0.12 ? input.y : controlled.dirY * 0.65;

    const tightAnglePenalty = viewAngleRatio < 0.34 ? (0.34 - viewAngleRatio) * 180 * (Math.random() < 0.5 ? -1 : 1) : 0;
    const overPowerScatter = chargePower > 0.90 ? (Math.random() - 0.5) * 75 : 0;

    const targetY = goalCenterY + aimOffsetY * (PITCH.goalH * 0.52) + tightAnglePenalty + overPowerScatter;
    const angle = Math.atan2(targetY - controlled.y, goalX - controlled.x);

    const shotSpeed = 11.2 + chargePower * 7.2;
    const vz = chargePower > 0.72 ? 2.4 : (chargePower > 0.35 ? 1.4 : 0.45);
    const curveSpin = Math.abs(input.y) > 0.2 ? -input.y * (0.045 + chargePower * 0.04) : 0;

    launchBallFrom(controlled, Math.cos(angle) * shotSpeed, Math.sin(angle) * shotSpeed, vz, 26, curveSpin);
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
      ball.spin = 0;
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

  // ================= REPOSIÇÕES: LATERAL, TIRO DE META E ESCANTEIO =================
  function handleBallOutOfBounds() {
    const goalTop = PITCH.h / 2 - PITCH.goalH / 2 + 2;
    const goalBot = PITCH.h / 2 + PITCH.goalH / 2 - 2;
    const inGoalY = ball.y >= goalTop && ball.y <= goalBot && ball.z < 34;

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

    if (ball.y < PITCH.pad || ball.y > PITCH.h - PITCH.pad) {
      const throwTeam = ball.lastTouchTeam === "home" ? "away" : "home";
      const outX = Math.max(PITCH.pad + 32, Math.min(PITCH.w - PITCH.pad - 32, ball.x));
      const outY = ball.y < PITCH.pad ? PITCH.pad : PITCH.h - PITCH.pad;
      beginSetPiece("throwin", throwTeam, outX, outY);
      return true;
    }

    if (ball.x < PITCH.pad) {
      if (ball.lastTouchTeam === "away") {
        beginSetPiece("goalkick", "home", PITCH.pad + 38, PITCH.h / 2);
      } else {
        const cornerY = ball.y < PITCH.h / 2 ? PITCH.pad : PITCH.h - PITCH.pad;
        beginSetPiece("corner", "away", PITCH.pad, cornerY);
      }
      return true;
    }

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

  // ================= FIM DE PARTIDA & RECOMPENSAS DO CLUBE =================
  function finishMatch() {
    state.matchEnded = true;
    const h = state.scoreHome;
    const a = state.scoreAway;
    const diff = DIFFICULTIES[matchConfig.difficulty];

    let title = "EMPATE";
    let baseReward = 35;
    if (h > a) {
      title = "VITÓRIA!";
      baseReward = 80;
    } else if (h < a) {
      title = "DERROTA";
      baseReward = 20;
    }

    const matchReward = Math.round(baseReward * diff.rewardMult);
    const goalReward = Math.round(h * 15 * diff.rewardMult);
    const stadiumReward = 15 + (clubData.stadiumLevel - 1) * 15;

    clubData.coins += matchReward + goalReward + stadiumReward;

    // Desgaste natural de energia ao fim do jogo
    clubData.squad.forEach((sq, idx) => {
      const inMatch = players[idx];
      const rem = inMatch ? Math.max(25, Math.round(inMatch.stamina)) : Math.max(25, sq.stamina - 14);
      sq.stamina = rem;
    });
    saveClubData();

    document.getElementById("ftResultTitle").textContent = title;
    document.getElementById("ftFinalScore").textContent = `${h} - ${a}`;
    document.getElementById("ftMatchReward").textContent = `+${matchReward}`;
    document.getElementById("ftGoalReward").textContent = `+${goalReward}`;
    document.getElementById("ftStadiumReward").textContent = `+${stadiumReward}`;
    document.getElementById("ftTotalCoins").textContent = `${clubData.coins}`;
    document.getElementById("fullTimeModal").classList.add("open");
  }

  // ================= CÂMERA DINÂMICA =================
  function updateCamera() {
    const isPortrait = camera.viewH > camera.viewW;

    if (isPortrait) {
      const targetZoom = Math.max(0.72, Math.min(1.08, camera.viewW / 600));
      camera.zoom += (targetZoom - camera.zoom) * 0.1;
    } else {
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
    if (state.screen !== "playing" || state.pausedEvent || state.userPaused || state.matchEnded || keysModal.classList.contains("open")) return;

    syncActionButtonsMode();
    updateCamera();

    if (chargeState.active) {
      chargeState.power = Math.min(1.0, chargeState.power + 0.025);
    }

    if (state.setPiece) {
      return;
    }

    const diff = DIFFICULTIES[matchConfig.difficulty];

    if (ball.ignoreTimer > 0) {
      ball.ignoreTimer--;
      if (ball.ignoreTimer === 0) ball.ignoreOwner = null;
    }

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
    const mentalityShift = matchConfig.mentality === "attacking" ? 65 : (matchConfig.mentality === "defensive" ? -55 : 0);

    players.forEach((p, idx) => {
      if (p.slideCooldown > 0) p.slideCooldown--;
      if (p.kickAnim > 0) p.kickAnim--;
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
            launchBallFrom(p, Math.cos(ang) * 7.2, Math.sin(ang) * 7.2, 0.2, 30, 0);
            if (p.team === "home") state.controlledIdx = targetDef.id;
          }
        } else {
          let desiredY = PITCH.h / 2 + (ball.y - PITCH.h / 2) * 0.65;
          const minY = PITCH.h / 2 - PITCH.goalH / 2 + 16;
          const maxY = PITCH.h / 2 + PITCH.goalH / 2 - 16;
          const clampedY = Math.max(minY, Math.min(maxY, desiredY));
          const dy = clampedY - p.y;

          if (Math.abs(dy) > 3) {
            moveY = Math.sign(dy) * Math.min(0.95, Math.abs(dy) / 14);
          }

          if (!ball.owner && Math.abs(ball.x - p.x) < 105 && Math.abs(dy) > 15 && p.diveTimer === 0) {
            p.diveTimer = 18;
          }
        }
      } else {
        const isHome = p.team === "home";
        const attackDir = isHome ? 1 : -1;

        if (ball.owner === p) {
          p.holdTicks++;
          const targetGoalX = isHome ? PITCH.w - PITCH.pad : PITCH.pad;
          const distToGoal = Math.abs(targetGoalX - p.x);

          const safeHomeY = Math.max(PITCH.pad + 110, Math.min(PITCH.h - PITCH.pad - 110, p.homeY));
          let dodgeY = Math.sin(state.matchMinutes * 0.22 + p.id) * 35;
          players.forEach(opp => {
            if (opp.team !== p.team && Math.hypot(opp.x - p.x, opp.y - p.y) < 75) {
              dodgeY += (p.y < opp.y ? -45 : 45);
            }
          });

          const laneY = Math.max(PITCH.pad + 95, Math.min(PITCH.h - PITCH.pad - 95, safeHomeY + dodgeY));
          const ang = Math.atan2(laneY - p.y, targetGoalX - p.x);
          moveX = Math.cos(ang);
          moveY = Math.sin(ang);

          const angleFactor = distToGoal / (Math.hypot(targetGoalX - p.x, PITCH.h / 2 - p.y) || 1);
          if (distToGoal < 250 && angleFactor > 0.66 && p.holdTicks > 24 && Math.random() < 0.045) {
            p.holdTicks = 0;
            const shotPow = isHome ? 13.5 : diff.aiShotPower;
            const shotAng = Math.atan2((PITCH.h / 2 + (Math.random() - 0.5) * 120) - p.y, targetGoalX - p.x);
            launchBallFrom(p, Math.cos(shotAng) * shotPow, Math.sin(shotAng) * shotPow, 1.5, 25, (Math.random() - 0.5) * 0.04);
          } else if (p.holdTicks > 28 && Math.random() < (isHome ? 0.045 : diff.aiPassChance)) {
            const mate = findAiTeammateToPass(p);
            if (mate) {
              p.holdTicks = 0;
              const targetX = mate.x + mate.vx * 8;
              const targetY = mate.y + mate.vy * 8;
              const passAng = Math.atan2(targetY - p.y, targetX - p.x);
              const d = Math.hypot(targetX - p.x, targetY - p.y);
              const pow = Math.min(8.8, Math.max(5.8, d * 0.022));
              launchBallFrom(p, Math.cos(passAng) * pow, Math.sin(passAng) * pow, 0.15, 24, 0);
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
            const sectorShift = (p.role === "atk" ? 110 : (p.role === "mid" ? 55 : 22)) + (isHome ? mentalityShift : 0);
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

      // Desgaste gradual de stamina enquanto corre
      const moveMag = Math.hypot(moveX, moveY);
      if (moveMag > 0.2 && p.role !== "gk") {
        p.stamina = Math.max(25, p.stamina - 0.0022 * moveMag);
      }

      const staminaFactor = 0.86 + (p.stamina / 100) * 0.14;
      p.vx = moveX * p.speed * staminaFactor;
      p.vy = moveY * p.speed * staminaFactor;
      p.x += p.vx;
      p.y += p.vy;

      const moveSpeed = Math.hypot(p.vx, p.vy);
      if (moveSpeed > 0.15 && p.slideTimer === 0) {
        p.stridePhase += moveSpeed * 0.22;
      }

      if (p.slideTimer === 0 && Math.hypot(moveX, moveY) > 0.1) {
        const len = Math.hypot(moveX, moveY);
        p.dirX = moveX / len;
        p.dirY = moveY / len;
      }

      p.x = Math.max(PITCH.pad + 6, Math.min(PITCH.w - PITCH.pad - 6, p.x));
      p.y = Math.max(PITCH.pad + 6, Math.min(PITCH.h - PITCH.pad - 6, p.y));

      if (ball.ignoreOwner === p && ball.ignoreTimer > 0) return;

      const distToBall = Math.hypot(ball.x - p.x, ball.y - p.y);
      const reachRadius = p.role === "gk" ? 21 : (p.slideTimer > 0 ? 26 : 16);
      const catchHeight = p.role === "gk" ? 28 : 16;

      if (distToBall < reachRadius && ball.z < catchHeight) {
        if (!ball.owner) {
          const ballSpeed = Math.hypot(ball.vx, ball.vy);

          if (p.role === "gk" && ballSpeed > 9.5) {
            const distFromGoalCenter = Math.abs(ball.y - PITCH.h / 2);
            const cornerBonus = distFromGoalCenter > 56 ? -0.26 : 0.14;
            const baseSave = p.team === "home" ? 0.62 : diff.awayGkSaveBase;
            const finalSaveChance = Math.max(0.18, Math.min(0.88, baseSave + cornerBonus));

            if (Math.random() < finalSaveChance) {
              const deflectDirX = p.team === "home" ? 1 : -1;
              const deflectDirY = (ball.y < PITCH.h / 2 ? -1 : 1) * (5.5 + Math.random() * 3.5);
              launchBallFrom(p, deflectDirX * 3.2, deflectDirY, 1.5, 28, 0);
            }
          } else {
            ball.owner = p;
            ball.lastTouchTeam = p.team;
            ball.vx = 0;
            ball.vy = 0;
            ball.spin = 0;
            syncActionButtonsMode();
          }
        } else if (ball.owner.team !== p.team && ball.owner.role !== "gk") {
          const victim = ball.owner;
          const stealProb = p.slideTimer > 0 ? 0.44 : (p.team === "away" ? diff.aiStealChance : (isPressingActive ? 0.14 : 0.045));
          if (Math.random() < stealProb) {
            // Carrinho imprudente por trás tem chance de marcar Falta / Pênalti + Cartão Amarelo!
            if (p.slideTimer > 0 && Math.random() < 0.24) {
              p.slideTimer = 0;
              p.yellowCards++;
              const inHomeBox = victim.x < PITCH.pad + 175 && Math.abs(victim.y - PITCH.h / 2) < 180;
              const inAwayBox = victim.x > PITCH.w - PITCH.pad - 175 && Math.abs(victim.y - PITCH.h / 2) < 180;
              const isPenalty = (p.team === "home" && inHomeBox) || (p.team === "away" && inAwayBox);
              const cardText = p.yellowCards >= 2 ? "CARTÃO VERMELHO!" : "CARTÃO AMARELO!";
              if (isPenalty) {
                showEventBanner(`PÊNALTI! ${cardText}`, 1200, () => beginSetPiece("penalty", victim.team, victim.x, victim.y));
              } else {
                showEventBanner(`FALTA! ${cardText}`, 1100, () => beginSetPiece("freekick", victim.team, victim.x, victim.y));
              }
              return;
            }

            ball.owner = p;
            ball.lastTouchTeam = p.team;
            ball.spin = 0;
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
      if (Math.abs(ball.spin) > 0.0001) {
        const perpX = -ball.vy;
        const perpY = ball.vx;
        ball.vx += perpX * ball.spin * 0.16;
        ball.vy += perpY * ball.spin * 0.16;
        ball.spin *= 0.985;
      }

      ball.x += ball.vx;
      ball.y += ball.vy;
      ball.z = Math.max(0, ball.z + ball.vz);

      if (ball.z > 0) {
        ball.vz -= 0.21;
      } else {
        ball.vz = 0;
        ball.vx *= 0.955;
        ball.vy *= 0.955;
      }

      handleBallOutOfBounds();
    }
  }

  // ================= DESENHO DO CAMPO, RADAR DLS & BONECOS ARTICULADOS =================
  function drawPitch() {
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

    // Marcas do pênalti
    ctx.beginPath();
    ctx.arc(PITCH.pad + 115, PITCH.h / 2, 3.5, 0, Math.PI * 2);
    ctx.arc(PITCH.w - PITCH.pad - 115, PITCH.h / 2, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();

    const corners = [
      [PITCH.pad, PITCH.pad],
      [PITCH.w - PITCH.pad, PITCH.pad],
      [PITCH.pad, PITCH.h - PITCH.pad],
      [PITCH.w - PITCH.pad, PITCH.h - PITCH.pad]
    ];
    corners.forEach(([cx, cy]) => {
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx, cy - 12);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx, cy - 12);
      ctx.lineTo(cx + 7, cy - 9);
      ctx.lineTo(cx, cy - 6);
      ctx.fillStyle = "#facc15";
      ctx.fill();
    });

    ctx.fillStyle = "rgba(255, 255, 255, 0.2)";
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 3;
    ctx.fillRect(PITCH.pad - PITCH.goalDepth, PITCH.h / 2 - PITCH.goalH / 2, PITCH.goalDepth, PITCH.goalH);
    ctx.strokeRect(PITCH.pad - PITCH.goalDepth, PITCH.h / 2 - PITCH.goalH / 2, PITCH.goalDepth, PITCH.goalH);
    ctx.fillRect(PITCH.w - PITCH.pad, PITCH.h / 2 - PITCH.goalH / 2, PITCH.goalDepth, PITCH.goalH);
    ctx.strokeRect(PITCH.w - PITCH.pad, PITCH.h / 2 - PITCH.goalH / 2, PITCH.goalDepth, PITCH.goalH);
  }

  // Radar Tático Estilo DLS na parte inferior central da tela
  function drawTacticalRadar() {
    const rw = 128;
    const rh = 76;
    const rx = (camera.viewW - rw) / 2;
    const ry = camera.viewH - rh - 14;

    if (camera.viewW < 420) return; // Oculta em telas muito estreitas para não sobrepor o analógico

    ctx.save();
    ctx.fillStyle = "rgba(8, 18, 12, 0.68)";
    ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(rx, ry, rw, rh, 6);
    ctx.fill();
    ctx.stroke();

    // Linha de meio-campo do radar
    ctx.beginPath();
    ctx.moveTo(rx + rw / 2, ry);
    ctx.lineTo(rx + rw / 2, ry + rh);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.2)";
    ctx.stroke();

    players.forEach(p => {
      const px = rx + ((p.x - PITCH.pad) / (PITCH.w - PITCH.pad * 2)) * rw;
      const py = ry + ((p.y - PITCH.pad) / (PITCH.h - PITCH.pad * 2)) * rh;
      ctx.beginPath();
      ctx.arc(px, py, p.id === state.controlledIdx ? 3.2 : 2.3, 0, Math.PI * 2);
      ctx.fillStyle = p.team === "home" ? matchConfig.homeTeam.fill : matchConfig.awayTeam.fill;
      ctx.fill();
    });

    const bx = rx + ((ball.x - PITCH.pad) / (PITCH.w - PITCH.pad * 2)) * rw;
    const by = ry + ((ball.y - PITCH.pad) / (PITCH.h - PITCH.pad * 2)) * rh;
    ctx.beginPath();
    ctx.arc(bx, by, 2.6, 0, Math.PI * 2);
    ctx.fillStyle = "#facc15";
    ctx.fill();
    ctx.restore();
  }

  function drawArticulatedAthlete(p, isControlled, teamStyle) {
    const jerseyColor = p.role === "gk" ? teamStyle.gk : teamStyle.fill;
    const shortsColor = p.role === "gk" ? "#111827" : teamStyle.shorts;
    const numberColor = p.role === "gk" ? "#ffffff" : teamStyle.text;
    const isMoving = Math.hypot(p.vx, p.vy) > 0.2;
    const swing = isMoving ? Math.sin(p.stridePhase) : 0;
    const kickOffset = p.kickAnim > 0 ? Math.sin((p.kickAnim / 14) * Math.PI) * 7 : 0;

    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 8, 12, 5.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0, 0, 0, 0.34)";
    ctx.fill();

    if (isControlled) {
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 8, 18, 8.5, 0, 0, Math.PI * 2);
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 2.6;
      ctx.stroke();
    }

    if (p.slideTimer > 0 || (p.role === "gk" && p.diveTimer > 0)) {
      ctx.save();
      ctx.translate(p.x, p.y + 2);
      ctx.rotate(Math.atan2(p.dirY, p.dirX));

      ctx.beginPath();
      ctx.moveTo(-28, 3);
      ctx.lineTo(0, 3);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.42)";
      ctx.lineWidth = 5;
      ctx.stroke();

      ctx.fillStyle = shortsColor;
      ctx.fillRect(-10, -4, 9, 8);
      ctx.fillStyle = jerseyColor;
      ctx.fillRect(-2, -5, 13, 10);
      ctx.beginPath();
      ctx.arc(14, 0, 5.2, 0, Math.PI * 2);
      ctx.fillStyle = p.skin;
      ctx.fill();
      ctx.restore();
      return;
    }

    const bobY = isMoving ? Math.abs(Math.cos(p.stridePhase)) * 1.8 : 0;
    const baseY = p.y - bobY;

    const leftFootY = baseY + 5 + swing * 3.5;
    const rightFootY = baseY + 5 - swing * 3.5 - kickOffset * 0.4;
    const leftFootX = p.x - 3.6 + p.dirX * (swing * 3.2);
    const rightFootX = p.x + 3.6 + p.dirX * (-swing * 3.2 + kickOffset);

    ctx.lineWidth = 3.2;
    ctx.lineCap = "round";
    ctx.strokeStyle = p.skin;

    ctx.beginPath();
    ctx.moveTo(p.x - 3.2, baseY - 2);
    ctx.lineTo(leftFootX, leftFootY);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(p.x + 3.2, baseY - 2);
    ctx.lineTo(rightFootX, rightFootY);
    ctx.stroke();

    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.arc(leftFootX, leftFootY + 1, 2.3, 0, Math.PI * 2);
    ctx.arc(rightFootX, rightFootY + 1, 2.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = shortsColor;
    ctx.beginPath();
    ctx.roundRect(p.x - 6.5, baseY - 6, 13, 6.5, 2);
    ctx.fill();

    ctx.strokeStyle = p.skin;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(p.x - 7.5, baseY - 15);
    ctx.lineTo(p.x - 9.5, baseY - 8 - swing * 2.5);
    ctx.moveTo(p.x + 7.5, baseY - 15);
    ctx.lineTo(p.x + 9.5, baseY - 8 + swing * 2.5);
    ctx.stroke();

    ctx.fillStyle = jerseyColor;
    ctx.strokeStyle = teamStyle.stroke;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(p.x - 7.8, baseY - 17.5, 15.6, 12.5, 3.5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = numberColor;
    ctx.font = "bold 8.5px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(p.number, p.x, baseY - 11.2);

    const headY = baseY - 22.8;
    ctx.beginPath();
    ctx.arc(p.x, headY, 5.4, 0, Math.PI * 2);
    ctx.fillStyle = p.skin;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(p.x, headY - 1.2, 5.3, Math.PI, Math.PI * 2);
    ctx.fillStyle = p.hair;
    ctx.fill();

    if (isControlled && chargeState.active) {
      const barW = 34;
      const barH = 5;
      const bx = p.x - barW / 2;
      const by = headY - 13;

      ctx.fillStyle = "rgba(0, 0, 0, 0.72)";
      ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);

      const fillCol = chargeState.power > 0.78 ? "#ef4444" : (chargeState.power > 0.42 ? "#facc15" : "#22c55e");
      ctx.fillStyle = fillCol;
      ctx.fillRect(bx, by, barW * chargeState.power, barH);
    }
  }

  function drawPlayersAndBall() {
    const controlled = players[state.controlledIdx];
    if (controlled && (ball.owner === controlled || (state.setPiece && state.setPiece.team === "home"))) {
      const isThrough = chargeState.active && chargeState.type === "pass" && chargeState.power > 0.42;
      const target = findBestPassTarget(controlled, getInputVector(), isThrough ? 620 : 340, false, isThrough);
      if (target) {
        ctx.beginPath();
        ctx.ellipse(target.x, target.y + 8, 18, 8.5, 0, 0, Math.PI * 2);
        ctx.strokeStyle = isThrough ? "rgba(250, 204, 21, 0.85)" : "rgba(56, 189, 248, 0.85)";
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
      drawArticulatedAthlete(p, isControlled, teamStyle);
    });

    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 4, ball.radius, ball.radius * 0.55, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0, 0, 0, 0.36)";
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
      drawTacticalRadar();
    }
    requestAnimationFrame(loop);
  }

  showOnlyScreen("menu");
  loop();
});
