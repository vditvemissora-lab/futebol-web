document.addEventListener("DOMContentLoaded", () => {
  const appShell = document.getElementById("appShell");
  const threeMount = document.getElementById("threeMount");
  const radarCanvas = document.getElementById("radarCanvas");
  const radarCtx = radarCanvas ? radarCanvas.getContext("2d") : null;
  const toastEl = document.getElementById("toastBanner");

  function safeReadStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function safeWriteStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      // ignora em modo privado ou bloqueio de armazenamento
    }
  }

  let toastTimer = null;
  function notify(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 1800);
  }

  window.addEventListener("error", (ev) => {
    notify(`Aviso: ${ev.message || "Erro detectado"}`);
  });

  const FIELD = {
    halfL: 52.5,
    halfW: 34.0,
    goalW: 7.32,
    goalH: 2.44,
    goalDepth: 2.4,
    boxL: 16.5,
    boxW: 20.16
  };

  // ================= MOTOR 3D THREE.JS =================
  const hasThree = typeof window.THREE !== "undefined";
  const scene = hasThree ? new THREE.Scene() : null;
  if (scene) {
    scene.background = new THREE.Color(0x09131f);
    scene.fog = new THREE.FogExp2(0x09131f, 0.0038);
  }

  const camera3D = hasThree
    ? new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.5, 480)
    : null;

  const renderer = hasThree
    ? new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" })
    : null;

  if (renderer && threeMount) {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;
    threeMount.appendChild(renderer.domElement);
  }

  if (scene && hasThree) {
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x14532d, 0.74);
    scene.add(hemiLight);

    const mainSun = new THREE.DirectionalLight(0xffffff, 1.08);
    mainSun.position.set(28, 66, 36);
    mainSun.castShadow = true;
    mainSun.shadow.mapSize.width = 2048;
    mainSun.shadow.mapSize.height = 2048;
    mainSun.shadow.camera.near = 10;
    mainSun.shadow.camera.far = 175;
    const dCam = 62;
    mainSun.shadow.camera.left = -dCam;
    mainSun.shadow.camera.right = dCam;
    mainSun.shadow.camera.top = dCam;
    mainSun.shadow.camera.bottom = -dCam;
    mainSun.shadow.bias = -0.0005;
    scene.add(mainSun);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.35);
    rimLight.position.set(-40, 35, -35);
    scene.add(rimLight);
  }

  function createPitchTexture() {
    const c = document.createElement("canvas");
    c.width = 2048;
    c.height = 1326;
    const g = c.getContext("2d");

    const padX = 96;
    const padY = 64;
    const fw = c.width - padX * 2;
    const fh = c.height - padY * 2;

    g.fillStyle = "#14532b";
    g.fillRect(0, 0, c.width, c.height);

    const stripes = 16;
    const sw = fw / stripes;
    for (let i = 0; i < stripes; i++) {
      g.fillStyle = i % 2 === 0 ? "#1f7a3f" : "#186734";
      g.fillRect(padX + i * sw, padY, sw, fh);
    }

    g.strokeStyle = "rgba(255, 255, 255, 0.92)";
    g.lineWidth = 5;
    g.strokeRect(padX, padY, fw, fh);

    g.beginPath();
    g.moveTo(c.width / 2, padY);
    g.lineTo(c.width / 2, padY + fh);
    g.stroke();

    const mToPxX = fw / (FIELD.halfL * 2);
    const mToPxY = fh / (FIELD.halfW * 2);

    g.beginPath();
    g.arc(c.width / 2, c.height / 2, 9.15 * mToPxX, 0, Math.PI * 2);
    g.stroke();

    g.beginPath();
    g.arc(c.width / 2, c.height / 2, 6, 0, Math.PI * 2);
    g.fillStyle = "#ffffff";
    g.fill();

    const boxW = FIELD.boxL * mToPxX;
    const boxH = FIELD.boxW * 2 * mToPxY;
    g.strokeRect(padX, c.height / 2 - boxH / 2, boxW, boxH);
    g.strokeRect(padX + fw - boxW, c.height / 2 - boxH / 2, boxW, boxH);

    const sixW = 5.5 * mToPxX;
    const sixH = 18.32 * mToPxY;
    g.strokeRect(padX, c.height / 2 - sixH / 2, sixW, sixH);
    g.strokeRect(padX + fw - sixW, c.height / 2 - sixH / 2, sixW, sixH);

    g.beginPath();
    g.arc(padX + 11 * mToPxX, c.height / 2, 5, 0, Math.PI * 2);
    g.arc(padX + fw - 11 * mToPxX, c.height / 2, 5, 0, Math.PI * 2);
    g.fill();

    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 8;
    return tex;
  }

  let crowdMesh = null;
  let crowdBaseData = [];
  let crowdCelebrateTimer = 0;

  function build3DCrowd(homeHex, awayHex) {
    if (!scene || !hasThree) return;
    if (crowdMesh) {
      scene.remove(crowdMesh);
      crowdMesh = null;
    }
    crowdBaseData = [];

    const positions = [];
    const colors = [];
    const cHome = new THREE.Color(homeHex);
    const cAway = new THREE.Color(awayHex);
    const cWhite = new THREE.Color(0xf8fafc);
    const cGold = new THREE.Color(0xfacc15);

    [1, -1].forEach((zSide) => {
      for (let tier = 0; tier < 4; tier++) {
        const y = 2.3 + tier * 1.6;
        const z = zSide * (40.5 + tier * 2.8);
        for (let x = -54; x <= 54; x += 1.45) {
          if (Math.random() < 0.08) continue;
          positions.push({
            x: x + (Math.random() - 0.5) * 0.4,
            y,
            z: z + (Math.random() - 0.5) * 0.5,
            phase: Math.random() * Math.PI * 2
          });
          const r = Math.random();
          const col = x > 28 && zSide === 1 ? (r < 0.7 ? cAway : cWhite) : (r < 0.62 ? cHome : (r < 0.88 ? cWhite : cGold));
          colors.push(col);
        }
      }
    });

    [1, -1].forEach((xSide) => {
      for (let tier = 0; tier < 4; tier++) {
        const y = 2.3 + tier * 1.6;
        const x = xSide * (59.5 + tier * 2.8);
        for (let z = -35; z <= 35; z += 1.45) {
          if (Math.random() < 0.08) continue;
          positions.push({
            x: x + (Math.random() - 0.5) * 0.5,
            y,
            z: z + (Math.random() - 0.5) * 0.4,
            phase: Math.random() * Math.PI * 2
          });
          const r = Math.random();
          const col = xSide === 1 ? (r < 0.65 ? cAway : cWhite) : (r < 0.68 ? cHome : cWhite);
          colors.push(col);
        }
      }
    });

    crowdBaseData = positions;
    const fanGeo = new THREE.CylinderGeometry(0.22, 0.28, 1.15, 7);
    const fanMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    crowdMesh = new THREE.InstancedMesh(fanGeo, fanMat, positions.length);

    const dummy = new THREE.Object3D();
    positions.forEach((pos, idx) => {
      dummy.position.set(pos.x, pos.y, pos.z);
      dummy.updateMatrix();
      crowdMesh.setMatrixAt(idx, dummy.matrix);
      crowdMesh.setColorAt(idx, colors[idx]);
    });
    crowdMesh.instanceMatrix.needsUpdate = true;
    if (crowdMesh.instanceColor) crowdMesh.instanceColor.needsUpdate = true;
    scene.add(crowdMesh);
  }

  function updateCrowdAnimation(timeSec) {
    if (!crowdMesh || !hasThree) return;
    const dummy = new THREE.Object3D();
    const boost = crowdCelebrateTimer > 0 ? 0.55 : 0.14;
    const speed = crowdCelebrateTimer > 0 ? 14.0 : 4.2;
    if (crowdCelebrateTimer > 0) crowdCelebrateTimer--;

    for (let i = 0; i < crowdBaseData.length; i++) {
      const p = crowdBaseData[i];
      const jump = Math.max(0, Math.sin(timeSec * speed + p.phase)) * boost;
      dummy.position.set(p.x, p.y + jump, p.z);
      dummy.updateMatrix();
      crowdMesh.setMatrixAt(i, dummy.matrix);
    }
    crowdMesh.instanceMatrix.needsUpdate = true;
  }

  function build3DStadium() {
    if (!scene || !hasThree) return;

    const pitchGeo = new THREE.PlaneGeometry(116, 76);
    const pitchMat = new THREE.MeshStandardMaterial({
      map: createPitchTexture(),
      roughness: 0.85,
      metalness: 0.05
    });
    const pitchMesh = new THREE.Mesh(pitchGeo, pitchMat);
    pitchMesh.rotation.x = -Math.PI / 2;
    pitchMesh.receiveShadow = true;
    scene.add(pitchMesh);

    const postMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.4 });
    const netMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, wireframe: true, transparent: true, opacity: 0.38 });

    [-1, 1].forEach((side) => {
      const gx = side * FIELD.halfL;
      const goalGroup = new THREE.Group();

      const postGeo = new THREE.CylinderGeometry(0.08, 0.08, FIELD.goalH, 12);
      const leftPost = new THREE.Mesh(postGeo, postMat);
      leftPost.position.set(gx, FIELD.goalH / 2, -FIELD.goalW / 2);
      leftPost.castShadow = true;

      const rightPost = new THREE.Mesh(postGeo, postMat);
      rightPost.position.set(gx, FIELD.goalH / 2, FIELD.goalW / 2);
      rightPost.castShadow = true;

      const barGeo = new THREE.CylinderGeometry(0.08, 0.08, FIELD.goalW + 0.16, 12);
      const crossbar = new THREE.Mesh(barGeo, postMat);
      crossbar.rotation.x = Math.PI / 2;
      crossbar.position.set(gx, FIELD.goalH, 0);
      crossbar.castShadow = true;

      const netGeo = new THREE.BoxGeometry(FIELD.goalDepth, FIELD.goalH, FIELD.goalW, 6, 6, 12);
      const netMesh = new THREE.Mesh(netGeo, netMat);
      netMesh.position.set(gx + side * (FIELD.goalDepth / 2), FIELD.goalH / 2, 0);

      goalGroup.add(leftPost, rightPost, crossbar, netMesh);
      scene.add(goalGroup);
    });

    const adMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x1d4ed8, emissiveIntensity: 0.4 });
    const standMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 });

    [1, -1].forEach((zSide) => {
      const ad = new THREE.Mesh(new THREE.BoxGeometry(108, 1.0, 0.4), adMat);
      ad.position.set(0, 0.5, zSide * 37.5);
      scene.add(ad);

      for (let tier = 0; tier < 4; tier++) {
        const stand = new THREE.Mesh(new THREE.BoxGeometry(118, 1.8, 3.2), standMat);
        stand.position.set(0, 1.2 + tier * 1.6, zSide * (40.5 + tier * 2.8));
        scene.add(stand);
      }
    });

    [1, -1].forEach((xSide) => {
      const adEnd = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.0, 72), adMat);
      adEnd.position.set(xSide * 56.5, 0.5, 0);
      scene.add(adEnd);

      for (let tier = 0; tier < 4; tier++) {
        const standEnd = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.8, 78), standMat);
        standEnd.position.set(xSide * (59.5 + tier * 2.8), 1.2 + tier * 1.6, 0);
        scene.add(standEnd);
      }
    });
  }

  build3DStadium();

  function createBallTexture() {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 128;
    const g = c.getContext("2d");
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, 256, 128);
    g.fillStyle = "#111827";
    for (let x = 16; x < 256; x += 48) {
      for (let y = 16; y < 128; y += 48) {
        g.beginPath();
        g.arc(x, y, 10, 0, Math.PI * 2);
        g.fill();
      }
    }
    return new THREE.CanvasTexture(c);
  }

  const ballMesh = (scene && hasThree)
    ? new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 24, 24),
        new THREE.MeshStandardMaterial({ map: createBallTexture(), roughness: 0.35, metalness: 0.1 })
      )
    : null;

  if (ballMesh && scene) {
    ballMesh.castShadow = true;
    scene.add(ballMesh);
  }

  // ================= MODOS DE CÂMERA 3D & TELA CHEIA / MINIMIZADO =================
  const CAMERA_MODES = [
    { id: "tv", label: "TV 3D", offsetX: 0, offsetY: 26, offsetZ: 36, lookAhead: 3.5, vertical: false },
    { id: "pro", label: "PRO 3D", offsetX: 0, offsetY: 13, offsetZ: 21, lookAhead: 4.5, vertical: false },
    { id: "tactical", label: "TÁTICA", offsetX: 0, offsetY: 44, offsetZ: 46, lookAhead: 1.5, vertical: false },
    { id: "vertical", label: "GOL-GOL", offsetX: -21, offsetY: 13, offsetZ: 0, lookAhead: 7.5, vertical: true }
  ];
  let cameraModeIdx = 0;
  const camTargetPos = hasThree ? new THREE.Vector3(0, 26, 36) : { x: 0, y: 26, z: 36 };
  const camLookAtPos = hasThree ? new THREE.Vector3(0, 0, 0) : { x: 0, y: 0, z: 0 };

  function resizeViewport() {
    if (!appShell || !renderer || !camera3D) return;
    const rect = appShell.getBoundingClientRect();
    const w = Math.max(300, rect.width);
    const h = Math.max(240, rect.height);
    camera3D.aspect = w / h;
    camera3D.updateProjectionMatrix();
    renderer.setSize(w, h);
  }

  window.addEventListener("resize", resizeViewport);
  window.addEventListener("orientationchange", () => setTimeout(resizeViewport, 120));
  resizeViewport();

  let isWindowedMode = false;
  function toggleWindowMode() {
    isWindowedMode = !isWindowedMode;
    document.body.classList.toggle("mode-windowed", isWindowedMode);
    document.body.classList.toggle("mode-fullscreen", !isWindowedMode);

    const titleWinBtn = document.getElementById("btnToggleWindowTitle");
    const menuWinBtn = document.getElementById("btnToggleWindowMenu");
    const gameWinBtn = document.getElementById("btnToggleWindowGame");
    if (titleWinBtn) titleWinBtn.textContent = isWindowedMode ? "⛶ Preencher Tela" : "🗗 Minimizar";
    if (menuWinBtn) menuWinBtn.textContent = isWindowedMode ? "⛶" : "🗗";
    if (gameWinBtn) gameWinBtn.textContent = isWindowedMode ? "⛶" : "🗗";

    setTimeout(resizeViewport, 40);
    setTimeout(resizeViewport, 230);
    notify(isWindowedMode ? "Modo janela ativado" : "Modo tela cheia ativado");
  }

  document.getElementById("btnToggleWindowTitle")?.addEventListener("click", toggleWindowMode);
  document.getElementById("btnToggleWindowMenu")?.addEventListener("click", toggleWindowMode);
  document.getElementById("btnToggleWindowGame")?.addEventListener("click", toggleWindowMode);

  function cycleCameraMode() {
    cameraModeIdx = (cameraModeIdx + 1) % CAMERA_MODES.length;
    const lbl = CAMERA_MODES[cameraModeIdx].label;
    const c1 = document.getElementById("camLabel");
    const c2 = document.getElementById("camLabelTrain");
    if (c1) c1.textContent = lbl;
    if (c2) c2.textContent = lbl;
    notify(`Câmera: ${lbl}`);
  }

  document.getElementById("btnSwitchCamera")?.addEventListener("click", cycleCameraMode);
  document.getElementById("btnSwitchCameraTrain")?.addEventListener("click", cycleCameraMode);

  const SKIN_HEX = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac];
  const HAIR_HEX = [0x18181b, 0x3f2a1d, 0x78350f, 0xd97706, 0x27272a];

  function createArticulatedPlayer3D(p, teamStyle) {
    if (!scene || !hasThree) return null;
    const root = new THREE.Group();

    const jerseyHex = p.role === "gk" ? teamStyle.gkHex : teamStyle.fillHex;
    const shortsHex = p.role === "gk" ? 0x111827 : teamStyle.shortsHex;
    const socksHex = p.role === "gk" ? 0x064e3b : teamStyle.socksHex;

    const skinMat = new THREE.MeshStandardMaterial({ color: p.skinHex, roughness: 0.65 });
    const hairMat = new THREE.MeshStandardMaterial({ color: p.hairHex, roughness: 0.85 });
    const jerseyMat = new THREE.MeshStandardMaterial({ color: jerseyHex, roughness: 0.55 });
    const shortsMat = new THREE.MeshStandardMaterial({ color: shortsHex, roughness: 0.6 });
    const socksMat = new THREE.MeshStandardMaterial({ color: socksHex, roughness: 0.6 });
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.2 });

    const ringGeo = new THREE.RingGeometry(0.55, 0.72, 28);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
    const selectRing = new THREE.Mesh(ringGeo, ringMat);
    selectRing.rotation.x = -Math.PI / 2;
    selectRing.position.y = 0.03;
    selectRing.visible = false;
    root.add(selectRing);

    const hipPivot = new THREE.Group();
    hipPivot.position.y = 0.95;
    root.add(hipPivot);

    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.26), shortsMat);
    pelvis.castShadow = true;
    hipPivot.add(pelvis);

    const torsoPivot = new THREE.Group();
    torsoPivot.position.y = 0.11;
    hipPivot.add(torsoPivot);

    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.19, 0.52, 12), jerseyMat);
    chest.scale.set(1.0, 1.0, 0.65);
    chest.position.y = 0.26;
    chest.castShadow = true;
    torsoPivot.add(chest);

    const headGroup = new THREE.Group();
    headGroup.position.y = 0.58;
    torsoPivot.add(headGroup);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 16), skinMat);
    head.position.y = 0.14;
    head.castShadow = true;
    headGroup.add(head);

    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.152, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
    hair.position.set(0, 0.15, -0.01);
    headGroup.add(hair);

    function buildArm(side) {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.27, 0.46, 0);
      const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.046, 0.28, 10), skinMat);
      upperArm.position.y = -0.14;
      upperArm.castShadow = true;
      shoulder.add(upperArm);
      torsoPivot.add(shoulder);
      return { shoulder };
    }

    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);

    function buildLeg(side) {
      const legHip = new THREE.Group();
      legHip.position.set(side * 0.12, -0.05, 0);

      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.068, 0.34, 10), skinMat);
      thigh.position.y = -0.17;
      thigh.castShadow = true;
      legHip.add(thigh);

      const knee = new THREE.Group();
      knee.position.y = -0.34;
      legHip.add(knee);

      const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.048, 0.42, 10), socksMat);
      sock.position.y = -0.21;
      sock.castShadow = true;
      knee.add(sock);

      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.24), bootMat);
      boot.position.set(0, -0.43, 0.05);
      boot.castShadow = true;
      knee.add(boot);

      hipPivot.add(legHip);
      return { legHip, knee };
    }

    const leftLeg = buildLeg(-1);
    const rightLeg = buildLeg(1);

    scene.add(root);
    return { root, selectRing, hipPivot, torsoPivot, leftArm, rightArm, leftLeg, rightLeg };
  }

  let playerMeshes = [];

  function rebuild3DPlayers() {
    if (!scene || !hasThree) return;
    playerMeshes.forEach((rig) => {
      if (rig && rig.root) scene.remove(rig.root);
    });
    playerMeshes = players.map((p) => {
      const teamStyle = p.team === "home" ? matchConfig.homeTeam : matchConfig.awayTeam;
      return createArticulatedPlayer3D(p, teamStyle);
    });
  }

  // ================= ESTADO DO CLUBE =================
  const DEFAULT_CLUB = {
    name: "MEU CLUBE FC",
    code: "MFC",
    crestShape: "classic",
    coins: 500,
    centers: { stadium: 1, training: 1, medical: 1, commercial: 1 },
    squad: [
      { slot: 0, pos: "GOL", role: "gk", name: "R. Silva", ovr: 72, xp: 0, stamina: 100, number: 1 },
      { slot: 1, pos: "LE", role: "def", name: "L. Martins", ovr: 73, xp: 0, stamina: 100, number: 6 },
      { slot: 2, pos: "ZAG", role: "def", name: "G. Rocha", ovr: 74, xp: 0, stamina: 100, number: 4 },
      { slot: 3, pos: "ZAG", role: "def", name: "M. Costa", ovr: 73, xp: 0, stamina: 100, number: 3 },
      { slot: 4, pos: "LD", role: "def", name: "A. Dias", ovr: 72, xp: 0, stamina: 100, number: 2 },
      { slot: 5, pos: "MEI", role: "mid", name: "T. Alves", ovr: 75, xp: 0, stamina: 100, number: 8 },
      { slot: 6, pos: "VOL", role: "mid", name: "B. Mendes", ovr: 74, xp: 0, stamina: 100, number: 5 },
      { slot: 7, pos: "MEI", role: "mid", name: "D. Pereira", ovr: 76, xp: 0, stamina: 100, number: 10 },
      { slot: 8, pos: "PE", role: "atk", name: "K. Santos", ovr: 75, xp: 0, stamina: 100, number: 11 },
      { slot: 9, pos: "CA", role: "atk", name: "V. Moura", ovr: 77, xp: 0, stamina: 100, number: 9 },
      { slot: 10, pos: "PD", role: "atk", name: "J. Ribeiro", ovr: 74, xp: 0, stamina: 100, number: 7 }
    ]
  };

  const savedClub = safeReadStorage("dls_web_club_v14", {});
  const clubData = {
    ...DEFAULT_CLUB,
    ...savedClub,
    centers: { ...DEFAULT_CLUB.centers, ...(savedClub.centers || {}) },
    squad: Array.isArray(savedClub.squad) && savedClub.squad.length >= 11
      ? savedClub.squad
      : DEFAULT_CLUB.squad.map((s) => ({ ...s }))
  };

  function saveClubData() {
    safeWriteStorage("dls_web_club_v14", clubData);
  }

  const TEAM_COLORS = [
    { id: "blue", name: "AZUL", shorts: "#ffffff", fill: "#2563eb", fillHex: 0x2563eb, shortsHex: 0xffffff, socksHex: 0x1d4ed8, gkHex: 0x059669 },
    { id: "white", name: "BRANCO", shorts: "#1e293b", fill: "#f8fafc", fillHex: 0xf8fafc, shortsHex: 0x1e293b, socksHex: 0xf8fafc, gkHex: 0x0284c7 },
    { id: "red", name: "VERMELHO", shorts: "#ffffff", fill: "#dc2626", fillHex: 0xdc2626, shortsHex: 0xffffff, socksHex: 0x991b1b, gkHex: 0xd97706 },
    { id: "green", name: "VERDE", shorts: "#ffffff", fill: "#16a34a", fillHex: 0x16a34a, shortsHex: 0xffffff, socksHex: 0x15803d, gkHex: 0x7c3aed },
    { id: "black", name: "PRETO", shorts: "#facc15", fill: "#18181b", fillHex: 0x18181b, shortsHex: 0xfacc15, socksHex: 0x18181b, gkHex: 0x0d9488 },
    { id: "yellow", name: "AMARELO", shorts: "#1d4ed8", fill: "#eab308", fillHex: 0xeab308, shortsHex: 0x1d4ed8, socksHex: 0xeab308, gkHex: 0x2563eb }
  ];

  const FORMATIONS = {
    "4-3-3": [
      [-49.5, 0], [-34, -22], [-36, -8], [-36, 8], [-34, 22],
      [-16, -15], [-20, 0], [-16, 15], [-3, -20], [-1, 0], [-3, 20]
    ],
    "4-4-2": [
      [-49.5, 0], [-34, -22], [-36, -8], [-36, 8], [-34, 22],
      [-15, -22], [-18, -8], [-18, 8], [-15, 22], [-2, -9], [-2, 9]
    ],
    "3-5-2": [
      [-49.5, 0], [-36, -16], [-37, 0], [-36, 16], [-16, -24],
      [-19, -11], [-21, 0], [-19, 11], [-16, 24], [-2, -9], [-2, 9]
    ]
  };

  const DIFFICULTIES = {
    easy: { label: "EASY", aiSpeedMult: 0.84, aiPressRate: 0.72, aiPassChance: 0.042, aiShotPower: 0.44, awayGkSpeed: 0.14, awayGkSaveBase: 0.42, rewardMult: 0.8 },
    medium: { label: "MEDIUM", aiSpeedMult: 0.96, aiPressRate: 0.86, aiPassChance: 0.055, aiShotPower: 0.52, awayGkSpeed: 0.18, awayGkSaveBase: 0.55, rewardMult: 1.0 },
    hard: { label: "HARD", aiSpeedMult: 1.07, aiPressRate: 0.98, aiPassChance: 0.068, aiShotPower: 0.60, awayGkSpeed: 0.22, awayGkSaveBase: 0.68, rewardMult: 1.5 }
  };

  const matchConfig = {
    homeTeam: TEAM_COLORS[0],
    awayTeam: TEAM_COLORS[2],
    difficulty: "medium",
    formation: "4-3-3",
    drillType: "shot"
  };

  function renderCrestSVG(targetEl) {
    if (!targetEl) return;
    const c1 = matchConfig.homeTeam.fill;
    const c2 = matchConfig.homeTeam.shorts;
    const code = (clubData.code || "MFC").toUpperCase();
    const shape = clubData.crestShape || "classic";

    let pathD = "M15,10 H85 V52 C85,78 50,96 50,96 C50,96 15,78 15,52 Z";
    if (shape === "circle") pathD = "M50,8 A42,42 0 1,1 49.9,8 Z";
    else if (shape === "modern") pathD = "M50,6 L88,26 L88,72 L50,94 L12,72 L12,26 Z";

    targetEl.innerHTML = `
      <svg viewBox="0 0 100 104" width="100%" height="100%">
        <rect x="0" y="0" width="100" height="104" rx="14" fill="${c1}" opacity="0.2" />
        <path d="${pathD}" fill="${c1}" stroke="#facc15" stroke-width="5" />
        <rect x="50" y="12" width="32" height="50" fill="${c2}" opacity="0.18" />
        <text x="50" y="54" text-anchor="middle" dominant-baseline="middle"
              fill="#ffffff" stroke="#0b1610" stroke-width="3" paint-order="stroke"
              font-family="sans-serif" font-weight="900" font-size="22">${code}</text>
      </svg>
    `;
  }

  function renderAllCrests() {
    renderCrestSVG(document.getElementById("heroCrestRender"));
    renderCrestSVG(document.getElementById("hubCrestRender"));
    renderCrestSVG(document.getElementById("brandCrestPreview"));
  }

  function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  }

  function getClubOverall() {
    return Math.round(clubData.squad.reduce((acc, p) => acc + p.ovr, 0) / clubData.squad.length);
  }

  function getAverageStamina() {
    return Math.round(clubData.squad.reduce((acc, p) => acc + p.stamina, 0) / clubData.squad.length);
  }

  function refreshHubUI() {
    const ovr = getClubOverall();
    const fans = (15000 + (clubData.centers.stadium - 1) * 15000).toLocaleString("pt-BR");

    setText("heroClubName", clubData.name);
    setText("heroOvr", ovr);
    setText("heroCoins", clubData.coins);
    setText("heroFans", fans);

    setText("hubClubName", clubData.name);
    setText("startCoins", clubData.coins);
    setText("clubOverallTag", `OVR ${ovr}`);
    setText("avgStaminaBadge", `${getAverageStamina()}%`);

    const healCost = Math.max(15, 55 - clubData.centers.medical * 8);
    setText("healCostLabel", healCost);

    renderAllCrests();

    const squadEl = document.getElementById("hubSquadList");
    if (squadEl) {
      squadEl.innerHTML = "";
      clubData.squad.forEach((p, idx) => {
        const item = document.createElement("div");
        item.className = "squad-item";
        item.innerHTML = `
          <div><span class="sq-pos">${p.pos}</span> <strong>${p.name}</strong></div>
          <div style="display:flex; align-items:center; gap:6px;">
            <span>OVR ${p.ovr}</span>
            ${p.role !== "gk" ? `<button type="button" class="btn-mini">Treinar</button>` : ""}
          </div>
        `;
        item.querySelector("button")?.addEventListener("click", () => startTrainingSession(idx));
        squadEl.appendChild(item);
      });
    }

    const inName = document.getElementById("inputClubName");
    const inCode = document.getElementById("inputClubCode");
    if (inName) inName.value = clubData.name;
    if (inCode) inCode.value = clubData.code;
  }

  function showOnlyScreen(screenName) {
    state.screen = screenName;
    document.getElementById("titleScreen")?.classList.toggle("active", screenName === "title");
    document.getElementById("startScreen")?.classList.toggle("active", screenName === "menu");
    document.getElementById("loadingScreen")?.classList.toggle("active", screenName === "loading");
    document.getElementById("gameContainer")?.classList.toggle("active", screenName === "playing");
    if (screenName === "playing") resizeViewport();
  }

  function openHubTab(tabId) {
    showOnlyScreen("menu");
    document.querySelectorAll(".hub-tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === tabId));
    document.querySelectorAll(".hub-panel").forEach((p) => p.classList.toggle("active", p.id === tabId));
    refreshHubUI();
  }

  document.querySelectorAll(".hub-tab").forEach((tab) => {
    tab.addEventListener("click", () => openHubTab(tab.dataset.tab));
  });

  document.getElementById("btnGoHub")?.addEventListener("click", () => openHubTab("tabMatch"));
  document.getElementById("btnBackTitle")?.addEventListener("click", () => {
    showOnlyScreen("title");
    refreshHubUI();
  });

  document.querySelectorAll("#crestShapeGroup .pill-opt").forEach((btn) => {
    btn.addEventListener("click", () => {
      clubData.crestShape = btn.dataset.shape;
      document.querySelectorAll("#crestShapeGroup .pill-opt").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      renderAllCrests();
    });
  });

  document.getElementById("btnSaveBrand")?.addEventListener("click", () => {
    const rawName = (document.getElementById("inputClubName")?.value || "").trim();
    const rawCode = (document.getElementById("inputClubCode")?.value || "").trim().toUpperCase();
    if (rawName) clubData.name = rawName;
    if (rawCode) clubData.code = rawCode;
    saveClubData();
    refreshHubUI();
    notify("Identidade do clube salva!");
    openHubTab("tabMatch");
  });

  document.getElementById("btnHealSquad")?.addEventListener("click", () => {
    const healCost = Math.max(15, 55 - clubData.centers.medical * 8);
    if (clubData.coins < healCost) {
      notify("Moedas insuficientes");
      return;
    }
    clubData.coins -= healCost;
    clubData.squad.forEach((p) => { p.stamina = 100; });
    saveClubData();
    refreshHubUI();
    notify("Fôlego recuperado!");
  });

  document.getElementById("btnRunCommitteeSync")?.addEventListener("click", () => {
    clubData.coins += 40;
    saveClubData();
    refreshHubUI();
    notify("Comitê liberou +40 moedas!");
  });

  const savedPrefs = safeReadStorage("dls_web_uiprefs", {});
  const uiPrefs = { btnScale: 100, joyScale: 100, ...savedPrefs };

  function applyControlSizes() {
    document.documentElement.style.setProperty("--btn-scale", (uiPrefs.btnScale / 100).toFixed(2));
    document.documentElement.style.setProperty("--joy-scale", (uiPrefs.joyScale / 100).toFixed(2));
    const sBtn = document.getElementById("btnScaleSlider");
    const sJoy = document.getElementById("joyScaleSlider");
    if (sBtn) sBtn.value = uiPrefs.btnScale;
    if (sJoy) sJoy.value = uiPrefs.joyScale;
    setText("btnScaleVal", `${uiPrefs.btnScale}%`);
    setText("joyScaleVal", `${uiPrefs.joyScale}%`);
  }

  document.getElementById("btnScaleSlider")?.addEventListener("input", (e) => {
    uiPrefs.btnScale = parseInt(e.target.value, 10);
    safeWriteStorage("dls_web_uiprefs", uiPrefs);
    applyControlSizes();
  });

  document.getElementById("joyScaleSlider")?.addEventListener("input", (e) => {
    uiPrefs.joyScale = parseInt(e.target.value, 10);
    safeWriteStorage("dls_web_uiprefs", uiPrefs);
    applyControlSizes();
  });

  applyControlSizes();

  function renderColorSwatches() {
    const homeContainer = document.getElementById("homeSwatches");
    const awayContainer = document.getElementById("awaySwatches");
    if (!homeContainer || !awayContainer) return;
    homeContainer.innerHTML = "";
    awayContainer.innerHTML = "";

    TEAM_COLORS.forEach((team) => {
      const btnH = document.createElement("button");
      btnH.type = "button";
      btnH.className = "swatch-btn" +
        (matchConfig.homeTeam.id === team.id ? " selected" : "") +
        (matchConfig.awayTeam.id === team.id ? " disabled" : "");
      btnH.style.background = team.fill;
      btnH.addEventListener("click", () => {
        if (matchConfig.awayTeam.id === team.id) return;
        matchConfig.homeTeam = team;
        renderAllCrests();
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

    setText("homeTeamLabel", matchConfig.homeTeam.name);
    setText("awayTeamLabel", matchConfig.awayTeam.name);
  }

  document.querySelectorAll("#formationGroup .pill-opt").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#formationGroup .pill-opt").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      matchConfig.formation = btn.dataset.form;
    });
  });

  document.querySelectorAll(".diff-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".diff-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      matchConfig.difficulty = btn.dataset.diff;
    });
  });

  renderColorSwatches();
  refreshHubUI();

  // ================= ELENCO 11 VS 11 & BOLA =================
  const state = {
    screen: "title",
    trainingMode: false,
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
    x: 0, y: 0.24, z: 0,
    vx: 0, vy: 0, vz: 0,
    spin: 0, owner: null,
    lastTouchTeam: "home",
    ignoreOwner: null, ignoreTimer: 0
  };

  function build11v11Roster() {
    const coords = FORMATIONS[matchConfig.formation] || FORMATIONS["4-3-3"];
    const homePlayers = coords.map(([hx, hz], idx) => {
      const sq = clubData.squad[idx] || { role: "mid", ovr: 72, stamina: 100, number: idx + 1, name: `Jogador ${idx + 1}` };
      return {
        id: idx, team: "home", role: sq.role, name: sq.name, ovr: sq.ovr, stamina: sq.stamina,
        homeX: hx, homeZ: hz, baseSpeed: (sq.role === "gk" ? 0.16 : 0.195) * (1 + (sq.ovr - 70) * 0.008), number: sq.number
      };
    });

    const awayPlayers = FORMATIONS["4-3-3"].map(([hx, hz], idx) => {
      const role = idx === 0 ? "gk" : (idx <= 4 ? "def" : (idx <= 7 ? "mid" : "atk"));
      return {
        id: 11 + idx, team: "away", role, name: `Rival ${idx + 1}`, ovr: 75, stamina: 100,
        homeX: -hx, homeZ: hz, baseSpeed: role === "gk" ? 0.15 : 0.188, number: idx + 1
      };
    });

    return [...homePlayers, ...awayPlayers].map((p, idx) => ({
      ...p,
      x: p.homeX, z: p.homeZ, vx: 0, vz: 0,
      speed: p.baseSpeed * (0.86 + (p.stamina / 100) * 0.14),
      skinHex: SKIN_HEX[idx % SKIN_HEX.length],
      hairHex: HAIR_HEX[(idx * 2) % HAIR_HEX.length],
      stridePhase: idx * 0.9, kickAnim: 0, trapTimer: 0, tackleProgress: 0, stunTimer: 0,
      holdTicks: 0, diveTimer: 0, slideTimer: 0, slideCooldown: 0,
      dirX: p.team === "home" ? 1 : -1, dirZ: 0
    }));
  }

  let players = build11v11Roster();

  function showEventBanner(text, duration = 1100, callback = null) {
    state.pausedEvent = true;
    const banner = document.getElementById("eventBanner");
    if (banner) {
      banner.textContent = text;
      banner.classList.add("show");
    }
    setTimeout(() => {
      if (banner) banner.classList.remove("show");
      state.pausedEvent = false;
      if (callback) callback();
    }, duration);
  }

  function resetTrainingBallAndPlayer() {
    const trainee = players[state.controlledIdx];
    const gk = players[11];
    if (!trainee || !gk) return;
    trainee.x = 23.0;
    trainee.z = (Math.random() - 0.5) * 12;
    trainee.dirX = 1;
    trainee.dirZ = 0;
    gk.x = FIELD.halfL - 0.6;
    gk.z = 0;
    ball.x = trainee.x + 0.85;
    ball.z = trainee.z;
    ball.y = 0.24;
    ball.vx = 0; ball.vy = 0; ball.vz = 0;
    ball.owner = trainee;
    state.setPiece = null;
  }

  function startTrainingSession(playerIdx = 9) {
    state.trainingMode = true;
    state.matchEnded = false;
    state.pausedEvent = false;
    state.userPaused = false;
    state.controlledIdx = playerIdx;

    players = build11v11Roster();
    players.forEach((p, idx) => {
      if (idx !== playerIdx && idx !== 11) {
        p.x = -999;
        p.z = -999;
      }
    });

    build3DCrowd(matchConfig.homeTeam.fillHex, matchConfig.awayTeam.fillHex);
    rebuild3DPlayers();

    const sel = document.getElementById("trainPlayerSelect");
    if (sel) {
      sel.innerHTML = "";
      clubData.squad.forEach((sq, idx) => {
        if (sq.role === "gk") return;
        const opt = document.createElement("option");
        opt.value = idx;
        opt.textContent = `${sq.pos} • ${sq.name} (${sq.ovr})`;
        if (idx === playerIdx) opt.selected = true;
        sel.appendChild(opt);
      });
    }

    document.getElementById("matchHudTop").style.display = "none";
    document.getElementById("trainingHudTop").style.display = "flex";
    showOnlyScreen("playing");
    resetTrainingBallAndPlayer();
    notify("Arena de Treino 3D iniciada!");
  }

  document.getElementById("btnGoTrainingPitch")?.addEventListener("click", () => startTrainingSession(9));
  document.getElementById("btnHubToTraining")?.addEventListener("click", () => startTrainingSession(9));
  document.getElementById("btnTrainResetBall")?.addEventListener("click", resetTrainingBallAndPlayer);
  document.getElementById("btnExitTraining")?.addEventListener("click", () => {
    state.trainingMode = false;
    openHubTab("tabSquad");
  });

  function beginSetPiece(type, team, x, z) {
    ball.x = x; ball.y = 0.24; ball.z = z;
    ball.vx = 0; ball.vy = 0; ball.vz = 0;
    ball.owner = null; ball.lastTouchTeam = team;
    players.forEach((p) => {
      p.x = p.homeX; p.z = p.homeZ; p.vx = 0; p.vz = 0;
      p.dirX = p.team === "home" ? 1 : -1; p.dirZ = 0;
    });
    const taker = team === "home" ? players[9] : players[20];
    taker.x = team === "home" ? -0.9 : 0.9;
    taker.z = 0;
    ball.owner = taker;
    state.setPiece = { type, team };
    setText("matchStatus", `${state.half}º TEMPO • ${DIFFICULTIES[matchConfig.difficulty].label}`);
  }

  function launchMatchIntoPitch() {
    players = build11v11Roster();
    build3DCrowd(matchConfig.homeTeam.fillHex, matchConfig.awayTeam.fillHex);
    rebuild3DPlayers();

    document.getElementById("matchHudTop").style.display = "flex";
    document.getElementById("trainingHudTop").style.display = "none";
    setText("hudHomeName", clubData.code || "MFC");
    setText("hudAwayName", matchConfig.awayTeam.name.slice(0, 3));
    document.getElementById("hudHomeBadge").style.background = matchConfig.homeTeam.fill;
    document.getElementById("hudAwayBadge").style.background = matchConfig.awayTeam.fill;

    state.scoreHome = 0;
    state.scoreAway = 0;
    state.matchMinutes = 0;
    state.half = 1;
    state.matchEnded = false;
    state.pausedEvent = false;
    state.userPaused = false;

    setText("scoreHome", "0");
    setText("scoreAway", "0");
    setText("matchClock", "00'");
    showOnlyScreen("playing");
    beginSetPiece("kickoff", "home", 0, 0);
  }

  function startWithLoadingScreen() {
    state.trainingMode = false;
    showOnlyScreen("loading");
    setText("loadHomeName", clubData.name);
    setText("loadAwayName", matchConfig.awayTeam.name);
    document.getElementById("loadHomeDot").style.background = matchConfig.homeTeam.fill;
    document.getElementById("loadAwayDot").style.background = matchConfig.awayTeam.fill;
    const bar = document.getElementById("loadingBar");
    if (bar) bar.style.width = "40%";
    setTimeout(() => { if (bar) bar.style.width = "100%"; }, 250);
    setTimeout(launchMatchIntoPitch, 550);
  }

  document.getElementById("btnStartMatch")?.addEventListener("click", startWithLoadingScreen);
  document.getElementById("btnNextMatch")?.addEventListener("click", startWithLoadingScreen);
  document.getElementById("btnFtMenu")?.addEventListener("click", () => openHubTab("tabMatch"));

  // ================= CONTROLES =================
  const keys = {};
  const joy = { x: 0, y: 0, active: false };

  window.addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
    keys[e.code] = true;
    if (e.code === "Tab" && state.screen === "playing") { e.preventDefault(); cycleCameraMode(); }
    if (state.screen === "playing" && !state.userPaused && state.setPiece && state.setPiece.team === "home") {
      if (["KeyX", "KeyC", "KeyV", "Space"].includes(e.code)) state.setPiece = null;
    }
  });

  window.addEventListener("keyup", (e) => {
    keys[e.code] = false;
  });

  function kickOrPassBall(powerMult = 1.0) {
    const controlled = players[state.controlledIdx];
    if (!controlled) return;
    if (state.setPiece && state.setPiece.team === "home") state.setPiece = null;
    const dist = Math.hypot(ball.x - controlled.x, ball.z - controlled.z);
    if (ball.owner === controlled || dist < 3.0) {
      ball.owner = null;
      ball.lastTouchTeam = "home";
      ball.vx = controlled.dirX * 0.42 * powerMult;
      ball.vy = 0.08 * powerMult;
      ball.vz = controlled.dirZ * 0.42 * powerMult;
      controlled.kickAnim = 14;
    }
  }

  document.getElementById("btnAction1")?.addEventListener("click", () => kickOrPassBall(0.85));
  document.getElementById("btnAction2")?.addEventListener("click", () => kickOrPassBall(1.15));
  document.getElementById("btnAction3")?.addEventListener("click", () => kickOrPassBall(1.35));

  document.getElementById("btnPauseGame")?.addEventListener("click", () => {
    if (state.trainingMode) return;
    state.userPaused = true;
    document.getElementById("pauseModal")?.classList.add("open");
  });
  document.getElementById("btnResumeMatch")?.addEventListener("click", () => {
    state.userPaused = false;
    document.getElementById("pauseModal")?.classList.remove("open");
  });
  document.getElementById("btnRestartMatch")?.addEventListener("click", () => {
    document.getElementById("pauseModal")?.classList.remove("open");
    startWithLoadingScreen();
  });
  document.getElementById("btnQuitMatch")?.addEventListener("click", () => {
    document.getElementById("pauseModal")?.classList.remove("open");
    openHubTab("tabMatch");
  });

  function getInputVector() {
    let ix = joy.x;
    let iy = joy.y;
    if (keys["ArrowLeft"] || keys["KeyA"]) ix -= 1;
    if (keys["ArrowRight"] || keys["KeyD"]) ix += 1;
    if (keys["ArrowUp"] || keys["KeyW"]) iy -= 1;
    if (keys["ArrowDown"] || keys["KeyS"]) iy += 1;
    const len = Math.hypot(ix, iy);
    if (len > 1) { ix /= len; iy /= len; }
    return { x: ix, y: iy };
  }

  function updatePhysics() {
    if (state.screen !== "playing" || state.pausedEvent || state.userPaused || state.matchEnded) return;
    if (state.setPiece) return;

    const input = getInputVector();
    const controlled = players[state.controlledIdx];

    if (controlled && controlled.x > -500) {
      controlled.vx = input.x * controlled.speed;
      controlled.vz = input.y * controlled.speed;
      controlled.x = Math.max(-FIELD.halfL, Math.min(FIELD.halfL, controlled.x + controlled.vx));
      controlled.z = Math.max(-FIELD.halfW, Math.min(FIELD.halfW, controlled.z + controlled.vz));
      const mag = Math.hypot(input.x, input.y);
      if (mag > 0.1) {
        controlled.dirX = input.x / mag;
        controlled.dirZ = input.y / mag;
        controlled.stridePhase += 0.25;
      }
      if (!ball.owner && Math.hypot(ball.x - controlled.x, ball.z - controlled.z) < 1.15 && ball.y < 1.2) {
        ball.owner = controlled;
      }
    }

    if (ball.owner) {
      ball.x = ball.owner.x + ball.owner.dirX * 0.75;
      ball.z = ball.owner.z + ball.owner.dirZ * 0.75;
      ball.y = 0.24;
    } else {
      ball.x += ball.vx;
      ball.z += ball.vz;
      ball.y += ball.vy;
      if (ball.y > 0.24) {
        ball.vy -= 0.0095;
      } else {
        ball.y = 0.24;
        ball.vy = ball.vy < -0.04 ? -ball.vy * 0.45 : 0;
        ball.vx *= 0.955;
        ball.vz *= 0.955;
      }

      if (Math.abs(ball.z) <= FIELD.goalW / 2 && ball.y < FIELD.goalH) {
        if (ball.x >= FIELD.halfL) {
          state.scoreHome++;
          crowdCelebrateTimer = 90;
          setText("scoreHome", state.scoreHome);
          showEventBanner(state.trainingMode ? "GOLAÇO NO TREINO!" : `GOOOOL DO ${clubData.name}!`, 1100, () => {
            if (state.trainingMode) resetTrainingBallAndPlayer();
            else beginSetPiece("kickoff", "away", 0, 0);
          });
        } else if (ball.x <= -FIELD.halfL) {
          state.scoreAway++;
          setText("scoreAway", state.scoreAway);
          showEventBanner(`GOL DO ${matchConfig.awayTeam.name}!`, 1100, () => beginSetPiece("kickoff", "home", 0, 0));
        }
      }

      if (Math.abs(ball.x) > FIELD.halfL || Math.abs(ball.z) > FIELD.halfW) {
        ball.vx = 0; ball.vz = 0; ball.vy = 0;
        if (state.trainingMode) resetTrainingBallAndPlayer();
        else beginSetPiece("kickoff", "home", 0, 0);
      }
    }
  }

  function sync3DScene(timeSec) {
    if (!hasThree || !scene || !camera3D) return;
    updateCrowdAnimation(timeSec);

    players.forEach((p, idx) => {
      const rig = playerMeshes[idx];
      if (!rig) return;
      if (p.x < -500) { rig.root.visible = false; return; }
      rig.root.visible = true;
      rig.root.position.set(p.x, 0, p.z);
      rig.selectRing.visible = idx === state.controlledIdx;
      rig.root.rotation.y = Math.atan2(p.dirX, p.dirZ);

      const swing = Math.hypot(p.vx, p.vz) > 0.01 ? Math.sin(p.stridePhase) : 0;
      rig.leftLeg.legHip.rotation.x = -swing * 0.75;
      rig.rightLeg.legHip.rotation.x = swing * 0.75;
    });

    if (ballMesh) ballMesh.position.set(ball.x, ball.y, ball.z);

    const camMode = CAMERA_MODES[cameraModeIdx];
    camTargetPos.x += (Math.max(-42, Math.min(42, ball.x)) + camMode.offsetX - camTargetPos.x) * 0.1;
    camTargetPos.y += (camMode.offsetY - camTargetPos.y) * 0.1;
    camTargetPos.z += (Math.max(-22, Math.min(22, ball.z * 0.75)) + camMode.offsetZ - camTargetPos.z) * 0.1;
    camera3D.position.copy(camTargetPos);

    camLookAtPos.x += (Math.max(-45, Math.min(45, ball.x + camMode.lookAhead)) - camLookAtPos.x) * 0.12;
    camLookAtPos.z += (Math.max(-25, Math.min(25, ball.z * 0.8)) - camLookAtPos.z) * 0.12;
    camera3D.lookAt(camLookAtPos.x, 0.4, camLookAtPos.z);
  }

  function drawTacticalRadar() {
    if (!radarCtx || !radarCanvas) return;
    const rw = radarCanvas.width;
    const rh = radarCanvas.height;
    radarCtx.clearRect(0, 0, rw, rh);
    radarCtx.strokeStyle = "rgba(255, 255, 255, 0.25)";
    radarCtx.beginPath();
    radarCtx.moveTo(rw / 2, 0);
    radarCtx.lineTo(rw / 2, rh);
    radarCtx.stroke();

    players.forEach((p) => {
      if (p.x < -500) return;
      radarCtx.beginPath();
      radarCtx.arc(((p.x + FIELD.halfL) / (FIELD.halfL * 2)) * rw, ((p.z + FIELD.halfW) / (FIELD.halfW * 2)) * rh, 2.5, 0, Math.PI * 2);
      radarCtx.fillStyle = p.team === "home" ? matchConfig.homeTeam.fill : matchConfig.awayTeam.fill;
      radarCtx.fill();
    });

    radarCtx.beginPath();
    radarCtx.arc(((ball.x + FIELD.halfL) / (FIELD.halfL * 2)) * rw, ((ball.z + FIELD.halfW) / (FIELD.halfW * 2)) * rh, 3, 0, Math.PI * 2);
    radarCtx.fillStyle = "#facc15";
    radarCtx.fill();
  }

  function loop(nowMs) {
    if (state.screen === "playing") {
      updatePhysics();
      sync3DScene((nowMs || 0) * 0.001);
      if (renderer && scene && camera3D) renderer.render(scene, camera3D);
      drawTacticalRadar();
    }
    requestAnimationFrame(loop);
  }

  showOnlyScreen("title");
  refreshHubUI();
  loop(0);
});
