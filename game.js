document.addEventListener("DOMContentLoaded", () => {
  const appShell = document.getElementById("appShell");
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

  // ================= MODOS DE CÂMERA & MODO TELA CHEIA / MINIMIZADO =================
  const CAMERA_MODES = [
    { id: "tv",       label: "TV",       zoomMult: 1.0,  rotateVertical: false },
    { id: "pro",      label: "PRO",      zoomMult: 1.32, rotateVertical: false },
    { id: "tactical", label: "TÁTICA",   zoomMult: 0.78, rotateVertical: false },
    { id: "vertical", label: "GOL-GOL",  zoomMult: 1.05, rotateVertical: true }
  ];
  let cameraModeIdx = 0;

  const camera = {
    x: PITCH.w / 2,
    y: PITCH.h / 2,
    zoom: 1,
    viewW: window.innerWidth,
    viewH: window.innerHeight
  };

  function resizeViewport() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = appShell.getBoundingClientRect();
    camera.viewW = Math.max(300, rect.width);
    camera.viewH = Math.max(240, rect.height);
    canvas.width = Math.round(camera.viewW * dpr);
    canvas.height = Math.round(camera.viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  window.addEventListener("resize", resizeViewport);
  window.addEventListener("orientationchange", () => setTimeout(resizeViewport, 120));
  resizeViewport();

  // Alternar entre Tela Cheia Total e Janela Minimizada
  let isWindowedMode = false;
  function toggleWindowMode() {
    isWindowedMode = !isWindowedMode;
    document.body.classList.toggle("mode-windowed", isWindowedMode);
    document.body.classList.toggle("mode-fullscreen", !isWindowedMode);

    const menuWinBtn = document.getElementById("btnToggleWindowMenu");
    const gameWinBtn = document.getElementById("btnToggleWindowGame");
    if (menuWinBtn) menuWinBtn.textContent = isWindowedMode ? "⛶ Preencher Tela" : "🗗 Minimizar";
    if (gameWinBtn) gameWinBtn.textContent = isWindowedMode ? "⛶" : "🗗";

    setTimeout(resizeViewport, 40);
    setTimeout(resizeViewport, 220);
  }

  document.getElementById("btnToggleWindowMenu").addEventListener("click", toggleWindowMode);
  document.getElementById("btnToggleWindowGame").addEventListener("click", toggleWindowMode);

  // Alternar Câmera
  function cycleCameraMode() {
    cameraModeIdx = (cameraModeIdx + 1) % CAMERA_MODES.length;
    const mode = CAMERA_MODES[cameraModeIdx];
    document.getElementById("camLabel").textContent = mode.label;
  }

  document.getElementById("btnSwitchCamera").addEventListener("click", cycleCameraMode);

  // ================= ESTADO DO CLUBE (CARREIRA DLS) =================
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
    ...JSON.parse(localStorage.getItem("dls_web_club_v11") || "{}")
  };

  function saveClubData() {
    localStorage.setItem("dls_web_club_v11", JSON.stringify(clubData));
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
        <button type="button" class="btn-buy-player" ${canAfford ? "" : "disabled"}>Contratar</button>
      `;
      card.querySelector("button").addEventListener("click", () => {
        if (clubData.coins < offer.price) return;
        clubData.coins -= offer.price;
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
    currentMarketOffers = [...TRANSFER_POOL].sort(() => Math.random() - 0.5).slice(0, 4);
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
    { id: "blue",   name: "AZUL",     fill: "#2563eb", shorts: "#ffffff", socks: "#1d4ed8", stroke: "#1e3a8a", text: "#ffffff", gk: "#059669" },
    { id: "white",  name: "BRANCO",   fill: "#f8fafc", shorts: "#1e293b", socks: "#f8fafc", stroke: "#334155", text: "#0f172a", gk: "#0284c7" },
    { id: "red",    name: "VERMELHO", fill: "#dc2626", shorts: "#ffffff", socks: "#991b1b", stroke: "#7f1d1d", text: "#ffffff", gk: "#d97706" },
    { id: "green",  name: "VERDE",    fill: "#16a34a", shorts: "#ffffff", socks: "#15803d", stroke: "#14532d", text: "#ffffff", gk: "#7c3aed" },
    { id: "black",  name: "PRETO",    fill: "#18181b", shorts: "#facc15", socks: "#18181b", stroke: "#000000", text: "#ffffff", gk: "#0d9488" },
    { id: "yellow", name: "AMARELO",  fill: "#eab308", shorts: "#1d4ed8", socks: "#eab308", stroke: "#854d0e", text: "#0f172a", gk: "#2563eb" },
    { id: "orange", name: "LARANJA",  fill: "#ea580c", shorts: "#18181b", socks: "#ea580c", stroke: "#7c2d12", text: "#ffffff", gk: "#4f46e5" },
    { id: "purple", name: "ROXO",     fill: "#7e22ce", shorts: "#ffffff", socks: "#581c87", stroke: "#4c1d95", text: "#ffffff", gk: "#059669" }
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
      aiTacklePower: 0.32,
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
      aiTacklePower: 0.48,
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
      aiTacklePower: 0.65,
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
      t3
