// ============================================================================
// 朱颈斑鸠挑绿豆游戏 —— 建模 + 挑豆交互模块（第3版，按脚本-珠颈斑鸠.docx）
//   保留第2版建模：Lathe 陶瓷碗（蓝瓷纹+拉坯同心纹+清漆釉面）+ makeBeanTexture 豆皮贴图
//   + InstancedMesh 实例化 + shakeNear 周围豆子翻动物理 + 滚轮缩放 + disposeTree 释放。
//   按脚本调整：燕麦/小米/绿豆 3 种共 50 粒（绿豆至少 20）；珠颈斑鸠第一视角；
//   点击谷物即消失（被食用），点满 20 次结束；暴露 greenEaten 供计数器显示。
// ============================================================================
// 【第3版·当前】沿用第2版碗建模+贴图+实例化+物理；豆子回到 3 种 50 粒；第一视角；脚本细节功能。
// 【第2版】Lathe 陶瓷碗+质感；四类豆子建模+实例化多层铺满；初始视角顶满上下。
// 【第1版】基础圆柱碗 + 燕麦/小米/绿豆 50 粒。
// ============================================================================
import * as THREE from "three";

// ===== 内联共享工具库 birdkit（原 birdkit.js）=====
// ============================================================================
// birdkit.js — 7 个小游戏共享的建模 / 工具函数库
//   依赖外层 importmap 提供的 "three"。
//   所有函数均为纯工具，不创建 Scene / Renderer / Light（光照统一由 HTML 外壳提供）。
// ============================================================================

// 全局尺度基准（与白鹡鸰游戏一致）
const GROUND_SIZE = 44;          // 地块边长
const HOUSE_H = 18;              // 白鹡鸰房子高度（10*1.8）
const HALF_HOUSE_H = 9;          // 房子一半高

// ---------- 材质 ----------
function toon(hex, opts = {}) {
  return new THREE.MeshToonMaterial({ color: hex, ...opts });
}
function lambert(hex, opts = {}) {
  return new THREE.MeshLambertMaterial({ color: hex, ...opts });
}
function shiny(hex, opts = {}) {
  return new THREE.MeshStandardMaterial({ color: hex, metalness: 0.55, roughness: 0.35, ...opts });
}

// ---------- 不规则椭圆体：按真实鸟类"椭圆体拼接"风格建模 ----------
// rx/ry/rz 为三个方向半径；detail 控制细分（越高越圆滑）。顶点做轻微扰动，避免死板球体。
function blob(rx, ry, rz, material, detail = 2, wobble = 0.05) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = 1 + wobble * Math.sin(x * 6.3 + z * 2.7) * Math.cos(y * 5.1 - z * 3.3);
    p.setXYZ(i, x * n, y * n, z * n);
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, material);
  m.scale.set(rx, ry, rz);
  return m;
}

// 圆锥（喙 / 冠羽 / 稻穗尖等）
function cone(r, h, material, seg = 10) {
  return new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), material);
}
// 圆柱（腿 / 树枝 / 杆）
function cyl(rt, rb, h, material, seg = 10) {
  return new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), material);
}
// 细长盒子（草秆 / 电线）
function box(w, h, d, material) {
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
}

// ---------- 阴影 ----------
function shadow(root, cast = true, receive = true) {
  if (!root) return;
  root.traverse((o) => {
    if (o.isMesh) { o.castShadow = cast; o.receiveShadow = receive; }
  });
}

// ---------- 递归释放几何 / 材质 / 贴图（含去重） ----------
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

