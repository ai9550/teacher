import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { OrbitControls } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/controls/OrbitControls.js';

export const PAWN_STYLES = [
  { id: 'cap', name: '棒球帽小子', color: '#ef4444', accent: '#3b82f6', hat: 'cap' },
  { id: 'ribbon', name: '蝴蝶結女孩', color: '#ec4899', accent: '#f97316', hat: 'ribbon' },
  { id: 'glasses', name: '眼鏡學霸', color: '#10b981', accent: '#eab308', hat: 'glasses' },
  { id: 'cat', name: '貓耳帽同學', color: '#8b5cf6', accent: '#f472b6', hat: 'cat' },
  { id: 'dino', name: '小恐龍同學', color: '#22c55e', accent: '#f59e0b', hat: 'dino' },
  { id: 'star', name: '星星太空帽', color: '#0ea5e9', accent: '#facc15', hat: 'star' },
];

// 19 格上學步道座標（0 為小狗起點，4 為小朋友起點，18 為終點學校大門）
export const PATH_POINTS = [
  { x: -7.8, z: 5.0 },  // 0: 小狗起點
  { x: -5.8, z: 5.2 },  // 1
  { x: -3.8, z: 5.2 },  // 2
  { x: -1.8, z: 5.2 },  // 3
  { x: 0.2,  z: 5.2 },  // 4: 小朋友出發點
  { x: 2.2,  z: 5.2 },  // 5
  { x: 4.2,  z: 5.2 },  // 6
  { x: 6.2,  z: 5.0 },  // 7
  { x: 7.9,  z: 3.3 },  // 8
  { x: 7.9,  z: 1.4 },  // 9
  { x: 7.9,  z: -0.5 }, // 10
  { x: 7.9,  z: -2.4 }, // 11
  { x: 7.7,  z: -4.3 }, // 12
  { x: 6.0,  z: -5.4 }, // 13
  { x: 4.0,  z: -5.4 }, // 14
  { x: 2.0,  z: -5.4 }, // 15
  { x: 0.0,  z: -5.4 }, // 16
  { x: -2.0, z: -5.4 }, // 17
  { x: -4.2, z: -5.4 }, // 18: 終點學校大門
];

function makeCanvasTexture(width, height, drawFn) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** 建立可愛 3D 小朋友立體棋子 */
export function createStudentPawn(styleId) {
  const style = PAWN_STYLES.find((s) => s.id === styleId) || PAWN_STYLES[0];
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({ color: style.color, roughness: 0.45, metalness: 0.05 });
  const accentMat = new THREE.MeshStandardMaterial({ color: style.accent, roughness: 0.45 });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#fde2c8', roughness: 0.55 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.6 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4 });
  const blushMat = new THREE.MeshStandardMaterial({ color: '#fda4af', roughness: 0.6 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5 });

  // 底座圓盤
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.46, 0.1, 20),
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4 })
  );
  base.position.y = 0.05;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.04, 10, 24),
    bodyMat
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.09;
  group.add(ring);

  // 雙腳
  [-0.14, 0.14].forEach((x) => {
    const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), shoeMat);
    shoe.scale.set(1, 0.7, 1.3);
    shoe.position.set(x, 0.16, 0.04);
    shoe.castShadow = true;
    group.add(shoe);
  });

  // 身體（圓潤錐形校服）
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.5, 16), bodyMat);
  torso.position.y = 0.46;
  torso.castShadow = true;
  group.add(torso);

  // 白色小領子
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.045, 8, 16), whiteMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.7;
  group.add(collar);

  // 雙手
  [-0.3, 0.3].forEach((x, idx) => {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.22, 6, 10), bodyMat);
    arm.position.set(x, 0.5, 0.02);
    arm.rotation.z = idx === 0 ? 0.38 : -0.38;
    arm.castShadow = true;
    group.add(arm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), skinMat);
    hand.position.set(x * 1.15, 0.36, 0.04);
    group.add(hand);
  });

  // 3D 小書包（背在身後）
  const bag = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.18), accentMat);
  bag.position.set(0, 0.49, -0.26);
  bag.castShadow = true;
  group.add(bag);
  const bagFlap = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.2), accentMat);
  bagFlap.position.set(0, 0.62, -0.26);
  group.add(bagFlap);

  // 頭
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 16), skinMat);
  head.position.y = 0.98;
  head.castShadow = true;
  group.add(head);

  // 頭髮（後方半球）
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.335, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
    darkMat
  );
  hair.position.set(0, 1.0, -0.02);
  hair.rotation.x = -0.2;
  group.add(hair);

  // 眼睛與腮紅
  [-0.11, 0.11].forEach((x) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), darkMat);
    eye.position.set(x, 0.98, 0.29);
    group.add(eye);

    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), blushMat);
    cheek.scale.set(1.2, 0.7, 0.5);
    cheek.position.set(x * 1.65, 0.91, 0.26);
    group.add(cheek);
  });

  // 依造型加上專屬 3D 頭飾
  if (style.hat === 'cap') {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
      bodyMat
    );
    dome.position.y = 1.04;
    group.add(dome);
    const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.05, 16, 1, false, -Math.PI * 0.45, Math.PI * 0.9), accentMat);
    visor.position.set(0, 1.08, 0.18);
    visor.rotation.x = 0.12;
    group.add(visor);
  } else if (style.hat === 'ribbon') {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 8, 20, Math.PI), bodyMat);
    band.position.y = 1.04;
    group.add(band);
    [-0.12, 0.12].forEach((x) => {
      const bow = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.2, 8), accentMat);
      bow.position.set(x, 1.36, 0.05);
      bow.rotation.z = x < 0 ? -Math.PI / 2 : Math.PI / 2;
      group.add(bow);
    });
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), bodyMat);
    knot.position.set(0, 1.36, 0.05);
    group.add(knot);
  } else if (style.hat === 'glasses') {
    [-0.11, 0.11].forEach((x) => {
      const frame = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.018, 8, 18), darkMat);
      frame.position.set(x, 0.98, 0.31);
      group.add(frame);
    });
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 0.02), darkMat);
    bridge.position.set(0, 0.98, 0.31);
    group.add(bridge);
    const gradTop = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.05, 0.48), accentMat);
    gradTop.position.set(0, 1.32, 0);
    gradTop.rotation.y = Math.PI / 4;
    group.add(gradTop);
  } else if (style.hat === 'cat') {
    const beanie = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      bodyMat
    );
    beanie.position.y = 1.04;
    group.add(beanie);
    [-0.18, 0.18].forEach((x) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 6), bodyMat);
      ear.position.set(x, 1.36, 0.02);
      ear.rotation.z = x < 0 ? 0.25 : -0.25;
      group.add(ear);
    });
  } else if (style.hat === 'dino') {
    const hood = new THREE.Mesh(
      new THREE.SphereGeometry(0.35, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      bodyMat
    );
    hood.position.y = 1.03;
    group.add(hood);
    [-0.14, 0, 0.14].forEach((z, idx) => {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.2, 6), accentMat);
      spike.position.set(0, 1.38 - Math.abs(idx - 1) * 0.04, z);
      spike.rotation.x = z * 1.4;
      group.add(spike);
    });
  } else if (style.hat === 'star') {
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
      bodyMat
    );
    helmet.position.y = 1.03;
    group.add(helmet);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.2, 8), whiteMat);
    stem.position.y = 1.44;
    group.add(stem);
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), accentMat);
    star.position.y = 1.56;
    group.add(star);
  }

  return group;
}

