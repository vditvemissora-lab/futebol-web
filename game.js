(function () {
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
      // ignora bloqueio de storage
    }
  }

  let toastTimer = null;
  function notify(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2000);
  }

  window.addEventListener("error", (ev) => {
    notify(`Erro JS: ${ev.message || "falha no script"}`);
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
  let scene = null;
  let camera3D = null;
  let renderer = null;

  try {
    if (hasThree) {
      scene = new THREE.Scene();
      scene.background = new THREE.Color(0x09131f);
      scene.fog = new THREE.FogExp2(0x09131f, 0.0035);

      camera3D = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.5, 480);
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });

      if (renderer && threeMount) {
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.outputEncoding = THREE.sRGBEncoding;
        threeMount.appendChild(renderer.domElement);
      }

      const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x14532d, 0.8);
      scene.add(hemiLight);

      const mainSun = new THREE.DirectionalLight(0xffffff, 1.15);
      mainSun.position.set(28, 66, 36);
      mainSun.castShadow = true;
      mainSun.shadow.mapSize.width = 1024;
      mainSun.shadow.mapSize.height = 1024;
      scene.add(mainSun);

      const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.35);
      rimLight.position.set(-40, 35, -35);
      scene.add(rimLight);
    }
  } catch (errThree) {
    notify("WebGL indisponível neste dispositivo");
  }

  function createPitchTexture() {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 663;
    const g = c.getContext("2d");

    const padX = 48;
    const padY = 32;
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
    g.lineWidth = 3;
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

    const boxW = FIELD.boxL * mToPxX;
    const boxH = FIELD.boxW * 2 * mToPxY;
    g.strokeRect(padX, c.height / 2 - boxH / 2, boxW, boxH);
    g.strokeRect(padX + fw - boxW, c.height / 2 - boxH / 2, boxW, boxH);

    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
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

    [1, -1].forEach((zSide) => {
      for (let tier = 0; tier < 3; tier++) {
        const y = 2.3 + tier * 1.6;
        const z = zSide * (40.5 + tier * 2.8);
        for (let x = -50; x <= 50; x += 2.2) {
          positions.push({ x, y, z, phase: Math.random() * Math.PI * 2 });
          colors.push(Math.random() < 0.65 ? cHome : (Math.random() < 0.85 ? cWhite : cAway));
        }
      }
    });

    crowdBaseData = positions;
    const fanGeo = new THREE.CylinderGeometry(0.22, 0.28, 1.15, 6);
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
    const boost = crowdCelebrateTimer > 0 ? 0.5 : 0.12;
    const speed = crowdCelebrateTimer > 0 ? 14.0 : 4.0;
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

      const postGeo = new THREE.CylinderGeometry(0.08, 0.08, FIELD.goalH, 10);
      const leftPost = new THREE.Mesh(postGeo, postMat);
      leftPost.position.set(gx, FIELD.goalH / 2, -FIELD.goalW / 2);

      const rightPost = new THREE.Mesh(postGeo, postMat);
      rightPost.position.set(gx, FIELD.goalH / 2, FIELD.goalW / 2);

      const barGeo = new THREE.CylinderGeometry(0.08, 0.08, FIELD.goalW + 0.16, 10);
      const crossbar = new THREE.Mesh(barGeo, postMat);
      crossbar.rotation.x = Math.PI / 2;
      crossbar.position.set(gx, FIELD.goalH, 0);

      const netGeo = new THREE.BoxGeometry(FIELD.goalDepth, FIELD.goalH, FIELD.goalW, 4, 4, 8);
      const netMesh = new THREE.Mesh(netGeo, netMat);
      netMesh.position.set(gx + side * (FIELD.goalDepth / 2), FIELD.goalH / 2, 0);

      goalGroup.add(leftPost, rightPost, crossbar, netMesh);
      scene.add(goalGroup);
    });
  }

  if (scene && hasThree) {
    try {
      build3DStadium();
    } catch (e) {
      // ignora erro pontual de cenário
    }
  }

  const ballMesh = (scene && hasThree)
    ? new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 16, 16),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 })
      )
    : null;

  if (ballMesh && scene) {
    ballMesh.castShadow = true;
    scene.add(ballMesh);
  }

  const CAMERA_MODES = [
    { id: "tv", label: "TV 3D", offsetX: 0, offsetY: 18, offsetZ: 22, lookAhead: 3.5 },
    { id: "pro", label: "PRO 3D", offsetX: 0, offsetY: 11, offsetZ: 16, lookAhead: 4.5 },
    { id: "tactical", label: "TÁTICA", offsetX: 0, offsetY: 38, offsetZ: 40, lookAhead: 1.5 },
    { id: "vertical", label: "GOL-GOL", offsetX: -17, offsetY: 11, offsetZ: 0, lookAhead: 7.5 }
  ];
  let cameraModeIdx = 0;
  const camTargetPos = hasThree ? new THREE.Vector3(0, 18, 22) : { x: 0, y: 18, z: 22 };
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

  // ================= TELA INTEIRA REAL + MODO MINIMIZADO =================
  let isWindowedMode = false;

  function isBrowserFullscreenActive() {
    return Boolean(
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      document.mozFullScreenElement ||
      document.msFullscreenElement
    );
  }

  function enterBrowserFullscreen() {
    const targetEl = document.documentElement;
    if (!targetEl) return Promise.resolve();
    const req =
      targetEl.requestFullscreen ||
      targetEl.webkitRequestFullscreen ||
      targetEl.mozRequestFullScreen ||
      targetEl.msRequestFullscreen;
    if (typeof req === "function") {
      try {
        const res = req.call(targetEl);
        if (res && typeof res.catch === "function") {
          return res.catch(() => {});
        }
      } catch (e) {
        // fallback para tela cheia CSS
      }
    }
    return Promise.resolve();
  }

  function exitBrowserFullscreen() {
    if (!isBrowserFullscreenActive()) return Promise.resolve();
    const exitFn =
      document.exitFullscreen ||
      document.webkitExitFullscreen ||
      document.mozCancelFullScreen ||
      document.msExitFullscreen;
    if (typeof exitFn === "function") {
      try {
        const res = exitFn.call(document);
        if (res && typeof res.catch === "function") {
          return res.catch(() => {});
        }
      } catch (e) {
        // ignora erro de saída fullscreen
      }
    }
    return Promise.resolve();
  }

  function syncWindowModeUI() {
    document.body.classList.toggle("mode-windowed", isWindowedMode);
    document.body.classList.toggle("mode-fullscreen", !isWindowedMode);

    const titleWinBtn = document.getElementById("btnToggleWindowTitle");
    const menuWinBtn = document.getElementById("btnToggleWindowMenu");
    const gameWinBtn = document.getElementById("btnToggleWindowGame");
    if (titleWinBtn) titleWinBtn.textContent = isWindowedMode ? "⛶ Tela Inteira" : "🗗 Minimizar";
    if (menuWinBtn) menuWinBtn.textContent = isWindowedMode ? "⛶" : "🗗";
    if (gameWinBtn) gameWinBtn.textContent = isWindowedMode ? "⛶" : "🗗";

    setTimeout(resizeViewport, 40);
    setTimeout(resizeViewport, 230);
  }

  function toggleWindowMode() {
    isWindowedMode = !isWindowedMode;
    syncWindowModeUI();

    if (isWindowedMode) {
      exitBrowserFullscreen();
      notify("Tela minimizada");
    } else {
      enterBrowserFullscreen();
      notify("Tela inteira ativada");
    }
  }

  function forceFullScreenOnPlay() {
    isWindowedMode = false;
    syncWindowModeUI();
    enterBrowserFullscreen();
  }

  document.addEventListener("fullscreenchange", () => {
    if (!document.fullscreenElement && !isWindowedMode) {
      // Mantém layout expandido via CSS caso o navegador saia sozinho
      setTimeout(resizeViewport, 80);
    }
  });

  function cycleCameraMode() {
    cameraModeIdx = (cameraModeIdx + 1) % CAMERA_MODES.length;
    const lbl = CAMERA_MODES[cameraModeIdx].label;
    const c1 = document.getElementById("camLabel");
    const c2 = document.getElementById("camLabelTrain");
    if (c1) c1.textContent = lbl;
    if (c2) c2.textContent = lbl;
    notify(`Câmera: ${lbl}`);
  }

  // ================= JOGADORES ANATÔMICOS (THREE.JS + CANVAS TEXTURE) =================
  const SKIN_HEX = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac];
  const HAIR_HEX = [0x18181b, 0x3f2a1d, 0x78350f, 0xd97706, 0x27272a];

  function createTaperedLimbGeometry(radii, height, radialSegments = 12) {
    const pts = [];
    const steps = radii.length - 1;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const r = Math.max(0.005, radii[i]);
      const y = (t - 0.5) * height;
      pts.push(new THREE.Vector2(r, y));
    }
    const geo = new THREE.LatheGeometry(pts, radialSegments);
    geo.computeVertexNormals();
    return geo;
  }

  function createTorsoGeometry() {
    const profile = [
      new THREE.Vector2(0.18, 0.0),
      new THREE.Vector2(0.175, 0.10),
      new THREE.Vector2(0.20, 0.24),
      new THREE.Vector2(0.26, 0.42),
      new THREE.Vector2(0.29, 0.54),
      new THREE.Vector2(0.14, 0.61),
      new THREE.Vector2(0.08, 0.62)
    ];
    const geo = new THREE.LatheGeometry(profile, 18);
    geo.scale(1.08, 1.0, 0.72);
    geo.computeVertexNormals();
    return geo;
  }

  function createJerseyTexture(baseHex, accentHex, striped = false) {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const g = c.getContext("2d");

    const baseCss = "#" + baseHex.toString(16).padStart(6, "0");
    const accentCss = "#" + accentHex.toString(16).padStart(6, "0");

    g.fillStyle = baseCss;
    g.fillRect(0, 0, c.width, c.height);

    if (striped) {
      const stripeCount = 8;
      const sw = c.width / stripeCount;
      for (let i = 0; i < stripeCount; i++) {
        if (i % 2 === 1) {
          g.fillStyle = accentCss;
          g.fillRect(i * sw, 0, sw, c.height);
        }
      }
    }

    g.fillStyle = "rgba(15, 23, 42, 0.25)";
    g.fillRect(0, 0, c.width, 16);
    g.fillRect(0, c.height - 14, c.width, 14);

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  const TORSO_GEO = hasThree ? createTorsoGeometry() : null;
  const UPPER_ARM_GEO = hasThree ? createTaperedLimbGeometry([0.052, 0.062, 0.075], 0.22, 10) : null;
  const FOREARM_GEO = hasThree ? createTaperedLimbGeometry([0.038, 0.048, 0.056], 0.24, 10) : null;
  const THIGH_GEO = hasThree ? createTaperedLimbGeometry([0.076, 0.092, 0.108], 0.36, 12) : null;
  const CALF_GEO = hasThree ? createTaperedLimbGeometry([0.054, 0.076, 0.068], 0.38, 12) : null;

  function createArticulatedPlayer3D(p, teamStyle) {
    if (!scene || !hasThree) return null;
    const root = new THREE.Group();

    const jerseyHex = p.role === "gk" ? teamStyle.gkHex : teamStyle.fillHex;
    const shortsHex = p.role === "gk" ? 0x111827 : teamStyle.shortsHex;
    const socksHex = p.role === "gk" ? 0x064e3b : teamStyle.socksHex;

    const jerseyTex = createJerseyTexture(jerseyHex, shortsHex, p.role !== "gk" && (p.id % 4 === 0));
    const skinMat = new THREE.MeshStandardMaterial({ color: p.skinHex, roughness: 0.62 });
    const hairMat = new THREE.MeshStandardMaterial({ color: p.hairHex, roughness: 0.85 });
    const jerseyMat = new THREE.MeshStandardMaterial({ map: jerseyTex, roughness: 0.52 });
    const shortsMat = new THREE.MeshStandardMaterial({ color: shortsHex, roughness: 0.6 });
    const socksMat = new THREE.MeshStandardMaterial({ color: socksHex, roughness: 0.58 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45 });

    const ringGeo = new THREE.RingGeometry(0.62, 0.82, 24);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.92 });
    const selectRing = new THREE.Mesh(ringGeo, ringMat);
    selectRing.rotation.x = -Math.PI / 2;
    selectRing.position.y = 0.03;
    selectRing.visible = false;
    root.add(selectRing);

    const hipPivot = new THREE.Group();
    hipPivot.position.y = 0.94;
    root.add(hipPivot);

    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.28), shortsMat);
    pelvis.castShadow = true;
    hipPivot.add(pelvis);

    const torsoPivot = new THREE.Group();
    torsoPivot.position.y = 0.08;
    hipPivot.add(torsoPivot);

    const torso = new THREE.Mesh(TORSO_GEO, jerseyMat);
    torso.castShadow = true;
    torsoPivot.add(torso);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.08, 0.11, 12), skinMat);
    neck.position.y = 0.64;
    torsoPivot.add(neck);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.165, 16, 16), skinMat);
    head.scale.set(0.92, 1.08, 1.0);
    head.position.y = 0.82;
    head.castShadow = true;
    torsoPivot.add(head);

    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.172, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
      hairMat
    );
    hair.position.set(0, 0.84, -0.012);
    torsoPivot.add(hair);

    function buildArm(side) {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.31, 0.52, 0);

      const upperArm = new THREE.Mesh(UPPER_ARM_GEO, jerseyMat);
      upperArm.position.y = -0.11;
      upperArm.castShadow = true;
      shoulder.add(upperArm);

      const elbow = new THREE.Group();
      elbow.position.y = -0.22;
      shoulder.add(elbow);

      const forearm = new THREE.Mesh(FOREARM_GEO, skinMat);
      forearm.position.y = -0.12;
      forearm.castShadow = true;
      elbow.add(forearm);

      torsoPivot.add(shoulder);
      return { shoulder, elbow };
    }

    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);

    function buildLeg(side) {
      const legHip = new THREE.Group();
      legHip.position.set(side * 0.135, -0.06, 0);

      const thigh = new THREE.Mesh(THIGH_GEO, shortsMat);
      thigh.position.y = -0.18;
      thigh.castShadow = true;
      legHip.add(thigh);

      const knee = new THREE.Group();
      knee.position.y = -0.36;
      legHip.add(knee);

      const calf = new THREE.Mesh(CALF_GEO, socksMat);
      calf.position.y = -0.19;
      calf.castShadow = true;
      knee.add(calf);

      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.085, 0.27), shoeMat);
      shoe.position.set(0, -0.41, 0.065);
      shoe.castShadow = true;
      knee.add(shoe);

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
    easy: { label: "EASY", aiSpeed: 0.13, rewardMult: 0.8 },
    medium: { label: "MEDIUM", aiSpeed: 0.155, rewardMult: 1.0 },
    hard: { label: "HARD", aiSpeed: 0.175, rewardMult: 1.5 }
  };

  const matchConfig = {
    homeTeam: TEAM_COLORS[0],
    awayTeam: TEAM_COLORS[2],
    difficulty: "medium",
    formation: "4-3-3"
  };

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
    controlledIdx: 9,
    passCooldown: 0
  };

  const ball = {
    x: 0, y: 0.24, z: 0,
    vx: 0, vy: 0, vz: 0,
    owner: null, lastTouchTeam: "home"
  };

  function build11v11Roster() {
    const coords = FORMATIONS[matchConfig.formation] || FORMATIONS["4-3-3"];
    const homePlayers = coords.map(([hx, hz], idx) => {
      const sq = clubData.squad[idx] || { role: "mid", ovr: 72, stamina: 100, number: idx + 1, name: `Jogador ${idx + 1}` };
      return {
        id: idx, team: "home", role: sq.role, name: sq.name, ovr: sq.ovr, stamina: sq.stamina,
        homeX: hx, homeZ: hz, baseSpeed: (sq.role === "gk" ? 0.15 : 0.21) * (1 + (sq.ovr - 70) * 0.008), number: sq.number
      };
    });

    const awayPlayers = FORMATIONS["4-3-3"].map(([hx, hz], idx) => {
      const role = idx === 0 ? "gk" : (idx <= 4 ? "def" : (idx <= 7 ? "mid" : "atk"));
      return {
        id: 11 + idx, team: "away", role, name: `Rival ${idx + 1}`, ovr: 75, stamina: 100,
        homeX: -hx, homeZ: hz, baseSpeed: role === "gk" ? 0.14 : 0.175, number: idx + 1
      };
    });

    return [...homePlayers, ...awayPlayers].map((p, idx) => ({
      ...p,
      x: p.homeX, z: p.homeZ, vx: 0, vz: 0,
      speed: p.baseSpeed * (0.86 + (p.stamina / 100) * 0.14),
      skinHex: SKIN_HEX[idx % SKIN_HEX.length],
      hairHex: HAIR_HEX[(idx * 2) % HAIR_HEX.length],
      stridePhase: idx * 0.9,
      kickAnim: 0,
      dirX: p.team === "home" ? 1 : -1, dirZ: 0
    }));
  }

  let players = build11v11Roster();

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
            ${p.role !== "gk" ? `<button type="button" class="btn-mini" data-train-idx="${idx}">Treinar</button>` : ""}
          </div>
        `;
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
    trainee.x = 22.0;
    trainee.z = (Math.random() - 0.5) * 10;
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
    forceFullScreenOnPlay();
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

    const matchHud = document.getElementById("matchHudTop");
    const trainHud = document.getElementById("trainingHudTop");
    if (matchHud) matchHud.style.display = "none";
    if (trainHud) trainHud.style.display = "flex";
    showOnlyScreen("playing");
    resetTrainingBallAndPlayer();
    notify("Arena de Treino 3D em tela cheia!");
  }

  function beginSetPiece(type, team, x, z) {
    ball.x = x; ball.y = 0.24; ball.z = z;
    ball.vx = 0; ball.vy = 0; ball.vz = 0;
    ball.owner = null; ball.lastTouchTeam = team;
    players.forEach((p) => {
      p.x = p.homeX; p.z = p.homeZ; p.vx = 0; p.vz = 0;
      p.dirX = p.team === "home" ? 1 : -1; p.dirZ = 0;
    });
    const taker = team === "home" ? players[state.controlledIdx] || players[9] : players[20];
    if (taker) {
      taker.x = team === "home" ? -0.9 : 0.9;
      taker.z = 0;
      ball.owner = taker;
    }
    state.setPiece = { type, team };
    setText("matchStatus", `${state.half}º TEMPO • ${DIFFICULTIES[matchConfig.difficulty].label}`);
  }

  function launchMatchIntoPitch() {
    players = build11v11Roster();
    build3DCrowd(matchConfig.homeTeam.fillHex, matchConfig.awayTeam.fillHex);
    rebuild3DPlayers();

    const matchHud = document.getElementById("matchHudTop");
    const trainHud = document.getElementById("trainingHudTop");
    if (matchHud) matchHud.style.display = "flex";
    if (trainHud) trainHud.style.display = "none";

    setText("hudHomeName", clubData.code || "MFC");
    setText("hudAwayName", matchConfig.awayTeam.name.slice(0, 3));
    const hb = document.getElementById("hudHomeBadge");
    const ab = document.getElementById("hudAwayBadge");
    if (hb) hb.style.background = matchConfig.homeTeam.fill;
    if (ab) ab.style.background = matchConfig.awayTeam.fill;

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
    forceFullScreenOnPlay();
    state.trainingMode = false;
    showOnlyScreen("loading");
    setText("loadHomeName", clubData.name);
    setText("loadAwayName", matchConfig.awayTeam.name);
    const ldH = document.getElementById("loadHomeDot");
    const ldA = document.getElementById("loadAwayDot");
    if (ldH) ldH.style.background = matchConfig.homeTeam.fill;
    if (ldA) ldA.style.background = matchConfig.awayTeam.fill;
    const bar = document.getElementById("loadingBar");
    if (bar) bar.style.width = "40%";
    setTimeout(() => { if (bar) bar.style.width = "100%"; }, 200);
    setTimeout(launchMatchIntoPitch, 450);
  }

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

  // ================= CONTROLES TÁTEIS, MOUSE E TECLADO =================
  const keys = {};
  const joy = { x: 0, y: 0, active: false };
  const joyZone = document.getElementById("joystickZone");
  const joyStick = document.getElementById("joystickStick");
  let joyTouchId = null;

  function setJoystickFromPoint(clientX, clientY) {
    if (!joyZone || !joyStick) return;
    const maxDist = 28 * (uiPrefs.joyScale / 100);
    const rect = joyZone.getBoundingClientRect();
    let dx = clientX - (rect.left + rect.width / 2);
    let dy = clientY - (rect.top + rect.height / 2);
    const dist = Math.hypot(dx, dy);
    if (dist > maxDist) {
      dx = (dx / dist) * maxDist;
      dy = (dy / dist) * maxDist;
    }
    joyStick.style.transform = `translate(${dx}px, ${dy}px)`;
    joy.x = dx / maxDist;
    joy.y = dy / maxDist;
  }

  function resetJoystick() {
    joyTouchId = null;
    joy.active = false;
    joy.x = 0;
    joy.y = 0;
    if (joyStick) joyStick.style.transform = "translate(0px, 0px)";
  }

  if (joyZone) {
    joyZone.addEventListener("touchstart", (e) => {
      e.preventDefault();
      const t = e.changedTouches[0];
      joyTouchId = t.identifier;
      joy.active = true;
      setJoystickFromPoint(t.clientX, t.clientY);
    }, { passive: false });

    joyZone.addEventListener("touchmove", (e) => {
      e.preventDefault();
      if (!joy.active) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === joyTouchId) {
          setJoystickFromPoint(e.changedTouches[i].clientX, e.changedTouches[i].clientY);
          break;
        }
      }
    }, { passive: false });

    joyZone.addEventListener("touchend", resetJoystick);
    joyZone.addEventListener("touchcancel", resetJoystick);

    joyZone.addEventListener("mousedown", (e) => {
      joy.active = true;
      setJoystickFromPoint(e.clientX, e.clientY);
    });
    window.addEventListener("mousemove", (e) => {
      if (joy.active) setJoystickFromPoint(e.clientX, e.clientY);
    });
    window.addEventListener("mouseup", () => {
      if (joy.active) resetJoystick();
    });
  }

  function findBestTeammateForPass(fromPlayer) {
    let best = null;
    let bestScore = Infinity;
    for (let i = 0; i < 11; i++) {
      if (i === fromPlayer.id) continue;
      const mate = players[i];
      if (!mate || mate.x < -500 || mate.role === "gk") continue;
      const d = Math.hypot(mate.x - fromPlayer.x, mate.z - fromPlayer.z);
      if (d < 3.0 || d > 42.0) continue;
      const dx = (mate.x - fromPlayer.x) / d;
      const dz = (mate.z - fromPlayer.z) / d;
      const align = dx * (fromPlayer.dirX || 1) + dz * (fromPlayer.dirZ || 0);
      const score = d - align * 14;
      if (score < bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    return best;
  }

  function handleActionButton(actionType) {
    if (state.screen !== "playing" || state.userPaused || state.pausedEvent) return;
    const controlled = players[state.controlledIdx];
    if (!controlled || controlled.x < -500) return;

    if (state.setPiece && state.setPiece.team === "home") {
      state.setPiece = null;
    }

    if (!ball.owner && Math.hypot(ball.x - controlled.x, ball.z - controlled.z) < 6.0) {
      ball.owner = controlled;
    }

    controlled.kickAnim = 14;
    ball.lastTouchTeam = "home";

    if (actionType === "pass") {
      const target = findBestTeammateForPass(controlled);
      let tx = controlled.dirX || 1;
      let tz = controlled.dirZ || 0;
      let spd = 0.44;
      if (target) {
        const dx = target.x - controlled.x;
        const dz = target.z - controlled.z;
        const len = Math.max(0.1, Math.hypot(dx, dz));
        tx = dx / len;
        tz = dz / len;
        spd = Math.min(0.62, Math.max(0.36, len * 0.024));
        state.controlledIdx = target.id;
        state.passCooldown = 14;
      }
      controlled.dirX = tx;
      controlled.dirZ = tz;
      ball.owner = null;
      ball.x = controlled.x + tx * 0.9;
      ball.z = controlled.z + tz * 0.9;
      ball.y = 0.25;
      ball.vx = tx * spd;
      ball.vy = 0.03;
      ball.vz = tz * spd;
      return;
    }

    if (actionType === "long") {
      const ang = Math.atan2(controlled.dirZ || 0, controlled.dirX || 1);
      ball.owner = null;
      ball.x = controlled.x + Math.cos(ang) * 0.95;
      ball.z = controlled.z + Math.sin(ang) * 0.95;
      ball.y = 0.3;
      ball.vx = Math.cos(ang) * 0.56;
      ball.vy = 0.16;
      ball.vz = Math.sin(ang) * 0.56;
      return;
    }

    if (actionType === "shoot") {
      const goalX = FIELD.halfL;
      const goalZ = Math.max(-FIELD.goalW * 0.4, Math.min(FIELD.goalW * 0.4, (controlled.dirZ || 0) * 3.5));
      const dx = goalX - controlled.x;
      const dz = goalZ - controlled.z;
      const len = Math.max(0.1, Math.hypot(dx, dz));
      const tx = dx / len;
      const tz = dz / len;
      controlled.dirX = tx;
      controlled.dirZ = tz;
      ball.owner = null;
      ball.x = controlled.x + tx * 0.95;
      ball.z = controlled.z + tz * 0.95;
      ball.y = 0.28;
      ball.vx = tx * 0.68;
      ball.vy = 0.11;
      ball.vz = tz * 0.68;
    }
  }

  function bindActionButton(id, actionType) {
    const el = document.getElementById(id);
    if (!el) return;
    let lastFireTime = 0;

    const fire = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const now = Date.now();
      if (now - lastFireTime < 140) return;
      lastFireTime = now;
      el.classList.add("pressed");
      handleActionButton(actionType);
      setTimeout(() => el.classList.remove("pressed"), 130);
    };

    el.addEventListener("pointerdown", fire);
    el.addEventListener("touchstart", fire, { passive: false });
    el.addEventListener("click", fire);
  }

  bindActionButton("btnAction1", "pass");
  bindActionButton("btnAction2", "long");
  bindActionButton("btnAction3", "shoot");

  window.addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
    keys[e.code] = true;
    if (e.code === "Tab" && state.screen === "playing") { e.preventDefault(); cycleCameraMode(); }
    if (state.screen === "playing" && !state.userPaused) {
      if (e.code === "KeyX") handleActionButton("pass");
      if (e.code === "KeyC") handleActionButton("long");
      if (e.code === "KeyV" || e.code === "Space") handleActionButton("shoot");
    }
  });

  window.addEventListener("keyup", (e) => {
    keys[e.code] = false;
  });

  document.addEventListener("click", (ev) => {
    const target = ev.target.closest("button");
    if (!target) return;

    if (target.dataset.trainIdx !== undefined) {
      startTrainingSession(parseInt(target.dataset.trainIdx, 10));
      return;
    }

    if (target.classList.contains("hub-tab") && target.dataset.tab) {
      openHubTab(target.dataset.tab);
      return;
    }

    if (target.closest("#crestShapeGroup") && target.dataset.shape) {
      clubData.crestShape = target.dataset.shape;
      document.querySelectorAll("#crestShapeGroup .pill-opt").forEach((b) => b.classList.remove("active"));
      target.classList.add("active");
      renderAllCrests();
      return;
    }

    if (target.closest("#formationGroup") && target.dataset.form) {
      document.querySelectorAll("#formationGroup .pill-opt").forEach((b) => b.classList.remove("active"));
      target.classList.add("active");
      matchConfig.formation = target.dataset.form;
      return;
    }

    if (target.classList.contains("diff-btn") && target.dataset.diff) {
      document.querySelectorAll(".diff-btn").forEach((b) => b.classList.remove("active"));
      target.classList.add("active");
      matchConfig.difficulty = target.dataset.diff;
      return;
    }

    switch (target.id) {
      case "btnGoHub":
        openHubTab("tabMatch");
        break;
      case "btnGoTrainingPitch":
      case "btnHubToTraining":
        startTrainingSession(9);
        break;
      case "btnBackTitle":
        showOnlyScreen("title");
        refreshHubUI();
        break;
      case "btnToggleWindowTitle":
      case "btnToggleWindowMenu":
      case "btnToggleWindowGame":
        toggleWindowMode();
        break;
      case "btnSaveBrand": {
        const rawName = (document.getElementById("inputClubName")?.value || "").trim();
        const rawCode = (document.getElementById("inputClubCode")?.value || "").trim().toUpperCase();
        if (rawName) clubData.name = rawName;
        if (rawCode) clubData.code = rawCode;
        saveClubData();
        refreshHubUI();
        notify("Identidade do clube salva!");
        openHubTab("tabMatch");
        break;
      }
      case "btnHealSquad": {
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
        break;
      }
      case "btnRunCommitteeSync":
        clubData.coins += 40;
        saveClubData();
        refreshHubUI();
        notify("Comitê liberou +40 moedas!");
        break;
      case "btnStartMatch":
      case "btnNextMatch":
        startWithLoadingScreen();
        break;
      case "btnFtMenu":
        openHubTab("tabMatch");
        break;
      case "btnTrainResetBall":
        resetTrainingBallAndPlayer();
        break;
      case "btnExitTraining":
        state.trainingMode = false;
        openHubTab("tabSquad");
        break;
      case "btnSwitchCamera":
      case "btnSwitchCameraTrain":
        cycleCameraMode();
        break;
      case "btnPauseGame":
        if (!state.trainingMode) {
          state.userPaused = true;
          document.getElementById("pauseModal")?.classList.add("open");
        }
        break;
      case "btnResumeMatch":
        state.userPaused = false;
        document.getElementById("pauseModal")?.classList.remove("open");
        break;
      case "btnRestartMatch":
        document.getElementById("pauseModal")?.classList.remove("open");
        startWithLoadingScreen();
        break;
      case "btnQuitMatch":
        document.getElementById("pauseModal")?.classList.remove("open");
        openHubTab("tabMatch");
        break;
    }
  });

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

  function movePlayerToward(p, targetX, targetZ, maxSpd) {
    const dx = targetX - p.x;
    const dz = targetZ - p.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.35) {
      const step = Math.min(maxSpd, dist);
      p.vx = (dx / dist) * step;
      p.vz = (dz / dist) * step;
      p.x = Math.max(-FIELD.halfL, Math.min(FIELD.halfL, p.x + p.vx));
      p.z = Math.max(-FIELD.halfW, Math.min(FIELD.halfW, p.z + p.vz));
      p.dirX = dx / dist;
      p.dirZ = dz / dist;
      p.stridePhase += 0.24;
    } else {
      p.vx *= 0.7;
      p.vz *= 0.7;
    }
  }

  function updateTeamAI() {
    if (state.trainingMode) {
      const gk = players[11];
      if (gk && gk.x > -500) {
        const targetZ = Math.max(-FIELD.goalW * 0.45, Math.min(FIELD.goalW * 0.45, ball.z * 0.65));
        movePlayerToward(gk, FIELD.halfL - 0.6, targetZ, 0.14);
      }
      return;
    }

    const diff = DIFFICULTIES[matchConfig.difficulty] || DIFFICULTIES.medium;

    let closestAway = null;
    let bestAwayDist = Infinity;
    for (let i = 12; i < players.length; i++) {
      const a = players[i];
      if (!a || a.x < -500) continue;
      const d = Math.hypot(ball.x - a.x, ball.z - a.z);
      if (d < bestAwayDist) {
        bestAwayDist = d;
        closestAway = a;
      }
    }

    for (let i = 0; i < 11; i++) {
      if (i === state.controlledIdx) continue;
      const p = players[i];
      if (!p || p.x < -500) continue;

      if (p.role === "gk") {
        const gz = Math.max(-FIELD.goalW * 0.45, Math.min(FIELD.goalW * 0.45, ball.z * 0.55));
        movePlayerToward(p, -FIELD.halfL + 0.7, gz, 0.14);
      } else {
        const shiftX = ball.x * 0.35;
        const shiftZ = ball.z * 0.32;
        const tx = Math.max(-FIELD.halfL + 4, Math.min(FIELD.halfL - 3, p.homeX + shiftX));
        const tz = Math.max(-FIELD.halfW + 3, Math.min(FIELD.halfW - 3, p.homeZ + shiftZ));
        movePlayerToward(p, tx, tz, p.speed * 0.72);
      }

      if (!ball.owner && Math.hypot(ball.x - p.x, ball.z - p.z) < 1.15 && ball.y < 1.2 && state.passCooldown <= 0) {
        ball.owner = p;
        state.controlledIdx = p.id;
      }
    }

    for (let i = 11; i < players.length; i++) {
      const a = players[i];
      if (!a || a.x < -500) continue;

      if (a.role === "gk") {
        const gz = Math.max(-FIELD.goalW * 0.45, Math.min(FIELD.goalW * 0.45, ball.z * 0.6));
        movePlayerToward(a, FIELD.halfL - 0.7, gz, 0.14);
      } else if (a === closestAway) {
        movePlayerToward(a, ball.x, ball.z, diff.aiSpeed);
      } else {
        const shiftX = ball.x * 0.32;
        const shiftZ = ball.z * 0.28;
        const tx = Math.max(-FIELD.halfL + 3, Math.min(FIELD.halfL - 4, a.homeX + shiftX));
        const tz = Math.max(-FIELD.halfW + 3, Math.min(FIELD.halfW - 3, a.homeZ + shiftZ));
        movePlayerToward(a, tx, tz, diff.aiSpeed * 0.75);
      }

      if (Math.hypot(ball.x - a.x, ball.z - a.z) < 1.05 && ball.y < 1.1) {
        const dx = -FIELD.halfL - a.x;
        const dz = ((Math.random() - 0.5) * FIELD.goalW * 0.8) - a.z;
        const len = Math.max(0.1, Math.hypot(dx, dz));
        ball.owner = null;
        ball.lastTouchTeam = "away";
        ball.vx = (dx / len) * 0.46;
        ball.vy = 0.06;
        ball.vz = (dz / len) * 0.46;
      }
    }
  }

  function updatePhysics() {
    if (state.screen !== "playing" || state.pausedEvent || state.userPaused || state.matchEnded) return;
    if (state.passCooldown > 0) state.passCooldown--;

    const input = getInputVector();
    const controlled = players[state.controlledIdx];

    if (controlled && controlled.x > -500) {
      if (controlled.kickAnim > 0) controlled.kickAnim--;
      controlled.vx = input.x * controlled.speed;
      controlled.vz = input.y * controlled.speed;
      controlled.x = Math.max(-FIELD.halfL, Math.min(FIELD.halfL, controlled.x + controlled.vx));
      controlled.z = Math.max(-FIELD.halfW, Math.min(FIELD.halfW, controlled.z + controlled.vz));
      const mag = Math.hypot(input.x, input.y);
      if (mag > 0.08) {
        if (state.setPiece && state.setPiece.team === "home") state.setPiece = null;
        controlled.dirX = input.x / mag;
        controlled.dirZ = input.y / mag;
        controlled.stridePhase += 0.28;
      }
      if (!ball.owner && Math.hypot(ball.x - controlled.x, ball.z - controlled.z) < 1.25 && ball.y < 1.25) {
        ball.owner = controlled;
      }
    }

    updateTeamAI();

    if (ball.owner) {
      ball.x = ball.owner.x + ball.owner.dirX * 0.78;
      ball.z = ball.owner.z + ball.owner.dirZ * 0.78;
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

      const moveSpd = Math.hypot(p.vx, p.vz);
      const isMoving = moveSpd > 0.01;
      const swing = isMoving ? Math.sin(p.stridePhase) : 0;
      const kickSwing = p.kickAnim > 0 ? Math.sin((p.kickAnim / 14) * Math.PI) : 0;

      rig.hipPivot.position.y = 0.94 - (isMoving ? Math.abs(Math.cos(p.stridePhase)) * 0.05 : 0);
      rig.torsoPivot.rotation.x = (isMoving ? 0.14 : 0.02) - kickSwing * 0.18;
      rig.torsoPivot.rotation.y = kickSwing * 0.32;

      rig.leftArm.shoulder.rotation.x = swing * 0.65;
      rig.rightArm.shoulder.rotation.x = -swing * 0.65 - kickSwing * 0.45;
      rig.leftLeg.legHip.rotation.x = -swing * 0.78;
      rig.leftLeg.knee.rotation.x = Math.max(0, swing) * 0.85;
      rig.rightLeg.legHip.rotation.x = swing * 0.78 - kickSwing * 1.15;
      rig.rightLeg.knee.rotation.x = Math.max(0, -swing) * 0.85;
    });

    if (ballMesh) ballMesh.position.set(ball.x, ball.y, ball.z);

    const camMode = CAMERA_MODES[cameraModeIdx];
    camTargetPos.x += (Math.max(-42, Math.min(42, ball.x)) + camMode.offsetX - camTargetPos.x) * 0.1;
    camTargetPos.y += (camMode.offsetY - camTargetPos.y) * 0.1;
    camTargetPos.z += (Math.max(-22, Math.min(22, ball.z * 0.75)) + camMode.offsetZ - camTargetPos.z) * 0.1;
    camera3D.position.copy(camTargetPos);

    camLookAtPos.x += (Math.max(-45, Math.min(45, ball.x + camMode.lookAhead)) - camLookAtPos.x) * 0.12;
    camLookAtPos.z += (Math.max(-25, Math.min(25, ball.z * 0.8)) - camLookAtPos.z) * 0.12;
    camera3D.lookAt(camLookAtPos.x, 0.6, camLookAtPos.z);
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

  applyControlSizes();
  renderColorSwatches();
  refreshHubUI();
  showOnlyScreen("title");
  loop(0);
})();
