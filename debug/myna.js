// ============================================================================
// 找出不对劲的八哥游戏 —— 纯建模 + 找不同交互模块
//   地块中间偏右金属质感电线杆(1.5 倍房子高)，最高处两边拉两根黑色电线(悬浮)；
//   上面站 10 只不同姿态八哥，随机分布；八哥(Crested Myna)严格按真实外观：
//   通体黑、额前羽簇、翼上白斑、橙黄喙与脚；拆分成头/躯干/翅/脚/尾，方便动画。
//   十只中随机混入三只伪八哥，在五次有效点击内找全即可结算。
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

const MYNA_COUNT = 10;           // 八哥总数
const FAKE_MYNA_COUNT = 3;       // 伪八哥数量
const MAX_CLICK_COUNT = 5;       // 最大有效点击次数
const PLAY_AREA_RATIO = 0.75;    // 只使用地块中央四分之三范围
const PLAY_HALF_SIZE = GROUND_SIZE * PLAY_AREA_RATIO / 2 - 1.2;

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
    if (o.isMesh && !o.userData.noShadow) { o.castShadow = cast; o.receiveShadow = receive; }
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
    bodyHex = 0x242428, wingHex = 0x1d1d20,
    headHex = 0x252529, beakHex = 0xd9c9a6, legHex = 0xd99a1e,
    upperLegHex = bodyHex, tailHex = 0x1d1d20, scale = 1
  } = cfg || {};
  const M = {
    body: toon(bodyHex), wing: toon(wingHex), belly: toon(bodyHex),
    head: toon(headHex), beak: toon(beakHex), leg: toon(legHex),
    upperLeg: toon(upperLegHex), tail: toon(tailHex)
  };
  M.wing.side = THREE.DoubleSide;
  M.tail.side = THREE.DoubleSide;

  const group = new THREE.Group();
  let beakMesh = null;

  // 躯干以中心为轴，后端向下倾斜 60°；腹部与躯干同色，保持纯色块。
  const BODY_Y = 0.86;
  const BODY_Z = -0.02;
  const BODY_RX = 0.31;
  const BODY_RY = 0.3;
  const BODY_RZ = 0.56;
  const BODY_TILT = -Math.PI / 3;

  const body = new THREE.Group();
  body.position.set(0, BODY_Y, BODY_Z);
  body.rotation.x = BODY_TILT;

  const torso = blob(BODY_RX, BODY_RY, BODY_RZ, M.body, 3, 0.025);
  body.add(torso);
  const belly = blob(0.26, 0.22, 0.43, M.belly, 3, 0.02);
  belly.position.set(0, -0.035, 0.08);
  body.add(belly);
  group.add(body);

  // 头连接在倾斜躯干的前端椭圆尖端附近。
  const frontTipY = BODY_Y + BODY_RZ * Math.sin(Math.PI / 3);
  const frontTipZ = BODY_Z + BODY_RZ * Math.cos(Math.PI / 3);
  const head = new THREE.Group();
  head.position.set(0, frontTipY + 0.04, frontTipZ + 0.07);
  const HEAD_RX = 0.245, HEAD_RY = 0.195, HEAD_RZ = 0.265;
  head.userData.headRadii = { x: HEAD_RX, y: HEAD_RY, z: HEAD_RZ };
  const skull = blob(HEAD_RX, HEAD_RY, HEAD_RZ, M.head, 3, 0.022);
  head.add(skull);
  const beak = cone(0.066, 0.32, M.beak, 8);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, -0.018, 0.315);
  head.add(beak);
  beakMesh = beak;
  group.add(head);

  // 片状翅膀：前缘圆、靠近尾端收尖，作为 body 子节点随躯干倾斜并贴合身体。
  function makeWingGeometry() {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.15);
    shape.bezierCurveTo(0.18, 0.22, 0.48, 0.12, 0.68, -0.045);
    shape.bezierCurveTo(0.51, -0.19, 0.18, -0.2, 0, -0.12);
    shape.quadraticCurveTo(-0.055, 0.02, 0, 0.15);
    const depth = 0.035;
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      steps: 1,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.01,
      bevelSegments: 1
    });
    geo.translate(0, 0, -depth / 2);
    geo.rotateY(Math.PI / 2);
    geo.computeVertexNormals();
    return geo;
  }

  function makeWing(sign) {
    const pivot = new THREE.Group();
    pivot.position.set(sign * 0.285, 0.025, 0.065);
    const wingMesh = new THREE.Mesh(makeWingGeometry(), M.wing);
    wingMesh.position.x = sign * 0.012;
    pivot.add(wingMesh);
    return pivot;
  }
  const wingL = makeWing(1), wingR = makeWing(-1);
  body.add(wingL);
  body.add(wingR);

  // 两段式腿：脚踝位于原点并贴住线/杆。
  // 黄色下腿从脚踝向后上方折到膝关节；黑色上腿从膝关节略向前上方插入躯干。
  // 两段分别按端点对齐，避免上腿继承下腿转轴后“斜着飘在身体外”。
  const ANKLE = new THREE.Vector3(0, 0.012, 0.02);
  const KNEE = new THREE.Vector3(0, 0.275, -0.145);
  const HIP = new THREE.Vector3(0, 0.585, -0.025);
  function makeSegmentBetween(a, b, radiusTop, radiusBottom, material) {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const seg = cyl(radiusTop, radiusBottom, len, material, 7);
    seg.position.copy(a).add(b).multiplyScalar(0.5);
    seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return seg;
  }

  function makeFoot(sign) {
    const foot = new THREE.Group();
    foot.position.set(sign * 0.13, 0, 0.035);

    // 爪子直接放在接触面上，末端轻微下扣，避免出现悬空脚。
    const claw = new THREE.Group();
    claw.position.y = -0.006;
    foot.add(claw);

    for (let i = -1; i <= 1; i++) {
      const toe = box(0.018, 0.018, 0.11, M.leg);
      toe.position.set(i * 0.032, 0, 0.045);
      const toeTip = box(0.014, 0.014, 0.042, M.leg);
      toeTip.position.set(0, -0.014, 0.058);
      toeTip.rotation.x = 0.5;
      toe.add(toeTip);
      claw.add(toe);
    }
    const rearToe = box(0.016, 0.016, 0.085, M.leg);
    rearToe.position.set(0, 0, -0.04);
    const rearTip = box(0.013, 0.013, 0.038, M.leg);
    rearTip.position.set(0, -0.014, -0.047);
    rearTip.rotation.x = -0.5;
    rearToe.add(rearTip);
    claw.add(rearToe);

    const lowerLeg = makeSegmentBetween(ANKLE, KNEE, 0.018, 0.022, M.leg);
    foot.add(lowerLeg);

    const kneeJoint = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), M.leg);
    kneeJoint.position.copy(KNEE);
    foot.add(kneeJoint);

    // 短黑色上腿使用椭球而不是细长圆柱；顶端埋入躯干，颜色与黑色躯干一致。
    const upperDir = new THREE.Vector3().subVectors(HIP, KNEE);
    const upperLeg = blob(0.052, upperDir.length() * 0.56, 0.052, M.upperLeg, 2, 0);
    upperLeg.position.copy(KNEE).add(HIP).multiplyScalar(0.5);
    upperLeg.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      upperDir.clone().normalize()
    );
    foot.add(upperLeg);
    foot.userData.upperLeg = upperLeg;

    return foot;
  }
  const footL = makeFoot(1), footR = makeFoot(-1);
  group.add(footL); group.add(footR);

  // 等边三角尾：三条边等长，顶角内陷接到臀部，白色斑纹位于末端底边。
  const TAIL_SIDE = 0.46;
  const TAIL_WIDTH = TAIL_SIDE;
  const TAIL_LEN = TAIL_SIDE * Math.sqrt(3) / 2;
  const tail = new THREE.Group();
  tail.position.set(0, 0.015, -BODY_RZ + 0.09);
  tail.userData.tailLength = TAIL_LEN;
  tail.userData.tailWidth = TAIL_WIDTH;

  const tailShape = new THREE.Shape();
  tailShape.moveTo(0, 0);
  tailShape.lineTo(-TAIL_WIDTH / 2, TAIL_LEN);
  tailShape.lineTo(TAIL_WIDTH / 2, TAIL_LEN);
  tailShape.closePath();

  const tailDepth = 0.032;
  const tailGeo = new THREE.ExtrudeGeometry(tailShape, {
    depth: tailDepth,
    steps: 1,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.006,
    bevelSegments: 1
  });
  tailGeo.translate(0, 0, -tailDepth / 2);
  tailGeo.rotateX(-Math.PI / 2);
  tailGeo.computeVertexNormals();
  const tailMesh = new THREE.Mesh(tailGeo, M.tail);
  tail.add(tailMesh);
  body.add(tail);

  group.scale.setScalar(scale);
  shadow(group, true, true);
  return {
    group, body, head, beak: beakMesh, wingL, wingR, footL, footR, tail,
    upperLegL: footL.userData.upperLeg, upperLegR: footR.userData.upperLeg,
    materials: M
  };
}