/** 離屏渲染 6 種 3D 立體棋子的預覽圖供設定頁與 HUD 使用 */
export function renderPawnPreviews() {
  const previews = {};
  const size = 140;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(size, size);
  renderer.setPixelRatio(1);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 20);
  camera.position.set(0.85, 1.45, 3.1);
  camera.lookAt(0, 0.72, 0);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xbfe0ff, 1.25));
  const dir = new THREE.DirectionalLight(0xffffff, 1.0);
  dir.position.set(2, 4, 3);
  scene.add(dir);

  for (const style of PAWN_STYLES) {
    const pawn = createStudentPawn(style.id);
    pawn.rotation.y = -0.25;
    scene.add(pawn);
    renderer.render(scene, camera);
    previews[style.id] = renderer.domElement.toDataURL('image/png');
    scene.remove(pawn);
  }

  renderer.dispose();
  return previews;
}

/** 建立可愛 3D 追趕小狗 */
function createPuppyMesh() {
  const group = new THREE.Group();
  const furMat = new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.55 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.6 });
  const earMat = new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.6 });
  const collarMat = new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.4 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.3, metalness: 0.4 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.3 });

  // 身體
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.5, 8, 14), furMat);
  body.rotation.x = Math.PI / 2;
  body.position.set(0, 0.42, 0);
  body.castShadow = true;
  group.add(body);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), bellyMat);
  belly.scale.set(0.9, 0.8, 1.3);
  belly.position.set(0, 0.35, 0.04);
  group.add(belly);

  // 四條小短腿
  [[-0.16, 0.22], [0.16, 0.22], [-0.16, -0.22], [0.16, -0.22]].forEach(([x, z]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.3, 10), furMat);
    leg.position.set(x, 0.16, z);
    leg.castShadow = true;
    group.add(leg);
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), bellyMat);
    paw.position.set(x, 0.06, z + 0.03);
    group.add(paw);
  });

  // 紅項圈 + 金鈴鐺
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 8, 16), collarMat);
  collar.position.set(0, 0.56, 0.28);
  collar.rotation.x = Math.PI / 2.6;
  group.add(collar);
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), goldMat);
  bell.position.set(0, 0.46, 0.46);
  group.add(bell);

  // 頭
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 16), furMat);
  head.position.set(0, 0.78, 0.36);
  head.castShadow = true;
  group.add(head);

  // 嘴吻部
  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), bellyMat);
  snout.scale.set(1.1, 0.85, 1.15);
  snout.position.set(0, 0.7, 0.62);
  group.add(snout);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), darkMat);
  nose.position.set(0, 0.75, 0.76);
  group.add(nose);

  // 眼睛
  [-0.12, 0.12].forEach((x) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 10), darkMat);
    eye.position.set(x, 0.86, 0.63);
    group.add(eye);
  });

  // 垂耳
  [-0.27, 0.27].forEach((x) => {
    const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.22, 6, 10), earMat);
    ear.position.set(x, 0.82, 0.32);
    ear.rotation.z = x < 0 ? 0.35 : -0.35;
    ear.castShadow = true;
    group.add(ear);
  });

  // 搖擺尾巴
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.52, -0.38);
  const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.26, 6, 10), furMat);
  tail.position.set(0, 0.15, -0.06);
  tail.rotation.x = -0.5;
  tailPivot.add(tail);
  group.add(tailPivot);
  group.userData.tailPivot = tailPivot;

  return group;
}

/** 建立 3D 浮空名字牌 */
function createNameSprite(text, bgColor = '#0f172a') {
  const tex = makeCanvasTexture(256, 76, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = bgColor;
    ctx.beginPath();
    ctx.roundRect(8, 8, w - 16, h - 16, 28);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text.slice(0, 6), w / 2, h / 2 + 2);
  });
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.35, 0.4, 1);
  sprite.renderOrder = 10;
  return sprite;
}

/** 建立 3D 學校大門（終點） */
function createSchoolGate() {
  const group = new THREE.Group();
  const brickMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.65 });
  const creamMat = new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.5 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.5 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.3, metalness: 0.4 });
  const poleMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.3, metalness: 0.6 });

  // 兩根大門柱子
  [-1.35, 1.35].forEach((x) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.2, 0.55), creamMat);
    pillar.position.set(x, 1.1, 0);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    group.add(pillar);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.22, 0.7), brickMat);
    cap.position.set(x, 2.25, 0);
    cap.castShadow = true;
    group.add(cap);

    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), goldMat);
    lamp.position.set(x, 2.52, 0);
    group.add(lamp);
  });

  // 門楣橫樑與紅色屋頂
  const beam = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.65, 0.6), creamMat);
  beam.position.set(0, 2.5, 0);
  beam.castShadow = true;
  group.add(beam);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.2, 0.85, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.15, 1, 0.42);
  roof.position.set(0, 3.35, -0.05);
  roof.castShadow = true;
  group.add(roof);

  // 學校大門匾額
  const signTex = makeCanvasTexture(360, 100, (ctx, w, h) => {
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, w - 10, h - 10);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 48px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🏫 學校大門', w / 2, h / 2 + 2);
  });
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 0.66),
    new THREE.MeshBasicMaterial({ map: signTex })
  );
  sign.position.set(0, 2.42, 0.36);
  group.add(sign);

  // 旁邊升旗桿
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 3.4, 10), poleMat);
  pole.position.set(-2.2, 1.7, -0.2);
  group.add(pole);
  const flag = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 0.5, 0.04),
    new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.5 })
  );
  flag.position.set(-1.8, 3.1, -0.2);
  group.add(flag);
  group.userData.flag = flag;

  return group;
}

/** 建立 3D 低多邊形小樹 */
function createTree(scale = 1) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.2, 0.85, 8),
    new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.8 })
  );
  trunk.position.y = 0.42;
  trunk.castShadow = true;
  g.add(trunk);

  const foliage1 = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.62, 0),
    new THREE.MeshStandardMaterial({ color: '#22c55e', roughness: 0.65 })
  );
  foliage1.position.y = 1.15;
  foliage1.castShadow = true;
  g.add(foliage1);

  const foliage2 = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.45, 0),
    new THREE.MeshStandardMaterial({ color: '#4ade80', roughness: 0.65 })
  );
  foliage2.position.set(0.2, 1.6, 0.1);
  foliage2.castShadow = true;
  g.add(foliage2);

  g.scale.setScalar(scale);
  return g;
}