// ---------- 可复用的"标准鸟"骨架：返回一组拆好部位、便于单独做动画 ----------
// 参数 bodyHex（躯干色）、wingHex、bellyHex、headHex、beakHex、legHex、tailHex、scale
// 返回 { group, head, body, wingL, wingR, footL, footR, tail, eyeL, eyeR }
// 坐标系：脚底 y≈0，鸟朝 +z（前方），头在上、尾在 -z。
function standardBird(cfg) {
  const {
    bodyHex = 0x8a6a3a, wingHex = 0x6f4f28, bellyHex = 0xe8dcc0,
    headHex = 0x8a6a3a, beakHex = 0x2b2b28, legHex = 0x6b5a3a,
    tailHex = 0x6f4f28, eyeHex = 0x141414, scale = 1
  } = cfg || {};
  const M = {
    body: toon(bodyHex), wing: toon(wingHex), belly: toon(bellyHex),
    head: toon(headHex), beak: toon(beakHex), leg: toon(legHex),
    tail: toon(tailHex), eye: toon(eyeHex)
  };
  const group = new THREE.Group();

  // 躯干（不规则椭圆体）
  const body = new THREE.Group();
  const torso = blob(0.34, 0.32, 0.5, M.body, 3, 0.04);
  torso.position.y = 0.5;
  body.add(torso);
  const belly = blob(0.28, 0.24, 0.42, M.belly, 3, 0.03);
  belly.position.set(0, 0.44, 0.06);
  body.add(belly);
  group.add(body);

  // 头（独立 pivot，可转头 / 点头）
  const head = new THREE.Group();
  head.position.set(0, 0.82, 0.16);
  const skull = blob(0.25, 0.25, 0.26, M.head, 3, 0.03);
  head.add(skull);
  const beak = cone(0.09, 0.26, M.beak, 8);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, -0.02, 0.3);
  head.add(beak);
  const eyeL = blob(0.052, 0.052, 0.052, M.eye, 2, 0), eyeR = blob(0.052, 0.052, 0.052, M.eye, 2, 0);
  eyeL.position.set(0.19, 0.05, 0.14); eyeR.position.set(-0.19, 0.05, 0.14);
  head.add(eyeL); head.add(eyeR);
  group.add(head);

  // 翅膀（肩点为转轴，绕 z 扇动）
  function makeWing(sign) {
    const pivot = new THREE.Group();
    pivot.position.set(sign * 0.3, 0.6, 0);
    const w = blob(0.1, 0.26, 0.42, M.wing, 3, 0.04);
    w.position.set(sign * 0.06, -0.05, -0.04);
    w.rotation.z = sign * 0.18;
    pivot.add(w);
    return pivot;
  }
  const wingL = makeWing(1), wingR = makeWing(-1);
  group.add(wingL); group.add(wingR);

  // 脚（细长腿 + 趾，拆成独立 Group 可摆动）
  function makeFoot(sign) {
    const g = new THREE.Group();
    g.position.set(sign * 0.14, 0.24, 0.02);
    const shank = cyl(0.022, 0.022, 0.26, M.leg, 6);
    shank.position.y = -0.12;
    g.add(shank);
    for (let i = -1; i <= 1; i++) {
      const toe = box(0.02, 0.02, 0.13, M.leg);
      toe.position.set(i * 0.035, -0.25, 0.05);
      g.add(toe);
    }
    return g;
  }
  const footL = makeFoot(1), footR = makeFoot(-1);
  group.add(footL); group.add(footR);

  // 尾巴（独立 pivot，绕 x 摆动）
  const tail = new THREE.Group();
  tail.position.set(0, 0.5, -0.42);
  const tf = blob(0.16, 0.07, 0.34, M.tail, 2, 0.03);
  tf.position.set(0, 0, -0.18);
  tail.add(tf);
  group.add(tail);

  group.scale.setScalar(scale);
  shadow(group, true, true);
  return { group, body, head, wingL, wingR, footL, footR, tail, eyeL, eyeR, materials: M };
}

