document.addEventListener("DOMContentLoaded", () => {
  const appShell = document.getElementById("appShell");
  const threeMount = document.getElementById("threeMount");
  const radarCanvas = document.getElementById("radarCanvas");
  const radarCtx = radarCanvas.getContext("2d");
  const toastEl = document.getElementById("toastBanner");

  let toastTimer = null;
  function notify(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 1800);
  }

  window.addEventListener("error", (ev) => {
    notify(`Aviso do sistema: ${ev.message || "Falha recuperada"}`);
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
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x09131f);
  scene.fog = new THREE.FogExp2(0x09131f, 0.0038);

  const camera3D = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.5, 480);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;
  threeMount.appendChild(renderer.domElement);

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

  // TORCIDA 3D ANIMADA
  let crowdMesh = null;
  let crowdBaseData = [];
  let crowdCelebrateTimer = 0;

  function build3DCrowd(homeHex, awayHex) {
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

    [1, -1].forEach(zSide => {
      for (let tier = 0; tier < 4; tier++) {
        const y = 2.3 + tier * 1.6;
        const z = zSide * (40.5 + tier * 2.8);
        for (let x = -54; x <= 54; x += 1.45) {
          if (Math.random() < 0.08) continue;
          positions.push({ x: x + (Math.random() - 0.5) * 0.4, y, z: z + (Math.random() - 0.5) * 0.5, phase: Math.random() * Math.PI * 2 });
          const r = Math.random();
          const col = x > 28 && zSide === 1 ? (r < 0.7 ? cAway : cWhite) : (r < 0.62 ? cHome : (r < 0.88 ? cWhite : cGold));
          colors.push(col);
        }
      }
    });

    [1, -1].forEach(xSide => {
      for (let tier = 0; tier < 4; tier++) {
        const y = 2.3 + tier * 1.6;
        const x = xSide * (59.5 + tier * 2.8);
        for (let z = -35; z <= 35; z += 1.45) {
          if (Math.random() < 0.08) continue;
          positions.push({ x: x + (Math.random() - 0.5) * 0.5, y, z: z + (Math.random() - 0.5) * 0.4, phase: Math.random() * Math.PI * 2 });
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
    if (!crowdMesh) return;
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

    [-1, 1].forEach(side => {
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

    [1, -1].forEach(zSide => {
      const ad = new THREE.Mesh(new THREE.BoxGeometry(108, 1.0, 0.4), adMat);
      ad.position.set(0, 0.5, zSide * 37.5);
      scene.add(ad);

      for (let tier = 0; tier < 4; tier++) {
        const stand = new THREE.Mesh(new THREE.BoxGeometry(118, 1.8, 3.2), standMat);
        stand.position.set(0, 1.2 + tier * 1.6, zSide * (40.5 + tier * 2.8));
        scene.add(stand);
      }
    });

    [1, -1].forEach(xSide => {
      const adEnd = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.0, 72), adMat);
      adEnd.position.set(xSide * 56.5, 0.5, 0);
      scene.add(adEnd);

      for (let tier = 0; tier < 4; tier++) {
        const standEnd = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.8, 78), standMat);
        standEnd.position.set(xSide * (59.5 + tier * 2.8), 1.2 + tier * 1.6, 0);
        scene.add(standEnd);
      }
    });

    const towerMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6 });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    [[-64, -46], [64, -46], [-64, 46], [64, 46]].forEach(([tx, tz]) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 28, 10), towerMat);
      pole.position.set(tx, 14, tz);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(4.5, 2.5, 1.2), lampMat);
      panel.position.set(tx, 28, tz);
      panel.lookAt(0, 0, 0);
      scene.add(pole, panel);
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

  const ballMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 24, 24),
    new THREE.MeshStandardMaterial({ map: createBallTexture(), roughness: 0.35, metalness: 0.1 })
  );
  ballMesh.castShadow = true;
  scene.add(ballMesh);

  // ================= MODOS DE CÂMERA 3D & TELA CHEIA / MINIMIZADO =================
  const CAMERA_MODES = [
    { id: "tv",       label: "TV 3D",   offset: new THREE.Vector3(0, 26, 36), lookAhead: 3.5, vertical: false },
    { id: "pro",      label: "PRO 3D",  offset: new THREE.Vector3(0, 13, 21), lookAhead: 4.5, vertical: false },
    { id: "tactical", label: "TÁTICA",  offset: new THREE.Vector3(0, 44, 46), lookAhead: 1.5, vertical: false },
    { id: "vertical", label: "GOL-GOL", offset: new THREE.Vector3(-21, 13, 0), lookAhead: 7.5, vertical: true }
  ];
  let cameraModeIdx = 0;
  const camTargetPos = new THREE.Vector3(0, 26, 36);
  const camLookAtPos = new THREE.Vector3(0, 0, 0);

  function resizeViewport() {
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

  document.getElementById("btnToggleWindowTitle").addEventListener("click", toggleWindowMode);
  document.getElementById("btnToggleWindowMenu").addEventListener("click", toggleWindowMode);
  document.getElementById("btnToggleWindowGame").addEventListener("click", toggleWindowMode);

  function cycleCameraMode() {
    cameraModeIdx = (cameraModeIdx + 1) % CAMERA_MODES.length;
    const lbl = CAMERA_MODES[cameraModeIdx].label;
    document.getElementById("camLabel").textContent = lbl;
    document.getElementById("camLabelTrain").textContent = lbl;
    notify(`Câmera: ${lbl}`);
  }

  document.getElementById("btnSwitchCamera").addEventListener("click", cycleCameraMode);
  document.getElementById("btnSwitchCameraTrain").addEventListener("click", cycleCameraMode);

  function createJerseyTexture(primaryHex, secondaryHex, pattern) {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const g = c.getContext("2d");

    const col1 = "#" + primaryHex.toString(16).padStart(6, "0");
    const col2 = "#" + secondaryHex.toString(16).padStart(6, "0");

    g.fillStyle = col1;
    g.fillRect(0, 0, 256, 256);

    if (pattern === "stripes") {
      g.fillStyle = col2;
      for (let x = 0; x < 256; x += 36) g.fillRect(x, 0, 18, 256);
    } else if (pattern === "hoops") {
      g.fillStyle = col2;
      g.fillRect(0, 88, 256, 68);
    } else if (pattern === "half") {
      g.fillStyle = col2;
      g.fillRect(128, 0, 128, 256);
    }

    return new THREE.CanvasTexture(c);
  }

  const SKIN_HEX = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac];
  const HAIR_HEX = [0x18181b, 0x3f2a1d, 0x78350f, 0xd97706, 0x27272a];

  function createArticulatedPlayer3D(p, teamStyle, kitPattern = "solid") {
    const root = new THREE.Group();

    const jerseyHex = p.role === "gk" ? teamStyle.gkHex : teamStyle.fillHex;
    const shortsHex = p.role === "gk" ? 0x111827 : teamStyle.shortsHex;
    const socksHex  = p.role === "gk" ? 0x064e3b : teamStyle.socksHex;

    const skinMat   = new THREE.MeshStandardMaterial({ color: p.skinHex, roughness: 0.65 });
    const hairMat   = new THREE.MeshStandardMaterial({ color: p.hairHex, roughness: 0.85 });
    const jerseyTex = p.role === "gk" ? null : createJerseyTexture(jerseyHex, shortsHex, kitPattern);
    const jerseyMat = new THREE.MeshStandardMaterial({
      color: jerseyTex ? 0xffffff : jerseyHex,
      map: jerseyTex,
      roughness: 0.55
    });
    const shortsMat = new THREE.MeshStandardMaterial({ color: shortsHex, roughness: 0.6 });
    const socksMat  = new THREE.MeshStandardMaterial({ color: socksHex, roughness: 0.6 });
    const bootMat   = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.2 });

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

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.12, 10), skinMat);
    headGroup.add(neck);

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

      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.06, 0.16, 10), jerseyMat);
      sleeve.position.y = -0.08;
      sleeve.castShadow = true;
      shoulder.add(sleeve);

      const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.046, 0.18, 10), skinMat);
      upperArm.position.y = -0.22;
      upperArm.castShadow = true;
      shoulder.add(upperArm);

      const elbow = new THREE.Group();
      elbow.position.y = -0.31;
      shoulder.add(elbow);

      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.036, 0.24, 10), skinMat);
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
      legHip.position.set(side * 0.12, -0.05, 0);

      const shortsLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.085, 0.20, 10), shortsMat);
      shortsLeg.position.y = -0.10;
      shortsLeg.castShadow = true;
      legHip.add(shortsLeg);

      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.068, 0.24, 10), skinMat);
      thigh.position.y = -0.28;
      thigh.castShadow = true;
      legHip.add(thigh);

      const knee = new THREE.Group();
      knee.position.y = -0.40;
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
    playerMeshes.forEach(rig => scene.remove(rig.root));
    playerMeshes = players.map(p => {
      const teamStyle = p.team === "home" ? matchConfig.homeTeam : matchConfig.awayTeam;
      const pattern = p.team === "home" ? clubData.kitPattern : "solid";
      return createArticulatedPlayer3D(p, teamStyle, pattern);
    });
  }

  // ================= ESTADO DO CLUBE, COMITÊ E 4 CENTROS =================
  const DEFAULT_CLUB = {
    name: "MEU CLUBE FC",
    code: "MFC",
    crestShap