/** 繪製版圖「真實道路街景」高解析底圖紋理（寫實柏油質感、路標箭頭、停止線、人孔蓋、斑馬線、中央街區公園與巷弄設施） */
function createStreetBoardTexture() {
  const W = 1860;
  const H = 1300;
  const boardW = 18.6;
  const boardH = 13.0;
  const toX = (wx) => ((wx + boardW / 2) / boardW) * W;
  const toY = (wz) => ((wz + boardH / 2) / boardH) * H;

  return makeCanvasTexture(W, H, (ctx) => {
    // 1. 溫暖歐風／台灣街區紅磚人行道底色
    ctx.fillStyle = '#e7d5be';
    ctx.fillRect(0, 0, W, H);

    // 交錯人行道磚紋（比單調方格更有真實感）
    ctx.strokeStyle = 'rgba(154, 114, 78, 0.22)';
    ctx.lineWidth = 2;
    for (let row = 0; row * 28 < H; row++) {
      const y = row * 28;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
      const offset = (row % 2) * 26;
      for (let x = offset; x < W; x += 52) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 28);
        ctx.stroke();
      }
    }

    // 2. 沿著上學路徑繪製真實柏油馬路
    const drawRoadPath = () => {
      ctx.beginPath();
      ctx.moveTo(toX(-8.6), toY(4.9));
      PATH_POINTS.forEach((pt) => ctx.lineTo(toX(pt.x), toY(pt.z)));
      ctx.lineTo(toX(-4.0), toY(-6.3));
    };

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 綠色通學安全步道邊條
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 266;
    drawRoadPath();
    ctx.stroke();

    // 白色路緣石線
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 232;
    drawRoadPath();
    ctx.stroke();

    // 柏油路面主體（深灰帶微暖）
    ctx.strokeStyle = '#3f4b5b';
    ctx.lineWidth = 212;
    drawRoadPath();
    ctx.stroke();

    // 柏油路面細緻顆粒感（點狀雜訊）
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 180;
    ctx.setLineDash([4, 14]);
    drawRoadPath();
    ctx.stroke();
    ctx.restore();

    // 道路兩側白實線邊線
    ctx.save();
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
    ctx.lineWidth = 192;
    drawRoadPath();
    ctx.stroke();
    ctx.strokeStyle = '#3f4b5b';
    ctx.lineWidth = 178;
    drawRoadPath();
    ctx.stroke();
    ctx.restore();

    // 馬路中央黃色雙虛線
    ctx.save();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 9;
    ctx.setLineDash([34, 26]);
    drawRoadPath();
    ctx.stroke();
    ctx.restore();

    // 路面圓形鑄鐵人孔蓋
    const drawManhole = (wx, wz) => {
      const mx = toX(wx);
      const my = toY(wz);
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.arc(mx, my, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(mx, my, 10, 0, Math.PI * 2);
      ctx.stroke();
    };
    drawManhole(-4.0, 5.2);
    drawManhole(5.5, 5.1);
    drawManhole(7.85, -0.7);
    drawManhole(4.8, -5.4);

    // 路面白色前進箭頭標線
    const drawRoadArrow = (wx, wz, angleRad) => {
      ctx.save();
      ctx.translate(toX(wx), toY(wz));
      ctx.rotate(angleRad);
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillRect(-26, -6, 32, 12);
      ctx.beginPath();
      ctx.moveTo(6, -16);
      ctx.lineTo(28, 0);
      ctx.lineTo(6, 16);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };
    drawRoadArrow(0.8, 5.2, 0);
    drawRoadArrow(7.9, -2.9, -Math.PI / 2);
    drawRoadArrow(0.0, -5.4, Math.PI);

    // 3. 四處白色斑馬線與停止線
    const drawCrosswalk = (cx, cy, vertical) => {
      ctx.save();
      ctx.translate(toX(cx), toY(cy));
      if (vertical) ctx.rotate(Math.PI / 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      for (let i = -3; i <= 3; i++) {
        ctx.fillRect(-38, i * 25 - 7, 76, 14);
      }
      ctx.restore();
    };
    drawCrosswalk(-1.6, 5.2, false);
    drawCrosswalk(7.85, 1.5, true);
    drawCrosswalk(2.4, -5.4, false);
    drawCrosswalk(-2.6, -5.4, false);

    // 4. 中央「街區生活公園與社區巷弄」（取代單調方格！含曲徑步道、綠意草皮、水池、沙坑、花圃與小廣場）
    // 先鋪一片有機圓角的社區綠地草坪
    ctx.fillStyle = '#86efac';
    ctx.beginPath();
    ctx.roundRect(toX(-6.75), toY(-3.9), toX(6.65) - toX(-6.75), toY(3.9) - toY(-3.9), 70);
    ctx.fill();

    // 草坪柔和深淺草紋色塊（增加層次感）
    ctx.fillStyle = '#6ee7b7';
    ctx.beginPath();
    ctx.ellipse(toX(-3.8), toY(-1.8), 210, 130, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(toX(3.8), toY(1.9), 220, 120, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // 公園彎曲石板小徑（S 形蜿蜒步道貫穿中央街區）
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const drawParkPath = () => {
      ctx.beginPath();
      ctx.moveTo(toX(-6.5), toY(-0.5));
      ctx.bezierCurveTo(toX(-3.6), toY(-2.6), toX(-0.8), toY(2.2), toX(2.0), toY(-0.2));
      ctx.bezierCurveTo(toX(4.2), toY(-2.0), toX(5.2), toY(1.8), toX(6.4), toY(0.4));
    };
    ctx.strokeStyle = '#d6c3a5';
    ctx.lineWidth = 108;
    drawParkPath();
    ctx.stroke();

    ctx.strokeStyle = '#f5ebe0';
    ctx.lineWidth = 88;
    drawParkPath();
    ctx.stroke();

    // 小徑上的可愛踏步石板紋路
    ctx.strokeStyle = 'rgba(180, 150, 115, 0.35)';
    ctx.lineWidth = 68;
    ctx.setLineDash([18, 22]);
    drawParkPath();
    ctx.stroke();
    ctx.restore();

    // 橫向分岔小巷（通往上下馬路斑馬線）
    ctx.save();
    ctx.strokeStyle = '#efe2cf';
    ctx.lineWidth = 66;
    ctx.beginPath();
    ctx.moveTo(toX(-1.6), toY(3.8));
    ctx.lineTo(toX(-1.6), toY(0.4));
    ctx.moveTo(toX(2.4), toY(-3.8));
    ctx.lineTo(toX(2.4), toY(-0.8));
    ctx.stroke();
    ctx.restore();

    // 中央左側「社區小水池／噴水池」底圖
    const pondX = toX(-1.5);
    const pondY = toY(-0.35);
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.ellipse(pondX, pondY, 130, 95, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.ellipse(pondX, pondY, 112, 78, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(pondX, pondY, 62, 42, 0, 0, Math.PI * 2);
    ctx.stroke();

    // 中央右側「兒童遊戲沙坑」底圖
    const sandX = toX(1.75);
    const sandY = toY(-0.25);
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.roundRect(sandX - 118, sandY - 82, 236, 164, 34);
    ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.roundRect(sandX - 104, sandY - 68, 208, 136, 26);
    ctx.fill();

    // 公園各處彩色小花圃點綴
    const flowerBeds = [
      [-4.6, -2.0], [0.2, -1.7], [4.5, -1.9],
      [-3.5, 1.9], [0.5, 1.8], [4.4, 1.8],
    ];
    const petalColors = ['#fb7185', '#facc15', '#c084fc', '#fb923c', '#ffffff'];
    flowerBeds.forEach(([fx, fz], idx) => {
      const cx = toX(fx);
      const cy = toY(fz);
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 42, 28, (idx % 2 ? 0.3 : -0.3), 0, Math.PI * 2);
      ctx.fill();
      for (let k = 0; k < 5; k++) {
        ctx.fillStyle = petalColors[(idx + k) % petalColors.length];
        ctx.beginPath();
        ctx.arc(cx + Math.cos(k * 1.3) * 20, cy + Math.sin(k * 1.3) * 11, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // 5. 左下方小狗上方「機會卡專屬木牌區」底墊（配合機會卡放大 1.5 倍）
    const deckX = toX(-7.6);
    const deckY = toY(2.25);
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.roundRect(deckX - 115, deckY - 135, 230, 270, 26);
    ctx.fill();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 10;
    ctx.stroke();

    // 左上角街角小花園
    ctx.fillStyle = '#86efac';
    ctx.beginPath();
    ctx.roundRect(toX(-9.0), toY(-6.1), 240, 470, 32);
    ctx.fill();
  });
}

/** 建立 3D 迷你公園噴水池（置於中央公園左側水池中） */
function createParkFountain() {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.65 });
  const waterMat = new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.2, metalness: 0.1 });

  const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.92, 0.22, 20), stoneMat);
  basin.position.y = 0.11;
  basin.receiveShadow = true;
  basin.castShadow = true;
  g.add(basin);

  const water = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.24, 20), waterMat);
  water.position.y = 0.12;
  g.add(water);

  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.55, 12), stoneMat);
  pillar.position.y = 0.38;
  pillar.castShadow = true;
  g.add(pillar);

  const topBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.16, 0.16, 14), stoneMat);
  topBowl.position.y = 0.64;
  topBowl.castShadow = true;
  g.add(topBowl);

  const spray = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 10, 10),
    new THREE.MeshBasicMaterial({ color: '#bae6fd' })
  );
  spray.scale.set(1, 1.5, 1);
  spray.position.y = 0.85;
  g.add(spray);
  return g;
}

