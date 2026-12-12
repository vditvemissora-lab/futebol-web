const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// Dimensões lógicas do campo (proporção 16:10)
const PITCH = {
  w: 1000,
  h: 620,
  pad: 44,
  goalH: 136,
  goalDepth: 28
};

canvas.width = PITCH.w;
canvas.height = PITCH.h;

// Estado da partida
const state = {
  scoreHome: 0,
  scoreAway: 0,
  matchSeconds: 0,
  pausedGoal: false,
  controlledIdx: 1 // Índice do jogador controlado pelo usuário (time azul)
};

// Bola com física 2.5D (altura z para chutes altos)
const ball = {
  x: PITCH.w / 2,
  y: PITCH.h / 2,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  radius: 8,
  owner: null
};

// Entidades (Time Azul = 'home', Time Vermelho = 'away')
// Papéis: 'gk' (goleiro), 'def' (zagueiro), 'atk' (atacante)
const players = [
  // TIME AZUL (Esquerda -> Ataca para Direita)
  { id: 0, team: "home", role: "gk",  x: 68,  y: PITCH.h / 2, homeX: 68,  homeY: PITCH.h / 2, vx: 0, vy: 0, speed: 3.1, dirX: 1, dirY: 0, number: 1 },
  { id: 1, team: "home", role: "def", x: 290, y: PITCH.h / 2, homeX: 290, homeY: PITCH.h / 2, vx: 0, vy: 0, speed: 3.7, dirX: 1, dirY: 0, number: 4 },
  { id: 2, team: "home", role: "atk", x: 440, y: PITCH.h * 0.34, homeX: 520, homeY: PITCH.h * 0.3, vx: 0, vy: 0, speed: 3.9, dirX: 1, dirY: 0, number: 9 },
  { id: 3, team: "home", role: "atk", x: 440, y: PITCH.h * 0.66, homeX: 520, homeY: PITCH.h * 0.7, vx: 0, vy: 0, speed: 3.85, dirX: 1, dirY: 0, number: 10 },

  // TIME VERMELHO (Direita -> Ataca para Esquerda)
  { id: 4, team: "away", role: "gk",  x: PITCH.w - 68,  y: PITCH.h / 2, homeX: PITCH.w - 68,  homeY: PITCH.h / 2, vx: 0, vy: 0, speed: 3.0, dirX: -1, dirY: 0, number: 1 },
  { id: 5, team: "away", role: "def", x: PITCH.w - 290, y: PITCH.h / 2, homeX: PITCH.w - 290, homeY: PITCH.h / 2, vx: 0, vy: 0, speed: 3.4, dirX: -1, dirY: 0, number: 3 },
  { id: 6, team: "away", role: "atk", x: PITCH.w - 440, y: PITCH.h * 0.34, homeX: PITCH.w - 520, homeY: PITCH.h * 0.3, vx: 0, vy: 0, speed: 3.55, dirX: -1, dirY: 0, number: 7 },
  { id: 7, team: "away", role: "atk", x: PITCH.w - 440, y: PITCH.h * 0.66, homeX: PITCH.w - 520, homeY: PITCH.h * 0.7, vx: 0, vy: 0, speed: 3.5, dirX: -1, dirY: 0, number: 11 }
];

// ================= INPUT (TECLADO + JOYSTICK VIRTUAL) =================
const keys = {};
const joy = { x: 0, y: 0, active: false };

window.addEventListener("keydown", (e) => {
  keys[e.code] = true;
  if (e.code === "KeyS" || e.code === "KeyX") handlePassOrSwitch();
  if (e.code === "Space" || e.code === "KeyZ") handleShootOrTackle();
});

window.addEventListener("keyup", (e) => {
  keys[e.code] = false;
});

// Joystick touch
const joyZone = document.getElementById("joystickZone");
const joyStick = document.getElementById("joystickStick");
const maxJoyDist = 28;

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

document.getElementById("btnPass").addEventListener("pointerdown", handlePassOrSwitch);
document.getElementById("btnShoot").addEventListener("pointerdown", handleShootOrTackle);

function getInputVector() {
  let ix = joy.x;
  let iy = joy.y;
  if (keys["ArrowLeft"] || keys["KeyA"]) ix -= 1;
  if (keys["ArrowRight"] || keys["KeyD"]) ix += 1;
  if (keys["ArrowUp"] || keys["KeyW"]) iy -= 1;
  if (keys["ArrowDown"] || keys["KeyS"] && false) iy += 1; // S usado para passe; use ArrowDown ou K
  if (keys["ArrowDown"]) iy += 1;

  const len = Math.hypot(ix, iy);
  if (len > 1) {
    ix /= len;
    iy /= len;
  }
  return { x: ix, y: iy };
}