// ---------- 单只八哥工厂：十只鸟各自独立命名、独立材质和外观参数 ----------
// 后续微调某一只时，可直接按 myna-01 ... myna-10 找到 group，或扩展 look 配置。
const NORMAL_MYNA_LOOK = {
  bodyHex: 0x242428, wingHex: 0x1d1d20, bellyHex: 0x2b2b2f,
  headHex: 0x252529, beakHex: 0xe0a020, legHex: 0xd99a1e,
  tailHex: 0x1d1d20, eyeHex: 0x8a6a10,
  crestHex: 0x2e2e32, spotHex: 0xf2f2ee, crestScale: 1, spotScale: 1,
  pupilHex: "#111111", eyeStyle: "yellow", crest: true, crestStyle: "pyramid",
  wingPatch: true, largeWingPatch: false, tailBand: true, chestPatch: false,
  beakStyle: "normal", tailLengthScale: 1, scale: 1, normalKind: "default"
};

// 特殊个体仍然是正常八哥，只通过外观和点击提示做区分。
const NORMAL_ROLE_LOOKS = {
  default: { ...NORMAL_MYNA_LOOK },
  albino: {
    ...NORMAL_MYNA_LOOK,
    bodyHex: 0xc9ccd2, wingHex: 0xb0b4bc, bellyHex: 0xe2e4e8,
    headHex: 0xc9ccd2, beakHex: 0xe8a326, legHex: 0xe8a326,
    tailHex: 0xb0b4bc, crestHex: 0xbfc3cb,
    spotHex: 0xf4f4f0, crestScale: 0.82, spotScale: 0.9,
    pupilHex: "#d72720", normalKind: "albino"
  },
  juvenile: {
    ...NORMAL_MYNA_LOOK,
    bodyHex: 0x5b4636, wingHex: 0x433327, bellyHex: 0x9a8062,
    headHex: 0x4e3d31, beakHex: 0xd89a25, legHex: 0xc98d20,
    tailHex: 0x3d2f25, crestHex: 0x49382d,
    spotHex: 0xeee8d8, crestScale: 0.52, spotScale: 1.08, scale: 0.98,
    normalKind: "juvenile"
  },
  wetHead: {
    ...NORMAL_MYNA_LOOK,
    crest: false, normalKind: "wetHead"
  }
};

// 三只异常个体对应三只伪八哥；每局仍只随机选择三个站位编号。
const ABNORMAL_MYNA_LOOKS = [
  {
    ...NORMAL_MYNA_LOOK,
    beakHex: 0xe0a020, beakStyle: "crowLarge", normalKind: "fake"
  },
  {
    ...NORMAL_MYNA_LOOK,
    wingPatch: false, largeWingPatch: true, tailBand: false,
    chestPatch: true, spotScale: 1.28, normalKind: "fake"
  },
  {
    ...NORMAL_MYNA_LOOK,
    legHex: 0x050505, upperLegHex: 0x050505, eyeStyle: "black",
    crestStyle: "whiskers", tailLengthScale: 1.85, tailWidthScale: 0.42,
    normalKind: "fake"
  }
];

const featherTextureCache = new Map();

function colorStyle(hex, mixHex = null, amount = 0) {
  const c = new THREE.Color(hex);
  if (mixHex !== null) c.lerp(new THREE.Color(mixHex), amount);
  return `#${c.getHexString()}`;
}

// 羽毛底色和细微纹理直接画到 CanvasTexture，避免把花纹做成凸起几何体。
function makeFeatherTexture(hex, kind = "body") {
  const cacheKey = `${kind}-${hex}`;
  if (featherTextureCache.has(cacheKey)) return featherTextureCache.get(cacheKey);

  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");

  const vertical = ctx.createLinearGradient(0, 0, 0, size);
  vertical.addColorStop(0, colorStyle(hex, 0xffffff, 0.11));
  vertical.addColorStop(0.52, colorStyle(hex));
  vertical.addColorStop(1, colorStyle(hex, 0x000000, 0.18));
  ctx.fillStyle = vertical;
  ctx.fillRect(0, 0, size, size);

  const softLight = ctx.createRadialGradient(size * 0.34, size * 0.22, 8, size * 0.5, size * 0.5, size * 0.72);
  softLight.addColorStop(0, "rgba(255,255,255,0.08)");
  softLight.addColorStop(1, "rgba(0,0,0,0.10)");
  ctx.fillStyle = softLight;
  ctx.fillRect(0, 0, size, size);

  const strokeCount = kind === "wing" || kind === "tail" ? 430 : 300;
  for (let i = 0; i < strokeCount; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const len = 8 + Math.random() * 20;
    const bend = (Math.random() - 0.5) * 8;
    const light = Math.random() > 0.52;
    ctx.strokeStyle = light
      ? `rgba(255,255,255,${0.025 + Math.random() * 0.045})`
      : `rgba(0,0,0,${0.035 + Math.random() * 0.06})`;
    ctx.lineWidth = 0.7 + Math.random() * 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + bend, y + len * 0.55, x + bend * 0.35, y + len);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(kind === "wing" ? 1.35 : 1.8, kind === "tail" ? 1.15 : 1.8);
  texture.anisotropy = 4;
  featherTextureCache.set(cacheKey, texture);
  return texture;
}