/** 建立 3D 迷你兒童溜滑梯（置於中央公園右側沙坑中） */
function createMiniSlide() {
  const g = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.5 });
  const slideMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.35 });
  const redMat = new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.5 });

  // 平台柱子
  [[-0.28, -0.24], [0.28, -0.24], [-0.28, 0.24], [0.28, 0.24]].forEach(([x, z]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.72, 8), frameMat);
    leg.position.set(x, 0.36, z);
    leg.castShadow = true;
    g.add(leg);
  });

  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 0.6), redMat);
  deck.position.set(0, 0.72, 0);
  deck.castShadow = true;
  g.add(deck);

  // 滑道
  const chute = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 1.05), slideMat);
  chute.position.set(0, 0.4, 0.68);
  chute.rotation.x = 0.62;
  chute.castShadow = true;
  g.add(chute);

  // 小屋頂遮陽棚
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.58, 0.36, 4), redMat);
  canopy.rotation.y = Math.PI / 4;
  canopy.position.set(0, 1.18, 0);
  canopy.castShadow = true;
  g.add(canopy);
  return g;
}

/** 建立 3D 公園木頭長椅 */
function createParkBench() {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.75 });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.5 });

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.07, 0.34), woodMat);
  seat.position.y = 0.26;
  seat.castShadow = true;
  g.add(seat);

  const back = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.24, 0.06), woodMat);
  back.position.set(0, 0.42, -0.14);
  back.rotation.x = -0.15;
  back.castShadow = true;
  g.add(back);

  [-0.36, 0.36].forEach((x) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.3), ironMat);
    leg.position.set(x, 0.13, 0);
    g.add(leg);
  });
  return g;
}

/** 建立 3D 台灣紅綠雙色郵筒 */
function createTaiwanMailboxes() {
  const g = new THREE.Group();
  const standMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.5 });
  [
    { x: -0.14, color: '#dc2626' },
    { x: 0.14, color: '#16a34a' },
  ].forEach(({ x, color }) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.32, 8), standMat);
    post.position.set(x, 0.16, 0);
    g.add(post);

    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.34, 0.18),
      new THREE.MeshStandardMaterial({ color, roughness: 0.45 })
    );
    box.position.set(x, 0.46, 0);
    box.castShadow = true;
    g.add(box);
  });
  return g;
}

/** 建立 3D 可愛街邊黃色校車／小巴士 */
function createMiniSchoolBus() {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.4 });
  const winMat = new THREE.MeshStandardMaterial({ color: '#bae6fd', roughness: 0.2 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.7 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.5 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.85, 1.05), bodyMat);
  body.position.y = 0.62;
  body.castShadow = true;
  g.add(body);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.12, 1.07), stripeMat);
  stripe.position.y = 0.46;
  g.add(stripe);

  const windShield = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.88), winMat);
  windShield.position.set(1.03, 0.76, 0);
  g.add(windShield);

  [-0.55, 0, 0.55].forEach((wx) => {
    [-0.53, 0.53].forEach((wz) => {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.3, 0.04), winMat);
      win.position.set(wx, 0.76, wz);
      g.add(win);
    });
  });

  [[-0.62, -0.52], [0.62, -0.52], [-0.62, 0.52], [0.62, 0.52]].forEach(([x, z]) => {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 14), wheelMat);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(x, 0.22, z);
    wheel.castShadow = true;
    g.add(wheel);
  });
  return g;
}

/** 建立 3D 街道紅綠燈 */
function createTrafficLight() {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.4, metalness: 0.5 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.3, 10), poleMat);
  pole.position.y = 1.15;
  pole.castShadow = true;
  g.add(pole);

  const box = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.78, 0.26), poleMat);
  box.position.set(0, 2.1, 0);
  box.castShadow = true;
  g.add(box);

  [
    { y: 2.32, color: '#ef4444' },
    { y: 2.1, color: '#facc15' },
    { y: 1.88, color: '#22c55e' },
  ].forEach((light) => {
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 10, 10),
      new THREE.MeshBasicMaterial({ color: light.color })
    );
    bulb.position.set(0, light.y, 0.12);
    g.add(bulb);
  });
  return g;
}

/** 建立 3D 人行道路燈 */
function createStreetLamp() {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.4, metalness: 0.5 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 2.1, 10), poleMat);
  pole.position.y = 1.05;
  pole.castShadow = true;
  g.add(pole);

  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 12, 12),
    new THREE.MeshBasicMaterial({ color: '#fef08a' })
  );
  bulb.position.y = 2.18;
  g.add(bulb);
  return g;
}

/** 建立 3D 可愛街邊小店 / 社區房屋 */
function createShopBuilding({ w = 2.1, h = 2.0, d = 1.8, wall = '#fef3c7', roof = '#f97316', awning = '#38bdf8' }) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color: wall, roughness: 0.65 })
  );
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const roofMesh = new THREE.Mesh(
    new THREE.ConeGeometry(Math.max(w, d) * 0.78, 0.9, 4),
    new THREE.MeshStandardMaterial({ color: roof, roughness: 0.6 })
  );
  roofMesh.rotation.y = Math.PI / 4;
  roofMesh.position.y = h + 0.44;
  roofMesh.castShadow = true;
  g.add(roofMesh);

  // 彩色遮雨棚
  const awningMesh = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.85, 0.16, 0.42),
    new THREE.MeshStandardMaterial({ color: awning, roughness: 0.5 })
  );
  awningMesh.position.set(0, h * 0.52, d / 2 + 0.18);
  awningMesh.rotation.x = 0.25;
  g.add(awningMesh);

  // 可愛窗戶與小門
  const winMat = new THREE.MeshStandardMaterial({ color: '#bae6fd', roughness: 0.2 });
  [-w * 0.26, w * 0.26].forEach((wx) => {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.06), winMat);
    win.position.set(wx, h * 0.72, d / 2 + 0.01);
    g.add(win);
  });
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.72, 0.06),
    new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.7 })
  );
  door.position.set(0, 0.36, d / 2 + 0.01);
  g.add(door);

  return g;
}

/** 建立 3D 通學路標（公車站牌 / 當心兒童） */
function createStreetSign(type = 'bus') {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.05, 1.5, 8),
    new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.4, roughness: 0.4 })
  );
  pole.position.y = 0.75;
  pole.castShadow = true;
  g.add(pole);

  if (type === 'bus') {
    const board = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 0.08, 16),
      new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.4 })
    );
    board.rotation.x = Math.PI / 2;
    board.position.y = 1.55;
    g.add(board);
  } else {
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.44, 0.06),
      new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.4 })
    );
    board.rotation.z = Math.PI / 4;
    board.position.y = 1.55;
    g.add(board);
  }
  return g;
}

/** 建立 3D 語詞卡背面紋理（附編號方便同學合作報位） */
function createCardBackTexture(num) {
  return makeCanvasTexture(300, 400, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#38bdf8');
    grad.addColorStop(1, '#2563eb');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 14;
    ctx.strokeRect(14, 14, w - 28, h - 28);

    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 5;
    ctx.strokeRect(26, 26, w - 52, h - 52);

    // 中央圓徽章
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2 - 20, 74, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 88px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(num), w / 2, h / 2 - 14);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
    ctx.fillText('國語語詞卡', w / 2, h - 72);
  });
}