// ================= AÇÕES DO JOGADOR =================
function switchToClosestBlue() {
  let bestIdx = state.controlledIdx;
  let bestDist = Infinity;
  players.forEach((p, idx) => {
    if (p.team !== "home" || p.role === "gk") return;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = idx;
    }
  });
  state.controlledIdx = bestIdx;
}

function handlePassOrSwitch() {
  if (state.pausedGoal) return;
  const controlled = players[state.controlledIdx];

  // Se o jogador controlado está com a bola -> PASSE ASSISTIDO
  if (ball.owner === controlled) {
    let bestMate = null;
    let bestScore = -Infinity;

    players.forEach((mate) => {
      if (mate.team !== "home" || mate === controlled) return;
      const dx = mate.x - controlled.x;
      const dy = mate.y - controlled.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 30) return;

      // Prioriza companheiro na direção em que o jogador está olhando
      const dot = (dx / dist) * controlled.dirX + (dy / dist) * controlled.dirY;
      const score = dot * 200 - dist * 0.25;
      if (score > bestScore) {
        bestScore = score;
        bestMate = mate;
      }
    });

    ball.owner = null;
    if (bestMate) {
      // Toca um pouco à frente do companheiro
      const targetX = bestMate.x + bestMate.vx * 12;
      const targetY = bestMate.y + bestMate.vy * 12;
      const angle = Math.atan2(targetY - ball.y, targetX - ball.x);
      const power = Math.min(13.5, Math.max(7.5, Math.hypot(targetX - ball.x, targetY - ball.y) * 0.032));
      ball.vx = Math.cos(angle) * power;
      ball.vy = Math.sin(angle) * power;
      ball.vz = 1.2;
      state.controlledIdx = bestMate.id;
    } else {
      ball.vx = controlled.dirX * 10;
      ball.vy = controlled.dirY * 10;
    }
  } else {
    // Sem a bola -> troca para o defensor mais próximo da bola
    switchToClosestBlue();
  }
}

function handleShootOrTackle() {
  if (state.pausedGoal) return;
  const controlled = players[state.controlledIdx];

  if (ball.owner === controlled) {
    // CHUTE AO GOL ADVERSÁRIO (Direita)
    const goalX = PITCH.w - PITCH.pad;
    const aimY = (PITCH.h / 2) + controlled.dirY * (PITCH.goalH * 0.42);
    const angle = Math.atan2(aimY - ball.y, goalX - ball.x);
    ball.owner = null;
    ball.vx = Math.cos(angle) * 16.5;
    ball.vy = Math.sin(angle) * 16.5;
    ball.vz = 3.4;
  } else {
    // BOTE / ARRANCADA NA BOLA
    const angle = Math.atan2(ball.y - controlled.y, ball.x - controlled.x);
    controlled.x += Math.cos(angle) * 24;
    controlled.y += Math.sin(angle) * 24;
  }
}

// ================= RESET APÓS GOL =================
function resetPositions(kickoffTeam = "home") {
  ball.x = PITCH.w / 2;
  ball.y = PITCH.h / 2;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.owner = null;

  players.forEach(p => {
    p.x = p.homeX;
    p.y = p.homeY;
    p.vx = 0;
    p.vy = 0;
  });

  if (kickoffTeam === "home") {
    players[2].x = PITCH.w / 2 - 14;
    players[2].y = PITCH.h / 2;
    state.controlledIdx = 2;
  } else {
    players[6].x = PITCH.w / 2 + 14;
    players[6].y = PITCH.h / 2;
  }
}

function triggerGoal(scoringTeam) {
  if (state.pausedGoal) return;
  state.pausedGoal = true;

  if (scoringTeam === "home") {
    state.scoreHome++;
    document.getElementById("scoreHome").textContent = state.scoreHome;
  } else {
    state.scoreAway++;
    document.getElementById("scoreAway").textContent = state.scoreAway;
  }

  const banner = document.getElementById("goalBanner");
  banner.classList.add("show");

  setTimeout(() => {
    banner.classList.remove("show");
    state.pausedGoal = false;
    resetPositions(scoringTeam === "home" ? "away" : "home");
  }, 1800);
}