// ---------- 稻田：铺满稻子（供斑文鸟 / 找田鹨复用） ----------
// 返回 { group, ground, stalks }（stalks 供交互/碰撞参考）
function makeRiceField(opts = {}) {
  const {
    size = GROUND_SIZE, riceH = HALF_HOUSE_H, count = 900,
    soilHex = 0x6b5a34, topHex = 0x7fa23e,
    riceHexes = [0x8fae3e, 0xa6bd4c, 0x9db646, 0xb2c85a]
  } = opts;
  const group = new THREE.Group();
  const soilMat = toon(soilHex), topMat = toon(topHex);
  // 泥土底座 + 草色表层
  const base = new THREE.Mesh(new THREE.BoxGeometry(size, 1.2, size), soilMat);
  base.position.y = -0.6;
  base.receiveShadow = true;
  group.add(base);
  const surface = new THREE.Mesh(new THREE.BoxGeometry(size, 0.25, size), topMat);
  surface.position.y = 0.02;
  surface.receiveShadow = true;
  surface.name = "landable-ground";
  group.add(surface);

  // 稻子：细秆 + 顶部稻穗，随机分布、随机高度（约 riceH），略微倾斜
  const riceMats = riceHexes.map(h => toon(h));
  const earMat = toon(0xd9c25a);
  const stalkGeo = new THREE.CylinderGeometry(0.018, 0.03, 1, 4);
  const earGeo = new THREE.ConeGeometry(0.07, 0.5, 5);
  const half = size / 2 - 1;
  for (let i = 0; i < count; i++) {
    const x = (Math.random() * 2 - 1) * half;
    const z = (Math.random() * 2 - 1) * half;
    const h = riceH * (0.75 + Math.random() * 0.35);
    const stalk = new THREE.Mesh(stalkGeo, riceMats[i % riceMats.length]);
    stalk.scale.y = h;
    stalk.position.set(x, h / 2 + 0.1, z);
    stalk.rotation.z = (Math.random() - 0.5) * 0.18;
    stalk.rotation.x = (Math.random() - 0.5) * 0.18;
    group.add(stalk);
    if (i % 2 === 0) {
      const ear = new THREE.Mesh(earGeo, earMat);
      ear.position.set(x + Math.sin(stalk.rotation.z) * h * 0.5, h + 0.15, z);
      ear.rotation.z = stalk.rotation.z;
      group.add(ear);
    }
  }
  return { group, ground: surface, base };
}

// ---------- 相机跟随（鼠标位置驱动视角 + 平滑插值 + 滚轮缩放） ----------
// 返回一个控制器对象，update(dt, targetVec3) 每帧调用；destroy 时 remove 监听。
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

// ---------- 通用射线拾取：屏幕坐标 -> NDC ----------
function toNDC(e, dom) {
  const r = dom.getBoundingClientRect();
  return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
}

// ---------- 简洁的正弦上下浮动（供收集物 / 巢材） ----------
function bobY(obj, baseY, t, amp = 0.12, speed = 2, phase = 0) {
  obj.position.y = baseY + Math.sin(t * speed + phase) * amp;
}
// ===== 内联结束 =====

// ============================================================================
// 碗与豆子专用工具
// ============================================================================
const BOWL_R = 18.78;            // 碗沿外半径（顶部口沿）
const BOWL_LIP_Y = 1.0;          // 碗沿高度
const BOWL_SCALE = 0.8;          // 盘子整体缩放（缩小盘子让谷物显得更满）

// 碗内表面高度：与 Lathe 内壁剖面一致（近似二次曲线）
function bowlFloorY(r) {
  return 0.0028 * r * r;
}