/** 建立 3D 機會卡正面與已使用紋理 */
function createChanceTexture(num, used = false) {
  return makeCanvasTexture(260, 340, (ctx, w, h) => {
    if (used) {
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 12;
      ctx.strokeRect(10, 10, w - 20, h - 20);
      ctx.fillStyle = '#64748b';
      ctx.font = 'bold 42px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('已使用', w / 2, h / 2);
      return;
    }
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#fde047');
    grad.addColorStop(1, '#f97316');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 14;
    ctx.strokeRect(12, 12, w - 24, h - 24);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 86px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★', w / 2, 115);

    ctx.fillStyle = '#7c2d12';
    ctx.font = 'bold 46px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
    ctx.fillText('機會卡', w / 2, 205);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px "Noto Sans TC", sans-serif';
    ctx.fillText(`#${num} 前進+1`, w / 2, 268);
  });
}

/** 主 3D 棋盤控制器 */
export class BoardGame3D {
  constructor(container, callbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.clock = new THREE.Clock();
    this.textureLoader = new THREE.TextureLoader();
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();

    this.vocabCards = [];
    this.chanceCards = [];
    this.chanceDeckBadge = null;
    this.pawns = [];
    this.puppy = null;
    this.puppyTile = 0;
    this.clouds = [];
    this.confetti = [];
    this.hoveredObj = null;
    this.activeAnimations = [];
    this.schoolGate = null;

    this._initScene();
    this._buildEnvironment();
    this._bindEvents();
    this._animate();
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#a5dcfa');
    this.scene.fog = new THREE.Fog('#c7ebff', 28, 56);

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100);
    this.defaultCamPos = new THREE.Vector3(2.4, 16.8, 15.6);
    this.defaultTarget = new THREE.Vector3(2.2, 0, -0.5);
    this.camera.position.copy(this.defaultCamPos);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(this.defaultTarget);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI / 2.25;
    this.controls.minDistance = 8;
    this.controls.maxDistance = 28;
    this.controls.update();