// ================= ATUALIZAÇÃO DA LÓGICA (60 FPS) =================
function update() {
  if (state.pausedGoal) return;

  // Relógio da partida
  state.matchSeconds += 1 / 60;
  const mins = Math.floor(state.matchSeconds / 60).toString().padStart(2, "0");
  const secs = Math.floor(state.matchSeconds % 60).toString().padStart(2, "0");
  document.getElementById("matchClock").textContent = `${mins}:${secs}`;

  // Se o time azul pegou a bola, passa o cursor automaticamente para quem está com ela
  if (ball.owner && ball.owner.team === "home" && ball.owner.role !== "gk") {
    state.controlledIdx = ball.owner.id;
  }

  const input = getInputVector();

  players.forEach((p, idx) => {
    let moveX = 0;
    let moveY = 0;

    if (p.team === "home" && idx === state.controlledIdx) {
      // Jogador controlado pelo usuário
      moveX = input.x;
      moveY = input.y;
    } else if (p.role === "gk") {
      // Goleiro acompanha a bola na linha do gol
      const targetY = Math.max(PITCH.h / 2 - PITCH.goalH / 2 + 14, Math.min(PITCH.h / 2 + PITCH.goalH / 2 - 14, ball.y));
      const dy = targetY - p.y;
      if (Math.abs(dy) > 3) moveY = Math.sign(dy) * 0.85;

      // Goleiro repõe a bola rápido se pegar
      if (ball.owner === p) {
        ball.owner = null;
        ball.vx = (p.team === "home" ? 1 : -1) * 11;
        ball.vy = (Math.random() - 0.5) * 5;
        ball.vz = 2.5;
      }
    } else {
      // IA dos companheiros e adversários
      const isBlue = p.team === "home";
      const attackDir = isBlue ? 1 : -1;

      if (ball.owner === p) {
        // IA conduzindo a bola em direção ao gol
        const targetGoalX = isBlue ? PITCH.w - PITCH.pad : PITCH.pad;
        const targetGoalY = PITCH.h / 2 + Math.sin(state.matchSeconds * 2 + p.id) * 45;
        const ang = Math.atan2(targetGoalY - p.y, targetGoalX - p.x);
        moveX = Math.cos(ang);
        moveY = Math.sin(ang);

        // Se chegou perto da área adversária, chuta!
        if (Math.abs(targetGoalX - p.x) < 230 && Math.random() < 0.045) {
          ball.owner = null;
          const shotAng = Math.atan2((PITCH.h / 2 + (Math.random() - 0.5) * 90) - p.y, targetGoalX - p.x);
          ball.vx = Math.cos(shotAng) * 14.5;
          ball.vy = Math.sin(shotAng) * 14.5;
          ball.vz = 2.6;
        }
      } else {
        // Verifica se é o jogador mais próximo da bola no próprio time para dar combate
        let closestInTeam = true;
        const myDist = Math.hypot(ball.x - p.x, ball.y - p.y);
        players.forEach(other => {
          if (other.team === p.team && other.role !== "gk" && other !== p) {
            if (Math.hypot(ball.x - other.x, ball.y - other.y) < myDist) closestInTeam = false;
          }
        });

        const teamHasBall = ball.owner && ball.owner.team === p.team;

        if (!teamHasBall && closestInTeam) {
          // Vai pressionar a bola
          const ang = Math.atan2(ball.y - p.y, ball.x - p.x);
          moveX = Math.cos(ang) * 0.92;
          moveY = Math.sin(ang) * 0.92;
        } else {
          // Posicionamento tático (acompanha o bloco da bola)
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

    p.vx = moveX * p.speed;
    p.vy = moveY * p.speed;
    p.x += p.vx;
    p.y += p.vy;

    if (Math.hypot(moveX, moveY) > 0.1) {
      const len = Math.hypot(moveX, moveY);
      p.dirX = moveX / len;
      p.dirY = moveY / len;
    }

    // Limites do campo para jogadores
    p.x = Math.max(PITCH.pad, Math.min(PITCH.w - PITCH.pad, p.x));
    p.y = Math.max(PITCH.pad, Math.min(PITCH.h - PITCH.pad, p.y));

    // Domínio / Roubo de bola
    const distToBall = Math.hypot(ball.x - p.x, ball.y - p.y);
    if (distToBall < 18 && ball.z < 12) {
      if (!ball.owner) {
        ball.owner = p;
        ball.vx = 0;
        ball.vy = 0;
      } else if (ball.owner.team !== p.team && Math.random() < 0.08) {
        // Disputa de bola
        ball.owner = p;
      }
    }
  });

  // Física da Bola
  if (ball.owner) {
    ball.x = ball.owner.x + ball.owner.dirX * 13;
    ball.y = ball.owner.y + ball.owner.dirY * 13;
    ball.z = 0;
  } else {
    ball.x += ball.vx;
    ball.y += ball.vy;
    ball.z = Math.max(0, ball.z + ball.vz);

    // Gravidade e atrito na grama
    if (ball.z > 0) {
      ball.vz -= 0.28;
    } else {
      ball.vz = 0;
      ball.vx *= 0.968;
      ball.vy *= 0.968;
    }

    // Verificação de GOL
    const inGoalY = ball.y > (PITCH.h / 2 - PITCH.goalH / 2) && ball.y < (PITCH.h / 2 + PITCH.goalH / 2);
    if (ball.x < PITCH.pad && inGoalY) {
      triggerGoal("away");
      return;
    }
    if (ball.x > PITCH.w - PITCH.pad && inGoalY) {
      triggerGoal("home");
      return;
    }

    // Rebote nas linhas laterais e de fundo (mantém o jogo dinâmico no protótipo)
    if (ball.x < PITCH.pad) {
      ball.x = PITCH.pad;
      ball.vx *= -0.7;
    }
    if (ball.x > PITCH.w - PITCH.pad) {
      ball.x = PITCH.w - PITCH.pad;
      ball.vx *= -0.7;
    }
    if (ball.y < PITCH.pad) {
      ball.y = PITCH.pad;
      ball.vy *= -0.7;
    }
    if (ball.y > PITCH.h - PITCH.pad) {
      ball.y = PITCH.h - PITCH.pad;
      ball.vy *= -0.7;
    }
  }
}

// ================= DESENHO DO CAMPO E JOGADORES =================
function drawPitch() {
  // Faixas do gramado
  const stripeW = (PITCH.w - PITCH.pad * 2) / 10;
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 === 0 ? "#1f753c" : "#1b6935";
    ctx.fillRect(PITCH.pad + i * stripeW, PITCH.pad, stripeW, PITCH.h - PITCH.pad * 2);
  }

  ctx.strokeStyle = "rgba(255, 255, 255, 0.78)";
  ctx.lineWidth = 2.5;

  // Linhas externas
  ctx.strokeRect(PITCH.pad, PITCH.pad, PITCH.w - PITCH.pad * 2, PITCH.h - PITCH.pad * 2);

  // Linha do meio-campo e círculo central
  ctx.beginPath();
  ctx.moveTo(PITCH.w / 2, PITCH.pad);
  ctx.lineTo(PITCH.w / 2, PITCH.h - PITCH.pad);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(PITCH.w / 2, PITCH.h / 2, 74, 0, Math.PI * 2);
  ctx.stroke();

  // Grandes áreas
  const areaW = 135;
  const areaH = 290;
  ctx.strokeRect(PITCH.pad, PITCH.h / 2 - areaH / 2, areaW, areaH);
  ctx.strokeRect(PITCH.w - PITCH.pad - areaW, PITCH.h / 2 - areaH / 2, areaW, areaH);

  // Balizas (Traves)
  ctx.fillStyle = "rgba(255, 255, 255, 0.18)";
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 3;
  // Gol Esquerdo
  ctx.fillRect(PITCH.pad - PITCH.goalDepth, PITCH.h / 2 - PITCH.goalH / 2, PITCH.goalDepth, PITCH.goalH);
  ctx.strokeRect(PITCH.pad - PITCH.goalDepth, PITCH.h / 2 - PITCH.goalH / 2, PITCH.goalDepth, PITCH.goalH);
  // Gol Direito
  ctx.fillRect(PITCH.w - PITCH.pad, PITCH.h / 2 - PITCH.goalH / 2, PITCH.goalDepth, PITCH.goalH);
  ctx.strokeRect(PITCH.w - PITCH.pad, PITCH.h / 2 - PITCH.goalH / 2, PITCH.goalDepth, PITCH.goalH);
}

function drawPlayersAndBall() {
  // Ordena por Y para efeito 2.5D de profundidade
  const renderList = [...players].sort((a, b) => a.y - b.y);

  renderList.forEach(p => {
    const isControlled = p.id === state.controlledIdx;

    // Cursor amarelo no jogador selecionado
    if (isControlled) {
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 8, 18, 9, 0, 0, Math.PI * 2);
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Sombra no gramado
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 8, 12, 6, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0, 0, 0, 0.32)";
    ctx.fill();

    // Corpo do jogador
    ctx.beginPath();
    ctx.arc(p.x, p.y - 2, 13, 0, Math.PI * 2);
    ctx.fillStyle = p.role === "gk"
      ? (p.team === "home" ? "#059669" : "#d97706")
      : (p.team === "home" ? "#2563eb" : "#dc2626");
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();

    // Número da camisa
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 11px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(p.number, p.x, p.y - 2);
  });

  // Sombra da bola
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 5, ball.radius, ball.radius * 0.55, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
  ctx.fill();

  // Bola (sobe visualmente conforme ball.z)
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

resetPositions("home");
loop();
