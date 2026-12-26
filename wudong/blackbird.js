// ============================================================================
// 乌鸫吃蚯蚓游戏 —— blackbird.js
//   第 6 版（2026）：
//     1) standardBird() 按雄性乌鸫参考图重做：圆胸昂首、加长橙黄喙、
//        侧面黄色眼圈、贴体叠羽翅膀、细长黑脚、收拢长尾；
//        保留 body/head/wingL/wingR/footL/footR/tail/eyeL/eyeR 返回接口，
//        原有迈步、扇翅、摆尾和转头动画无需改变。
//     2) 其余保持现状：地块接 textures/land3.png 贴图、无蚯蚓建模与啄食互动、
//        弧形薄片草堆（半径 1.05，高度约 0.85~2.1）。
//     3) 交互：WASD 移动、鼠标转视角、滚轮缩放、点击草丛飞过去。
// ============================================================================
import * as THREE from "three";

// ===== 内联共享工具库（原 birdkit 精简版）=====
const GROUND_SIZE = 44;          // 地块边长
const GROUND_TOP = 0.16;         // 地块草皮上表面高度
const BLACKBIRD_BODY_TILT_X = -THREE.MathUtils.degToRad(30); // 躯干长轴后低前高 30°
// 腿以髋部为支点，相对竖直方向朝头部前倾 25°。
const BLACKBIRD_LEG_BASE_X = -THREE.MathUtils.degToRad(25);

function toon(hex, opts = {}) {
  return new THREE.MeshToonMaterial({ color: hex, ...opts });
}
function pbr(hex, roughness = 0.6, metalness = 0.05, opts = {}) {
  return new THREE.MeshStandardMaterial({ color: hex, roughness, metalness, ...opts });
}

// 不规则椭圆体：按真实鸟类"椭圆体拼接"风格建模
function blob(rx, ry, rz, material, detail = 2, wobble = 0.05) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  if (wobble) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const n = 1 + wobble * Math.sin(x * 6.3 + z * 2.7) * Math.cos(y * 5.1 - z * 3.3);
      p.setXYZ(i, x * n, y * n, z * n);
    }
    g.computeVertexNormals();
  }
  const m = new THREE.Mesh(g, material);
  m.scale.set(rx, ry, rz);
  return m;
}
function cone(r, h, material, seg = 10) {
  return new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), material);
}
function cyl(rt, rb, h, material, seg = 10) {
  return new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), material);
}
function box(w, h, d, material) {
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
}
function shadow(root, cast = true, receive = true) {
  if (!root) return;
  root.traverse((o) => {
    if (o.isMesh) { o.castShadow = cast; o.receiveShadow = receive; }
  });
}
function disposeTree(root, extraMats = [], extraTexs = []) {
  const geos = new Set(), mats = new Set(), texs = new Set();
  const slots = ["map", "alphaMap", "emissiveMap", "normalMap", "envMap", "roughnessMap", "metalnessMap"];
  const dt = (t) => { if (t && t.isTexture && !texs.has(t)) { texs.add(t); t.dispose(); } };
  const dm = (m) => {
    if (!m || mats.has(m)) return;
    mats.add(m);
    for (const s of slots) if (m[s]) dt(m[s]);
    m.dispose();
  };
  root.traverse((o) => {
    if (o.geometry && !geos.has(o.geometry)) { geos.add(o.geometry); o.geometry.dispose(); }
    if (o.material) Array.isArray(o.material) ? o.material.forEach(dm) : dm(o.material);
  });
  extraMats.forEach(dm);
  extraTexs.forEach(dt);
  geos.clear(); mats.clear(); texs.clear();
}