    // 光源
    const hemi = new THREE.HemisphereLight(0xffffff, 0x86efac, 0.95);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfffbeb, 1.15);
    sun.position.set(10, 18, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -14;
    sun.shadow.camera.right = 14;
    sun.shadow.camera.top = 12;
    sun.shadow.camera.bottom = -12;
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);
  }

  _buildEnvironment() {
    // 遠景城市街區地面
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(90, 90),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.92 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.55;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // 道路街景立體路緣外框（溫暖石材灰褐）
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(19.4, 0.55, 13.8),
      new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.75 })
    );
    frame.position.set(0, -0.28, 0);
    frame.receiveShadow = true;
    frame.castShadow = true;
    this.scene.add(frame);

    // 道路街景棋盤桌面（柏油馬路、斑馬線、人行道、中央廣場）
    const streetTex = createStreetBoardTexture();
    const sideMatBoard = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.7 });
    const topMatBoard = new THREE.MeshStandardMaterial({ map: streetTex, roughness: 0.78 });
    const boardTop = new THREE.Mesh(
      new THREE.BoxGeometry(18.6, 0.14, 13.0),
      [sideMatBoard, sideMatBoard, topMatBoard, sideMatBoard, sideMatBoard, sideMatBoard]
    );
    boardTop.position.set(0, 0, 0);
    boardTop.receiveShadow = true;
    this.scene.add(boardTop);

    // 中央街區公園 3D 迷你設施（噴水池、兒童溜滑梯、長椅、台灣紅綠郵筒）
    const fountain = createParkFountain();
    fountain.position.set(-1.5, 0.08, -0.35);
    this.scene.add(fountain);

    const slide = createMiniSlide();
    slide.position.set(1.75, 0.08, -0.35);
    slide.rotation.y = -0.35;
    this.scene.add(slide);

    const bench1 = createParkBench();
    bench1.position.set(-0.05, 0.08, 0.95);
    bench1.rotation.y = 0.15;
    this.scene.add(bench1);

    const mailboxes = createTaiwanMailboxes();
    mailboxes.position.set(-6.4, 0.08, 3.65);
    mailboxes.rotation.y = 0.3;
    this.scene.add(mailboxes);

    // 街邊可愛 3D 黃色校車（停在學校大門左側街道旁，鏡頭一進來就看得到）
    const schoolBus = createMiniSchoolBus();
    schoolBus.position.set(-7.6, -0.45, -7.2);
    schoolBus.rotation.y = 0.15;
    this.scene.add(schoolBus);

    // 建立 19 格立體上學道路格（0~18）
    const tileColors = ['#fffbeb', '#f0f9ff', '#fef2f2', '#f0fdf4'];
    PATH_POINTS.forEach((pt, idx) => {
      const isDogStart = idx === 0;
      const isStudentStart = idx === 4;
      const isGoal = idx === PATH_POINTS.length - 1;

      const labelTex = makeCanvasTexture(128, 128, (ctx, w, h) => {
        ctx.fillStyle = isGoal ? '#fca5a5' : isStudentStart ? '#86efac' : isDogStart ? '#fed7aa' : tileColors[idx % tileColors.length];
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = isGoal ? '#dc2626' : '#334155';
        ctx.lineWidth = 8;
        ctx.strokeRect(6, 6, w - 12, h - 12);
        ctx.fillStyle = '#1e293b';
        ctx.font = 'bold 42px "Noto Sans TC", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(isGoal ? '終點' : isStudentStart ? '出發' : isDogStart ? '🐶' : String(idx), w / 2, h / 2 + 2);
      });

      const sideMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.65 });
      const topMat = new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.55 });
      const tileSize = isGoal ? 1.68 : 1.28;
      const tile = new THREE.Mesh(
        new THREE.BoxGeometry(tileSize, 0.16, tileSize),
        [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]
      );
      tile.position.set(pt.x, 0.13, pt.z);
      tile.receiveShadow = true;
      tile.castShadow = true;
      this.scene.add(tile);
    });

    // 終點：3D 學校大門
    this.schoolGate = createSchoolGate();
    const goalPt = PATH_POINTS[PATH_POINTS.length - 1];
    this.schoolGate.position.set(goalPt.x, 0.08, goalPt.z - 1.15);
    this.scene.add(this.schoolGate);

    // 起點旁可愛小狗屋
    const dogHouse = new THREE.Group();
    const dhBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.7, 0.9),
      new THREE.MeshStandardMaterial({ color: '#fde68a', roughness: 0.7 })
    );
    dhBody.position.y = 0.35;
    dhBody.castShadow = true;
    dogHouse.add(dhBody);
    const dhRoof = new THREE.Mesh(
      new THREE.ConeGeometry(0.82, 0.55, 4),
      new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.6 })
    );
    dhRoof.rotation.y = Math.PI / 4;
    dhRoof.position.y = 0.95;
    dhRoof.castShadow = true;
    dogHouse.add(dhRoof);
    dogHouse.position.set(-8.9, 0.08, 4.9);
    this.scene.add(dogHouse);

    // 3D 街道紅綠燈（轉角路口）
    [
      [8.95, 5.75, -Math.PI / 4],
      [8.95, -5.85, -Math.PI * 0.75],
    ].forEach(([x, z, rotY]) => {
      const tl = createTrafficLight();
      tl.position.set(x, 0.08, z);
      tl.rotation.y = rotY;
      this.scene.add(tl);
    });

    // 3D 公車站牌（小朋友出發點旁）與當心兒童路標（學校路口旁）
    const busStop = createStreetSign('bus');
    busStop.position.set(-0.4, 0.08, 6.25);
    this.scene.add(busStop);

    const warnSign = createStreetSign('school');
    warnSign.position.set(-1.3, 0.08, -6.25);
    this.scene.add(warnSign);

    // 3D 人行道路燈
    [
      [-6.5, 6.2], [3.2, 6.2], [9.0, 0.4], [4.8, -6.2], [-7.2, -1.5],
    ].forEach(([x, z]) => {
      const lamp = createStreetLamp();
      lamp.position.set(x, 0.08, z);
      this.scene.add(lamp);
    });

    // 3D 街邊可愛商店與社區建築（圍繞在棋盤道路外側，營造溫馨上學街景）
    const shops = [
      { x: -11.4, z: -4.4, rotY: Math.PI / 2, w: 2.3, h: 2.2, d: 1.9, wall: '#fef3c7', roof: '#f97316', awning: '#38bdf8' },
      { x: -11.4, z: -0.6, rotY: Math.PI / 2, w: 2.1, h: 1.8, d: 1.8, wall: '#e0f2fe', roof: '#2563eb', awning: '#facc15' },
      { x: -11.4, z: 3.1, rotY: Math.PI / 2, w: 2.0, h: 2.0, d: 1.8, wall: '#fce7f3', roof: '#ec4899', awning: '#4ade80' },
      { x: 11.4, z: -3.4, rotY: -Math.PI / 2, w: 2.2, h: 2.3, d: 1.9, wall: '#dcfce7', roof: '#16a34a', awning: '#fb923c' },
      { x: 11.4, z: 1.2, rotY: -Math.PI / 2, w: 2.2, h: 1.9, d: 1.9, wall: '#ffedd5', roof: '#ea580c', awning: '#60a5fa' },
      { x: 1.6, z: -8.4, rotY: 0, w: 2.5, h: 2.1, d: 1.9, wall: '#fef9c3', roof: '#dc2626', awning: '#34d399' },
      { x: 5.5, z: -8.4, rotY: 0, w: 2.2, h: 2.4, d: 1.8, wall: '#ede9fe', roof: '#7c3aed', awning: '#fbbf24' },
      { x: -8.6, z: -8.2, rotY: 0, w: 2.1, h: 1.9, d: 1.8, wall: '#e0f2fe', roof: '#0284c7', awning: '#f87171' },
    ];
    shops.forEach((s) => {
      const b = createShopBuilding(s);
      b.position.set(s.x, -0.5, s.z);
      b.rotation.y = s.rotY;
      this.scene.add(b);
    });

    // 街角行道樹（點綴在建築物與小公園旁）
    const treeCoords = [
      [-8.3, -4.6, 0.85], [-8.4, -2.5, 0.75],
      [9.9, -6.3, 0.95], [10.4, 4.4, 0.9],
      [-10.4, 5.4, 0.85], [8.3, -8.0, 0.95], [-1.0, -8.1, 0.85],
    ];
    treeCoords.forEach(([x, z, s]) => {
      const tree = createTree(s);
      tree.position.set(x, -0.5, z);
      this.scene.add(tree);
    });

    // 天空飄浮 3D 白雲
    const cloudMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 });
    for (let i = 0; i < 6; i++) {
      const cloud = new THREE.Group();
      [[-0.7, 0, 0, 0.6], [0, 0.2, 0, 0.8], [0.75, 0.05, 0, 0.55]].forEach(([x, y, z, r]) => {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), cloudMat);
        puff.position.set(x, y, z);
        cloud.add(puff);
      });
      cloud.position.set(-14 + i * 5.5, 8.2 + (i % 2) * 1.4, -11 - (i % 3) * 2.5);
      this.scene.add(cloud);
      this.clouds.push(cloud);
    }
  }

  /** 初始化一局遊戲的所有 3D 物件（語詞卡、機會卡、玩家棋子、小狗） */
  setupBoard({ players, boardCards, chanceCount = 6 }) {
    this._clearDynamicObjects();

    // 1. 放大 0.5 倍（1.5x）並趣味散落擺放 8~18 張 3D 國語語詞卡（圍繞中央公園設施，不整齊排成方格且互不重疊）
    const scatteredSlots = [
      { x: -5.1, z: -2.45, rot: -0.10 },
      { x: -3.1, z: -2.75, rot: 0.08 },
      { x: -1.1, z: -2.45, rot: -0.07 },
      { x: 0.9,  z: -2.75, rot: 0.09 },
      { x: 2.9,  z: -2.45, rot: -0.08 },
      { x: 4.9,  z: -2.65, rot: 0.10 },
      { x: -4.9, z: 2.55,  rot: 0.09 },
      { x: -2.9, z: 2.80,  rot: -0.08 },
      { x: -0.9, z: 2.50,  rot: 0.10 },
      { x: 1.1,  z: 2.80,  rot: -0.09 },
      { x: 3.1,  z: 2.50,  rot: 0.08 },
      { x: 5.0,  z: 2.70,  rot: -0.10 },
      { x: -5.3, z: 0.05,  rot: -0.11 },
      { x: 5.2,  z: 0.05,  rot: 0.11 },
      { x: -3.3, z: -0.10, rot: 0.09 },
      { x: 3.3,  z: 0.15,  rot: -0.09 },
      { x: -1.3, z: 0.10,  rot: -0.08 },
      { x: 1.3,  z: -0.05, rot: 0.08 },
    ];
    // 依張數從散落點位均勻挑選（8 張時均勻分布在上下兩側與公園周圍）
    let pickedSlots;
    if (boardCards.length === 8) {
      pickedSlots = [0, 2, 4, 6, 8, 10, 12, 13].map((idx) => scatteredSlots[idx]);
    } else if (boardCards.length === 12) {
      pickedSlots = scatteredSlots.slice(0, 12);
    } else {
      pickedSlots = scatteredSlots.slice(0, boardCards.length);
    }

    boardCards.forEach((cardItem, i) => {
      const slot = pickedSlots[i];
      const x = slot.x;
      const z = slot.z;
      const baseRotY = slot.rot;
      const word = cardItem.word;

      const backTex = createCardBackTexture(i + 1);
      const frontMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.35 });

      const applyTex = (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        tex.center.set(0.5, 0.5);
        tex.rotation = Math.PI;
        frontMat.map = tex;
        frontMat.needsUpdate = true;
      };

      this.textureLoader.load(
        encodeURI(cardItem.src),
        applyTex,
        undefined,
        () => {
          if (cardItem.fb) {
            this.textureLoader.load(encodeURI(cardItem.fb), applyTex);
          }
        }
      );

      const edgeMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4 });
      const backMat = new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.45 });

      // BoxGeometry faces: +x, -x, +y(top=背面蓋起), -y(bottom=正面語詞卡), +z, -z（放大 0.5 倍 -> 1.5x）
      const cardMesh = new THREE.Mesh(
        new THREE.BoxGeometry(1.68, 0.095, 2.22),
        [edgeMat, edgeMat, backMat, frontMat, edgeMat, edgeMat]
      );
      cardMesh.position.set(x, 0.15, z);
      cardMesh.rotation.y = baseRotY;
      cardMesh.castShadow = true;
      cardMesh.receiveShadow = true;

      // 底部發光指示框（答對綠光 / 答錯紅光 / 懸停金光）
      const glowRing = new THREE.Mesh(
        new THREE.PlaneGeometry(1.84, 2.38),
        new THREE.MeshBasicMaterial({ color: '#facc15', transparent: true, opacity: 0 })
      );
      glowRing.rotation.x = -Math.PI / 2;
      glowRing.rotation.z = -baseRotY;
      glowRing.position.set(x, 0.09, z);
      this.scene.add(glowRing);

      cardMesh.userData = {
        type: 'vocabCard',
        index: i,
        word,
        basePos: new THREE.Vector3(x, 0.14, z),
        baseRotY,
        isFlipped: false,
        glowRing,
        targetRotZ: 0,
        targetRotX: 0,
        targetRotY: baseRotY,
        targetY: 0.14,
      };
      this.scene.add(cardMesh);
      this.vocabCards.push(cardMesh);
    });

    // 2. 左下方小狗起點上方：6 張 3D 機會卡疊成一疊（放大 0.5 倍 -> 1.5x，位置不變）
    const deckX = -7.6;
    const deckZ = 2.25;
    for (let i = 0; i < chanceCount; i++) {
      const activeTex = createChanceTexture(i + 1, false);
      const usedTex = createChanceTexture(i + 1, true);
      const edgeMat = new THREE.MeshStandardMaterial({ color: '#fbbf24', roughness: 0.3 });
      const topMat = new THREE.MeshStandardMaterial({ map: activeTex, roughness: 0.35 });
      const usedMat = new THREE.MeshStandardMaterial({ map: usedTex, roughness: 0.7 });

      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(1.72, 0.075, 2.16),
        [edgeMat, edgeMat, topMat, usedMat, edgeMat, edgeMat]
      );
      const baseY = 0.16 + i * 0.078;
      mesh.position.set(deckX + (i % 2 === 0 ? -0.025 : 0.025), baseY, deckZ + (i % 3 - 1) * 0.02);
      mesh.rotation.y = (i - 2.5) * 0.025;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData = {
        type: 'chanceCard',
        index: i,
        used: false,
        baseY,
      };
      this.scene.add(mesh);
      this.chanceCards.push(mesh);
    }

    // 機會卡疊上方浮動剩餘張數標籤
    this._updateChanceDeckBadge(chanceCount);

    // 3. 建立玩家 3D 立體棋子
    players.forEach((p, idx) => {
      const pawn = createStudentPawn(p.styleId);
      const style = PAWN_STYLES.find((s) => s.id === p.styleId) || PAWN_STYLES[0];
      const tag = createNameSprite(p.name, style.color);
      tag.position.set(0, 1.9, 0);
      pawn.add(tag);
      pawn.userData = { playerIndex: idx, tile: p.tile };
      this.scene.add(pawn);
      this.pawns.push(pawn);
    });

    // 4. 建立 3D 追趕小狗
    this.puppy = createPuppyMesh();
    const dogTag = createNameSprite('🐶 小狗', '#b45309');
    dogTag.position.set(0, 1.55, 0);
    this.puppy.add(dogTag);
    this.puppyTile = 0;
    this.scene.add(this.puppy);

    this._layoutPawnsInstant(players);
    this._placePuppyInstant(0);
  }

  _clearDynamicObjects() {
    this.vocabCards.forEach((c) => {
      this.scene.remove(c.userData.glowRing);
      this.scene.remove(c);
    });
    this.chanceCards.forEach((c) => this.scene.remove(c));
    if (this.chanceDeckBadge) {
      this.scene.remove(this.chanceDeckBadge);
      this.chanceDeckBadge = null;
    }
    this.pawns.forEach((p) => this.scene.remove(p));
    if (this.puppy) this.scene.remove(this.puppy);
    this.confetti.forEach((c) => this.scene.remove(c));

    this.vocabCards = [];
    this.chanceCards = [];
    this.chanceDeckBadge = null;
    this.pawns = [];
    this.puppy = null;
    this.confetti = [];
    this.activeAnimations = [];
  }

  _getPawnOffsetOnTile(tileIdx, slotIdx, totalOnTile) {
    const pt = PATH_POINTS[Math.min(tileIdx, PATH_POINTS.length - 1)];
    if (totalOnTile <= 1) return new THREE.Vector3(pt.x, 0.24, pt.z);
    const angle = (slotIdx / totalOnTile) * Math.PI * 2 + Math.PI / 6;
    const radius = totalOnTile <= 3 ? 0.34 : 0.44;
    return new THREE.Vector3(pt.x + Math.cos(angle) * radius, 0.24, pt.z + Math.sin(angle) * radius);
  }

  _layoutPawnsInstant(players) {
    const byTile = new Map();
    players.forEach((p, idx) => {
      if (!byTile.has(p.tile)) byTile.set(p.tile, []);
      byTile.get(p.tile).push(idx);
    });
    byTile.forEach((indices, tileIdx) => {
      indices.forEach((pIdx, slot) => {
        const pos = this._getPawnOffsetOnTile(tileIdx, slot, indices.length);
        this.pawns[pIdx].position.copy(pos);
        this.pawns[pIdx].userData.tile = tileIdx;
      });
    });
  }

  _placePuppyInstant(tileIdx) {
    const pt = PATH_POINTS[Math.min(tileIdx, PATH_POINTS.length - 1)];
    const nextPt = PATH_POINTS[Math.min(tileIdx + 1, PATH_POINTS.length - 1)];
    this.puppy.position.set(pt.x, 0.24, pt.z);
    this.puppy.lookAt(nextPt.x, 0.24, nextPt.z);
    this.puppyTile = tileIdx;
  }

  /** 讓指定玩家 3D 跳躍前進到新格子 */
  animatePawnTo(playerIndex, players) {
    return new Promise((resolve) => {
      const targetTile = players[playerIndex].tile;
      const sameTile = players
        .map((p, idx) => ({ idx, tile: p.tile }))
        .filter((x) => x.tile === targetTile);
      const slot = sameTile.findIndex((x) => x.idx === playerIndex);
      const endPos = this._getPawnOffsetOnTile(targetTile, Math.max(0, slot), sameTile.length);
      const pawn = this.pawns[playerIndex];
      const startPos = pawn.position.clone();
      const duration = 0.52;
      let elapsed = 0;

      // 面向前進方向
      pawn.lookAt(endPos.x, pawn.position.y, endPos.z);

      this.activeAnimations.push({
        update: (dt) => {
          elapsed += dt;
          const t = Math.min(1, elapsed / duration);
          const ease = 1 - Math.pow(1 - t, 3);
          pawn.position.lerpVectors(startPos, endPos, ease);
          pawn.position.y = 0.24 + Math.sin(t * Math.PI) * 1.15;
          if (t >= 1) {
            pawn.position.copy(endPos);
            pawn.userData.tile = targetTile;
            resolve();
            return true;
          }
          return false;
        },
      });
    });
  }

  /** 讓 3D 小狗一格一格跳躍追趕 */
  async animatePuppySteps(newTile) {
    while (this.puppyTile < newTile && this.puppyTile < PATH_POINTS.length - 1) {
      const nextTile = this.puppyTile + 1;
      await new Promise((resolve) => {
        const startPos = this.puppy.position.clone();
        const pt = PATH_POINTS[nextTile];
        const endPos = new THREE.Vector3(pt.x, 0.24, pt.z);
        this.puppy.lookAt(endPos.x, 0.24, endPos.z);
        const duration = 0.48;
        let elapsed = 0;

        this.activeAnimations.push({
          update: (dt) => {
            elapsed += dt;
            const t = Math.min(1, elapsed / duration);
            this.puppy.position.lerpVectors(startPos, endPos, t);
            this.puppy.position.y = 0.24 + Math.sin(t * Math.PI) * 0.95;
            if (t >= 1) {
              this.puppy.position.copy(endPos);
              this.puppyTile = nextTile;
              resolve();
              return true;
            }
            return false;
          },
        });
      });
    }
  }

  /** 翻開或蓋回指定的 3D 語詞卡（翻開時顯示於最上層，不被任何 3D 裝飾物件遮擋） */
  setCardFlipped(index, flipped, status = 'neutral') {
    const card = this.vocabCards[index];
    if (!card) return;
    card.userData.isFlipped = flipped;
    // 翻開時大幅抬高、擺正角度並設為最上層渲染（depthTest: false），確保不被噴水池／溜滑梯等 3D 物件遮擋
    card.userData.targetRotZ = flipped ? Math.PI : 0;
    card.userData.targetRotX = flipped ? 0.35 : 0;
    card.userData.targetRotY = flipped ? 0 : card.userData.baseRotY;
    card.userData.targetY = flipped ? 1.65 : 0.15;

    card.renderOrder = flipped ? 999 : 0;
    const mats = Array.isArray(card.material) ? card.material : [card.material];
    mats.forEach((m) => {
      m.depthTest = !flipped;
      m.depthWrite = !flipped;
      m.needsUpdate = true;
    });

    const ringMat = card.userData.glowRing.material;
    if (!flipped) {
      ringMat.opacity = 0;
    } else if (status === 'correct') {
      ringMat.color.set('#22c55e');
      ringMat.opacity = 0.85;
    } else if (status === 'wrong') {
      ringMat.color.set('#ef4444');
      ringMat.opacity = 0.9;
    } else {
      ringMat.color.set('#facc15');
      ringMat.opacity = 0.6;
    }
  }

  /** 更新左下角機會卡疊的浮空剩餘張數標籤 */
  _updateChanceDeckBadge(remaining) {
    if (this.chanceDeckBadge) {
      this.scene.remove(this.chanceDeckBadge);
    }
    const label = remaining > 0 ? `⭐ 機會卡 ${remaining}張` : '⭐ 機會卡 已用完';
    const bg = remaining > 0 ? '#ea580c' : '#64748b';
    this.chanceDeckBadge = createNameSprite(label, bg);
    this.chanceDeckBadge.scale.set(2.15, 0.58, 1);
    this.chanceDeckBadge.position.set(-7.6, 1.15 + remaining * 0.075, 2.25);
    this.scene.add(this.chanceDeckBadge);
  }

  /** 標記機會卡疊最上方一張已使用（移出牌疊並更新張數） */
  markChanceCardUsed(index) {
    const card = this.chanceCards[index];
    if (!card) return;
    card.userData.used = true;
    card.visible = false;
    const remaining = this.chanceCards.filter((c) => !c.userData.used).length;
    this._updateChanceDeckBadge(remaining);
  }

  /** 勝利彩帶特效 */
  launchConfetti() {
    const colors = ['#ef4444', '#facc15', '#22c55e', '#3b82f6', '#ec4899', '#a855f7'];
    for (let i = 0; i < 80; i++) {
      const piece = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.04, 0.28),
        new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.4 })
      );
      piece.position.set((Math.random() - 0.5) * 14, 7 + Math.random() * 6, (Math.random() - 0.5) * 10);
      piece.userData = {
        vy: -1.4 - Math.random() * 1.8,
        rx: (Math.random() - 0.5) * 6,
        ry: (Math.random() - 0.5) * 6,
      };
      this.scene.add(piece);
      this.confetti.push(piece);
    }
  }

  resetCamera() {
    this.camera.position.copy(this.defaultCamPos);
    this.controls.target.copy(this.defaultTarget);
    this.controls.update();
  }

  _bindEvents() {
    const dom = this.renderer.domElement;
    let pointerDownPos = null;

    dom.addEventListener('pointerdown', (e) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    });

    dom.addEventListener('pointermove', (e) => {
      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.pointer, this.camera);
      const interactables = [...this.vocabCards, ...this.chanceCards];
      const hits = this.raycaster.intersectObjects(interactables, false);
      const hit = hits.length > 0 ? hits[0].object : null;

      if (this.hoveredObj && this.hoveredObj !== hit) {
        if (this.hoveredObj.userData.type === 'vocabCard' && !this.hoveredObj.userData.isFlipped) {
          this.hoveredObj.userData.glowRing.material.opacity = 0;
        }
      }

      this.hoveredObj = hit;
      if (hit) {
        if (hit.userData.type === 'vocabCard' && !hit.userData.isFlipped) {
          hit.userData.glowRing.material.color.set('#facc15');
          hit.userData.glowRing.material.opacity = 0.65;
          dom.style.cursor = 'pointer';
        } else if (hit.userData.type === 'chanceCard' && !hit.userData.used) {
          dom.style.cursor = 'pointer';
        } else {
          dom.style.cursor = 'default';
        }
      } else {
        dom.style.cursor = 'grab';
      }
    });

    dom.addEventListener('pointerup', (e) => {
      if (!pointerDownPos) return;
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      pointerDownPos = null;
      if (dist > 8) return; // 視為拖曳旋轉視角而非點擊

      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.pointer, this.camera);
      const interactables = [...this.vocabCards, ...this.chanceCards];
      const hits = this.raycaster.intersectObjects(interactables, false);
      if (hits.length === 0) return;

      const obj = hits[0].object;
      if (obj.userData.type === 'vocabCard') {
        this.callbacks.onVocabCardClick?.(obj.userData.index);
      } else if (obj.userData.type === 'chanceCard' && !obj.userData.used) {
        // 疊成一疊時，點選牌疊一律取最上方尚未使用的那一張
        const unused = this.chanceCards.filter((c) => !c.userData.used);
        if (unused.length > 0) {
          const topCard = unused[unused.length - 1];
          this.callbacks.onChanceCardClick?.(topCard.userData.index);
        }
      }
    });

    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.elapsedTime;

    // 執行平滑動畫佇列
    for (let i = this.activeAnimations.length - 1; i >= 0; i--) {
      if (this.activeAnimations[i].update(dt)) {
        this.activeAnimations.splice(i, 1);
      }
    }

    // 3D 語詞卡平滑翻轉與懸浮
    this.vocabCards.forEach((card) => {
      const ud = card.userData;
      const hoverLift = !ud.isFlipped && this.hoveredObj === card ? 0.16 : 0;
      const goalY = ud.targetY + hoverLift;
      card.position.y += (goalY - card.position.y) * Math.min(1, dt * 10);
      card.rotation.z += (ud.targetRotZ - card.rotation.z) * Math.min(1, dt * 10);
      card.rotation.x += (ud.targetRotX - card.rotation.x) * Math.min(1, dt * 10);
      card.rotation.y += (ud.targetRotY - card.rotation.y) * Math.min(1, dt * 10);
    });

    // 左下角 6 張機會卡疊：最上方那張輕微漂浮提示可點擊
    const unusedChance = this.chanceCards.filter((c) => !c.userData.used);
    const topChance = unusedChance.length > 0 ? unusedChance[unusedChance.length - 1] : null;
    this.chanceCards.forEach((card) => {
      if (!card.userData.used) {
        if (card === topChance) {
          const isHover = this.hoveredObj && this.hoveredObj.userData.type === 'chanceCard';
          card.position.y = card.userData.baseY + Math.sin(t * 3.0) * 0.035 + (isHover ? 0.14 : 0);
        } else {
          card.position.y = card.userData.baseY;
        }
      }
    });

    // 小狗搖尾巴動畫
    if (this.puppy && this.puppy.userData.tailPivot) {
      this.puppy.userData.tailPivot.rotation.z = Math.sin(t * 10) * 0.45;
    }

    // 學校旗幟微風飄動
    if (this.schoolGate && this.schoolGate.userData.flag) {
      this.schoolGate.userData.flag.rotation.y = Math.sin(t * 3.5) * 0.16;
    }

    // 白雲緩慢飄過
    this.clouds.forEach((c, idx) => {
      c.position.x += dt * (0.25 + (idx % 3) * 0.08);
      if (c.position.x > 18) c.position.x = -18;
    });

    // 勝利彩帶飄落
    this.confetti.forEach((c) => {
      c.position.y += c.userData.vy * dt;
      c.rotation.x += c.userData.rx * dt;
      c.rotation.y += c.userData.ry * dt;
      if (c.position.y < 0.2) c.position.y = 10 + Math.random() * 3;
    });

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}
