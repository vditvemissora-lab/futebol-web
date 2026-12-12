document.addEventListener("DOMContentLoaded", () => {
  const appShell = document.getElementById("appShell");
  const threeMount = document.getElementById("threeMount");
  const radarCanvas = document.getElementById("radarCanvas");
  const radarCtx = radarCanvas.getContext("2d");

  const FIELD = {
    halfL: 52.5,
    halfW: 34.0,
    goalW: 7.32,
    goalH: 2.44,
    goalDepth: 2.4,
    boxL: 16.5,
    boxW: 20.16
  };

  // ================= MOTOR 3D THREE.JS (CENA, TORCIDA ANIMADA E ESTÁDIO) =================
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

    g.fillStyle = "rgba(255,255,255,0.025)";
    for (let i = 0; i < 14000; i++) {
      g.fillRect(Math.random() * c.width, Math.random() * c.height, 2, 2);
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

  // TORCIDA 3D ANIMADA NAS ARQUIBANCADAS (INSTANCED MESH)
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

    // Arquibancadas laterais (Norte e Sul)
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

    // Arquibancadas de fundo (Leste e Oeste)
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

    // 4 Torres de Refletores nos cantos do estádio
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
  }

  document.getElementById("btnToggleWindowTitle").addEventListener("click", toggleWindowMode);
  document.getElementById("btnToggleWindowMenu").addEventListener("click", toggleWindowMode);
  document.getElementById("btnToggleWindowGame").addEventListener("click", toggleWindowMode);

  function cycleCameraMode() {
    cameraModeIdx = (cameraModeIdx + 1) % CAMERA_MODES.length;
    const lbl = CAMERA_MODES[cameraModeIdx].label;
    document.getElementById("camLabel").textContent = lbl;
    document.getElementById("camLabelTrain").textContent = lbl;
  }

  document.getElementById("btnSwitchCamera").addEventListener("click", cycleCameraMode);
  document.getElementById("btnSwitchCameraTrain").addEventListener("click", cycleCameraMode);

  // ================= TEXTURA PROCEDURAL DA CAMISA 3D (LISA, LISTRADA, FAIXA, MEIO-A-MEIO) =================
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
      for (let x = 0; x < 256; x += 36) {
        g.fillRect(x, 0, 18, 256);
      }
    } else if (pattern === "hoops") {
      g.fillStyle = col2;
      g.fillRect(0, 88, 256, 68);
    } else if (pattern === "half") {
      g.fillStyle = col2;
      g.fillRect(128, 0, 128, 256);
    }

    return new THREE.CanvasTexture(c);
  }

  // ================= MODELAGEM 3D ARTICULADA DOS ATLETAS =================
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

  // ================= ESTADO DO CLUBE, ESCUDO SVG E 4 CENTROS =================
  const DEFAULT_CLUB = {
    name: "MEU CLUBE FC",
    code: "MFC",
    crestShape: "classic",
    kitPattern: "solid",
    coins: 350,
    centers: {
      stadium: 1,
      training: 1,
      medical: 1,
      commercial: 1
    },
    squad: [
      { slot: 0,  pos: "GOL", role: "gk",  name: "R. Silva",     ovr: 72, xp: 0, stamina: 100, number: 1 },
      { slot: 1,  pos: "LE",  role: "def", name: "L. Martins",   ovr: 73, xp: 0, stamina: 100, number: 6 },
      { slot: 2,  pos: "ZAG", role: "def", name: "G. Rocha",     ovr: 74, xp: 0, stamina: 100, number: 4 },
      { slot: 3,  pos: "ZAG", role: "def", name: "M. Costa",     ovr: 73, xp: 0, stamina: 100, number: 3 },
      { slot: 4,  pos: "LD",  role: "def", name: "A. Dias",      ovr: 72, xp: 0, stamina: 100, number: 2 },
      { slot: 5,  pos: "MEI", role: "mid", name: "T. Alves",     ovr: 75, xp: 0, stamina: 100, number: 8 },
      { slot: 6,  pos: "VOL", role: "mid", name: "B. Mendes",    ovr: 74, xp: 0, stamina: 100, number: 5 },
      { slot: 7,  pos: "MEI", role: "mid", name: "D. Pereira",   ovr: 76, xp: 0, stamina: 100, number: 10 },
      { slot: 8,  pos: "PE",  role: "atk", name: "K. Santos",    ovr: 75, xp: 0, stamina: 100, number: 11 },
      { slot: 9,  pos: "CA",  role: "atk", name: "V. Moura",     ovr: 77, xp: 0, stamina: 100, number: 9 },
      { slot: 10, pos: "PD",  role: "atk", name: "J. Ribeiro",   ovr: 74, xp: 0, stamina: 100, number: 7 }
    ]
  };

  let clubData = {
    ...DEFAULT_CLUB,
    ...JSON.parse(localStorage.getItem("dls_web_club_v13") || "{}")
  };
  if (!clubData.centers) clubData.centers = { ...DEFAULT_CLUB.centers };

  function saveClubData() {
    localStorage.setItem("dls_web_club_v13", JSON.stringify(clubData));
  }

  function renderCrestSVG(targetEl) {
    if (!targetEl) return;
    const c1 = matchConfig.homeTeam.fill;
    const c2 = matchConfig.homeTeam.shorts;
    const code = (clubData.code || "MFC").toUpperCase();
    const shape = clubData.crestShape || "classic";

    let pathD = "M15,10 H85 V52 C85,78 50,96 50,96 C50,96 15,78 15,52 Z";
    if (shape === "royal") {
      pathD = "M12,14 L30,8 L50,16 L70,8 L88,14 L82,60 C78,80 50,96 50,96 C50,96 22,80 18,60 Z";
    } else if (shape === "circle") {
      pathD = "M50,8 A42,42 0 1,1 49.9,8 Z";
    } else if (shape === "modern") {
      pathD = "M50,6 L88,26 L88,72 L50,94 L12,72 L12,26 Z";
    }

    targetEl.innerHTML = `
      <svg viewBox="0 0 100 104" width="100%" height="100%">
        <defs>
          <clipPath id="clip-${targetEl.id}">
            <path d="${pathD}" />
          </clipPath>
        </defs>
        <g clip-path="url(#clip-${targetEl.id})">
          <rect x="0" y="0" width="100" height="104" fill="${c1}" />
          <rect x="50" y="0" width="50" height="104" fill="${c2}" opacity="0.26" />
          <polygon points="0,70 100,32 100,48 0,86" fill="#facc15" opacity="0.85" />
        </g>
        <path d="${pathD}" fill="none" stroke="#facc15" stroke-width="5" />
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

  const CENTERS_META = [
    {
      key: "stadium",
      title: "🏟️ Estádio & Arena",
      desc: (lvl) => `Capacidade ${(15000 + (lvl - 1) * 15000).toLocaleString("pt-BR")} • Bilheteria: +${20 + (lvl - 1) * 15} moedas/jogo.`,
      baseCost: 140
    },
    {
      key: "training",
      title: "⚽ Centro de Treinamento",
      desc: (lvl) => `Ganho de XP no treino +${lvl * 25}% • Limite de evolução até OVR ${78 + lvl * 4}.`,
      baseCost: 130
    },
    {
      key: "medical",
      title: "🏥 Centro Médico & Fisio",
      desc: (lvl) => `Cansaço em campo -${lvl * 12}% • Fisioterapia custa ${Math.max(15, 55 - lvl * 8)} moedas.`,
      baseCost: 120
    },
    {
      key: "commercial",
      title: "💼 Centro Comercial & Mkt",
      desc: (lvl) => `Patrocínio fixo garantido de +${lvl * 20} moedas ao final de toda partida.`,
      baseCost: 150
    }
  ];

  const TRANSFER_POOL = [
    { name: "E. Valverde",  pos: "MEI", role: "mid", ovr: 86, price: 320, number: 15 },
    { name: "V. Júnior",    pos: "PE",  role: "atk", ovr: 89, price: 420, number: 20 },
    { name: "R. Dias",      pos: "ZAG", role: "def", ovr: 87, price: 340, number: 14 },
    { name: "Alisson B.",   pos: "GOL", role: "gk",  ovr: 88, price: 310, number: 12 },
    { name: "K. Mbappé",    pos: "CA",  role: "atk", ovr: 91, price: 500, number: 19 },
    { name: "J. Bellingham",pos: "MEI", role: "mid", ovr: 89, price: 430, number: 22 },
    { name: "T. Hernandez", pos: "LE",  role: "def", ovr: 85, price: 280, number: 19 },
    { name: "Rodrygo G.",   pos: "PD",  role: "atk", ovr: 86, price: 330, number: 17 }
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
    const ovr = getClubOverall();
    const fans = (15000 + (clubData.centers.stadium - 1) * 15000).toLocaleString("pt-BR");

    document.getElementById("heroClubName").textContent = clubData.name;
    document.getElementById("heroOvr").textContent = ovr;
    document.getElementById("heroCoins").textContent = clubData.coins;
    document.getElementById("heroFans").textContent = fans;

    document.getElementById("hubClubName").textContent = clubData.name;
    document.getElementById("startCoins").textContent = clubData.coins;
    document.getElementById("clubOverallTag").textContent = `OVR ${ovr}`;
    document.getElementById("avgStaminaBadge").textContent = `${getAverageStamina()}%`;

    const healCost = Math.max(15, 55 - clubData.centers.medical * 8);
    document.getElementById("healCostLabel").textContent = healCost;

    renderAllCrests();

    // Lista de Elenco
    const squadEl = document.getElementById("hubSquadList");
    squadEl.innerHTML = "";
    clubData.squad.forEach((p, idx) => {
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
        <div style="display:flex; align-items:center; gap:6px;">
          <span class="sq-ovr">OVR ${p.ovr}</span>
          ${p.role !== "gk" ? `<button type="button" class="btn-buy-player" style="padding:3px 7px; font-size:0.65rem;">Treinar</button>` : ""}
        </div>
      `;
      const trBtn = item.querySelector("button");
      if (trBtn) {
        trBtn.addEventListener("click", () => startTrainingSession(idx));
      }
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
        clubData.squad[targetSlot] = { ...clubData.squad[targetSlot], name: offer.name, ovr: offer.ovr, xp: 0, stamina: 100 };
        currentMarketOffers.splice(idx, 1);
        saveClubData();
        refreshHubUI();
      });
      marketEl.appendChild(card);
    });

    // 4 Centros do Clube
    const centersEl = document.getElementById("centersGrid");
    centersEl.innerHTML = "";
    CENTERS_META.forEach(c => {
      const lvl = clubData.centers[c.key] || 1;
      const cost = lvl * c.baseCost;
      const card = document.createElement("div");
      card.className = "center-card";
      card.innerHTML = `
        <div>
          <div class="center-head">
            <strong>${c.title}</strong>
            <span>Nível ${lvl}/5</span>
          </div>
          <p style="margin-top:5px;">${c.desc(lvl)}</p>
        </div>
        <button type="button" class="btn-buy-player" ${lvl >= 5 || clubData.coins < cost ? "disabled" : ""}>
          ${lvl >= 5 ? "Nível Máximo" : `Evoluir (${cost} Moedas)`}
        </button>
      `;
      card.querySelector("button").addEventListener("click", () => {
        if (lvl >= 5 || clubData.coins < cost) return;
        clubData.coins -= cost;
        clubData.centers[c.key] = lvl + 1;
        saveClubData();
        refreshHubUI();
      });
      centersEl.appendChild(card);
    });

    // Inputs de marca
    document.getElementById("inputClubName").value = clubData.name;
    document.getElementById("inputClubCode").value = clubData.code;
    document.querySelectorAll("#crestShapeGroup .pill-opt").forEach(b => b.classList.toggle("active", b.dataset.shape === clubData.crestShape));
    document.querySelectorAll("#kitPatternGroup .pill-opt").forEach(b => b.classList.toggle("active", b.dataset.pattern === clubData.kitPattern));
  }

  function openHubTab(tabId) {
    showOnlyScreen("menu");
    document.querySelectorAll(".hub-tab").forEach(t => t.classList.toggle("active", t.dataset.tab === tabId));
    document.querySelectorAll(".hub-panel").forEach(p => p.classList.toggle("active", p.id === tabId));
    refreshHubUI();
  }

  document.querySelectorAll(".hub-tab").forEach(tab => {
    tab.addEventListener("click", () => openHubTab(tab.dataset.tab));
  });

  // Navegação da Tela Inicial
  document.getElementById("btnGoHub").addEventListener("click", () => openHubTab("tabMatch"));
  document.getElementById("btnGoCustomize").addEventListener("click", () => openHubTab("tabClubBrand"));
  document.getElementById("btnGoTrainingPitch").addEventListener("click", () => startTrainingSession(9));
  document.getElementById("btnHubToTraining").addEventListener("click", () => startTrainingSession(9));
  document.getElementById("btnBackTitle").addEventListener("click", () => {
    showOnlyScreen("title");
    refreshHubUI();
  });

  // Editor de Escudo, Nome e Uniforme
  document.querySelectorAll("#crestShapeGroup .pill-opt").forEach(btn => {
    btn.addEventListener("click", () => {
      clubData.crestShape = btn.dataset.shape;
      document.querySelectorAll("#crestShapeGroup .pill-opt").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      renderAllCrests();
    });
  });

  document.querySelectorAll("#kitPatternGroup .pill-opt").forEach(btn => {
    btn.addEventListener("click", () => {
      clubData.kitPattern = btn.dataset.pattern;
      document.querySelectorAll("#kitPatternGroup .pill-opt").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
    });
  });

  document.getElementById("btnSaveBrand").addEventListener("click", () => {
    const rawName = document.getElementById("inputClubName").value.trim();
    const rawCode = document.getElementById("inputClubCode").value.trim().toUpperCase();
    if (rawName) clubData.name = rawName;
    if (rawCode) clubData.code = rawCode;
    saveClubData();
    refreshHubUI();
    openHubTab("tabMatch");
  });

  document.getElementById("btnHealSquad").addEventListener("click", () => {
    const healCost = Math.max(15, 55 - clubData.centers.medical * 8);
    if (clubData.coins < healCost) return;
    clubData.coins -= healCost;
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

  // ================= TAMANHO DOS BOTÕES E DO ANALÓGICO =================
  let uiPrefs = {
    btnScale: 100,
    joyScale: 100,
    ...JSON.parse(localStorage.getItem("dls_web_uiprefs") || "{}")
  };

  function applyControlSizes() {
    document.documentElement.style.setProperty("--btn-scale", (uiPrefs.btnScale / 100).toFixed(2));
    document.documentElement.style.setProperty("--joy-scale", (uiPrefs.joyScale / 100).toFixed(2));
    document.getElementById("btnScaleSlider").value = uiPrefs.btnScale;
    document.getElementById("joyScaleSlider").value = uiPrefs.joyScale;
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
    { id: "blue",   name: "AZUL",     shorts: "#ffffff", fill: "#2563eb", fillHex: 0x2563eb, shortsHex: 0xffffff, socksHex: 0x1d4ed8, gkHex: 0x059669 },
    { id: "white",  name: "BRANCO",   shorts: "#1e293b", fill: "#f8fafc", fillHex: 0xf8fafc, shortsHex: 0x1e293b, socksHex: 0xf8fafc, gkHex: 0x0284c7 },
    { id: "red",    name: "VERMELHO", shorts: "#ffffff", fill: "#dc2626", fillHex: 0xdc2626, shortsHex: 0xffffff, socksHex: 0x991b1b, gkHex: 0xd97706 },
    { id: "green",  name: "VERDE",    shorts: "#ffffff", fill: "#16a34a", fillHex: 0x16a34a, shortsHex: 0xffffff, socksHex: 0x15803d, gkHex: 0x7c3aed },
    { id: "black",  name: "PRETO",    shorts: "#facc15", fill: "#18181b", fillHex: 0x18181b, shortsHex: 0xfacc15, socksHex: 0x18181b, gkHex: 0x0d9488 },
    { id: "yellow", name: "AMARELO",  shorts: "#1d4ed8", fill: "#eab308", fillHex: 0xeab308, shortsHex: 0x1d4ed8, socksHex: 0xeab308, gkHex: 0x2563eb },
    { id: "orange", name: "LARANJA",  shorts: "#18181b", fill: "#ea580c", fillHex: 0xea580c, shortsHex: 0x18181b, socksHex: 0xea580c, gkHex: 0x4f46e5 },
    { id: "purple", name: "ROXO",     shorts: "#ffffff", fill: "#7e22ce", fillHex: 0x7e22ce, shortsHex: 0xffffff, socksHex: 0x581c87, gkHex: 0x059669 }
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
    ],
    "4-2-3-1": [
      [-49.5, 0], [-34, -22], [-36, -8], [-36, 8], [-34, 22],
      [-22, -8], [-22, 8], [-10, -18], [-9, 0], [-10, 18], [-1, 0]
    ]
  };

  const DIFFICULTIES = {
    easy:   { label: "EASY",   aiSpeedMult: 0.84, aiPressRate: 0.72, aiPassChance: 0.042, aiShotPower: 0.44, aiTacklePower: 0.34, awayGkSpeed: 0.14, awayGkSaveBase: 0.42, rewardMult: 0.8 },
    medium: { label: "MEDIUM", aiSpeedMult: 0.96, aiPressRate: 0.86, aiPassChance: 0.055, aiShotPower: 0.52, aiTacklePower: 0.50, awayGkSpeed: 0.18, awayGkSaveBase: 0.55, rewardMult: 1.0 },
    hard:   { label: "HARD",   aiSpeedMult: 1.07, aiPressRate: 0.98, aiPassChance: 0.068, aiShotPower: 0.60, aiTacklePower: 0.66, awayGkSpeed: 0.22, awayGkSaveBase: 0.68, rewardMult: 1.5 }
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
    const distControlled = controlled ? Math.hypot(ball.x - controlled.x, ball.z - controlled.z) : 999;

    const weHaveBall =
      state.trainingMode ||
      (ball.owner && ball.owner.team === "home") ||
      (state.setPiece && state.setPiece.team === "home") ||
      (!ball.owner && distControlled < 4.2);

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
    if (state.screen !== "playing" || state.matchEnded || state.trainingMode) return;
    state.userPaused = true;
    chargeState.active = false;
    chargeState.power = 0;
    isPressingActive = false;
    document.getElementById("powerBarWrap").classList.remove("show");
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
    const candidates = players
      .filter(p => p.team === "home" && p.role !== "gk")
      .sort((a, b) => a.stamina - b.stamina)
      .slice(0, 2);

    candidates.forEach(p => {
      p.stamina = 100;
      p.speed = p.baseSpeed * 1.04;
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
    openHubTab("tabMatch");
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

  // ================= ELENCO 11 VS 11 NO ESPAÇO 3D =================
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
    x: 0,
    y: 0.24,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    spin: 0,
    owner: null,
    lastTouchTeam: "home",
    ignoreOwner: null,
    ignoreTimer: 0
  };

  function build11v11Roster() {
    const coords = FORMATIONS[matchConfig.formation] || FORMATIONS["4-3-3"];

    const homePlayers = coords.map(([hx, hz], idx) => {
      const sq = clubData.squad[idx] || { role: "mid", ovr: 72, stamina: 100, number: idx + 1, name: `Jogador ${idx + 1}` };
      const ovrBonus = 1 + (sq.ovr - 70) * 0.008;
      const baseSpd = (sq.role === "gk" ? 0.16 : 0.195) * ovrBonus;
      return {
        id: idx,
        team: "home",
        role: sq.role,
        name: sq.name,
        ovr: sq.ovr,
        stamina: sq.stamina,
        homeX: hx,
        homeZ: hz,
        baseSpeed: baseSpd,
        number: sq.number
      };
    });

    const awayCoords = FORMATIONS["4-3-3"];
    const awayPlayers = awayCoords.map(([hx, hz], idx) => {
      const role = idx === 0 ? "gk" : (idx <= 4 ? "def" : (idx <= 7 ? "mid" : "atk"));
      const baseSpd = role === "gk" ? 0.15 : 0.188;
      return {
        id: 11 + idx,
        team: "away",
        role,
        name: `Rival ${idx + 1}`,
        ovr: 75,
        stamina: 100,
        homeX: -hx,
        homeZ: hz,
        baseSpeed: baseSpd,
        number: idx + 1
      };
    });

    return [...homePlayers, ...awayPlayers].map((p, idx) => ({
      ...p,
      x: p.homeX,
      z: p.homeZ,
      vx: 0,
      vz: 0,
      speed: p.baseSpeed * (0.86 + (p.stamina / 100) * 0.14),
      skinHex: SKIN_HEX[idx % SKIN_HEX.length],
      hairHex: HAIR_HEX[(idx * 2) % HAIR_HEX.length],
      stridePhase: idx * 0.9,
      kickAnim: 0,
      trapTimer: 0,
      tackleProgress: 0,
      stunTimer: 0,
      holdTicks: 0,
      diveTimer: 0,
      slideTimer: 0,
      slideCooldown: 0,
      yellowCards: 0,
      dirX: p.team === "home" ? 1 : -1,
      dirZ: 0
    }));
  }

  let players = build11v11Roster();

  // ================= TELAS & MODO TREINO LIVRE 3D =================
  function showOnlyScreen(screenName) {
    state.screen = screenName;
    document.getElementById("titleScreen").classList.toggle("active", screenName === "title");
    document.getElementById("startScreen").classList.toggle("active", screenName === "menu");
    document.getElementById("loadingScreen").classList.toggle("active", screenName === "loading");
    document.getElementById("gameContainer").classList.toggle("active", screenName === "playing");
    if (screenName === "playing") resizeViewport();
  }

  function resetTrainingBallAndPlayer() {
    const trainee = players[state.controlledIdx];
    const gk = players[11];
    trainee.x = 24;
    trainee.z = (Math.random() - 0.5) * 14;
    trainee.dirX = 1;
    trainee.dirZ = 0;

    gk.x = FIELD.halfL - 0.6;
    gk.z = 0;
    gk.diveTimer = 0;

    ball.x = trainee.x + 0.8;
    ball.z = trainee.z;
    ball.y = 0.24;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.spin = 0;
    ball.owner = trainee;
    state.setPiece = null;
  }

  function updateTrainingHUD() {
    const sq = clubData.squad[state.controlledIdx];
    if (!sq) return;
    document.getElementById("trainXpCount").textContent = `${sq.xp || 0} / 100 (OVR ${sq.ovr})`;
  }

  function awardTrainingXP(amount) {
    const sq = clubData.squad[state.controlledIdx];
    if (!sq) return;
    const ctMult = 1 + (clubData.centers.training - 1) * 0.25;
    const maxOvr = 78 + clubData.centers.training * 4;
    sq.xp = (sq.xp || 0) + Math.round(amount * ctMult);
    if (sq.xp >= 100 && sq.ovr < maxOvr) {
      sq.xp -= 100;
      sq.ovr++;
      players[state.controlledIdx].ovr = sq.ovr;
      showEventBanner(`${sq.name} SUBIU PARA OVR ${sq.ovr}!`, 1250);
    }
    saveClubData();
    updateTrainingHUD();
  }

  function startTrainingSession(playerIdx = 9) {
    state.trainingMode = true;
    state.matchEnded = false;
    state.pausedEvent = false;
    state.userPaused = false;
    state.controlledIdx = playerIdx;

    players = build11v11Roster();
    // Esconde os demais jogadores longe do campo, deixando apenas o atleta selecionado e o goleiro rival
    players.forEach((p, idx) => {
      if (idx !== playerIdx && idx !== 11) {
        p.x = -999;
        p.z = -999;
      }
    });

    build3DCrowd(matchConfig.homeTeam.fillHex, matchConfig.awayTeam.fillHex);
    rebuild3DPlayers();

    // Popula seletor de jogador no topo do treino
    const sel = document.getElementById("trainPlayerSelect");
    sel.innerHTML = "";
    clubData.squad.forEach((sq, idx) => {
      if (sq.role === "gk") return;
      const opt = document.createElement("option");
      opt.value = idx;
      opt.textContent = `${sq.pos} • ${sq.name} (OVR ${sq.ovr})`;
      if (idx === playerIdx) opt.selected = true;
      sel.appendChild(opt);
    });

    document.getElementById("matchHudTop").style.display = "none";
    document.getElementById("trainingHudTop").style.display = "flex";
    document.getElementById("kickoffHint").classList.remove("show");
    document.getElementById("fullTimeModal").classList.remove("open");

    showOnlyScreen("playing");
    resetTrainingBallAndPlayer();
    updateTrainingHUD();
    syncActionButtonsMode();
  }

  document.getElementById("trainPlayerSelect").addEventListener("change", (e) => {
    startTrainingSession(parseInt(e.target.value, 10));
  });

  document.getElementById("btnTrainResetBall").addEventListener("click", resetTrainingBallAndPlayer);
  document.getElementById("btnExitTraining").addEventListener("click", () => {
    state.trainingMode = false;
    openHubTab("tabSquad");
  });

  let isStarting = false;
  function startWithLoadingScreen() {
    if (isStarting) return;
    isStarting = true;
    state.trainingMode = false;

    showOnlyScreen("loading");

    document.getElementById("loadHomeName").textContent = clubData.name;
    document.getElementById("loadAwayName").textContent = matchConfig.awayTeam.name;
    document.getElementById("loadHomeDot").style.background = matchConfig.homeTeam.fill;
    document.getElementById("loadAwayDot").style.background = matchConfig.awayTeam.fill;

    const bar = document.getElementById("loadingBar");
    const txt = document.getElementById("loadingText");
    bar.style.width = "25%";
    txt.textContent = `Lotando estádio com ${(15000 + (clubData.centers.stadium - 1) * 15000).toLocaleString("pt-BR")} torcedores...`;

    setTimeout(() => {
      bar.style.width = "70%";
      txt.textContent = `Aplicando uniformes ${clubData.name} e atletas articulados...`;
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
    build3DCrowd(matchConfig.homeTeam.fillHex, matchConfig.awayTeam.fillHex);
    rebuild3DPlayers();

    document.getElementById("matchHudTop").style.display = "flex";
    document.getElementById("trainingHudTop").style.display = "none";

    document.getElementById("hudHomeName").textContent = clubData.code || "MFC";
    document.getElementById("hudAwayName").textContent = matchConfig.awayTeam.name.slice(0, 3);
    document.getElementById("hudHomeBadge").style.background = matchConfig.homeTeam.fill;
    document.getElementById("hudAwayBadge").style.background = matchConfig.awayTeam.fill;
    document.getElementById("ftHomeName").textContent = clubData.name;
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
    beginSetPiece("kickoff", "home", 0, 0);
  }

  // ================= BOLAS PARADAS EM METROS 3D =================
  function beginSetPiece(type, team, x, z) {
    const diff = DIFFICULTIES[matchConfig.difficulty];
    ball.x = x;
    ball.y = 0.24;
    ball.z = z;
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
        p.z = p.homeZ;
        p.vx = 0;
        p.vz = 0;
        p.slideTimer = 0;
        p.stunTimer = 0;
        p.tackleProgress = 0;
        p.holdTicks = 0;
        p.dirX = p.team === "home" ? 1 : -1;
        p.dirZ = 0;
        if (p.role === "gk") p.diveTimer = 0;
      });

      if (team === "home") {
        taker = players[9];
        taker.x = -0.9;
        taker.z = 0;
        players[7].x = -3.8;
        players[7].z = 4.8;
        state.controlledIdx = 9;
      } else {
        taker = players[20];
        taker.x = 0.9;
        taker.z = 0;
        players[18].x = 3.8;
        players[18].z = -4.8;
        state.controlledIdx = 9;
      }
    } else if (type === "goalkick") {
      taker = team === "home" ? players[0] : players[11];
      taker.x = team === "home" ? -FIELD.halfL + 3.2 : FIELD.halfL - 3.2;
      taker.z = 0;
      taker.dirX = team === "home" ? 1 : -1;
      taker.dirZ = 0;
      ball.x = taker.x + taker.dirX * 0.9;
      ball.z = 0;

      if (team === "home") {
        players[2].x = -FIELD.halfL + 14;
        players[2].z = -11;
        players[3].x = -FIELD.halfL + 14;
        players[3].z = 11;
        state.controlledIdx = 2;
      } else {
        players[13].x = FIELD.halfL - 14;
        players[13].z = -11;
        players[14].x = FIELD.halfL - 14;
        players[14].z = 11;
      }
    } else if (type === "throwin") {
      let bestDist = Infinity;
      players.forEach(p => {
        if (p.team !== team || p.role === "gk") return;
        const d = Math.hypot(p.x - x, p.z - z);
        if (d < bestDist) {
          bestDist = d;
          taker = p;
        }
      });

      const isTop = z <= 0;
      taker.x = Math.max(-FIELD.halfL + 2.5, Math.min(FIELD.halfL - 2.5, x));
      taker.z = isTop ? -FIELD.halfW - 0.5 : FIELD.halfW + 0.5;
      taker.dirX = 0;
      taker.dirZ = isTop ? 1 : -1;
      ball.x = taker.x;
      ball.z = isTop ? -FIELD.halfW + 0.4 : FIELD.halfW - 0.4;

      const mate = players.find(p => p.team === team && p.role !== "gk" && p !== taker);
      if (mate) {
        mate.x = Math.max(-FIELD.halfL + 5, Math.min(FIELD.halfL - 5, taker.x + (team === "home" ? 4.5 : -4.5)));
        mate.z = isTop ? -FIELD.halfW + 7.5 : FIELD.halfW - 7.5;
      }

      if (team === "home") state.controlledIdx = taker.id;
    } else if (type === "corner") {
      taker = team === "home" ? players[8] : players[19];
      const isTop = z <= 0;
      taker.x = team === "home" ? FIELD.halfL + 0.3 : -FIELD.halfL - 0.3;
      taker.z = isTop ? -FIELD.halfW - 0.3 : FIELD.halfW + 0.3;
      taker.dirX = team === "home" ? -1 : 1;
      taker.dirZ = isTop ? 1 : -1;
      ball.x = team === "home" ? FIELD.halfL - 0.3 : -FIELD.halfL + 0.3;
      ball.z = isTop ? -FIELD.halfW + 0.3 : FIELD.halfW - 0.3;

      if (team === "home") {
        players[9].x = FIELD.halfL - 9.0;
        players[9].z = -1.8;
        players[10].x = FIELD.halfL - 8.2;
        players[10].z = 3.5;
        state.controlledIdx = taker.id;
      } else {
        players[20].x = -FIELD.halfL + 9.0;
        players[20].z = -1.8;
        players[21].x = -FIELD.halfL + 8.2;
        players[21].z = 3.5;
      }
    } else if (type === "freekick") {
      taker = team === "home" ? players[7] : players[16];
      const fx = Math.max(-FIELD.halfL + 4, Math.min(FIELD.halfL - 4, x));
      const fz = Math.max(-FIELD.halfW + 4, Math.min(FIELD.halfW - 4, z));
      taker.x = fx - (team === "home" ? 1.1 : -1.1);
      taker.z = fz;
      taker.dirX = team === "home" ? 1 : -1;
      taker.dirZ = 0;
      ball.x = fx;
      ball.z = fz;
      players.forEach(opp => {
        if (opp.team !== team && opp.role !== "gk" && Math.hypot(opp.x - fx, opp.z - fz) < 7.0) {
          opp.x += (team === "home" ? 6.5 : -6.5);
        }
      });
      if (team === "home") state.controlledIdx = taker.id;
    } else if (type === "penalty") {
      const penX = team === "home" ? FIELD.halfL - 11.0 : -FIELD.halfL + 11.0;
      taker = team === "home" ? players[9] : players[20];
      taker.x = penX - (team === "home" ? 1.4 : -1.4);
      taker.z = 0;
      taker.dirX = team === "home" ? 1 : -1;
      taker.dirZ = 0;
      ball.x = penX;
      ball.z = 0;

      const gk = team === "home" ? players[11] : players[0];
      gk.x = team === "home" ? FIELD.halfL - 0.5 : -FIELD.halfL + 0.5;
      gk.z = 0;

      players.forEach(p => {
        if (p === taker || p === gk) return;
        p.x = (Math.random() - 0.5) * 10;
      });
      if (team === "home") state.controlledIdx = taker.id;
    }

    ball.owner = taker;
    state.setPiece = { type, team, takerId: taker.id, x: ball.x, z: ball.z };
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
      }, 950);
    }
  }

  function executeSetPieceKick(taker, type, team, usePower = false) {
    const diff = DIFFICULTIES[matchConfig.difficulty];
    state.setPiece = null;
    document.getElementById("kickoffHint").classList.remove("show");
    document.getElementById("matchStatus").textContent = `${state.half}º TEMPO • ${diff.label}`;

    if (type === "penalty") {
      const goalX = team === "home" ? FIELD.halfL + 1.0 : -FIELD.halfL - 1.0;
      const input = team === "home" ? getInputVector() : { x: 0, y: (Math.random() < 0.5 ? -0.75 : 0.75) };
      const aimZ = (Math.abs(input.y) > 0.1 ? input.y : 0.55) * (FIELD.goalW * 0.43);
      const ang = Math.atan2(aimZ - taker.z, goalX - taker.x);
      launchBallFrom(taker, Math.cos(ang) * 0.62, 0.085, Math.sin(ang) * 0.62, 26, 0);
      return;
    }

    if (type === "freekick" && usePower) {
      const goalX = team === "home" ? FIELD.halfL + 1.0 : -FIELD.halfL - 1.0;
      const input = team === "home" ? getInputVector() : { x: 0, y: (Math.random() - 0.5) * 0.8 };
      const aimZ = input.y * (FIELD.goalW * 0.45);
      const ang = Math.atan2(aimZ - taker.z, goalX - taker.x);
      launchBallFrom(taker, Math.cos(ang) * 0.60, 0.125, Math.sin(ang) * 0.60, 26, -input.y * 0.045);
      return;
    }

    if (type === "goalkick") {
      const defenders = players.filter(p => p.team === team && p.role === "def");
      const targetDef = defenders[Math.floor(Math.random() * defenders.length)] || players.find(p => p.team === team && p !== taker);
      if (targetDef) {
        const ang = Math.atan2(targetDef.z - taker.z, targetDef.x - taker.x);
        const pow = usePower ? 0.46 : 0.32;
        launchBallFrom(taker, Math.cos(ang) * pow, usePower ? 0.16 : 0.02, Math.sin(ang) * pow, 28, 0);
        if (team === "home") state.controlledIdx = targetDef.id;
      }
      return;
    }

    if (type === "corner") {
      const boxTarget = team === "home" ? players[9] : players[20];
      const ang = Math.atan2(boxTarget.z - taker.z, boxTarget.x - taker.x);
      const dist = Math.hypot(boxTarget.x - taker.x, boxTarget.z - taker.z);
      const pow = Math.min(0.48, Math.max(0.32, dist * 0.014));
      launchBallFrom(taker, Math.cos(ang) * pow, usePower ? 0.17 : 0.08, Math.sin(ang) * pow, 24, 0);
      if (team === "home") state.controlledIdx = boxTarget.id;
      taker.x = Math.max(-FIELD.halfL + 1.0, Math.min(FIELD.halfL - 1.0, taker.x));
      taker.z = Math.max(-FIELD.halfW + 1.0, Math.min(FIELD.halfW - 1.0, taker.z));
      return;
    }

    const receiver = findBestPassTarget(taker, team === "home" ? getInputVector() : { x: -1, y: 0 }, usePower ? 38 : 28, true, false);
    if (receiver) {
      const ang = Math.atan2(receiver.z - taker.z, receiver.x - taker.x);
      const dist = Math.hypot(receiver.x - taker.x, receiver.z - taker.z);
      const pow = usePower ? Math.min(0.48, Math.max(0.34, dist * 0.015)) : Math.min(0.38, Math.max(0.25, dist * 0.014));
      launchBallFrom(taker, Math.cos(ang) * pow, usePower ? 0.15 : 0.015, Math.sin(ang) * pow, 24, 0);
      if (team === "home") state.controlledIdx = receiver.id;
    } else {
      const dirX = team === "home" ? 1 : -1;
      launchBallFrom(taker, dirX * 0.34, 0.015, 0, 24, 0);
    }

    taker.x = Math.max(-FIELD.halfL + 1.0, Math.min(FIELD.halfL - 1.0, taker.x));
    taker.z = Math.max(-FIELD.halfW + 1.0, Math.min(FIELD.halfW - 1.0, taker.z));
  }

  // ================= IMPEDIMENTO E PASSE ORIENTADO 3D =================
  function checkOffside(passer, receiver) {
    if (!receiver || receiver.role === "gk") return false;
    const isHome = passer.team === "home";
    if (isHome && receiver.x <= 0) return false;
    if (!isHome && receiver.x >= 0) return false;
    if (isHome && receiver.x <= passer.x + 0.6) return false;
    if (!isHome && receiver.x >= passer.x - 0.6) return false;

    const opponents = players.filter(p => p.team !== passer.team);
    if (isHome) {
      opponents.sort((a, b) => b.x - a.x);
      const secondLastDefX = opponents[1] ? opponents[1].x : FIELD.halfL;
      return receiver.x > secondLastDefX + 0.9;
    } else {
      opponents.sort((a, b) => a.x - b.x);
      const secondLastDefX = opponents[1] ? opponents[1].x : -FIELD.halfL;
      return receiver.x < secondLastDefX - 0.9;
    }
  }

  function isPassLaneBlocked(passer, receiver) {
    const ax = passer.x;
    const az = passer.z;
    const bx = receiver.x;
    const bz = receiver.z;
    const abx = bx - ax;
    const abz = bz - az;
    const abLenSq = abx * abx + abz * abz;
    if (abLenSq < 0.1) return false;

    for (let i = 0; i < players.length; i++) {
      const opp = players[i];
      if (opp.team === passer.team || opp.role === "gk") continue;
      const t = ((opp.x - ax) * abx + (opp.z - az) * abz) / abLenSq;
      if (t > 0.12 && t < 0.92) {
        const projX = ax + t * abx;
        const projZ = az + t * abz;
        if (Math.hypot(opp.x - projX, opp.z - projZ) < 1.9) return true;
      }
    }
    return false;
  }

  function findBestPassTarget(passer, inputVec, maxRange = 34, checkObstacles = false, throughMode = false) {
    const aimX = Math.hypot(inputVec.x, inputVec.y) > 0.15 ? inputVec.x : passer.dirX;
    const aimZ = Math.hypot(inputVec.x, inputVec.y) > 0.15 ? inputVec.y : passer.dirZ;
    const aimLen = Math.hypot(aimX, aimZ) || 1;
    const nx = aimX / aimLen;
    const nz = aimZ / aimLen;

    let bestMate = null;
    let bestScore = -Infinity;

    players.forEach(mate => {
      if (mate.team !== passer.team || mate === passer || mate.role === "gk") return;
      const dx = mate.x - passer.x;
      const dz = mate.z - passer.z;
      const dist = Math.hypot(dx, dz);
      const minDist = throughMode ? 11.0 : 2.8;
      if (dist < minDist || dist > maxRange) return;

      const dot = (dx / dist) * nx + (dz / dist) * nz;
      if (dot < -0.25) return;

      const blockedPenalty = (checkObstacles && isPassLaneBlocked(passer, mate)) ? -500 : 0;
      const distWeight = throughMode ? 2.2 : -6.5;
      const score = dot * 260 + dist * distWeight + blockedPenalty;

      if (score > bestScore) {
        bestScore = score;
        bestMate = mate;
      }
    });

    if (!bestMate) {
      let minDist = Infinity;
      players.forEach(mate => {
        if (mate.team !== passer.team || mate === passer || mate.role === "gk") return;
        const d = Math.hypot(mate.x - passer.x, mate.z - passer.z);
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
      const dz = mate.z - passer.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 5.0 || dist > 32) return;
      if (isPassLaneBlocked(passer, mate)) return;

      const progress = dx * attackDir;
      const centerBonus = (FIELD.halfW - Math.abs(mate.z)) * 1.8;
      const score = progress * 11 + centerBonus - Math.abs(dist - 14) * 3.5 + (Math.random() * 35);
      if (score > bestScore) {
        bestScore = score;
        bestMate = mate;
      }
    });

    return bestMate;
  }

  // ================= INPUT & CONTROLES =================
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
      document.getElementById("powerBarWrap").classList.add("show");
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
      document.getElementById("powerBarWrap").classList.remove("show");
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
      chargeState.power = 0.30;
      document.getElementById("btnAction3").classList.add("pressed");
      document.getElementById("powerBarWrap").classList.add("show");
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
      document.getElementById("powerBarWrap").classList.remove("show");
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

    if (e.code === "Tab") {
      e.preventDefault();
      if (state.screen === "playing") cycleCameraMode();
      return;
    }

    if (e.code === "Escape" || e.code === "KeyP") {
      if (state.screen === "playing" && !state.matchEnded && !state.trainingMode) {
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

    if (CAMERA_MODES[cameraModeIdx].vertical) {
      return { x: -iy, y: ix };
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

  // ================= AÇÕES OFENSIVAS E DEFENSIVAS 3D =================
  function switchToClosestHome() {
    if (state.trainingMode) return;
    let bestIdx = state.controlledIdx;
    let bestDist = Infinity;
    players.forEach((p, idx) => {
      if (p.team !== "home" || p.role === "gk" || idx === state.controlledIdx) return;
      const d = Math.hypot(p.x - ball.x, p.z - ball.z);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = idx;
      }
    });
    state.controlledIdx = bestIdx;
  }

  function launchBallFrom(kicker, vx, vy, vz, ignoreFrames = 24, spin = 0) {
    kicker.kickAnim = 16;
    ball.owner = null;
    ball.ignoreOwner = kicker;
    ball.ignoreTimer = ignoreFrames;
    ball.lastTouchTeam = kicker.team;
    ball.spin = spin;

    const speed = Math.hypot(vx, vz) || 1;
    ball.x = kicker.x + (vx / speed) * 0.95;
    ball.z = kicker.z + (vz / speed) * 0.95;
    ball.y = 0.26;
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
    return Math.hypot(ball.x - c.x, ball.z - c.z) <= 3.2 && ball.y < 1.5;
  }

  function actionOrientedPass(chargePower = 0.15) {
    const controlled = players[state.controlledIdx];
    if (!canControlledKick()) {
      switchToClosestHome();
      return;
    }

    if (state.trainingMode) {
      const spd = 0.30 + chargePower * 0.16;
      launchBallFrom(controlled, controlled.dirX * spd, 0.02, controlled.dirZ * spd, 20, 0);
      return;
    }

    const isThroughPass = chargePower > 0.42;
    const maxRange = isThroughPass ? 46 : 26;
    const bestMate = findBestPassTarget(controlled, getInputVector(), maxRange, false, isThroughPass);

    if (bestMate) {
      if (isThroughPass && checkOffside(controlled, bestMate)) {
        showEventBanner("IMPEDIMENTO!", 1050, () => beginSetPiece("freekick", "away", bestMate.x, bestMate.z));
        return;
      }

      const lead = isThroughPass ? 2.6 : 0.4;
      const targetX = Math.max(-FIELD.halfL + 1.5, Math.min(FIELD.halfL - 1.5, bestMate.x + bestMate.dirX * lead));
      const targetZ = Math.max(-FIELD.halfW + 1.5, Math.min(FIELD.halfW - 1.5, bestMate.z + bestMate.dirZ * lead));
      const angle = Math.atan2(targetZ - controlled.z, targetX - controlled.x);
      const dist = Math.hypot(targetX - controlled.x, targetZ - controlled.z);

      const baseSpeed = isThroughPass ? 0.34 + chargePower * 0.16 : 0.24 + dist * 0.008;
      const power = Math.min(0.48, Math.max(0.22, baseSpeed));
      launchBallFrom(controlled, Math.cos(angle) * power, 0.01, Math.sin(angle) * power, 22, 0);
      state.controlledIdx = bestMate.id;
    } else {
      const spd = 0.28 + chargePower * 0.18;
      launchBallFrom(controlled, controlled.dirX * spd, 0.01, controlled.dirZ * spd, 22, 0);
    }
  }

  function actionLongPass() {
    const controlled = players[state.controlledIdx];
    if (!canControlledKick()) return;

    if (state.trainingMode) {
      launchBallFrom(controlled, controlled.dirX * 0.46, 0.18, controlled.dirZ * 0.46, 22, 0);
      return;
    }

    const bestTarget = findBestPassTarget(controlled, getInputVector(), 52, false, true);
    if (bestTarget && bestTarget !== controlled) {
      if (checkOffside(controlled, bestTarget)) {
        showEventBanner("IMPEDIMENTO!", 1050, () => beginSetPiece("freekick", "away", bestTarget.x, bestTarget.z));
        return;
      }
      const targetX = Math.min(FIELD.halfL - 3.0, bestTarget.x + 4.8);
      const targetZ = bestTarget.z;
      const angle = Math.atan2(targetZ - controlled.z, targetX - controlled.x);
      const dist = Math.hypot(targetX - controlled.x, targetZ - controlled.z);
      const power = Math.min(0.55, Math.max(0.38, dist * 0.014));
      launchBallFrom(controlled, Math.cos(angle) * power, 0.18, Math.sin(angle) * power, 24, 0);
      state.controlledIdx = bestTarget.id;
    } else {
      launchBallFrom(controlled, controlled.dirX * 0.48, 0.18, controlled.dirZ * 0.48, 24, 0);
    }
  }

  function actionShootGoal(chargePower = 0.35) {
    const controlled = players[state.controlledIdx];
    if (!canControlledKick()) return;

    const input = getInputVector();
    const goalX = FIELD.halfL + 1.0;
    const dxGoal = goalX - controlled.x;
    const distToGoal = Math.hypot(dxGoal, -controlled.z);

    const viewAngleRatio = dxGoal / (distToGoal || 1);
    const aimOffsetZ = Math.abs(input.y) > 0.12 ? input.y : controlled.dirZ * 0.65;

    const tightAnglePenalty = viewAngleRatio < 0.34 ? (0.34 - viewAngleRatio) * 7.5 * (Math.random() < 0.5 ? -1 : 1) : 0;
    const overPowerScatter = chargePower > 0.90 ? (Math.random() - 0.5) * 3.2 : 0;

    const targetZ = aimOffsetZ * (FIELD.goalW * 0.52) + tightAnglePenalty + overPowerScatter;
    const angle = Math.atan2(targetZ - controlled.z, goalX - controlled.x);

    const shotSpeed = 0.46 + chargePower * 0.30;
    const vy = chargePower > 0.72 ? 0.135 : (chargePower > 0.35 ? 0.085 : 0.03);
    const curveSpin = Math.abs(input.y) > 0.2 ? -input.y * (0.045 + chargePower * 0.04) : 0;

    launchBallFrom(controlled, Math.cos(angle) * shotSpeed, vy, Math.sin(angle) * shotSpeed, 26, curveSpin);
  }

  function actionDefensivePress() {
    const controlled = players[state.controlledIdx];
    if (Math.hypot(ball.x - controlled.x, ball.z - controlled.z) > 12) {
      switchToClosestHome();
    }
    const presser = players[state.controlledIdx];
    const dist = Math.hypot(ball.x - presser.x, ball.z - presser.z);
    if (dist < 1.9 && ball.y < 1.2 && !ball.owner) {
      ball.owner = presser;
      presser.trapTimer = 10;
      ball.lastTouchTeam = "home";
      ball.vx = 0;
      ball.vz = 0;
      ball.spin = 0;
      syncActionButtonsMode();
    }
  }

  function actionSlideTackle() {
    const controlled = players[state.controlledIdx];
    if (controlled.slideCooldown > 0) return;

    if (Math.hypot(ball.x - controlled.x, ball.z - controlled.z) > 11) {
      switchToClosestHome();
    }

    const slider = players[state.controlledIdx];
    const ang = Math.atan2(ball.z - slider.z, ball.x - slider.x);
    slider.dirX = Math.cos(ang);
    slider.dirZ = Math.sin(ang);
    slider.slideTimer = 15;
    slider.slideCooldown = 42;
  }

  // ================= REPOSIÇÕES (PARTIDA & TREINO) =================
  function handleBallOutOfBounds() {
    const halfGoalW = FIELD.goalW / 2 - 0.1;
    const inGoal = Math.abs(ball.z) <= halfGoalW && ball.y < FIELD.goalH;

    if (state.trainingMode) {
      if (ball.x >= FIELD.halfL && inGoal) {
        crowdCelebrateTimer = 75;
        awardTrainingXP(35);
        showEventBanner("GOLAÇO NO TREINO! +XP", 900, resetTrainingBallAndPlayer);
        return true;
      }
      if (Math.abs(ball.x) > FIELD.halfL || Math.abs(ball.z) > FIELD.halfW) {
        awardTrainingXP(8);
        resetTrainingBallAndPlayer();
        return true;
      }
      return false;
    }

    if (ball.x <= -FIELD.halfL && inGoal) {
      state.scoreAway++;
      crowdCelebrateTimer = 85;
      document.getElementById("scoreAway").textContent = state.scoreAway;
      showEventBanner(`GOOOOL DO ${matchConfig.awayTeam.name}!`, 1300, () => beginSetPiece("kickoff", "home", 0, 0));
      return true;
    }
    if (ball.x >= FIELD.halfL && inGoal) {
      state.scoreHome++;
      crowdCelebrateTimer = 120;
      document.getElementById("scoreHome").textContent = state.scoreHome;
      showEventBanner(`GOOOOL DO ${clubData.name}!`, 1300, () => beginSetPiece("kickoff", "away", 0, 0));
      return true;
    }

    if (ball.z < -FIELD.halfW || ball.z > FIELD.halfW) {
      const throwTeam = ball.lastTouchTeam === "home" ? "away" : "home";
      const outX = Math.max(-FIELD.halfL + 2.5, Math.min(FIELD.halfL - 2.5, ball.x));
      const outZ = ball.z < -FIELD.halfW ? -FIELD.halfW : FIELD.halfW;
      beginSetPiece("throwin", throwTeam, outX, outZ);
      return true;
    }

    if (ball.x < -FIELD.halfL) {
      if (ball.lastTouchTeam === "away") {
        beginSetPiece("goalkick", "home", -FIELD.halfL + 3.2, 0);
      } else {
        const cornerZ = ball.z < 0 ? -FIELD.halfW : FIELD.halfW;
        beginSetPiece("corner", "away", -FIELD.halfL, cornerZ);
      }
      return true;
    }

    if (ball.x > FIELD.halfL) {
      if (ball.lastTouchTeam === "home") {
        beginSetPiece("goalkick", "away", FIELD.halfL - 3.2, 0);
      } else {
        const cornerZ = ball.z < 0 ? -FIELD.halfW : FIELD.halfW;
        beginSetPiece("corner", "home", FIELD.halfL, cornerZ);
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
    const stadiumBonus = 20 + (clubData.centers.stadium - 1) * 15;
    const commercialBonus = clubData.centers.commercial * 20;
    const totalInfraReward = stadiumBonus + commercialBonus;

    clubData.coins += matchReward + goalReward + totalInfraReward;
    clubData.squad.forEach((sq, idx) => {
      const inMatch = players[idx];
      sq.stamina = inMatch ? Math.max(25, Math.round(inMatch.stamina)) : Math.max(25, sq.stamina - 14);
    });
    saveClubData();

    document.getElementById("ftResultTitle").textContent = title;
    document.getElementById("ftFinalScore").textContent = `${h} - ${a}`;
    document.getElementById("ftMatchReward").textContent = `+${matchReward}`;
    document.getElementById("ftGoalReward").textContent = `+${goalReward}`;
    document.getElementById("ftStadiumReward").textContent = `+${totalInfraReward}`;
    document.getElementById("ftTotalCoins").textContent = `${clubData.coins}`;
    document.getElementById("fullTimeModal").classList.add("open");
  }

  // ================= LOOP PRINCIPAL & SINCRONIZAÇÃO 3D =================
  function updatePhysics() {
    if (state.screen !== "playing" || state.pausedEvent || state.userPaused || state.matchEnded || keysModal.classList.contains("open")) return;

    syncActionButtonsMode();

    if (chargeState.active) {
      chargeState.power = Math.min(1.0, chargeState.power + 0.025);
      document.getElementById("powerBarFill").style.width = `${Math.round(chargeState.power * 100)}%`;
    }

    if (state.setPiece) return;

    const diff = DIFFICULTIES[matchConfig.difficulty];

    if (ball.ignoreTimer > 0) {
      ball.ignoreTimer--;
      if (ball.ignoreTimer === 0) ball.ignoreOwner = null;
    }

    if (!state.trainingMode) {
      state.matchMinutes += 45 / (180 * 60);
      const displayMin = Math.min(90, Math.floor(state.matchMinutes));
      document.getElementById("matchClock").textContent = `${displayMin.toString().padStart(2, "0")}'`;

      if (state.half === 1 && displayMin >= 45) {
        state.half = 2;
        showEventBanner("INTERVALO • 2º TEMPO", 1100, () => beginSetPiece("kickoff", "away", 0, 0));
        return;
      }

      if (displayMin >= 90) {
        finishMatch();
        return;
      }

      if (ball.owner && ball.owner.team === "home" && ball.owner.role !== "gk") {
        state.controlledIdx = ball.owner.id;
      }
    }

    const input = getInputVector();
    const mentalityShift = matchConfig.mentality === "attacking" ? 5.0 : (matchConfig.mentality === "defensive" ? -4.5 : 0);
    const medicalFatigueMult = Math.max(0.35, 1 - clubData.centers.medical * 0.12);

    players.forEach((p, idx) => {
      if (state.trainingMode && idx !== state.controlledIdx && idx !== 11) return;

      if (p.slideCooldown > 0) p.slideCooldown--;
      if (p.kickAnim > 0) p.kickAnim--;
      if (p.trapTimer > 0) p.trapTimer--;
      if (p.stunTimer > 0) {
        p.stunTimer--;
        p.vx *= 0.85;
        p.vz *= 0.85;
        return;
      }

      let moveX = 0;
      let moveZ = 0;

      if (p.slideTimer > 0) {
        p.slideTimer--;
        moveX = p.dirX * 1.85;
        moveZ = p.dirZ * 1.85;
      } else if (p.team === "home" && idx === state.controlledIdx && ball.owner?.role !== "gk") {
        if (isPressingActive && currentControlMode === "defense") {
          const ang = Math.atan2(ball.z - p.z, ball.x - p.x);
          moveX = Math.cos(ang) * 1.05;
          moveZ = Math.sin(ang) * 1.05;
        } else {
          moveX = input.x;
          moveZ = input.y;
        }
      } else if (p.role === "gk") {
        if (p.diveTimer > 0) p.diveTimer--;

        if (ball.owner === p) {
          if (state.trainingMode) {
            setTimeout(resetTrainingBallAndPlayer, 400);
            return;
          }
          const defs = players.filter(m => m.team === p.team && m.role === "def");
          const targetDef = defs[Math.floor(Math.random() * defs.length)];
          if (targetDef) {
            const ang = Math.atan2(targetDef.z - p.z, targetDef.x - p.x);
            launchBallFrom(p, Math.cos(ang) * 0.34, 0.02, Math.sin(ang) * 0.34, 30, 0);
            if (p.team === "home") state.controlledIdx = targetDef.id;
          }
        } else {
          const desiredZ = ball.z * 0.65;
          const maxGkZ = FIELD.goalW / 2 - 0.6;
          const clampedZ = Math.max(-maxGkZ, Math.min(maxGkZ, desiredZ));
          const dz = clampedZ - p.z;

          if (Math.abs(dz) > 0.25) {
            moveZ = Math.sign(dz) * Math.min(0.95, Math.abs(dz) / 1.2);
          }

          if (!ball.owner && Math.abs(ball.x - p.x) < 8.5 && Math.abs(dz) > 1.2 && p.diveTimer === 0) {
            p.diveTimer = 18;
          }
        }
      } else {
        const isHome = p.team === "home";
        const attackDir = isHome ? 1 : -1;

        if (ball.owner === p) {
          p.holdTicks++;
          const targetGoalX = isHome ? FIELD.halfL : -FIELD.halfL;
          const distToGoal = Math.abs(targetGoalX - p.x);

          const safeHomeZ = Math.max(-FIELD.halfW + 8, Math.min(FIELD.halfW - 8, p.homeZ));
          let dodgeZ = Math.sin(state.matchMinutes * 0.22 + p.id) * 2.8;
          players.forEach(opp => {
            if (opp.team !== p.team && Math.hypot(opp.x - p.x, opp.z - p.z) < 5.8) {
              dodgeZ += (p.z < opp.z ? -3.5 : 3.5);
            }
          });

          const laneZ = Math.max(-FIELD.halfW + 7, Math.min(FIELD.halfW - 7, safeHomeZ + dodgeZ));
          const ang = Math.atan2(laneZ - p.z, targetGoalX - p.x);
          moveX = Math.cos(ang);
          moveZ = Math.sin(ang);

          const angleFactor = distToGoal / (Math.hypot(targetGoalX - p.x, -p.z) || 1);
          if (distToGoal < 20 && angleFactor > 0.66 && p.holdTicks > 24 && Math.random() < 0.045) {
            p.holdTicks = 0;
            const shotPow = isHome ? 0.56 : diff.aiShotPower;
            const shotAng = Math.atan2(((Math.random() - 0.5) * 5.8) - p.z, targetGoalX - p.x);
            launchBallFrom(p, Math.cos(shotAng) * shotPow, 0.08, Math.sin(shotAng) * shotPow, 25, (Math.random() - 0.5) * 0.04);
          } else if (p.holdTicks > 28 && Math.random() < (isHome ? 0.045 : diff.aiPassChance)) {
            const mate = findAiTeammateToPass(p);
            if (mate) {
              p.holdTicks = 0;
              const targetX = mate.x + mate.vx * 8;
              const targetZ = mate.z + mate.vz * 8;
              const passAng = Math.atan2(targetZ - p.z, targetX - p.x);
              const d = Math.hypot(targetX - p.x, targetZ - p.z);
              const pow = Math.min(0.38, Math.max(0.24, d * 0.014));
              launchBallFrom(p, Math.cos(passAng) * pow, 0.015, Math.sin(passAng) * pow, 24, 0);
            }
          }
        } else {
          p.holdTicks = 0;
          const myDist = Math.hypot(ball.x - p.x, ball.z - p.z);
          let closerCount = 0;
          players.forEach(other => {
            if (other.team === p.team && other.role !== "gk" && other !== p) {
              if (Math.hypot(ball.x - other.x, ball.z - other.z) < myDist) closerCount++;
            }
          });

          const teamHasBall = ball.owner && ball.owner.team === p.team;
          const pressFactor = isHome ? 0.90 : diff.aiPressRate;

          if (!teamHasBall && closerCount === 0 && myDist < 26) {
            const ang = Math.atan2(ball.z - p.z, ball.x - p.x);
            moveX = Math.cos(ang) * pressFactor;
            moveZ = Math.sin(ang) * pressFactor;
          } else {
            const sectorShift = (p.role === "atk" ? 8.5 : (p.role === "mid" ? 4.2 : 1.8)) + (isHome ? mentalityShift : 0);
            const ballInfluenceX = ball.x * 0.36;
            const ballInfluenceZ = ball.z * 0.28;
            const rawX = p.homeX + ballInfluenceX + (teamHasBall ? attackDir * sectorShift : -attackDir * 2.0);
            const rawZ = p.homeZ + ballInfluenceZ;

            const targetX = Math.max(-FIELD.halfL + 4, Math.min(FIELD.halfL - 4, rawX));
            const targetZ = Math.max(-FIELD.halfW + 2.5, Math.min(FIELD.halfW - 2.5, rawZ));
            const dx = targetX - p.x;
            const dz = targetZ - p.z;
            const d = Math.hypot(dx, dz);
            if (d > 0.8) {
              moveX = (dx / d) * 0.78;
              moveZ = (dz / d) * 0.78;
            }
          }
        }
      }

      const moveMag = Math.hypot(moveX, moveZ);
      if (moveMag > 0.2 && p.role !== "gk" && !state.trainingMode) {
        const drain = p.team === "home" ? 0.0022 * medicalFatigueMult : 0.0022;
        p.stamina = Math.max(25, p.stamina - drain * moveMag);
      }

      const trapSlowdown = p.trapTimer > 0 ? 0.65 : 1.0;
      const staminaFactor = 0.86 + (p.stamina / 100) * 0.14;
      p.vx = moveX * p.speed * staminaFactor * trapSlowdown;
      p.vz = moveZ * p.speed * staminaFactor * trapSlowdown;
      p.x += p.vx;
      p.z += p.vz;

      const moveSpeed = Math.hypot(p.vx, p.vz);
      if (moveSpeed > 0.015 && p.slideTimer === 0) {
        p.stridePhase += moveSpeed * 2.35;
      }

      if (p.slideTimer === 0 && moveMag > 0.1) {
        p.dirX = moveX / moveMag;
        p.dirZ = moveZ / moveMag;
      }

      p.x = Math.max(-FIELD.halfL - 1.5, Math.min(FIELD.halfL + 1.5, p.x));
      p.z = Math.max(-FIELD.halfW - 1.5, Math.min(FIELD.halfW + 1.5, p.z));

      if (ball.ignoreOwner === p && ball.ignoreTimer > 0) return;

      const distToBall = Math.hypot(ball.x - p.x, ball.z - p.z);
      const reachRadius = p.role === "gk" ? 1.55 : (p.slideTimer > 0 ? 1.85 : 1.15);
      const catchHeight = p.role === "gk" ? 2.15 : 1.25;

      if (!ball.owner) {
        p.tackleProgress = 0;
        if (distToBall < reachRadius && ball.y < catchHeight) {
          const ballSpeed = Math.hypot(ball.vx, ball.vz);

          if (p.role === "gk" && ballSpeed > 0.42) {
            const distFromCenter = Math.abs(ball.z);
            const cornerBonus = distFromCenter > 2.2 ? -0.26 : 0.14;
            const baseSave = p.team === "home" ? 0.62 : diff.awayGkSaveBase;
            const finalSaveChance = Math.max(0.18, Math.min(0.88, baseSave + cornerBonus));

            if (Math.random() < finalSaveChance) {
              const deflectDirX = p.team === "home" ? 1 : -1;
              const deflectDirZ = (ball.z < 0 ? -1 : 1) * (0.22 + Math.random() * 0.16);
              launchBallFrom(p, deflectDirX * 0.15, 0.07, deflectDirZ, 28, 0);
            }
          } else {
            const controlSkill = 0.68 + ((p.ovr - 70) / 100);
            if (ballSpeed > 0.36 && p.role !== "gk" && Math.random() > controlSkill) {
              ball.vx = ball.vx * 0.28 + p.dirX * 0.12;
              ball.vz = ball.vz * 0.28 + p.dirZ * 0.12;
              ball.vy = 0.06;
              ball.lastTouchTeam = p.team;
              ball.ignoreOwner = p;
              ball.ignoreTimer = 10;
              p.trapTimer = 14;
            } else {
              ball.owner = p;
              ball.lastTouchTeam = p.team;
              p.trapTimer = ballSpeed > 0.20 ? 12 : 4;
              ball.vx = 0;
              ball.vz = 0;
              ball.spin = 0;
              syncActionButtonsMode();
            }
          }
        }
      } else if (ball.owner.team !== p.team && ball.owner.role !== "gk" && distToBall < reachRadius + 0.35) {
        const victim = ball.owner;
        const attackerStrength = (p.ovr / 80) * (p.slideTimer > 0 ? 1.85 : (isPressingActive ? 1.25 : 0.85));
        const defenderShield = (victim.ovr / 80) * (victim.trapTimer > 0 ? 0.65 : 1.0);
        const effortGain = (attackerStrength / defenderShield) * (p.team === "away" ? diff.aiTacklePower : 0.55);

        p.tackleProgress += effortGain * 0.14;

        const pushAng = Math.atan2(victim.z - p.z, victim.x - p.x);
        victim.x += Math.cos(pushAng) * 0.05;
        victim.z += Math.sin(pushAng) * 0.05;
        p.x -= Math.cos(pushAng) * 0.025;
        p.z -= Math.sin(pushAng) * 0.025;

        if (p.tackleProgress >= 1.0) {
          p.tackleProgress = 0;
          if (p.slideTimer > 0 && Math.random() < 0.24) {
            p.slideTimer = 0;
            p.yellowCards++;
            const inHomeBox = victim.x < -FIELD.halfL + FIELD.boxL && Math.abs(victim.z) < FIELD.boxW;
            const inAwayBox = victim.x > FIELD.halfL - FIELD.boxL && Math.abs(victim.z) < FIELD.boxW;
            const isPenalty = (p.team === "home" && inHomeBox) || (p.team === "away" && inAwayBox);
            const cardText = p.yellowCards >= 2 ? "CARTÃO VERMELHO!" : "CARTÃO AMARELO!";
            if (isPenalty) {
              showEventBanner(`PÊNALTI! ${cardText}`, 1200, () => beginSetPiece("penalty", victim.team, victim.x, victim.z));
            } else {
              showEventBanner(`FALTA! ${cardText}`, 1100, () => beginSetPiece("freekick", victim.team, victim.x, victim.z));
            }
            return;
          }

          victim.stunTimer = 14;
          if (Math.random() < 0.35) {
            ball.owner = null;
            ball.lastTouchTeam = p.team;
            ball.vx = (Math.random() - 0.5) * 0.26;
            ball.vz = (Math.random() - 0.5) * 0.26;
            ball.ignoreOwner = victim;
            ball.ignoreTimer = 16;
          } else {
            ball.owner = p;
            ball.lastTouchTeam = p.team;
            p.trapTimer = 8;
          }
          ball.spin = 0;
          syncActionButtonsMode();
        }
      } else {
        p.tackleProgress = Math.max(0, p.tackleProgress - 0.05);
      }
    });

    if (ball.owner) {
      const dribbleStride = Math.sin(ball.owner.stridePhase) * 0.14;
      ball.x = ball.owner.x + ball.owner.dirX * (0.78 + dribbleStride);
      ball.z = ball.owner.z + ball.owner.dirZ * (0.78 + dribbleStride);
      ball.y = 0.24;
      ball.lastTouchTeam = ball.owner.team;

      ball.x = Math.max(-FIELD.halfL + 0.3, Math.min(FIELD.halfL - 0.3, ball.x));
      ball.z = Math.max(-FIELD.halfW + 0.3, Math.min(FIELD.halfW - 0.3, ball.z));
    } else {
      if (Math.abs(ball.spin) > 0.0001) {
        const perpX = -ball.vz;
        const perpZ = ball.vx;
        ball.vx += perpX * ball.spin * 0.16;
        ball.vz += perpZ * ball.spin * 0.16;
        ball.spin *= 0.985;
      }

      ball.x += ball.vx;
      ball.z += ball.vz;
      ball.y += ball.vy;

      if (ball.y > 0.24) {
        ball.vy -= 0.0095;
      } else {
        ball.y = 0.24;
        if (ball.vy < -0.04) {
          ball.vy = -ball.vy * 0.48;
        } else {
          ball.vy = 0;
        }
        ball.vx *= 0.955;
        ball.vz *= 0.955;
      }

      handleBallOutOfBounds();
    }
  }

  function sync3DScene(timeSec) {
    updateCrowdAnimation(timeSec);

    players.forEach((p, idx) => {
      const rig = playerMeshes[idx];
      if (!rig) return;

      if (p.x < -500) {
        rig.root.visible = false;
        return;
      }
      rig.root.visible = true;

      rig.root.position.set(p.x, 0, p.z);
      rig.selectRing.visible = (idx === state.controlledIdx);

      const targetAngle = Math.atan2(p.dirX, p.dirZ);
      rig.root.rotation.y = targetAngle;

      const moveSpd = Math.hypot(p.vx, p.vz);
      const isMoving = moveSpd > 0.015;
      const swing = isMoving ? Math.sin(p.stridePhase) : 0;

      if (p.slideTimer > 0 || (p.role === "gk" && p.diveTimer > 0)) {
        rig.hipPivot.position.y = 0.26;
        rig.hipPivot.rotation.x = -Math.PI / 2.2;
        rig.torsoPivot.rotation.x = 0.2;
        rig.leftLeg.legHip.rotation.x = -0.35;
        rig.rightLeg.legHip.rotation.x = 0.25;
        rig.leftArm.shoulder.rotation.z = -0.8;
        rig.rightArm.shoulder.rotation.z = 0.8;
        return;
      }

      const bobY = isMoving ? Math.abs(Math.cos(p.stridePhase)) * 0.065 : 0;
      rig.hipPivot.position.y = 0.95 - bobY;
      rig.hipPivot.rotation.x = 0;

      const kickProgress = p.kickAnim > 0 ? Math.sin((p.kickAnim / 16) * Math.PI) : 0;
      rig.torsoPivot.rotation.x = (isMoving ? 0.16 : 0.03) - kickProgress * 0.22;
      rig.torsoPivot.rotation.y = kickProgress * 0.38;

      rig.leftArm.shoulder.rotation.x = swing * 0.72;
      rig.leftArm.shoulder.rotation.z = -0.14;
      rig.leftArm.elbow.rotation.x = -0.35 - Math.max(0, -swing) * 0.45;

      rig.rightArm.shoulder.rotation.x = -swing * 0.72 - kickProgress * 0.5;
      rig.rightArm.shoulder.rotation.z = 0.14;
      rig.rightArm.elbow.rotation.x = -0.35 - Math.max(0, swing) * 0.45;

      rig.leftLeg.legHip.rotation.x = -swing * 0.82;
      rig.leftLeg.knee.rotation.x = Math.max(0, swing) * 0.95;

      rig.rightLeg.legHip.rotation.x = swing * 0.82 - kickProgress * 1.35;
      rig.rightLeg.knee.rotation.x = Math.max(0, -swing) * 0.95 + (p.kickAnim > 8 ? 0.65 : 0);
    });

    ballMesh.position.set(ball.x, ball.y, ball.z);
    const ballSpd = Math.hypot(ball.vx, ball.vz);
    if (ball.owner) {
      ballMesh.rotation.z -= ball.owner.dirX * 0.18;
      ballMesh.rotation.x += ball.owner.dirZ * 0.18;
    } else if (ballSpd > 0.01) {
      ballMesh.rotation.z -= ball.vx * 1.8;
      ballMesh.rotation.x += ball.vz * 1.8;
    }

    const camMode = CAMERA_MODES[cameraModeIdx];
    const desiredCamX = Math.max(-44, Math.min(44, ball.x)) + camMode.offset.x;
    const desiredCamY = camMode.offset.y;
    const desiredCamZ = Math.max(-24, Math.min(24, ball.z * 0.78)) + camMode.offset.z;

    camTargetPos.x += (desiredCamX - camTargetPos.x) * 0.09;
    camTargetPos.y += (desiredCamY - camTargetPos.y) * 0.09;
    camTargetPos.z += (desiredCamZ - camTargetPos.z) * 0.09;
    camera3D.position.copy(camTargetPos);

    const lookX = Math.max(-46, Math.min(46, ball.x + camMode.lookAhead));
    const lookZ = Math.max(-26, Math.min(26, ball.z * 0.85));
    camLookAtPos.x += (lookX - camLookAtPos.x) * 0.12;
    camLookAtPos.z += (lookZ - camLookAtPos.z) * 0.12;
    camera3D.lookAt(camLookAtPos.x, 0.4, camLookAtPos.z);
  }

  function drawTacticalRadar() {
    const rw = radarCanvas.width;
    const rh = radarCanvas.height;
    radarCtx.clearRect(0, 0, rw, rh);

    radarCtx.strokeStyle = "rgba(255, 255, 255, 0.25)";
    radarCtx.lineWidth = 1.2;
    radarCtx.beginPath();
    radarCtx.moveTo(rw / 2, 0);
    radarCtx.lineTo(rw / 2, rh);
    radarCtx.stroke();

    players.forEach(p => {
      if (p.x < -500) return;
      const px = ((p.x + FIELD.halfL) / (FIELD.halfL * 2)) * rw;
      const py = ((p.z + FIELD.halfW) / (FIELD.halfW * 2)) * rh;
      radarCtx.beginPath();
      radarCtx.arc(px, py, p.id === state.controlledIdx ? 3.4 : 2.3, 0, Math.PI * 2);
      radarCtx.fillStyle = p.team === "home" ? matchConfig.homeTeam.fill : matchConfig.awayTeam.fill;
      radarCtx.fill();
    });

    const bx = ((ball.x + FIELD.halfL) / (FIELD.halfL * 2)) * rw;
    const by = ((ball.z + FIELD.halfW) / (FIELD.halfW * 2)) * rh;
    radarCtx.beginPath();
    radarCtx.arc(bx, by, 2.8, 0, Math.PI * 2);
    radarCtx.fillStyle = "#facc15";
    radarCtx.fill();
  }

  document.getElementById("btnStartMatch").addEventListener("click", startWithLoadingScreen);
  document.getElementById("btnNextMatch").addEventListener("click", startWithLoadingScreen);
  document.getElementById("btnFtMenu").addEventListener("click", () => openHubTab("tabMatch"));

  function loop(nowMs) {
    if (state.screen === "playing") {
      updatePhysics();
      sync3DScene((nowMs || 0) * 0.001);
      renderer.render(scene, camera3D);
      drawTacticalRadar();
    }
    requestAnimationFrame(loop);
  }

  showOnlyScreen("title");
  refreshHubUI();
  loop(0);
});