function makeCanvasTexture(width, height, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  draw(ctx, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

const eyeTextureCache = new Map();
let wingPatchTexture = null;
let largeRoundPatchTexture = null;
let chestPatchTexture = null;
let tailEdgeTexture = null;

function getEyeTexture(look = {}) {
  const darkEye = look.eyeStyle === "black";
  const pupil = look.pupilHex || "#111111";
  const cacheKey = darkEye ? "dark-iris" : `pupil-${pupil}`;
  if (eyeTextureCache.has(cacheKey)) return eyeTextureCache.get(cacheKey);

  const texture = makeCanvasTexture(128, 128, (ctx) => {
    ctx.clearRect(0, 0, 128, 128);
    if (darkEye) {
      // 异常个体三：眼睛外圈再加一圈明显灰环，和黑色头部拉开边界。
      ctx.fillStyle = "#858c96";
      ctx.beginPath();
      ctx.arc(64, 64, 60, 0, Math.PI * 2);
      ctx.fill();
    }

    const ring = ctx.createRadialGradient(64, 64, 10, 64, 64, 56);
    if (darkEye) {
      ring.addColorStop(0, "#454c57");
      ring.addColorStop(0.58, "#20252c");
      ring.addColorStop(1, "#08090b");
    } else {
      ring.addColorStop(0, "#ffd765");
      ring.addColorStop(0.58, "#f29a19");
      ring.addColorStop(1, "#8b4b09");
    }
    ctx.fillStyle = ring;
    ctx.beginPath();
    ctx.arc(64, 64, 54, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = darkEye ? "#030405" : pupil;
    ctx.beginPath();
    ctx.arc(64, 64, darkEye ? 34 : 31, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = darkEye ? "rgba(210,225,240,0.72)" : "rgba(255,255,255,0.92)";
    ctx.beginPath();
    ctx.arc(52, 49, darkEye ? 6.5 : 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.beginPath();
    ctx.arc(75, 75, 3.5, 0, Math.PI * 2);
    ctx.fill();
  });
  eyeTextureCache.set(cacheKey, texture);
  return texture;
}

function getWingPatchTexture() {
  if (wingPatchTexture) return wingPatchTexture;
  wingPatchTexture = makeCanvasTexture(128, 64, (ctx) => {
    ctx.clearRect(0, 0, 128, 64);
    ctx.save();
    ctx.translate(64, 32);
    ctx.scale(1.7, 0.72);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 34);
    g.addColorStop(0, "rgba(250,250,242,0.95)");
    g.addColorStop(0.55, "rgba(245,245,236,0.72)");
    g.addColorStop(1, "rgba(245,245,236,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
  return wingPatchTexture;
}

function getLargeRoundPatchTexture() {
  if (largeRoundPatchTexture) return largeRoundPatchTexture;
  largeRoundPatchTexture = makeCanvasTexture(256, 256, (ctx) => {
    ctx.clearRect(0, 0, 256, 256);
    const g = ctx.createRadialGradient(128, 128, 18, 128, 128, 112);
    g.addColorStop(0, "rgba(255,255,248,0.98)");
    g.addColorStop(0.62, "rgba(248,248,240,0.94)");
    g.addColorStop(0.86, "rgba(245,245,238,0.62)");
    g.addColorStop(1, "rgba(245,245,238,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(128, 128, 112, 0, Math.PI * 2);
    ctx.fill();
  });
  return largeRoundPatchTexture;
}

function getChestPatchTexture() {
  if (chestPatchTexture) return chestPatchTexture;
  chestPatchTexture = makeCanvasTexture(256, 320, (ctx) => {
    ctx.clearRect(0, 0, 256, 320);
    ctx.save();
    ctx.translate(128, 160);
    ctx.scale(0.82, 1.12);
    const g = ctx.createRadialGradient(0, -24, 12, 0, 0, 126);
    g.addColorStop(0, "rgba(255,255,248,0.98)");
    g.addColorStop(0.68, "rgba(246,246,238,0.9)");
    g.addColorStop(1, "rgba(246,246,238,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, 104, 126, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
  return chestPatchTexture;
}

function getTailBandTexture() {
  if (tailEdgeTexture) return tailEdgeTexture;
  tailEdgeTexture = makeCanvasTexture(256, 64, (ctx) => {
    ctx.clearRect(0, 0, 256, 64);
    const fadeX = ctx.createLinearGradient(0, 0, 256, 0);
    fadeX.addColorStop(0, "rgba(245,245,238,0)");
    fadeX.addColorStop(0.1, "rgba(245,245,238,0.92)");
    fadeX.addColorStop(0.9, "rgba(245,245,238,0.92)");
    fadeX.addColorStop(1, "rgba(245,245,238,0)");
    ctx.fillStyle = fadeX;
    ctx.fillRect(0, 10, 256, 44);

    const fadeY = ctx.createLinearGradient(0, 0, 0, 64);
    fadeY.addColorStop(0, "rgba(0,0,0,0)");
    fadeY.addColorStop(0.25, "rgba(0,0,0,1)");
    fadeY.addColorStop(0.75, "rgba(0,0,0,1)");
    fadeY.addColorStop(1, "rgba(0,0,0,0)");
    ctx.globalCompositeOperation = "destination-in";
    ctx.fillStyle = fadeY;
    ctx.fillRect(0, 0, 256, 64);
    ctx.globalCompositeOperation = "source-over";
  });
  return tailEdgeTexture;
}

function makeDecal(width, height, texture) {
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
  mesh.userData.noShadow = true;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}

// 生成贴合椭球头部表面的弧形贴片网格，避免平面眼睛四角悬空或扎进头部。
function createEllipsoidPatchGeometry(width, height, radii, viewDir, offset = 0.004) {
  const segX = 14;
  const segY = 14;
  const positions = [];
  const uvs = [];
  const indices = [];

  const centerDir = viewDir.clone().normalize();
  const centerScale = 1 / Math.sqrt(
    (centerDir.x / radii.x) ** 2 +
    (centerDir.y / radii.y) ** 2 +
    (centerDir.z / radii.z) ** 2
  );
  const centerSurface = centerDir.multiplyScalar(centerScale);
  const centerNormal = new THREE.Vector3(
    centerSurface.x / (radii.x ** 2),
    centerSurface.y / (radii.y ** 2),
    centerSurface.z / (radii.z ** 2)
  ).normalize();

  const tangentX = new THREE.Vector3(0, 1, 0).cross(centerNormal);
  if (tangentX.lengthSq() < 1e-6) tangentX.set(1, 0, 0);
  tangentX.normalize();
  const tangentY = new THREE.Vector3().crossVectors(centerNormal, tangentX).normalize();

  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY;
    const localY = (v - 0.5) * height;
    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      const localX = (u - 0.5) * width;
      const rayPoint = centerSurface.clone()
        .addScaledVector(tangentX, localX)
        .addScaledVector(tangentY, localY);
      const rayDir = rayPoint.normalize();
      const scale = 1 / Math.sqrt(
        (rayDir.x / radii.x) ** 2 +
        (rayDir.y / radii.y) ** 2 +
        (rayDir.z / radii.z) ** 2
      );
      const surface = rayDir.multiplyScalar(scale);
      const normal = new THREE.Vector3(
        surface.x / (radii.x ** 2),
        surface.y / (radii.y ** 2),
        surface.z / (radii.z ** 2)
      ).normalize();
      surface.addScaledVector(normal, offset);
      positions.push(surface.x, surface.y, surface.z);
      uvs.push(u, 1 - v);
    }
  }

  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * (segX + 1) + ix;
      const b = a + 1;
      const c = a + segX + 1;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function createMyna(index, isFake, lookOverride = null) {
  const look = { ...NORMAL_MYNA_LOOK, ...(lookOverride || {}) };
  const parts = standardBird(look);
  const group = parts.group;

  group.name = `myna-${String(index + 1).padStart(2, "0")}`;
  group.userData.isMyna = true;
  group.userData.mynaIndex = index;
  group.userData.fake = !!isFake;
  group.userData.normalKind = look.normalKind && look.normalKind !== "fake"
    ? look.normalKind
    : null;
  group.userData.look = look;

  // 异常个体一：黄色大喙，侧面保留类似乌鸦的粗壮弧线和收尖前端。
  if (look.beakStyle === "crowLarge" && parts.beak) {
    parts.beak.visible = false;
    const crowBeak = new THREE.Group();
    crowBeak.name = "large-crow-like-beak";
    crowBeak.position.set(0, -0.018, 0.19);
    crowBeak.scale.setScalar(0.62);
    crowBeak.userData.part = "crowBeak";

    const makeBeakPlate = (shape, depth) => {
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth,
        steps: 1,
        bevelEnabled: true,
        bevelThickness: 0.014,
        bevelSize: 0.014,
        bevelSegments: 2
      });
      geo.translate(0, 0, -depth / 2);
      geo.rotateY(-Math.PI / 2);
      geo.computeVertexNormals();
      return new THREE.Mesh(geo, parts.materials.beak);
    };

    const upperShape = new THREE.Shape();
    upperShape.moveTo(0, 0.045);
    upperShape.bezierCurveTo(0.14, 0.095, 0.34, 0.086, 0.47, 0.025);
    upperShape.quadraticCurveTo(0.54, -0.008, 0.505, -0.055);
    upperShape.quadraticCurveTo(0.48, -0.087, 0.425, -0.078);
    upperShape.lineTo(0.31, -0.052);
    upperShape.lineTo(0.045, -0.05);
    upperShape.quadraticCurveTo(-0.018, -0.012, 0, 0.045);
    upperShape.closePath();

    const lowerShape = new THREE.Shape();
    lowerShape.moveTo(0.02, -0.05);
    lowerShape.lineTo(0.33, -0.058);
    lowerShape.quadraticCurveTo(0.42, -0.064, 0.44, -0.083);
    lowerShape.quadraticCurveTo(0.39, -0.105, 0.31, -0.092);
    lowerShape.lineTo(0.04, -0.083);
    lowerShape.quadraticCurveTo(-0.008, -0.068, 0.02, -0.05);
    lowerShape.closePath();

    const upperBeak = makeBeakPlate(upperShape, 0.15);
    upperBeak.userData.part = "crowUpperBeak";
    const lowerBeak = makeBeakPlate(lowerShape, 0.124);
    lowerBeak.userData.part = "crowLowerBeak";
    crowBeak.add(upperBeak, lowerBeak);
    parts.head.add(crowBeak);
  }

  // 异常个体三的尾巴更细更长；普通个体宽度缩放为 1。
  parts.tail.scale.z = look.tailLengthScale;
  parts.tail.scale.x = look.tailWidthScale || 1;

  // 眼睛是贴在扁头椭球表面的贴图，按椭球法线定向，避免悬空。
  // eyes 单独成组，方便后续统一做眨眼、眼神方向或替换贴图。
  const eyes = new THREE.Group();
  eyes.name = "myna-eyes";
  parts.head.add(eyes);
  const eyeDecals = [];
  const headRadii = parts.head.userData.headRadii;
  for (const side of [-1, 1]) {
    const viewDir = new THREE.Vector3(side * 0.88, 0.08, 0.46).normalize();

    const eye = makeDecal(0.102, 0.102, getEyeTexture(look));
    eye.geometry.dispose();
    eye.geometry = createEllipsoidPatchGeometry(
      0.102,
      0.102,
      headRadii,
      viewDir,
      0.004
    );
    // 顶点已经直接投影到头部椭球表面，mesh 本身保持在头部原点即可。
    eye.position.set(0, 0, 0);
    eye.quaternion.identity();
    eye.renderOrder = 8;
    eye.userData.part = "eyeTexture";
    eyes.add(eye);
    eyeDecals.push(eye);
  }

  // 冠羽支持普通扁四棱锥、缩短版和异常个体三的两根长须。
  if (look.crest !== false) {
    const crestMat = toon(look.crestHex);
    const isCrowBeak = look.beakStyle === "crowLarge";
    const crestApex = new THREE.Vector3(
      0,
      isCrowBeak ? 0.19 : 0.026,
      isCrowBeak ? 0.13 : 0.225
    );

    if (look.crestStyle === "whiskers") {
      for (const side of [-1, 1]) {
        // 两根长须先向前上方伸出，再向后下方弯垂，使用细圆管表现弧度。
        const whiskerCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.018, 0.034, 0.228),
          new THREE.Vector3(side * 0.075, 0.205, 0.315),
          new THREE.Vector3(side * 0.165, 0.315, 0.125),
          new THREE.Vector3(side * 0.215, 0.145, -0.245)
        ]);
        const whiskerGeo = new THREE.TubeGeometry(whiskerCurve, 28, 0.012, 6, false);
        const whisker = new THREE.Mesh(whiskerGeo, crestMat);
        whisker.userData.part = "longCurvedWhiskerCrest";
        parts.head.add(whisker);
      }
    } else {
      const crestHeight = 0.28 * look.crestScale * (isCrowBeak ? 1.18 : 1);
      const crest = new THREE.Mesh(
        new THREE.ConeGeometry(0.078 * look.crestScale, crestHeight, 4),
        crestMat
      );
      crest.rotation.y = Math.PI / 4;
      // 异常个体一的冠羽压成薄片并向后脑延伸；其他个体保持原来的扁四棱锥比例。
      crest.scale.set(
        isCrowBeak ? 0.72 : 0.55,
        1,
        isCrowBeak ? 0.18 : 1
      );
      const crestExtendDir = isCrowBeak
        ? new THREE.Vector3(0, 0.10, -0.995).normalize()
        : new THREE.Vector3(0, 0.92, -0.22).normalize();
      crest.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        crestExtendDir.clone().negate()
      );
      crest.position.copy(crestApex).addScaledVector(crestExtendDir, crestHeight / 2);
      crest.userData.part = "flattenedPyramidCrest";
      parts.head.add(crest);
    }
  }

  const wingPatches = [];
  if (look.largeWingPatch) {
    // 异常个体二：删除原来的小翼斑，改为翅膀中部偏下的大圆斑。
    for (const side of [-1, 1]) {
      const patch = makeDecal(
        0.25 * look.spotScale,
        0.25 * look.spotScale,
        getLargeRoundPatchTexture()
      );
      patch.position.set(side * 0.05, -0.078, -0.18);
      patch.rotation.y = side * Math.PI / 2;
      patch.userData.part = "largeRoundWingPatchTexture";
      (side > 0 ? parts.wingL : parts.wingR).add(patch);
      wingPatches.push(patch);
    }

    const chestPatch = makeDecal(0.34, 0.44, getChestPatchTexture());
    // 直接求胸腹椭球表面的前下方点和外法线，避免贴花埋进模型内部，
    // 也避免放大后因深度冲突看起来“白斑消失”。
    const bellyCenter = new THREE.Vector3(0, -0.035, 0.08);
    const bellyRadii = new THREE.Vector3(0.26, 0.22, 0.43);
    const chestDir = new THREE.Vector3(0, -0.78, 0.62).normalize();
    const chestSurface = new THREE.Vector3(
      bellyRadii.x * chestDir.x,
      bellyRadii.y * chestDir.y,
      bellyRadii.z * chestDir.z
    ).add(bellyCenter);
    const chestNormal = new THREE.Vector3(
      (chestSurface.x - bellyCenter.x) / (bellyRadii.x ** 2),
      (chestSurface.y - bellyCenter.y) / (bellyRadii.y ** 2),
      (chestSurface.z - bellyCenter.z) / (bellyRadii.z ** 2)
    ).normalize();
    chestPatch.position.copy(chestSurface).addScaledVector(chestNormal, 0.010);
    chestPatch.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), chestNormal);
    chestPatch.renderOrder = 10;
    chestPatch.material.polygonOffsetFactor = -10;
    chestPatch.material.polygonOffsetUnits = -10;
    chestPatch.userData.part = "bellyOvalWhitePatchTexture";
    parts.body.add(chestPatch);
    wingPatches.push(chestPatch);
  } else if (look.wingPatch !== false) {
    // 普通个体翼下只露出一点点白斑：柔边透明贴花位于片状翼的下侧边缘。
    for (const side of [-1, 1]) {
      const patch = makeDecal(0.19 * look.spotScale, 0.075 * look.spotScale, getWingPatchTexture());
      patch.position.set(side * 0.045, -0.112, -0.31);
      patch.rotation.y = side * Math.PI / 2;
      patch.userData.part = "wingWhitePatchTexture";
      (side > 0 ? parts.wingL : parts.wingR).add(patch);
      wingPatches.push(patch);
    }
  }

  // 等边三角尾末端底边的白色斑纹；异常个体二按要求删除尾贴图。
  const tailBands = [];
  if (look.tailBand !== false) {
    const tailLength = parts.tail.userData.tailLength;
    const tailWidth = parts.tail.userData.tailWidth;

    const topBand = makeDecal(tailWidth * 0.82, 0.052, getTailBandTexture());
    topBand.position.set(0, 0.021, -tailLength + 0.034);
    topBand.rotation.x = -Math.PI / 2;
    topBand.userData.part = "tailBaseWhiteBandTexture";
    parts.tail.add(topBand);
    tailBands.push(topBand);

    const rearBand = makeDecal(tailWidth * 0.82, 0.046, getTailBandTexture());
    rearBand.position.set(0, 0, -tailLength - 0.004);
    rearBand.rotation.y = Math.PI;
    rearBand.userData.part = "tailBaseWhiteBandTexture";
    parts.tail.add(rearBand);
    tailBands.push(rearBand);
  }

  parts.eyes = eyes;
  parts.eyeDecals = eyeDecals;
  parts.wingPatches = wingPatches;
  parts.tailBands = tailBands;

  group.scale.setScalar(look.scale);
  shadow(group, true, true);
  return { group, parts, look };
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
    // 指数缩放比固定步长更顺，也避免不同鼠标 deltaMode 下“滚很多却没变化”。
    const normalizedDelta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    dist = Math.max(distMin, Math.min(distMax, dist * Math.exp(normalizedDelta * 0.0011)));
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

export default function makeGame(birdUser, scene, camera, renderer) {
  const dom = renderer.domElement;
  let elapsed = 0, destroyed = false, initialized = false;
  const addedRoots = [], materials = [];
  const mynas = [];   // {group, parts, fake, clicked, found, baseY, baseYaw, phase}
  // 统一射线注册表：总框架也可以直接遍历 regions[name].meshes 做拾取。
  const regions = {
    bird: { name: "bird", meshes: [] }
  };
  let raycaster = new THREE.Raycaster(), camCtl = null;
  let tipText = "仔细观察十只八哥，在五次点击内找出三只伪八哥";
  let gameWin = false;
  let gameOver = false;
  let clickCount = 0;
  let foundFakeCount = 0;
  let introActive = true;
  let introElapsed = 0;
  const INTRO_FIRST = "你是一只八哥。";
  const INTRO_SECOND = "你的同伴好像混进了奇怪的东西";
  const POLE_H = HOUSE_H * 1.5;
  const poleX = 4.5, poleZ = 0;
  const cameraTarget = new THREE.Vector3(poleX, 21.0, poleZ);
  const cameraPanLimit = GROUND_SIZE / 2 - 1.5;
  const cameraPanYMin = 3.0;
  const cameraPanYMax = POLE_H + 2.0;
  const hint = "找出三只伪八哥：最多点击五次，A/D 沿电线方向平移、W/S 升降视角，滚轮缩放，找全或次数用完即结算";

  const SCIENCE_CARDS = {
    appearance: {
      title: "八哥长什么样？",
      body: "八哥通体黑色，嘴呈黄色，额前有一簇竖起的羽冠。它最明显的识别点是翅膀上的白斑：飞行时两翅白斑展开，像汉字“八”，因此得名；尾羽末端也有白色。找伪八哥时，重点看冠羽、翅斑和尾端白色。"
    },
    behavior: {
      title: "聪明又爱模仿的八哥",
      body: "八哥是杂食性鸟类，吃昆虫、果实和谷物，常成群在草地、农田和树冠活动。它胆子大、不怕人，叫声嘈杂多变，最出名的是能模仿人话和其他声音。八哥观察力强，爱凑热闹，也是城市里常见的聪明鸟。"
    }
  };

  let scienceStack = null;
  let scienceStyle = null;

  function ensureScienceCardLayer() {
    if (typeof document === "undefined" || scienceStack) return;

    scienceStyle = document.createElement("style");
    scienceStyle.id = "myna-science-card-style";
    scienceStyle.textContent = `
      #myna-science-stack {
        position: fixed; left: 18px; top: 50%; transform: translateY(-50%);
        z-index: 40; display: flex; flex-direction: column; gap: 12px;
        width: min(330px, calc(100vw - 36px)); max-height: calc(100vh - 28px);
        overflow-y: auto; pointer-events: none; user-select: none;
      }
      .myna-science-card {
        padding: 15px 17px 16px; border-radius: 16px;
        color: #263226; background: rgba(255, 252, 238, .94);
        border: 2px solid rgba(138, 90, 50, .55);
        box-shadow: 0 12px 30px rgba(0,0,0,.22), inset 0 0 0 3px rgba(255,255,255,.5);
        opacity: 0; transform: translateX(-18px);
        transition: opacity .28s ease, transform .28s cubic-bezier(.18,1.2,.32,1);
        backdrop-filter: blur(5px);
      }
      .myna-science-card.show { opacity: 1; transform: translateX(0); }
      .myna-science-card h3 {
        margin: 0 0 8px; font-size: 17px; line-height: 1.35; color: #70400f;
      }
      .myna-science-card p {
        margin: 0; font-size: 13px; line-height: 1.78; color: #4f4434;
      }
      @media (max-width: 720px) {
        #myna-science-stack { left: 10px; width: min(300px, calc(100vw - 20px)); }
        .myna-science-card { padding: 12px 14px; }
        .myna-science-card h3 { font-size: 15px; }
        .myna-science-card p { font-size: 12px; }
      }
    `;
    document.head.appendChild(scienceStyle);

    scienceStack = document.createElement("div");
    scienceStack.id = "myna-science-stack";
    scienceStack.setAttribute("aria-live", "polite");
    document.body.appendChild(scienceStack);
  }

  function showScienceCard(key) {
    const data = SCIENCE_CARDS[key];
    if (!data || typeof document === "undefined") return;
    ensureScienceCardLayer();
    if (!scienceStack || scienceStack.querySelector(`[data-card="${key}"]`)) return;

    const card = document.createElement("section");
    card.className = "myna-science-card";
    card.dataset.card = key;

    const title = document.createElement("h3");
    title.textContent = data.title;
    const body = document.createElement("p");
    body.textContent = data.body;
    card.append(title, body);
    scienceStack.appendChild(card);

    requestAnimationFrame(() => card.classList.add("show"));
  }

  function destroyScienceCards() {
    if (scienceStack) {
      scienceStack.remove();
      scienceStack = null;
    }
    if (scienceStyle) {
      scienceStyle.remove();
      scienceStyle = null;
    }
  }

  function init() {
    if (destroyed || initialized) return;
    initialized = true;
    raycaster = new THREE.Raycaster();

    // ---- 地块 ----
    const g = new THREE.Group();
    const soil = toon(0x6e5c38), turf = toon(0x7a9f42);
    materials.push(soil, turf);
    const base = new THREE.Mesh(new THREE.BoxGeometry(GROUND_SIZE, 1, GROUND_SIZE), soil);
    base.position.y = -0.5; base.receiveShadow = true; g.add(base);
    const top = new THREE.Mesh(new THREE.BoxGeometry(GROUND_SIZE, 0.2, GROUND_SIZE), turf);
    top.position.y = 0.05; top.receiveShadow = true; g.add(top);
    scene.add(g); addedRoots.push(g);

    // ---- 三层金属桁架电线杆（参考输电塔剪影，保留镀锌金属质感）----
    const metal = new THREE.MeshStandardMaterial({
      color: 0x9aa3ab, metalness: 0.82, roughness: 0.31
    });
    const braceMetal = new THREE.MeshStandardMaterial({
      color: 0x707a82, metalness: 0.78, roughness: 0.38
    });
    const ceramicMat = new THREE.MeshStandardMaterial({
      color: 0x6e4328, metalness: 0.08, roughness: 0.55
    });
    const concreteMat = toon(0x8c8d86);
    materials.push(metal, braceMetal, ceramicMat, concreteMat);

    const pole = new THREE.Group();
    pole.position.set(poleX, 0, poleZ);
    scene.add(pole);
    addedRoots.push(pole);

    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    function rodBetween(a, b, radius, mat, segments = 6) {
      const dir = new THREE.Vector3().subVectors(b, a);
      const len = dir.length();
      const rod = cyl(radius, radius, len, mat, segments);
      rod.position.copy(a).add(b).multiplyScalar(0.5);
      rod.quaternion.setFromUnitVectors(V(0, 1, 0), dir.normalize());
      rod.castShadow = true;
      rod.receiveShadow = true;
      return rod;
    }

    const foundation = cyl(0.82, 1.05, 0.55, concreteMat, 12);
    foundation.position.y = 0.275;
    foundation.castShadow = true;
    foundation.receiveShadow = true;
    pole.add(foundation);

    // 格构式塔身：四条收分主腿 + 水平框 + 交叉斜撑
    const towerLevels = 9;
    const towerBottomW = 1.75;
    const towerTopW = 0.58;
    const towerWidthAt = (y) => THREE.MathUtils.lerp(
      towerBottomW, towerTopW, THREE.MathUtils.clamp(y / POLE_H, 0, 1)
    );
    const towerCorner = (y, sx, sz) => {
      const w = towerWidthAt(y) * 0.5;
      return V(sx * w, y, sz * w);
    };
    const towerSigns = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

    for (const [sx, sz] of towerSigns) {
      pole.add(rodBetween(towerCorner(0.45, sx, sz), towerCorner(POLE_H, sx, sz), 0.085, metal, 8));
    }
    for (let lv = 0; lv <= towerLevels; lv++) {
      const y = 0.45 + (POLE_H - 0.45) * lv / towerLevels;
      for (let j = 0; j < 4; j++) {
        const [sx1, sz1] = towerSigns[j];
        const [sx2, sz2] = towerSigns[(j + 1) % 4];
        pole.add(rodBetween(towerCorner(y, sx1, sz1), towerCorner(y, sx2, sz2), 0.045, braceMetal, 6));
      }
      if (lv < towerLevels) {
        const y2 = 0.45 + (POLE_H - 0.45) * (lv + 1) / towerLevels;
        for (let j = 0; j < 4; j++) {
          const [sx1, sz1] = towerSigns[j];
          const [sx2, sz2] = towerSigns[(j + 1) % 4];
          const a = towerCorner(y, sx1, sz1);
          const b = towerCorner(y2, sx2, sz2);
          const c = towerCorner(y, sx2, sz2);
          const d = towerCorner(y2, sx1, sz1);
          pole.add(rodBetween((lv + j) % 2 ? a : c, (lv + j) % 2 ? d : b, 0.032, braceMetal, 5));
        }
      }
    }

    // 三层横担；每层中央 z 向托架挂两根导线
    const armYs = [POLE_H - 1.05, POLE_H - 5.15, POLE_H - 9.25];
    const armLengths = [8.8, 7.8, 6.8];
    const wireZs = [-1.28, 1.28];
    const wireAttachYs = [];

    armYs.forEach((armY, tier) => {
      const L = armLengths[tier];

      const topChord = box(L, 0.24, 0.3, metal);
      topChord.position.set(0, armY, 0);
      topChord.castShadow = true;
      topChord.receiveShadow = true;
      pole.add(topChord);

      const lowerChord = box(L * 0.84, 0.16, 0.22, braceMetal);
      lowerChord.position.set(0, armY - 0.58, 0);
      lowerChord.castShadow = true;
      lowerChord.receiveShadow = true;
      pole.add(lowerChord);

      const panels = 6;
      for (let k = 0; k <= panels; k++) {
        const x = -L / 2 + L * k / panels;
        pole.add(rodBetween(V(x, armY - 0.08, 0), V(x, armY - 0.58, 0), 0.032, braceMetal, 5));
        if (k < panels) {
          const x2 = -L / 2 + L * (k + 1) / panels;
          pole.add(rodBetween(V(x, armY - 0.56, 0), V(x2, armY - 0.08, 0), 0.028, braceMetal, 5));
        }
      }

      const zYoke = box(0.34, 0.2, 2.85, metal);
      zYoke.position.set(0, armY - 0.18, 0);
      zYoke.castShadow = true;
      zYoke.receiveShadow = true;
      pole.add(zYoke);

      wireZs.forEach((zSide) => {
        pole.add(rodBetween(V(0, armY - 0.12, zSide), V(0, armY - 0.34, zSide), 0.032, braceMetal, 6));
        for (let disc = 0; disc < 3; disc++) {
          const ins = cyl(0.17, 0.17, 0.075, ceramicMat, 10);
          ins.position.set(0, armY - 0.38 - disc * 0.13, zSide);
          ins.castShadow = true;
          ins.receiveShadow = true;
          pole.add(ins);
        }
        const clamp = blob(0.09, 0.09, 0.09, braceMetal, 1, 0);
        clamp.position.set(0, armY - 0.76, zSide);
        clamp.castShadow = true;
        pole.add(clamp);
      });

      wireAttachYs.push(armY - 0.78);
    });

    // ---- 每层两根黑色电线：延伸到地块左右边界，保留细圆管和下垂弧线并开启投影 ----
    const wireMat = new THREE.MeshStandardMaterial({
      color: 0x151719, metalness: 0.55, roughness: 0.42
    });
    materials.push(wireMat);

    // pole 组位于 poleX，因此地块左右边界换算到 pole 局部坐标并不对称。
    // 左侧视觉上更容易被视角裁切，因此左跨额外延长更多。
    const WIRE_EXTEND_LEFT = 18;
    const WIRE_EXTEND_RIGHT = 9;
    const WIRE_RADIUS = 0.045;
    const WIRE_X_MIN = -GROUND_SIZE / 2 - poleX - WIRE_EXTEND_LEFT;
    const WIRE_X_MAX = GROUND_SIZE / 2 - poleX + WIRE_EXTEND_RIGHT;
    const WIRE_SAGS = [1.05, 1.3, 1.55];

    function wireSagAt(tier, x) {
      const localU = x <= 0
        ? (x - WIRE_X_MIN) / (0 - WIRE_X_MIN)
        : x / WIRE_X_MAX;
      const u = THREE.MathUtils.clamp(localU, 0, 1);
      return WIRE_SAGS[tier] * Math.sin(Math.PI * u);
    }

    function wirePoint(tier, zSide, x) {
      return V(x, wireAttachYs[tier] - wireSagAt(tier, x), zSide);
    }

    function addWireSegment(tier, zSide, x0, x1) {
      const pts = [];
      for (let i = 0; i <= 22; i++) {
        const x = THREE.MathUtils.lerp(x0, x1, i / 22);
        pts.push(wirePoint(tier, zSide, x));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const geo = new THREE.TubeGeometry(curve, 48, WIRE_RADIUS, 6, false);
      const wire = new THREE.Mesh(geo, wireMat);
      wire.castShadow = true;
      wire.receiveShadow = false;
      pole.add(wire);
    }

    for (let tier = 0; tier < armYs.length; tier++) {
      for (const zSide of wireZs) {
        // 以横担挂点为界分成左右两跨，保证电线端点与绝缘子位置对齐。
        addWireSegment(tier, zSide, WIRE_X_MIN, 0);
        addWireSegment(tier, zSide, 0, WIRE_X_MAX);
      }
    }

    // 八哥候选站位：三层横担 + 六条电线；每次初始化重新随机
    const perchCandidates = [];
    const pushPerch = (x, y, z, kind) => {
      const worldX = poleX + x;
      if (Math.abs(worldX) > PLAY_HALF_SIZE || Math.abs(z) > PLAY_HALF_SIZE) return;
      perchCandidates.push({ position: new THREE.Vector3(worldX, y, z), kind });
    };

    armYs.forEach((armY, tier) => {
      const L = armLengths[tier];
      [-0.34, -0.11, 0.11, 0.34].forEach((ratio) => {
        pushPerch(L * ratio, armY + 0.125, 0, "crossarm");
      });

      wireZs.forEach((zSide) => {
        for (const side of [-1, 1]) {
          for (let k = 0; k < 3; k++) {
            const u = THREE.MathUtils.clamp(
              0.24 + k * 0.26 + (Math.random() - 0.5) * 0.05,
              0.16, 0.86
            );
            const x = side < 0
              ? THREE.MathUtils.lerp(WIRE_X_MIN, 0, u)
              : THREE.MathUtils.lerp(0, WIRE_X_MAX, u);
            const p = wirePoint(tier, zSide, x);
            pushPerch(p.x, p.y + WIRE_RADIUS, p.z, "wire");
          }
        }
      });
    });

    function shuffleArray(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    }

    const shuffledCandidates = shuffleArray([...perchCandidates]);
    const perches = [];
    for (const candidate of shuffledCandidates) {
      const spaced = perches.every((p) => p.position.distanceTo(candidate.position) > 1.45);
      if (spaced) perches.push(candidate);
      if (perches.length >= MYNA_COUNT) break;
    }
    for (const candidate of shuffledCandidates) {
      if (perches.length >= MYNA_COUNT) break;
      if (!perches.includes(candidate)) perches.push(candidate);
    }

    // 三只伪八哥在十只中的编号每局随机；其余七只固定包含三个特殊正常个体。
    const fakeIndices = new Set(
      shuffleArray([...Array(MYNA_COUNT).keys()]).slice(0, FAKE_MYNA_COUNT)
    );
    const normalRoleKeys = shuffleArray([
      "albino", "juvenile", "wetHead",
      "default", "default", "default", "default"
    ]);
    // 四只普通黑八哥使用不同水平转头角，绝对值不超过 90°。
    const defaultHeadYaws = shuffleArray([-1.32, -0.62, 0.58, 1.28]);

    // ---- 十只独立八哥 ----
    let abnormalOrdinal = 0;
    let normalOrdinal = 0;
    let defaultBlackOrdinal = 0;
    for (let i = 0; i < MYNA_COUNT; i++) {
      const isFake = fakeIndices.has(i);
      const roleKey = isFake ? "fake" : normalRoleKeys[normalOrdinal++];
      const look = isFake
        ? ABNORMAL_MYNA_LOOKS[abnormalOrdinal++]
        : NORMAL_ROLE_LOOKS[roleKey];
      const { group, parts } = createMyna(i, isFake, look);
      const perch = perches[i];

      // 不同姿态：随机朝向 / 歪头 / 扇翅幅度
      const posture = Math.random();
      let baseYaw;
      if (perch.kind === "wire") {
        // 在原侧站朝向上再转 90°：电线上只保留正面、背面两种状态。
        baseYaw = Math.random() < 0.5 ? 0 : Math.PI;
      } else {
        baseYaw = (Math.random() - 0.5) * Math.PI * 2;
      }
      group.rotation.y = baseYaw;

      // 每只鸟的初始头部角度、张望速度和幅度都单独随机，避免十只动作同步。
      const headTiltX = (Math.random() - 0.5) * 0.62;
      const headTiltZ = (Math.random() - 0.5) * 0.58;
      let headBaseYaw;
      let headYawAmp;
      if (!isFake && roleKey === "default") {
        headBaseYaw = defaultHeadYaws[defaultBlackOrdinal++];
        headYawAmp = 0.025;
      } else {
        headBaseYaw = (Math.random() - 0.5) * 0.34;
        headYawAmp = 0.08 + Math.random() * 0.2;
      }
      const headYawSpeed = 0.32 + Math.random() * 0.42;
      const headPhase = Math.random() * Math.PI * 2;
      parts.head.rotation.set(headTiltX, headBaseYaw, headTiltZ);
      parts.tail.rotation.x = (posture - 0.5) * 0.4;
      parts.wingL.rotation.z = 0.15 + Math.random() * 0.15;
      parts.wingR.rotation.z = -0.15 - Math.random() * 0.15;

      // 脚、腿和脚趾都是鸟 group 的子节点，随鸟整体朝向转动；
      // 电线鸟正面/背面由 group.rotation.y=0/π 实现，不再单独把脚拧 90°。
      parts.footL.rotation.set(0, 0, 0);
      parts.footR.rotation.set(0, 0, 0);

      group.position.copy(perch.position);
      scene.add(group);
      addedRoots.push(group);
      regions.bird.meshes.push(group);
      mynas.push({
        group,
        parts,
        fake: isFake,
        normalKind: group.userData.normalKind,
        baseY: perch.position.y,
        baseYaw,
        phase: i * 0.9,
        headBaseYaw,
        headYawAmp,
        headYawSpeed,
        headPhase,
        clicked: false,
        found: false,
        wrongAt: -99,
        foundAt: -99
      });
    }

    updateHud();

    camCtl = makeOrbitCamera(camera, dom, {
      yawSens: 3.4, pitchSens: 1.7, pitchBase: 0.39,
      pitchMin: -0.18, pitchMax: 1.25, distMin: 2.2, distMax: 32, distStart: 17.4
    });
    camTargetSet();
    camCtl.update(1, cameraTarget);
  }

  function camTargetSet() {
    camera.position.set(poleX, 27.6, 16.1);
    camera.lookAt(cameraTarget);
  }

  function isActionKeyDown(...codes) {
    const keyState = (typeof window !== "undefined" && window.keys) || null;
    if (!keyState) return false;
    if (keyState instanceof Set) return codes.some(code => keyState.has(code));
    if (typeof keyState !== "object") return false;
    return codes.some((code) => {
      const shortKey = code.replace(/^Key/, "").toLowerCase();
      return !!(keyState[code] || keyState[shortKey] || keyState[shortKey.toUpperCase()]);
    });
  }

  function updateCameraPan(dt) {
    if (!camCtl) return;
    let verticalInput = 0;
    let rightInput = 0;

    if (isActionKeyDown("KeyW")) verticalInput += 1;
    if (isActionKeyDown("KeyS")) verticalInput -= 1;
    if (isActionKeyDown("KeyD")) rightInput += 1;
    if (isActionKeyDown("KeyA")) rightInput -= 1;
    if (!verticalInput && !rightInput) return;

    // 电线固定沿世界 X 轴延伸，所以 A/D 不使用随鼠标偏转的屏幕右向量，
    // 只沿 X 轴平移；W/S 只改变观察高度，避免视角转开后平移方向和电线不一致。
    const panDistanceFactor = Math.max(0.75, camCtl.getDistance() / 22);
    const horizontalSpeed = 10.5 * dt * panDistanceFactor;
    const verticalSpeed = 8.5 * dt * panDistanceFactor;

    cameraTarget.x += rightInput * horizontalSpeed;
    cameraTarget.y += verticalInput * verticalSpeed;

    cameraTarget.x = THREE.MathUtils.clamp(cameraTarget.x, -cameraPanLimit, cameraPanLimit);
    cameraTarget.y = THREE.MathUtils.clamp(cameraTarget.y, cameraPanYMin, cameraPanYMax);
  }

  function updateHud() {
    const stats = document.getElementById("myna-stats");
    if (stats) {
      stats.textContent = `有效点击 ${clickCount}/${MAX_CLICK_COUNT} ｜ 伪八哥 ${foundFakeCount}/${FAKE_MYNA_COUNT}`;
    }
  }

  function finishGame() {
    if (gameOver) return;
    gameOver = true;
    gameWin = true;

    const allFound = foundFakeCount >= FAKE_MYNA_COUNT;
    tipText = allFound ? "三只伪八哥全部找到！" : `五次点击已用完，共找出 ${foundFakeCount} 只伪八哥。`;

    const title = document.getElementById("result-title");
    const detail = document.getElementById("result-detail");
    if (title) title.textContent = `你找出了${foundFakeCount}只伪八哥！`;
    if (detail) {
      detail.textContent = allFound
        ? `你用 ${clickCount} 次点击找全了三只伪八哥。`
        : `最多 ${MAX_CLICK_COUNT} 次有效点击已用完，本次找到 ${foundFakeCount} 只伪八哥。`;
    }

    const modal = document.getElementById("gameover");
    if (modal) modal.classList.add("show");

    if (typeof window !== "undefined" && typeof window.endGame === "function") {
      window.endGame("find-fake-myna", {
        foundFakeCount,
        clickCount,
        fakeCount: FAKE_MYNA_COUNT,
        maxClicks: MAX_CLICK_COUNT
      });
    }
  }

  function onPointerDown(e) {
    if (e.button !== 0 || gameOver) return;
    introActive = false;
    const rect = dom.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(regions.bird.meshes, true);
    if (!hits.length) return;

    let obj = hits[0].object;
    while (obj && !(obj.userData && obj.userData.isMyna)) obj = obj.parent;
    if (!obj) return;

    const m = mynas.find(x => x.group === obj);
    if (!m) return;

    // 同一只不重复消耗点击次数
    if (m.clicked) {
      tipText = m.found ? "这只伪八哥已经找到了。" : "这只已经检查过了，换一只观察。";
      return;
    }

    m.clicked = true;
    clickCount += 1;

    if (m.fake) {
      m.found = true;
      m.foundAt = elapsed;
      foundFakeCount += 1;
      tipText = `找到第 ${foundFakeCount} 只伪八哥！`;
    } else {
      m.wrongAt = elapsed;
      if (m.normalKind === "albino") {
        tipText = "这只好像是白化个体";
      } else if (m.normalKind === "juvenile") {
        tipText = "这是一只亚成八哥";
      } else if (m.normalKind === "wetHead") {
        tipText = "它只是头有一点湿，顺产头了";
      } else {
        tipText = "这只是正常八哥，再观察其他个体。";
      }
    }

    updateHud();

    if (clickCount === 1) showScienceCard("appearance");
    if (clickCount === 3) showScienceCard("behavior");

    if (foundFakeCount >= FAKE_MYNA_COUNT || clickCount >= MAX_CLICK_COUNT) {
      finishGame();
    }
  }
  dom.addEventListener("pointerdown", onPointerDown);

  function update(dt) {
    if (destroyed || !initialized) return;
    elapsed += dt;

    if (introActive) {
      introElapsed += dt;
      if (introElapsed < 2.5) {
        tipText = INTRO_FIRST;
      } else if (introElapsed < 5.5) {
        tipText = INTRO_SECOND;
      } else {
        introActive = false;
        tipText = hint;
      }
    }

    // 站立的八哥不做上下起伏，只保留很轻的转头观察。
    mynas.forEach((m) => {
      const nextHeadYaw = m.headBaseYaw
        + Math.sin(elapsed * m.headYawSpeed + m.headPhase) * m.headYawAmp;
      m.parts.head.rotation.y = THREE.MathUtils.clamp(nextHeadYaw, -Math.PI / 2, Math.PI / 2);
      m.group.position.y = m.baseY;
      m.group.rotation.y = m.baseYaw;
      // 腿脚不做独立旋转，避免身体朝向、脚爪和站位轴向脱节。
      m.parts.footL.rotation.set(0, 0, 0);
      m.parts.footR.rotation.set(0, 0, 0);
    });
    updateCameraPan(dt);
    camCtl.update(dt, cameraTarget);
  }

  function draw() {}

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    dom.removeEventListener("pointerdown", onPointerDown);
    camCtl && camCtl.destroy();
    for (const r of addedRoots) { disposeTree(r, materials, []); scene.remove(r); }
    addedRoots.length = 0; materials.length = 0; mynas.length = 0;
    regions.bird.meshes.length = 0;
    destroyScienceCards();

    // 这些 CanvasTexture 缓存定义在工厂外层；disposeTree 已释放本次 GPU 纹理，
    // 必须同步清掉缓存引用，否则总入口再次进入时会复用已销毁纹理。
    featherTextureCache.clear();
    eyeTextureCache.clear();
    wingPatchTexture = null;
    largeRoundPatchTexture = null;
    chestPatchTexture = null;
    tailEdgeTexture = null;

    if (typeof window !== "undefined" && typeof window.__gameStopLoop === "function") window.__gameStopLoop();
  }

  const api = {
    hint, init, update, draw, destroy,
    pointer(x, y) {},
    regions,
    get tipText() { return tipText; },
    get gameWin() { return gameWin; },
    get gameOver() { return gameOver; },
    get foundFakeCount() { return foundFakeCount; },
    get clickCount() { return clickCount; },
    get fakeCount() { return FAKE_MYNA_COUNT; },
    get maxClicks() { return MAX_CLICK_COUNT; },
    getState() {
      return {
        gameWin,
        gameOver,
        foundFakeCount,
        clickCount,
        fakeCount: FAKE_MYNA_COUNT,
        maxClicks: MAX_CLICK_COUNT,
        tipText
      };
    }
  };
  return api;
}