// ---------- 乌鸫头部贴图：黑羽底 + 黄眼圈 + 瞳孔高光 ----------
function makeBlackbirdHeadTexture(baseHex = 0x17171a, ringHex = 0xf2c230, eyeHex = 0x08080a) {
  if (typeof document === "undefined") return null;

  const W = 2048;
  const H = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  const css = (hex) => "#" + ((hex >>> 0) & 0xffffff).toString(16).padStart(6, "0");

  ctx.fillStyle = css(baseHex);
  ctx.fillRect(0, 0, W, H);

  // 极弱的羽毛颗粒，避免头部是一块死板纯黑。
  for (let i = 0; i < 2600; i++) {
    const a = Math.random() * 0.05;
    ctx.fillStyle = Math.random() < 0.5
      ? `rgba(255,255,255,${a})`
      : `rgba(0,0,0,${a * 1.4})`;
    ctx.fillRect(Math.random() * W, Math.random() * H, 2 + Math.random() * 6, 1 + Math.random() * 2);
  }

  const frontX = W * 0.25;
  // 完整椭球使用整球 UV，眼睛位于前半球中线略上方。
  const eyeY = H * 0.455;
  const eyeXs = [W * (0.25 - 0.178), W * (0.25 + 0.178)];

  eyeXs.forEach((ex) => {
    // 黄色眼圈、深色瞳孔和高光全部画在球面 UV 上。
    ctx.fillStyle = css(ringHex);
    ctx.beginPath();
    ctx.arc(ex, eyeY, 60, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#2a2112";
    ctx.beginPath();
    ctx.arc(ex, eyeY, 50, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = css(eyeHex);
    ctx.beginPath();
    ctx.arc(ex, eyeY, 43, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(255,255,255,.88)";
    ctx.beginPath();
    ctx.arc(ex - 13, eyeY - 15, 11, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(255,255,255,.32)";
    ctx.beginPath();
    ctx.arc(ex + 14, eyeY + 13, 5, 0, Math.PI * 2);
    ctx.fill();
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

// ---------- 乌鸫翅膀贴图：深色底 + 沿翼长方向的竖向羽线 ----------
function makeBlackbirdWingTexture(baseHex = 0x17171a) {
  if (typeof document === "undefined") return null;

  const baseCss = "#" + ((baseHex >>> 0) & 0xffffff).toString(16).padStart(6, "0");

  const W = 512;
  const H = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  const base = ctx.createLinearGradient(0, 0, W, H);
  base.addColorStop(0, "#1d1d21");
  base.addColorStop(0.48, baseCss);
  base.addColorStop(1, "#111114");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);

  // 轻微颗粒，避免纯平。
  for (let i = 0; i < 1400; i++) {
    const a = Math.random() * 0.045;
    ctx.fillStyle = Math.random() < 0.5
      ? `rgba(255,255,255,${a})`
      : `rgba(0,0,0,${a * 1.4})`;
    ctx.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 3, 4 + Math.random() * 14);
  }

  // 竖线在 UV 重映射后沿翅膀长轴延伸，用来概括飞羽纹理。
  for (let i = 0; i < 26; i++) {
    const x = (i + 0.5) * W / 26 + (Math.random() - 0.5) * 12;
    const wiggle = (Math.random() - 0.5) * 24;
    ctx.beginPath();
    ctx.moveTo(x, -20);
    ctx.bezierCurveTo(
      x + wiggle * 0.35, H * 0.32,
      x - wiggle * 0.25, H * 0.68,
      x + wiggle, H + 20
    );
    ctx.strokeStyle = i % 2
      ? "rgba(112,108,116,.15)"
      : "rgba(0,0,0,.24)";
    ctx.lineWidth = i % 3 === 0 ? 4.5 : 2.2;
    ctx.lineCap = "round";
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

// ---------- 收拢翅膀的薄片轮廓：前缘圆、后缘长、翼尖收窄 ----------
function makeBlackbirdWingGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.17, 0.105);
  shape.bezierCurveTo(-0.03, 0.175, 0.28, 0.135, 0.50, 0.025);
  shape.bezierCurveTo(0.585, -0.020, 0.565, -0.085, 0.475, -0.125);
  shape.bezierCurveTo(0.250, -0.215, -0.060, -0.185, -0.185, -0.090);
  shape.bezierCurveTo(-0.235, -0.020, -0.225, 0.060, -0.17, 0.105);

  const depth = 0.030;
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    steps: 1,
    bevelEnabled: true,
    bevelThickness: 0.010,
    bevelSize: 0.010,
    bevelSegments: 2,
    curveSegments: 18
  });
  geometry.translate(0, 0, -depth / 2);

  // 让 UV 的 V 沿翼长方向、U 沿翼高方向，贴图竖线即沿飞羽方向。
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  const sx = box.max.x - box.min.x || 1;
  const sy = box.max.y - box.min.y || 1;
  const pos = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const u = (pos.getY(i) - box.min.y) / sy;
    const v = (pos.getX(i) - box.min.x) / sx;
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;

  // Shape 的 x 轴映射到鸟的 -Z（尾部），挤出厚度映射到 X。
  geometry.rotateY(Math.PI / 2);
  geometry.computeVertexNormals();
  return geometry;
}

// ---------- 乌鸫专用骨架：细椭圆身体、半椭球头、黄喙黄眼圈、贴图翼、细黑脚 ----------
// 仍返回 standardBird 的部位字段，方便沿用原有迈步 / 扇翅 / 转头动画。
// 坐标系：脚底 y≈0，鸟朝 +z（前方），头在上、尾在 -z。
function standardBird(cfg) {
  const {
    bodyHex = 0x17171a, wingHex = 0x17171a, bellyHex = 0x17171a,
    headHex = 0x17171a, beakHex = 0xf0a820, legHex = 0x26262a,
    tailHex = 0x17171a, eyeHex = 0x08080a, eyeRingHex = 0xf2c230,
    lowerBeakHex = 0xd18418, scale = 1
  } = cfg || {};
  const headTexture = makeBlackbirdHeadTexture(bodyHex, eyeRingHex, eyeHex);
  const wingTexture = makeBlackbirdWingTexture(bodyHex);
  const M = {
    body: toon(bodyHex),
    breast: toon(bellyHex),
    wing: wingTexture
      ? toon(0xffffff, { map: wingTexture, side: THREE.DoubleSide })
      : toon(wingHex, { side: THREE.DoubleSide }),
    wingCover: toon(0x202026),
    wingDark: toon(0x0f0f12),
    head: headTexture ? toon(0xffffff, { map: headTexture }) : toon(headHex),
    beak: toon(beakHex),
    lowerBeak: toon(lowerBeakHex),
    leg: toon(legHex),
    tail: toon(tailHex),
    eye: toon(eyeHex),
    eyeRing: toon(eyeRingHex),
    claw: toon(0x101013),
    highlight: new THREE.MeshBasicMaterial({ color: 0xffffff })
  };
  const group = new THREE.Group();

  // 细椭圆躯干：身体本身保持干净的拉长椭圆，仅在前端连接短颈。
  const BODY_CENTER_Y = 0.70;
  const BODY_RX = 0.27;
  const BODY_RY = 0.34;
  const BODY_RZ = 0.58;

  const body = new THREE.Group();
  body.position.set(0, BODY_CENTER_Y, 0);
  body.rotation.x = BLACKBIRD_BODY_TILT_X;

  const torso = new THREE.Mesh(new THREE.SphereGeometry(1, 56, 36), M.body);
  torso.scale.set(BODY_RX, BODY_RY, BODY_RZ);
  body.add(torso);

  // 拉长且前倾的脖子：上窄下宽，从躯干前端伸出后再接头部。
  const neck = cyl(0.190, 0.215, 0.38, M.body, 28);
  neck.position.set(0, 0.152, BODY_RZ * 0.798);
  neck.rotation.x = 0.58;
  body.add(neck);

  // 完整椭球头部向前上方拼到颈顶，头部后侧包住较窄的颈顶。
  const head = new THREE.Group();
  head.position.set(0, 0.320, BODY_RZ * 1.12);
  // 反向补偿躯干倾斜，使头部和喙基本保持水平；转头动画仍只改 head.rotation.y。
  head.rotation.x = -BLACKBIRD_BODY_TILT_X;

  const skull = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), M.head);
  skull.scale.set(0.232, 0.238, 0.248);
  head.add(skull);

  // 喙整体成组放大；上喙较厚，下喙较短较薄，喙尖略向下收。
  const beakGroup = new THREE.Group();
  beakGroup.scale.setScalar(1.22);
  head.add(beakGroup);

  const upperBeak = cone(0.053, 0.355, M.beak, 12);
  upperBeak.rotation.x = Math.PI / 2 + 0.035;
  upperBeak.scale.z = 0.56;
  upperBeak.position.set(0, -0.010, 0.282);
  beakGroup.add(upperBeak);

  const lowerBeak = cone(0.035, 0.27, M.lowerBeak, 10);
  lowerBeak.rotation.x = Math.PI / 2 - 0.015;
  lowerBeak.scale.z = 0.44;
  lowerBeak.position.set(0, -0.040, 0.244);
  beakGroup.add(lowerBeak);

  const mouthLine = box(0.011, 0.009, 0.235, M.wingDark);
  mouthLine.position.set(0, -0.033, 0.262);
  beakGroup.add(mouthLine);

  // 眼睛和黄眼圈已画进头部贴图；空节点仅保留动画/外部查询接口。
  const eyeL = new THREE.Object3D();
  const eyeR = new THREE.Object3D();
  head.add(eyeL);
  head.add(eyeR);
  body.add(head);
  group.add(body);

  // 薄片收拢翼：肩点为转轴，翼形由 ExtrudeGeometry 轮廓给出，羽纹用竖线贴图。
  const wingGeometry = makeBlackbirdWingGeometry();
  function makeWing(sign) {
    const pivot = new THREE.Group();
    pivot.position.set(sign * 0.245, 0.075, 0.020);

    const main = new THREE.Mesh(wingGeometry, M.wing);
    main.position.set(sign * 0.018, -0.030, -0.030);
    main.rotation.set(-0.04, 0, sign * 0.075);
    pivot.add(main);

    return pivot;
  }
  const wingL = makeWing(1), wingR = makeWing(-1);
  body.add(wingL); body.add(wingR);

  // 脚：髋部支点后移到躯干中后段下侧；腿仍朝头部前倾，脚趾反向补偿贴地。
  function makeFoot(sign) {
    const hipLocal = new THREE.Vector3(sign * 0.115, -BODY_RY * 0.68, -BODY_RZ * 0.30);
    hipLocal.applyEuler(body.rotation).add(body.position);

    const g = new THREE.Group();
    g.position.copy(hipLocal);
    g.userData.baseY = hipLocal.y;

    const ankleY = 0.035;
    const verticalDrop = Math.max(0.24, hipLocal.y - ankleY);
    const legLength = verticalDrop / Math.cos(Math.abs(BLACKBIRD_LEG_BASE_X));
    g.userData.legLength = legLength;

    const thighLength = Math.min(0.22, legLength * 0.42);
    const thigh = cyl(0.032, 0.043, thighLength, M.body, 8);
    thigh.position.y = -thighLength / 2;
    g.add(thigh);

    const shank = cyl(0.013, 0.018, legLength, M.leg, 7);
    shank.position.y = -legLength / 2;
    g.add(shank);

    const ankle = blob(0.022, 0.022, 0.022, M.leg, 1, 0);
    ankle.position.y = -legLength;
    g.add(ankle);

    // 父级腿组前倾时，脚趾组转回水平；走路摆动仍会自然带动脚趾。
    const toeRig = new THREE.Group();
    toeRig.position.y = -legLength;
    toeRig.rotation.x = -BLACKBIRD_LEG_BASE_X;
    g.userData.toeRig = toeRig;
    g.add(toeRig);

    function addToe(angleY, length, radius) {
      const toePivot = new THREE.Group();
      toePivot.rotation.y = angleY;

      const toe = cyl(radius * 0.65, radius, length, M.leg, 6);
      toe.rotation.x = Math.PI / 2;
      toe.position.z = length / 2;
      toePivot.add(toe);

      const claw = cone(radius * 1.25, 0.050, M.claw, 6);
      claw.rotation.x = Math.PI / 2;
      claw.position.set(0, -0.004, length + 0.018);
      toePivot.add(claw);

      toeRig.add(toePivot);
    }

    addToe(0, 0.205, 0.012);
    addToe(0.42, 0.175, 0.011);
    addToe(-0.42, 0.175, 0.011);
    addToe(Math.PI + sign * 0.10, 0.125, 0.010);

    return g;
  }
  const footL = makeFoot(1), footR = makeFoot(-1);
  group.add(footL); group.add(footR);

  // 尾：尾根接在细椭圆躯干后尖端，随躯干一起下压 30°；外部仍可单独摆尾。
  const tail = new THREE.Group();
  tail.position.set(0, 0.01, -BODY_RZ * 0.94);

  for (let i = -2; i <= 2; i++) {
    const feather = blob(
      0.052 - Math.abs(i) * 0.004,
      0.018,
      0.325 - Math.abs(i) * 0.012,
      M.tail,
      2,
      0.018
    );
    feather.position.set(i * 0.045, -Math.abs(i) * 0.006, -0.29);
    feather.rotation.set(0.07, i * 0.045, 0);
    tail.add(feather);
  }
  body.add(tail);

  group.scale.setScalar(scale);
  shadow(group, true, true);
  return { group, body, head, wingL, wingR, footL, footR, tail, eyeL, eyeR, materials: M };
}

// ---------- 弧形草叶：单位高度 1，向 +z 弯，带轻微扭转，顶点色由根到尖变亮 ----------
function bladeGeometry(bend, twist = 0.9, baseW = 0.105, seg = 6) {
  const pos = [], col = [], uv = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const y = t;
    const cz = bend * t * t;
    const w = baseW * Math.pow(1 - t, 0.70) + 0.005;
    const phi = twist * t;
    const dx = Math.cos(phi), dz = Math.sin(phi);
    pos.push(-w * dx, y, cz - w * dz, w * dx, y, cz + w * dz);
    const c = 0.52 + 0.48 * t;
    col.push(c, c, c, c, c, c);
    uv.push(0, t, 1, t);
  }
  for (let i = 0; i < seg; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// ---------- 相机跟随（鼠标位置驱动视角 + 平滑插值 + 滚轮缩放） ----------
function makeOrbitCamera(camera, dom, opts = {}) {
  const {
    yawSens = 2, pitchSens = 1, pitchBase = 0.52,
    pitchMin = -0.6, pitchMax = 5,
    distMin = 2, distMax = 24, distStart = 5
  } = opts;
  let yaw = 0, pitch = pitchBase, dist = distStart;
  let tYaw = 0, tPitch = pitchBase;
  let inCanvas = false;
  const _v = new THREE.Vector3();
  const onMove = (e) => {
    inCanvas = true;
    const r = dom.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
    const ny = -((e.clientY - r.top) / r.height) * 2 + 1;
    tYaw = -nx * yawSens;
    tPitch = Math.max(pitchMin, Math.min(pitchMax, pitchBase - ny * pitchSens));
  };
  const onLeave = () => { inCanvas = false; };
  const onWheel = (e) => {
    e.preventDefault();
    dist = Math.max(distMin, Math.min(distMax, dist + Math.sign(e.deltaY) * 1.2));
  };
  dom.addEventListener("pointermove", onMove);
  dom.addEventListener("pointerleave", onLeave);
  dom.addEventListener("wheel", onWheel, { passive: false });
  return {
    update(dt, target) {
      if (!inCanvas) { tYaw += (0 - tYaw) * Math.min(1, dt * 2); tPitch += (pitchBase - tPitch) * Math.min(1, dt * 2); }
      yaw += (tYaw - yaw) * (1 - Math.exp(-dt * 5));
      pitch += (tPitch - pitch) * (1 - Math.exp(-dt * 5));
      const cp = Math.cos(pitch), sp = Math.sin(pitch);
      _v.set(target.x + dist * cp * Math.sin(yaw), Math.max(0.2, target.y + dist * sp), target.z + dist * cp * Math.cos(yaw));
      camera.position.lerp(_v, 1 - Math.exp(-dt * 6));
      camera.lookAt(target);
    },
    setDistance(d) { dist = Math.max(distMin, Math.min(distMax, d)); },
    getDistance() { return dist; },
    destroy() {
      dom.removeEventListener("pointermove", onMove);
      dom.removeEventListener("pointerleave", onLeave);
      dom.removeEventListener("wheel", onWheel);
    }
  };
}
// ===== 内联结束 =====

export default function makeGame(birdUser, scene, camera, renderer) {
  const dom = renderer.domElement;
  const keys = () => (typeof window !== "undefined" ? window.keys : null) || {};
  const down = (code, k) => { const s = keys(); return !!(s[code] || s[k] || s[(k || "").toLowerCase()]); };

  let elapsed = 0, destroyed = false;
  const addedRoots = [], materials = [], textures = [], landables = [];
  let birdParts = null, birdPos = new THREE.Vector3();
  let raycaster = new THREE.Raycaster(), camCtl = null;
  const tufts = [];
  const TUFT_R = 1.05;
  let tipText = "WASD 移动，点击草丛飞过去";
  let gameWin = false;
  let supportY = GROUND_TOP, flying = false;
  let flyFrom = new THREE.Vector3(), flyTo = new THREE.Vector3(), flyT = 0, flyDur = 1;
  const hint = "乌鸫：WASD 移动、点击草丛飞过去";

  function init() {
    raycaster = new THREE.Raycaster();
    const maxAniso = renderer && renderer.capabilities && renderer.capabilities.getMaxAnisotropy
      ? renderer.capabilities.getMaxAnisotropy() : 4;

    // ---- 地块（草皮表层贴 textures/land3.png）----
    const g = new THREE.Group();
    const soilMat = toon(0x6e5c38);
    const grassSide = toon(0x5d8a34);
    const turfMat = pbr(0x86a45a, 0.95, 0.0);
    materials.push(soilMat, grassSide, turfMat);

    const texLoader = new THREE.TextureLoader();
    const landTex = texLoader.load("./textures/land3.png", () => {
      landTex.colorSpace = THREE.SRGBColorSpace;
      landTex.wrapS = THREE.RepeatWrapping;
      landTex.wrapT = THREE.RepeatWrapping;
      landTex.repeat.set(3, 3);
      landTex.anisotropy = maxAniso;
      turfMat.map = landTex;
      turfMat.color.set(0xffffff);
      turfMat.roughness = 1.0;
      turfMat.needsUpdate = true;
    }, undefined, () => { /* 加载失败：保留纯色草皮 */ });
    landTex.colorSpace = THREE.SRGBColorSpace;
    landTex.wrapS = THREE.RepeatWrapping;
    landTex.wrapT = THREE.RepeatWrapping;
    landTex.repeat.set(3, 3);
    landTex.anisotropy = maxAniso;
    textures.push(landTex);

    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(GROUND_SIZE, 1.1, GROUND_SIZE),
      [grassSide, grassSide, turfMat, soilMat, grassSide, grassSide]
    );
    slab.position.y = GROUND_TOP - 0.55;
    slab.receiveShadow = true;
    slab.name = "landable-ground";
    g.add(slab);
    landables.push(slab);
    shadow(slab, false, true);
    scene.add(g); addedRoots.push(g);

    // ---- 草堆：弧形薄片草叶（顶点色渐变 + 轻微扭转，双面）----
    const bladeTints = [0x4f8230, 0x5d9335, 0x6ba23e, 0x7aac48];
    const bladeMats = bladeTints.map((hex) => new THREE.MeshStandardMaterial({
      color: hex, roughness: 0.82, metalness: 0.0, vertexColors: true, side: THREE.DoubleSide
    }));
    materials.push(...bladeMats);
    const bladeGeos = [0.30, 0.55, 0.85, 1.20, 1.55].map((b) => bladeGeometry(b, 0.85 + b * 0.25, 0.105));

    const tuftSpots = [];
    for (let i = 0; i < 12; i++) {
      let x = 0, z = 0, tries = 0;
      do {
        x = (Math.random() * 2 - 1) * (GROUND_SIZE / 2 - 5);
        z = (Math.random() * 2 - 1) * (GROUND_SIZE / 2 - 5);
        tries++;
      } while (tries < 40 && (tuftSpots.some(p => Math.hypot(p.x - x, p.z - z) < 7.5) || Math.hypot(x, z - 6) < 5));
      tuftSpots.push({ x, z });

      const tuft = new THREE.Group();
      tuft.position.set(x, GROUND_TOP, z);

      const nBlade = 36;
      for (let k = 0; k < nBlade; k++) {
        const ang = Math.random() * Math.PI * 2;
        const rNorm = Math.pow(Math.random(), 0.65);
        const rad = rNorm * TUFT_R;
        const h = (0.85 + Math.random() * 0.55) * (1.45 - 0.45 * rNorm);
        const gi = Math.min(bladeGeos.length - 1, Math.floor(Math.random() * bladeGeos.length));
        const mesh = new THREE.Mesh(bladeGeos[gi], bladeMats[k % bladeMats.length]);
        mesh.scale.set(0.95 + Math.random() * 0.7, h, h);
        mesh.position.set(Math.cos(ang) * rad, 0, Math.sin(ang) * rad);
        mesh.rotation.y = Math.PI / 2 - ang + (Math.random() - 0.5) * 0.6;
        mesh.castShadow = true;
        mesh.receiveShadow = false;
        tuft.add(mesh);
      }
      for (let k = 0; k < 8; k++) {
        const ang = Math.random() * Math.PI * 2;
        const rad = Math.random() * TUFT_R * 0.55;
        const mesh = new THREE.Mesh(bladeGeos[0], bladeMats[k % bladeMats.length]);
        mesh.scale.set(1.4, 0.45 + Math.random() * 0.25, 0.45 + Math.random() * 0.25);
        mesh.position.set(Math.cos(ang) * rad, 0, Math.sin(ang) * rad);
        mesh.rotation.y = Math.PI / 2 - ang + (Math.random() - 0.5) * 1.2;
        mesh.castShadow = true;
        tuft.add(mesh);
      }

      scene.add(tuft); addedRoots.push(tuft);
      tufts.push({ group: tuft, x, z, radius: TUFT_R });
    }

    // ---- 乌鸫（撤回最初：standardBird 骨架 + 黄色眼圈 + scale 1）----
    birdParts = standardBird({
      bodyHex: 0x17171a, wingHex: 0x17171a, bellyHex: 0x17171a,
      headHex: 0x17171a, beakHex: 0xe8a326, legHex: 0x26262a,
      tailHex: 0x17171a, eyeHex: 0x0d0d0d, scale: 1
    });
    // 黄眼圈已在 standardBird() 内按头部侧面朝向构建，无需再叠加正面圆片。
    scene.add(birdParts.group); addedRoots.push(birdParts.group);
    birdPos.set(0, GROUND_TOP, 6);
    supportY = GROUND_TOP;

    camCtl = makeOrbitCamera(camera, dom, {
      yawSens: 2, pitchSens: 1, pitchBase: 0.5,
      pitchMin: -0.4, pitchMax: 1.4, distMin: 4, distMax: 26, distStart: 10
    });
  }

  function onPointerDown(e) {
    if (e.button !== 0) return;
    const rect = dom.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(tufts.map(t => t.group), true);
    if (hit.length) {
      let t = hit[0].object;
      while (t.parent && !tufts.some(tu => tu.group === t)) t = t.parent;
      const tuft = tufts.find(tu => tu.group === t);
      if (tuft) {
        const dirXZ = new THREE.Vector3(tuft.x - birdPos.x, 0, tuft.z - birdPos.z);
        if (dirXZ.lengthSq() < 1e-4) dirXZ.set(1, 0, 0);
        dirXZ.normalize();
        flyFrom.copy(birdPos);
        flyTo.set(
          tuft.x - dirXZ.x * (tuft.radius + 0.5),
          GROUND_TOP,
          tuft.z - dirXZ.z * (tuft.radius + 0.5)
        );
        flyT = 0; flyDur = Math.max(0.4, flyFrom.distanceTo(flyTo) / 16); flying = true;
      }
    }
  }
  dom.addEventListener("pointerdown", onPointerDown);

  function update(dt) {
    if (destroyed) return;
    elapsed += dt;
    tipText = "WASD 移动，点击草丛飞过去";

    let mv = new THREE.Vector3();
    if (flying) {
      flyT += dt / flyDur;
      const t = Math.min(1, flyT);
      birdPos.lerpVectors(flyFrom, flyTo, t);
      birdPos.y += Math.sin(t * Math.PI) * 1.5;
      if (t >= 1) { birdPos.copy(flyTo); flying = false; supportY = flyTo.y; }
    } else {
      raycaster.set(new THREE.Vector3(birdPos.x, birdPos.y + 0.8, birdPos.z), new THREE.Vector3(0, -1, 0));
      raycaster.far = 3;
      const hs = raycaster.intersectObjects(landables, false);
      raycaster.far = Infinity;
      for (const h of hs) if (h.point.y <= birdPos.y + 0.4) { supportY = h.point.y; break; }
      const dir = new THREE.Vector3(); camera.getWorldDirection(dir); dir.y = 0; dir.normalize();
      const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
      if (down("KeyW", "w") || down("ArrowUp", "arrowup")) mv.add(dir);
      if (down("KeyS", "s") || down("ArrowDown", "arrowdown")) mv.sub(dir);
      if (down("KeyD", "d") || down("ArrowRight", "arrowright")) mv.add(right);
      if (down("KeyA", "a") || down("ArrowLeft", "arrowleft")) mv.sub(right);
      if (mv.lengthSq() > 0) {
        mv.normalize().multiplyScalar(6 * dt);
        birdPos.x = THREE.MathUtils.clamp(birdPos.x + mv.x, -GROUND_SIZE / 2 + 1, GROUND_SIZE / 2 - 1);
        birdPos.z = THREE.MathUtils.clamp(birdPos.z + mv.z, -GROUND_SIZE / 2 + 1, GROUND_SIZE / 2 - 1);
        birdPos.y = supportY;
        birdParts.group.rotation.y = Math.atan2(mv.x, mv.z);
      } else {
        birdPos.y = supportY;
      }
    }

    // 走路时双腿只做小幅度前后摆；补偿髋部高度并让脚趾保持水平，避免抬脚抬高。
    const walking = !flying && mv.lengthSq() > 0;
    const stride = walking ? Math.sin(elapsed * 10) * 0.28 : 0;
    const animateFoot = (foot, angle) => {
      const ud = foot.userData || {};
      const base = BLACKBIRD_LEG_BASE_X;
      const len = ud.legLength || 0;
      foot.rotation.x = angle;
      if (len && typeof ud.baseY === "number") {
        foot.position.y = ud.baseY - len * Math.cos(base) + len * Math.cos(angle);
      }
      if (ud.toeRig) ud.toeRig.rotation.x = -angle;
    };
    animateFoot(birdParts.footL, BLACKBIRD_LEG_BASE_X + stride);
    animateFoot(birdParts.footR, BLACKBIRD_LEG_BASE_X - stride);

    const flap = flying ? Math.sin(elapsed * 14) * 0.8 : 0.05 * Math.sin(elapsed * 2);
    birdParts.wingL.rotation.z = 0.15 + flap;
    birdParts.wingR.rotation.z = -0.15 - flap;
    birdParts.tail.rotation.x = flying ? -0.22 : 0;
    birdParts.head.rotation.y = Math.sin(elapsed * 0.7) * 0.15;
    birdParts.group.position.copy(birdPos);

    camCtl.update(dt, new THREE.Vector3(birdPos.x, birdPos.y + 0.5, birdPos.z));
  }

  function draw() {}

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    dom.removeEventListener("pointerdown", onPointerDown);
    camCtl && camCtl.destroy();
    for (const r of addedRoots) { disposeTree(r, [], []); scene.remove(r); }
    for (const m of materials) { try { m.dispose(); } catch (_) {} }
    for (const t of textures) { try { t.dispose(); } catch (_) {} }
    addedRoots.length = 0; materials.length = 0; textures.length = 0;
    landables.length = 0; tufts.length = 0;
    if (typeof window !== "undefined" && typeof window.__gameStopLoop === "function") window.__gameStopLoop();
  }

  const api = {
    hint, init, update, draw, destroy,
    pointer(x, y) {},
    get tipText() { return tipText; },
    get gameWin() { return gameWin; }
  };
  return api;
}