// 豆子贴图：纵向渐变 + 细斑点 + 种脐，给豆皮一点质感
function makeBeanTexture(colors, hilum) {
  const cv = document.createElement("canvas");
  cv.width = 256; cv.height = 256;
  const x = cv.getContext("2d");
  const g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, colors.light);
  g.addColorStop(0.45, colors.base);
  g.addColorStop(1, colors.dark);
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  // 细碎斑点
  for (let i = 0; i < 280; i++) {
    const px = Math.random() * 256, py = Math.random() * 256;
    x.fillStyle = Math.random() < 0.5 ? "rgba(255,255,255,0.055)" : "rgba(0,0,0,0.05)";
    x.beginPath(); x.arc(px, py, 0.6 + Math.random() * 1.5, 0, Math.PI * 2); x.fill();
  }
  if (hilum) {
    x.save();
    x.translate(128, 128);
    x.rotate(hilum.rot || 0);
    x.fillStyle = hilum.color;
    x.beginPath();
    x.ellipse(0, 0, hilum.w, hilum.h, 0, 0, Math.PI * 2);
    x.fill();
    if (hilum.edge) {
      x.strokeStyle = hilum.edge;
      x.lineWidth = 1.5;
      x.stroke();
    }
    x.restore();
  }
  const t = new THREE.CanvasTexture(cv);
  if ("colorSpace" in t && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// 白陶瓷碗贴图：Lathe UV 的 v 沿剖面 → 画横向条带即得同心拉坯纹/蓝瓷线/内外釉面
function makeBowlTexture() {
  const cv = document.createElement("canvas");
  cv.width = 512; cv.height = 512;
  const x = cv.getContext("2d");
  // v -> 画布 y（CanvasTexture flipY，v=0 在画布底部）
  function band(v0, v1) {
    const y0 = (1 - v1) * 512;
    const y1 = (1 - v0) * 512;
    return { y: y0, h: y1 - y0 };
  }
  x.fillStyle = "#f8f6f1"; x.fillRect(0, 0, 512, 512);

  // 内壁/碗底（v 0~0.315）：暖瓷白渐变
  const interior = band(0, 0.315);
  const gi = x.createLinearGradient(0, interior.y, 0, interior.y + interior.h);
  gi.addColorStop(0, "#f2eee5");
  gi.addColorStop(0.4, "#fbf9f4");
  gi.addColorStop(1, "#fbf8f1");
  x.fillStyle = gi; x.fillRect(0, interior.y, 512, interior.h);
  // 同心拉坯细纹
  for (let yy = interior.y + 2; yy < interior.y + interior.h; yy += 5) {
    x.fillStyle = "rgba(120,108,90,0.035)";
    x.fillRect(0, yy, 512, 1.2);
  }
  // 靠沿暗环（内壁转折阴影）
  const shadowBand = band(0.27, 0.315);
  const gs = x.createLinearGradient(0, shadowBand.y, 0, shadowBand.y + shadowBand.h);
  gs.addColorStop(0, "rgba(88,78,62,0.22)");
  gs.addColorStop(1, "rgba(88,78,62,0)");
  x.fillStyle = gs; x.fillRect(0, shadowBand.y, 512, shadowBand.h);
  // 青花蓝瓷装饰双线
  const blue1 = band(0.286, 0.300);
  x.fillStyle = "rgba(62,94,148,0.88)";
  x.fillRect(0, blue1.y, 512, blue1.h);
  const blue2 = band(0.305, 0.311);
  x.fillStyle = "rgba(62,94,148,0.55)";
  x.fillRect(0, blue2.y, 512, blue2.h);

  // 口沿（v 0.315~0.42）：高亮釉白
  const lip = band(0.315, 0.42);
  const gl = x.createLinearGradient(0, lip.y, 0, lip.y + lip.h);
  gl.addColorStop(0, "#ffffff");
  gl.addColorStop(0.5, "#fdfcf9");
  gl.addColorStop(1, "#efebe2");
  x.fillStyle = gl; x.fillRect(0, lip.y, 512, lip.h);

  // 外壁（v 0.42~1）：暖灰白，带自然阴影
  const outer = band(0.42, 1);
  const go = x.createLinearGradient(0, outer.y, 0, outer.y + outer.h);
  go.addColorStop(0, "#eae6dd");
  go.addColorStop(0.5, "#dfdacf");
  go.addColorStop(1, "#cfc9bf");
  x.fillStyle = go; x.fillRect(0, outer.y, 512, outer.h);

  // 釉面细斑
  for (let i = 0; i < 400; i++) {
    const px = Math.random() * 512, py = Math.random() * 512;
    x.fillStyle = Math.random() < 0.5 ? "rgba(110,100,84,0.06)" : "rgba(255,255,255,0.10)";
    x.beginPath(); x.arc(px, py, 0.7 + Math.random() * 1.6, 0, Math.PI * 2); x.fill();
  }

  const t = new THREE.CanvasTexture(cv);
  if ("colorSpace" in t && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// ===== 脚本参数（脚本-珠颈斑鸠.docx）=====
const TOTAL_BEANS = 560;       // 杂粮总数（1-2 层堆叠铺放，尽量填满）
const GREEN_MIN = 75;          // 绿豆至少 75 粒（占比约13%，调高）
const CLICKS_TO_END = 20;      // 点击 20 次谷物后游戏结束
const BEAN_TYPES_LABEL = { oat: "燕麦", millet: "小米", mung: "绿豆" };

export default function makeGame(birdUser, scene, camera, renderer) {
  const dom = renderer.domElement;
  let elapsed = 0, destroyed = false;
  const addedRoots = [], materials = [], textures = [];
  let raycaster = new THREE.Raycaster();
  let tipText = "古菇顾想吃绿豆，把绿豆挑出来吧！";
  let gameWin = false, greenEaten = 0, totalClicks = 0;

  // 第一视角相机控制（沿视角方向缩放，保留原版滚轮放大缩小机制）
  const camDir = new THREE.Vector3(0, 0.5, 1).normalize();   // 从盘子前方低角度看向碗（视角略上仰）
  const camTarget = new THREE.Vector3(0, BOWL_LIP_Y * BOWL_SCALE, 0);
  let camDist = 24;

  function updateCamera() {
    camera.position.copy(camTarget).addScaledVector(camDir, camDist);
    camera.lookAt(camTarget);
  }

  // 顶层豆子物理状态（保留原版 InstancedMesh + entries + active 物理模拟）
  const topEntries = [];
  const topMeshes = [];
  const active = new Set();
  const dummy = new THREE.Object3D();

  const hint = "古菇顾挑绿豆：第一视角点击绿豆，滚轮放大/缩小，点击 20 次谷物后结束";

  function init() {
    raycaster = new THREE.Raycaster();

    // ---- 白陶瓷碗：Lathe 旋转体建模 + 釉面清漆质感（原版建模，原封不动）----
    const bowlProfile = [
      new THREE.Vector2(0.00, 0.00),
      new THREE.Vector2(4.50, 0.06),
      new THREE.Vector2(8.00, 0.18),
      new THREE.Vector2(11.50, 0.37),
      new THREE.Vector2(14.50, 0.59),
      new THREE.Vector2(16.80, 0.79),
      new THREE.Vector2(18.10, 0.94),   // 内沿口
      new THREE.Vector2(18.55, 1.00),   // 口沿顶
      new THREE.Vector2(18.78, 0.90),   // 外翻唇
      new THREE.Vector2(18.50, 0.66),
      new THREE.Vector2(17.40, 0.24),
      new THREE.Vector2(15.60, -0.32),
      new THREE.Vector2(13.00, -0.86),
      new THREE.Vector2(11.00, -1.22),
      new THREE.Vector2(10.35, -1.34),  // 圈足外
      new THREE.Vector2(9.95, -1.36),
      new THREE.Vector2(9.60, -1.20),
      new THREE.Vector2(9.20, -0.96),   // 圈足内
      new THREE.Vector2(6.00, -0.96),
      new THREE.Vector2(0.00, -1.00)
    ];
    const bowlTex = makeBowlTexture();
    textures.push(bowlTex);
    const ceramic = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: bowlTex,
      roughness: 0.22,
      metalness: 0.0,
      clearcoat: 0.85,
      clearcoatRoughness: 0.16,
      side: THREE.DoubleSide
    });
    materials.push(ceramic);
    const dish = new THREE.Group();
    const bowl = new THREE.Mesh(new THREE.LatheGeometry(bowlProfile, 96), ceramic);
    bowl.castShadow = true;
    bowl.receiveShadow = true;
    dish.add(bowl);
    dish.scale.setScalar(BOWL_SCALE);
    scene.add(dish);
    addedRoots.push(dish);

    // ---- 三种杂粮贴图：燕麦 / 小米 / 绿豆（原版 makeBeanTexture）----
    const mungTex = makeBeanTexture(
      { light: "#88b45c", base: "#578f39", dark: "#356423" },
      { color: "rgba(246,251,236,0.95)", w: 10, h: 4.5, rot: 0.25, edge: "rgba(40,70,25,0.35)" }
    );
    const oatTex = makeBeanTexture(
      { light: "#f0e0a8", base: "#e6c878", dark: "#b89a52" },
      { color: "rgba(110,80,35,0.42)", w: 2, h: 24, rot: 0 }   // 燕麦纵沟暗线
    );
    const milletTex = makeBeanTexture(
      { light: "#fde880", base: "#f0d040", dark: "#c4a820" }, null
    );
    textures.push(mungTex, oatTex, milletTex);

    const mungMat = new THREE.MeshStandardMaterial({ map: mungTex, roughness: 0.42, metalness: 0.02 });
    const oatMat = new THREE.MeshStandardMaterial({ map: oatTex, roughness: 0.55, metalness: 0.0 });
    const milletMat = new THREE.MeshStandardMaterial({ map: milletTex, roughness: 0.50, metalness: 0.0 });
    materials.push(mungMat, oatMat, milletMat);

    // 几何体（沿用原版尺寸，与碗半径 18.78 匹配）
    const geoMung = new THREE.SphereGeometry(1, 20, 14); geoMung.scale(0.50, 0.46, 0.44);   // 绿豆：圆润椭圆（提高段数+近球形）
    const geoOat = new THREE.SphereGeometry(1, 16, 12); geoOat.scale(1.15, 0.26, 0.20);      // 燕麦：细长扁平椭圆片（更像燕麦，去掉胶囊圆头）
    const geoMillet = new THREE.SphereGeometry(1, 18, 14); geoMillet.scale(0.34, 0.32, 0.30); // 小米：略椭圆圆粒（更圆滑+略大可见）

    const TYPES = {
      mung:   { geo: geoMung,   mat: mungMat,   hh: 0.46 },
      oat:    { geo: geoOat,    mat: oatMat,    hh: 0.26 },
      millet: { geo: geoMillet, mat: milletMat, hh: 0.32 }
    };

    // ---- 分配种类：先 20 颗绿豆，剩 30 颗在燕麦/小米间随机，再打乱 ----
    const types = [];
    for (let i = 0; i < GREEN_MIN; i++) types.push("mung");
    for (let i = 0; i < TOTAL_BEANS - GREEN_MIN; i++) {
      types.push(Math.random() < 0.5 ? "oat" : "millet");
    }
    for (let i = types.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = types[i]; types[i] = types[j]; types[j] = t;
    }

    function addBeanInstance(mesh, i, x, y, z, s, tiltX, rotY, tiltZ) {
      dummy.position.set(x, y, z);
      dummy.rotation.set(tiltX, rotY, tiltZ);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }

    // ---- 按种类建 InstancedMesh，单层铺在碗内（网格加速 + 最小间距拒绝采样，避免穿模）----
    const counts = { mung: 0, oat: 0, millet: 0 };
    types.forEach(t => counts[t]++);

    // 最小中心间距：保证豆子互不穿插；允许 1-2 层堆叠（冲突时叠到上层）
    const MIN_DIST = 1.1;
    const CELL = MIN_DIST;
    const PLATE_MAXR = 17.2 * BOWL_SCALE;        // 铺放最大半径
    const G_ORIGIN = -PLATE_MAXR - CELL;
    const G_N = Math.ceil((PLATE_MAXR * 2) / CELL) + 2;
    const gridCells = new Array(G_N * G_N);       // 每个 cell 存 [{x,z,topY,layer}, ...]
    function cellIdx(x, z) {
      return {
        cx: Math.floor((x - G_ORIGIN) / CELL),
        cz: Math.floor((z - G_ORIGIN) / CELL)
      };
    }
    // 查 (x,z) 附近冲突豆子：返回是否有冲突 + 可堆叠的最高柱（layer<2）
    function findStack(x, z) {
      const { cx, cz } = cellIdx(x, z);
      let best = null, conflict = false;
      for (let gz = cz - 1; gz <= cz + 1; gz++) {
        for (let gx = cx - 1; gx <= cx + 1; gx++) {
          if (gx < 0 || gx >= G_N || gz < 0 || gz >= G_N) continue;
          const cell = gridCells[gz * G_N + gx];
          if (!cell) continue;
          for (let k = 0; k < cell.length; k++) {
            const dx = cell[k].x - x, dz = cell[k].z - z;
            if (dx * dx + dz * dz < MIN_DIST * MIN_DIST) {
              conflict = true;
              if (cell[k].layer < 2 && (!best || cell[k].topY > best.topY)) best = cell[k];
            }
          }
        }
      }
      return { conflict, best };
    }
    function markCell(x, z, topY, layer) {
      const { cx, cz } = cellIdx(x, z);
      if (cx < 0 || cx >= G_N || cz < 0 || cz >= G_N) return;
      const i = cz * G_N + cx;
      if (!gridCells[i]) gridCells[i] = [];
      gridCells[i].push({ x, z, topY, layer });
    }

    for (const kind of ["mung", "oat", "millet"]) {
      const cnt = counts[kind];
      if (!cnt) continue;
      const T = TYPES[kind];
      const mesh = new THREE.InstancedMesh(T.geo, T.mat, cnt);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.userData.entries = new Array(cnt);
      mesh.userData.beanType = kind;
      scene.add(mesh);
      addedRoots.push(mesh);
      topMeshes.push(mesh);

      let placed = 0;
      for (let i = 0; i < types.length && placed < cnt; i++) {
        if (types[i] !== kind) continue;
        const s = 0.92 + Math.random() * 0.22;       // 这颗豆子的缩放
        const hh = T.hh * s;                          // 这颗豆子的竖直半高
        // 拒绝采样 + 堆叠：无冲突放第一层；有冲突且可堆叠(layer<2)放第二层；最多 50 次
        let x = 0, z = 0, r = 0, y = 0, ok = false, stacked = false;
        for (let tr = 0; tr < 50; tr++) {
          r = Math.sqrt(Math.random()) * PLATE_MAXR;
          const a = Math.random() * Math.PI * 2;
          x = Math.cos(a) * r; z = Math.sin(a) * r;
          const res = findStack(x, z);
          if (!res.conflict) {
            // 第一层：贴碗内壁
            y = bowlFloorY(r) / BOWL_SCALE + hh + Math.random() * 0.12;
            ok = true; stacked = false; break;
          } else if (res.best) {
            // 第二层：堆到冲突柱顶部
            y = res.best.topY + hh + Math.random() * 0.06;
            ok = true; stacked = true; break;
          }
          // 冲突且该处已 2 层，重试
        }
        if (!ok) continue;
        markCell(x, z, y + hh, stacked ? 2 : 1);
        const rotY = Math.random() * Math.PI * 2;
        const tiltX = (Math.random() - 0.5) * 0.34;
        const tiltZ = (Math.random() - 0.5) * 0.34;
        addBeanInstance(mesh, placed, x, y, z, s, tiltX, rotY, tiltZ);
        const e = {
          mesh, index: placed, kind,
          home: new THREE.Vector3(x, y, z),
          px: x, py: y, pz: z,
          rx: tiltX, ry: rotY, rz: tiltZ, s,
          vx: 0, vy: 0, vz: 0, spin: 0, spinA: 0, taken: false
        };
        mesh.userData.entries[placed] = e;
        topEntries.push(e);
        placed++;
      }
      // 隐藏未用槽位（拒绝采样放不满 cnt 时，多余槽位置为不可见，避免原点出现多余豆子）
      for (let k = placed; k < cnt; k++) {
        dummy.position.set(0, -999, 0);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(0.0001);
        dummy.updateMatrix();
        mesh.setMatrixAt(k, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.computeBoundingSphere) mesh.computeBoundingSphere();
    }

    // ---- 珠颈斑鸠第一视角相机 ----
    updateCamera();
  }

  // ---- 隐藏某个实例（豆子被吃掉）----
  function hideInstance(mesh, index) {
    dummy.position.set(0, -999, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(0.0001);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
    mesh.instanceMatrix.needsUpdate = true;
  }

  // ---- 点击后周围豆子翻动（原版 shakeNear，保留物理效果）----
  function shakeNear(cx, cz) {
    for (const e of topEntries) {
      if (e.taken) continue;
      const dx = e.home.x - cx, dz = e.home.z - cz;
      const d = Math.hypot(dx, dz);
      if (d < 3.6 && d > 0.001) {
        const f = (1 - d / 3.6) * 2.4;
        e.vx += (dx / d) * f;
        e.vz += (dz / d) * f;
        e.vy += 0.6 + Math.random() * 0.5;
        e.spin += (Math.random() - 0.5) * 6;
        active.add(e);
      }
    }
  }

  function onPointerDown(e) {
    if (e.button !== 0 || gameWin) return;
    const rect = dom.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(topMeshes, false);
    if (!hits.length) return;
    const hit = hits[0];
    const mesh = hit.object;
    const idx = hit.instanceId;
    const entries = mesh.userData.entries;
    const entry = entries ? entries[idx] : null;
    if (!entry || entry.taken) return;

    // 脚本：玩家点击谷物即消失（被食用）。原版只有绿豆消失，这里改为所有点击的谷物都消失。
    entry.taken = true;
    hideInstance(mesh, idx);
    totalClicks++;
    if (entry.kind === "mung") {
      greenEaten++;
      tipText = "吃到一颗绿豆！已吃 " + greenEaten + " 颗";
    } else {
      tipText = "吃到一颗" + BEAN_TYPES_LABEL[entry.kind] + "（不是绿豆）";
    }
    // 带动周围豆子翻动（原版机制）
    shakeNear(entry.home.x, entry.home.z);

    // 点击满 20 次谷物，游戏中止
    if (totalClicks >= CLICKS_TO_END) {
      gameWin = true;
      tipText = "古菇顾吃饱了！这一顿吃了 " + greenEaten + " 颗绿豆！";
    }
  }
  dom.addEventListener("pointerdown", onPointerDown);

  // 滚轮缩放（原版机制，改为沿第一视角方向拉近拉远）
  function onWheel(e) {
    e.preventDefault();
    camDist = THREE.MathUtils.clamp(camDist + Math.sign(e.deltaY) * 2, 15, 40);
    updateCamera();
  }
  dom.addEventListener("wheel", onWheel, { passive: false });

  function update(dt) {
    if (destroyed) return;
    elapsed += dt;
    if (!active.size) return;
    // 原版物理模拟：重力 / 阻尼 / 回弹 / 回位
    for (const e of Array.from(active)) {
      if (e.taken) { active.delete(e); continue; }
      e.px += e.vx * dt;
      e.pz += e.vz * dt;
      e.py += e.vy * dt;
      e.vy -= 9.8 * dt;
      e.vx *= 0.9;
      e.vz *= 0.9;
      e.px += (e.home.x - e.px) * Math.min(1, dt * 2.5);
      e.pz += (e.home.z - e.pz) * Math.min(1, dt * 2.5);
      e.spinA += e.spin * dt;
      e.spin *= 0.9;
      if (e.py < e.home.y) { e.py = e.home.y; e.vy = Math.abs(e.vy) * 0.3; if (e.vy < 0.05) e.vy = 0; }
      dummy.position.set(e.px, e.py, e.pz);
      dummy.rotation.set(e.rx, e.ry + e.spinA, e.rz);
      dummy.scale.setScalar(e.s);
      dummy.updateMatrix();
      e.mesh.setMatrixAt(e.index, dummy.matrix);
      e.mesh.instanceMatrix.needsUpdate = true;
      if (Math.abs(e.vx) + Math.abs(e.vz) + Math.abs(e.vy) + Math.abs(e.spin) < 0.02 &&
        Math.abs(e.py - e.home.y) < 0.015) {
        dummy.position.copy(e.home);
        dummy.rotation.set(e.rx, e.ry, e.rz);
        dummy.scale.setScalar(e.s);
        dummy.updateMatrix();
        e.mesh.setMatrixAt(e.index, dummy.matrix);
        e.mesh.instanceMatrix.needsUpdate = true;
        e.spinA = 0;
        active.delete(e);
      }
    }
  }

  function draw() {}

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    dom.removeEventListener("pointerdown", onPointerDown);
    dom.removeEventListener("wheel", onWheel);
    for (const r of addedRoots) { disposeTree(r, materials, textures); scene.remove(r); }
    addedRoots.length = 0; materials.length = 0; textures.length = 0;
    topEntries.length = 0;
    active.clear(); topMeshes.length = 0;
    if (typeof window !== "undefined" && typeof window.__gameStopLoop === "function") window.__gameStopLoop();
  }

  const api = {
    hint, init, update, draw, destroy,
    pointer(x, y) {},
    get tipText() { return tipText; },
    get gameWin() { return gameWin; },
    get greenEaten() { return greenEaten; },
    get totalClicks() { return totalClicks; }
  };
  return api;
}
