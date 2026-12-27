import * as THREE from 'three';

function createCanvas(w = 256, h = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function drawCrownIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#facc15';
  ctx.strokeStyle = '#925a06';
  ctx.lineWidth = Math.max(2, w * 0.03);
  ctx.beginPath();
  ctx.moveTo(-w * 0.45, h * 0.38);
  ctx.lineTo(-w * 0.5, -h * 0.15);
  ctx.lineTo(-w * 0.22, h * 0.08);
  ctx.lineTo(0, -h * 0.45);
  ctx.lineTo(w * 0.22, h * 0.08);
  ctx.lineTo(w * 0.5, -h * 0.15);
  ctx.lineTo(w * 0.45, h * 0.38);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Base band
  ctx.fillStyle = '#fde047';
  ctx.fillRect(-w * 0.46, h * 0.26, w * 0.92, h * 0.16);
  // White diamond center
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(0, -h * 0.08);
  ctx.lineTo(w * 0.08, h * 0.05);
  ctx.lineTo(0, h * 0.18);
  ctx.lineTo(-w * 0.08, h * 0.05);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rOuter: number,
  rInner: number
) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? rOuter : rInner;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

function drawCharacterFace(
  irisColor: string,
  irisDark: string
): HTMLCanvasElement {
  const [c, ctx] = createCanvas(256, 256);

  // Soft sunlit peach skin base
  const grad = ctx.createRadialGradient(128, 118, 25, 128, 128, 155);
  grad.addColorStop(0, '#ffe2c2');
  grad.addColorStop(0.75, '#f6cca0');
  grad.addColorStop(1, '#e5b07e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Determined brown eyebrows (matching attached reference)
  ctx.fillStyle = '#4f2c12';
  ctx.save();
  ctx.translate(92, 92);
  ctx.rotate(0.16);
  ctx.beginPath();
  ctx.roundRect(-24, -8, 48, 14, 6);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(164, 92);
  ctx.rotate(-0.16);
  ctx.beginPath();
  ctx.roundRect(-24, -8, 48, 14, 6);
  ctx.fill();
  ctx.restore();

  // Large glossy round cartoon eyes with colored lower iris
  const drawEye = (ex: number) => {
    const ey = 128;
    ctx.fillStyle = '#090b0f';
    ctx.beginPath();
    ctx.ellipse(ex, ey, 22, 26, 0, 0, Math.PI * 2);
    ctx.fill();

    // Colored lower crescent iris (green for King, gold for Soldiers!)
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(ex, ey, 17, 21, 0, 0, Math.PI * 2);
    ctx.clip();
    const ig = ctx.createRadialGradient(ex, ey + 11, 2, ex, ey + 10, 20);
    ig.addColorStop(0, irisColor);
    ig.addColorStop(0.7, irisDark);
    ig.addColorStop(1, '#090b0f');
    ctx.fillStyle = ig;
    ctx.fillRect(ex - 20, ey + 1, 40, 24);
    ctx.restore();

    // Glossy white specular highlights
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(ex - 6, ey - 8, 6.5, 8.5, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ex + 6, ey + 7, 3.2, 0, Math.PI * 2);
    ctx.fill();
  };
  drawEye(96);
  drawEye(160);

  // Confident cheeky toothy white grin (matching reference!)
  ctx.save();
  ctx.translate(132, 186);
  ctx.rotate(-0.08);
  ctx.fillStyle = '#111318';
  ctx.beginPath();
  ctx.moveTo(-36, -6);
  ctx.quadraticCurveTo(0, -14, 38, -8);
  ctx.quadraticCurveTo(34, 24, 0, 26);
  ctx.quadraticCurveTo(-30, 22, -36, -6);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(-29, -2);
  ctx.quadraticCurveTo(0, -8, 31, -3);
  ctx.quadraticCurveTo(28, 16, 0, 18);
  ctx.quadraticCurveTo(-24, 15, -29, -2);
  ctx.closePath();
  ctx.fill();

  // Smile tooth divider line
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-22, 6);
  ctx.quadraticCurveTo(0, 10, 23, 5);
  ctx.stroke();
  ctx.restore();

  return c;
}

export interface ProceduralTextureSet {
  grass: THREE.CanvasTexture;
  grassBump: THREE.CanvasTexture;
  snow: THREE.CanvasTexture;
  courtyard: THREE.CanvasTexture;
  stone: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  wood: THREE.CanvasTexture;
  goldTrim: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  selectionRing: THREE.CanvasTexture;
  speedDust: THREE.CanvasTexture;
  kingFace: THREE.CanvasTexture;
  soldierFace: THREE.CanvasTexture;
  beretBadge: THREE.CanvasTexture;
  kingCapeBack: THREE.CanvasTexture;
  kingChest: THREE.CanvasTexture;
  kingLeg: THREE.CanvasTexture;
  medicChest: THREE.CanvasTexture;
  medicLeg: THREE.CanvasTexture;
  medicCapFront: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const rand = seededRandom(42077);

  // 1. Vibrant sunlit meadow grass
  const [gCanvas, gCtx] = createCanvas(256, 256);
  gCtx.fillStyle = '#4e8542';
  gCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 600; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 4 + rand() * 14;
    gCtx.fillStyle =
      rand() > 0.5 ? 'rgba(116, 178, 76, 0.22)' : 'rgba(54, 96, 44, 0.2)';
    gCtx.beginPath();
    gCtx.arc(x, y, r, 0, Math.PI * 2);
    gCtx.fill();
  }
  const grass = new THREE.CanvasTexture(gCanvas);
  grass.colorSpace = THREE.SRGBColorSpace;
  grass.wrapS = grass.wrapT = THREE.RepeatWrapping;
  grass.repeat.set(10, 10);
  grass.anisotropy = maxAnisotropy;

  // 2. Royal courtyard cobblestone
  const [cCanvas, cCtx] = createCanvas(256, 256);
  cCtx.fillStyle = '#827e74';
  cCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 8; r++) {
    const off = r % 2 === 0 ? 0 : 32;
    for (let c = -1; c <= 4; c++) {
      const v = Math.floor(155 + (rand() - 0.5) * 28);
      cCtx.fillStyle = `rgb(${v + 4}, ${v}, ${v - 6})`;
      cCtx.beginPath();
      cCtx.roundRect(c * 64 + off + 3, r * 32 + 3, 58, 26, 6);
      cCtx.fill();
    }
  }
  const courtyard = new THREE.CanvasTexture(cCanvas);
  courtyard.colorSpace = THREE.SRGBColorSpace;
  courtyard.wrapS = courtyard.wrapT = THREE.RepeatWrapping;
  courtyard.repeat.set(3, 3);
  courtyard.anisotropy = maxAnisotropy;

  // 3. Smooth fortress masonry
  const [sCanvas, sCtx] = createCanvas(256, 256);
  sCtx.fillStyle = '#5c6470';
  sCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 8; r++) {
    const off = r % 2 === 0 ? 0 : 32;
    for (let c = -1; c < 5; c++) {
      const v = Math.floor(152 + (rand() - 0.5) * 24);
      sCtx.fillStyle = `rgb(${v - 4}, ${v}, ${v + 8})`;
      sCtx.beginPath();
      sCtx.roundRect(c * 64 + off + 2, r * 32 + 2, 60, 28, 4);
      sCtx.fill();
    }
  }
  const stone = new THREE.CanvasTexture(sCanvas);
  stone.colorSpace = THREE.SRGBColorSpace;
  stone.wrapS = stone.wrapT = THREE.RepeatWrapping;
  stone.anisotropy = maxAnisotropy;

  // 4. Wood planks
  const [wCanvas, wCtx] = createCanvas(128, 128);
  wCtx.fillStyle = '#6b4426';
  wCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) {
    const v = Math.floor((rand() - 0.5) * 18);
    wCtx.fillStyle = `rgb(${128 + v}, ${84 + Math.floor(v * 0.7)}, ${48 + Math.floor(v * 0.5)})`;
    wCtx.fillRect(0, y + 1, 128, 14);
  }
  const wood = new THREE.CanvasTexture(wCanvas);
  wood.colorSpace = THREE.SRGBColorSpace;
  wood.wrapS = wood.wrapT = THREE.RepeatWrapping;
  wood.anisotropy = maxAnisotropy;

  // 5. Brushed gold trim
  const [gtCanvas, gtCtx] = createCanvas(128, 128);
  gtCtx.fillStyle = '#eab308';
  gtCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 64; i++) {
    gtCtx.fillStyle = i % 2 === 0 ? 'rgba(255,248,195,0.2)' : 'rgba(133,77,14,0.16)';
    gtCtx.fillRect(0, i * 2, 128, 1);
  }
  const goldTrim = new THREE.CanvasTexture(gtCanvas);
  goldTrim.colorSpace = THREE.SRGBColorSpace;
  goldTrim.anisotropy = maxAnisotropy;

  // 6. Soft contact shadow
  const [shCanvas, shCtx] = createCanvas(128, 128);
  const shGrad = shCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
  shGrad.addColorStop(0, 'rgba(10, 14, 20, 0.55)');
  shGrad.addColorStop(0.55, 'rgba(10, 14, 20, 0.22)');
  shGrad.addColorStop(1, 'rgba(10, 14, 20, 0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;

  // 7. Crisp glowing selection ring
  const [srCanvas, srCtx] = createCanvas(128, 128);
  srCtx.clearRect(0, 0, 128, 128);
  srCtx.beginPath();
  srCtx.arc(64, 64, 52, 0, Math.PI * 2);
  srCtx.strokeStyle = 'rgba(250, 204, 21, 0.96)';
  srCtx.lineWidth = 8;
  srCtx.stroke();
  const selectionRing = new THREE.CanvasTexture(srCanvas);
  selectionRing.colorSpace = THREE.SRGBColorSpace;

  // 8. Soft golden speed dust puff ("رذاذ سرعة")
  const [dCanvas, dCtx] = createCanvas(64, 64);
  const dg = dCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  dg.addColorStop(0, 'rgba(255, 245, 200, 0.95)');
  dg.addColorStop(0.5, 'rgba(250, 204, 21, 0.55)');
  dg.addColorStop(1, 'rgba(255, 255, 255, 0)');
  dCtx.fillStyle = dg;
  dCtx.fillRect(0, 0, 64, 64);
  const speedDust = new THREE.CanvasTexture(dCanvas);
  speedDust.colorSpace = THREE.SRGBColorSpace;

  // 9. Exact Reference Faces
  const kingFace = new THREE.CanvasTexture(drawCharacterFace('#4ade80', '#15803d'));
  kingFace.colorSpace = THREE.SRGBColorSpace;
  kingFace.anisotropy = maxAnisotropy;

  const soldierFace = new THREE.CanvasTexture(drawCharacterFace('#facc15', '#b45309'));
  soldierFace.colorSpace = THREE.SRGBColorSpace;
  soldierFace.anisotropy = maxAnisotropy;

  // 10. Beret Front Badge: Black shield + Golden Star + "oxnejxjd"
  const [bCanvas, bCtx] = createCanvas(256, 160);
  bCtx.clearRect(0, 0, 256, 160);
  bCtx.fillStyle = '#0d0f14';
  bCtx.strokeStyle = '#facc15';
  bCtx.lineWidth = 8;
  bCtx.beginPath();
  bCtx.moveTo(128, 12);
  bCtx.lineTo(234, 58);
  bCtx.lineTo(234, 144);
  bCtx.lineTo(22, 144);
  bCtx.lineTo(22, 58);
  bCtx.closePath();
  bCtx.fill();
  bCtx.stroke();

  bCtx.fillStyle = '#facc15';
  drawStar(bCtx, 128, 56, 24, 10);

  bCtx.fillStyle = '#fde047';
  bCtx.font = 'bold 42px Arial, sans-serif';
  bCtx.textAlign = 'center';
  bCtx.textBaseline = 'middle';
  bCtx.fillText('oxnejxjd', 128, 112);

  const beretBadge = new THREE.CanvasTexture(bCanvas);
  beretBadge.colorSpace = THREE.SRGBColorSpace;
  beretBadge.anisotropy = maxAnisotropy;

  // 11. King Cape Back Texture: Black velvet + Gold filigree + Crown + Laurel + "oxnejxjd"
  const [cpCanvas, cpCtx] = createCanvas(512, 512);
  const cpGrad = cpCtx.createLinearGradient(0, 0, 512, 512);
  cpGrad.addColorStop(0, '#171920');
  cpGrad.addColorStop(0.5, '#090a0d');
  cpGrad.addColorStop(1, '#1c1f28');
  cpCtx.fillStyle = cpGrad;
  cpCtx.fillRect(0, 0, 512, 512);

  // Thick gold outer border
  cpCtx.strokeStyle = '#eab308';
  cpCtx.lineWidth = 22;
  cpCtx.strokeRect(14, 14, 484, 484);
  cpCtx.strokeStyle = '#fef08a';
  cpCtx.lineWidth = 4;
  cpCtx.strokeRect(30, 30, 452, 452);

  // Ornate laurel wreath ring around center
  cpCtx.strokeStyle = '#facc15';
  cpCtx.lineWidth = 10;
  cpCtx.beginPath();
  cpCtx.arc(256, 275, 138, 0.28 * Math.PI, 0.72 * Math.PI);
  cpCtx.stroke();
  cpCtx.beginPath();
  cpCtx.arc(256, 275, 138, 1.2 * Math.PI, 1.8 * Math.PI);
  cpCtx.stroke();

  // Leaves along wreath sides
  cpCtx.fillStyle = '#facc15';
  for (let i = 0; i < 8; i++) {
    const aL = Math.PI * 0.65 + i * 0.14;
    cpCtx.save();
    cpCtx.translate(256 + Math.cos(aL) * 145, 275 + Math.sin(aL) * 145);
    cpCtx.rotate(aL + Math.PI / 2);
    cpCtx.beginPath();
    cpCtx.ellipse(0, 0, 10, 22, 0, 0, Math.PI * 2);
    cpCtx.fill();
    cpCtx.restore();

    const aR = Math.PI * 0.35 - i * 0.14;
    cpCtx.save();
    cpCtx.translate(256 + Math.cos(aR) * 145, 275 + Math.sin(aR) * 145);
    cpCtx.rotate(aR - Math.PI / 2);
    cpCtx.beginPath();
    cpCtx.ellipse(0, 0, 10, 22, 0, 0, Math.PI * 2);
    cpCtx.fill();
    cpCtx.restore();
  }

  // Crown on top
  drawCrownIcon(cpCtx, 256, 138, 150, 95);

  // Golden "oxnejxjd" wordmark across middle
  cpCtx.fillStyle = '#fde047';
  cpCtx.font = 'bold 72px Georgia, serif';
  cpCtx.textAlign = 'center';
  cpCtx.textBaseline = 'middle';
  cpCtx.fillText('oxnejxjd', 256, 278);

  // Glowing diamond bottom emblem
  cpCtx.fillStyle = '#f8fafc';
  cpCtx.strokeStyle = '#facc15';
  cpCtx.lineWidth = 8;
  cpCtx.beginPath();
  cpCtx.moveTo(256, 368);
  cpCtx.lineTo(286, 405);
  cpCtx.lineTo(256, 442);
  cpCtx.lineTo(226, 405);
  cpCtx.closePath();
  cpCtx.fill();
  cpCtx.stroke();

  const kingCapeBack = new THREE.CanvasTexture(cpCanvas);
  kingCapeBack.colorSpace = THREE.SRGBColorSpace;
  kingCapeBack.anisotropy = maxAnisotropy;

  // 12. King Chest Brocade Texture (Black + diagonal gold sash + filigree + crown belt)
  const [kcCanvas, kcCtx] = createCanvas(256, 256);
  kcCtx.fillStyle = '#0e1015';
  kcCtx.fillRect(0, 0, 256, 256);
  // Subtle damask pattern
  kcCtx.strokeStyle = 'rgba(250, 204, 21, 0.22)';
  kcCtx.lineWidth = 3;
  for (let y = 20; y < 220; y += 36) {
    kcCtx.strokeRect(26, y, 204, 22);
  }
  // Ornate gold center placket
  kcCtx.fillStyle = '#facc15';
  kcCtx.fillRect(114, 0, 28, 220);
  kcCtx.fillStyle = '#111318';
  for (let y = 22; y < 190; y += 34) {
    kcCtx.beginPath();
    kcCtx.arc(128, y, 6, 0, Math.PI * 2);
    kcCtx.fill();
  }
  // Diagonal royal golden sash
  kcCtx.save();
  kcCtx.translate(128, 118);
  kcCtx.rotate(-0.68);
  kcCtx.fillStyle = '#eab308';
  kcCtx.fillRect(-165, -24, 330, 48);
  kcCtx.strokeStyle = '#fef08a';
  kcCtx.lineWidth = 4;
  kcCtx.strokeRect(-165, -20, 330, 40);
  // White diamonds along sash
  kcCtx.fillStyle = '#ffffff';
  for (let x = -110; x <= 110; x += 55) {
    kcCtx.beginPath();
    kcCtx.moveTo(x, -12);
    kcCtx.lineTo(x + 12, 0);
    kcCtx.lineTo(x, 12);
    kcCtx.lineTo(x - 12, 0);
    kcCtx.closePath();
    kcCtx.fill();
  }
  kcCtx.restore();

  // Golden belt & crown buckle
  kcCtx.fillStyle = '#eab308';
  kcCtx.fillRect(0, 202, 256, 38);
  kcCtx.fillStyle = '#111318';
  kcCtx.strokeStyle = '#fde047';
  kcCtx.lineWidth = 6;
  kcCtx.fillRect(92, 196, 72, 48);
  kcCtx.strokeRect(92, 196, 72, 48);
  drawCrownIcon(kcCtx, 128, 220, 44, 32);

  const kingChest = new THREE.CanvasTexture(kcCanvas);
  kingChest.colorSpace = THREE.SRGBColorSpace;
  kingChest.anisotropy = maxAnisotropy;

  // 13. King Leg / Boot Texture (Black trousers + gold knee trim + crown boot motif)
  const [klCanvas, klCtx] = createCanvas(128, 256);
  klCtx.fillStyle = '#101218';
  klCtx.fillRect(0, 0, 128, 256);
  // Gold filigree stripe
  klCtx.fillStyle = '#eab308';
  klCtx.fillRect(8, 24, 112, 24);
  klCtx.fillRect(8, 122, 112, 28);
  klCtx.fillStyle = '#fef08a';
  klCtx.beginPath();
  klCtx.moveTo(64, 112);
  klCtx.lineTo(84, 136);
  klCtx.lineTo(64, 160);
  klCtx.lineTo(44, 136);
  klCtx.closePath();
  klCtx.fill();
  // Gold crown on shin/boot
  drawCrownIcon(klCtx, 64, 204, 68, 48);
  klCtx.fillStyle = '#eab308';
  klCtx.fillRect(0, 238, 128, 18);

  const kingLeg = new THREE.CanvasTexture(klCanvas);
  kingLeg.colorSpace = THREE.SRGBColorSpace;
  kingLeg.anisotropy = maxAnisotropy;

  // 14. Grass bump map for tactile sunlit meadow relief
  const [gbCanvas, gbCtx] = createCanvas(256, 256);
  gbCtx.fillStyle = '#808080';
  gbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const lum = Math.floor(96 + rand() * 90);
    gbCtx.fillStyle = `rgb(${lum},${lum},${lum})`;
    gbCtx.fillRect(x, y, 2 + rand() * 4, 2 + rand() * 5);
  }
  const grassBump = new THREE.CanvasTexture(gbCanvas);
  grassBump.wrapS = grassBump.wrapT = THREE.RepeatWrapping;
  grassBump.repeat.set(160, 160);
  grassBump.anisotropy = maxAnisotropy;

  // 15. Stone masonry bump map for realistic depth on palaces and walls
  const [sbCanvas, sbCtx] = createCanvas(256, 256);
  sbCtx.fillStyle = '#323232';
  sbCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 8; r++) {
    const off = r % 2 === 0 ? 0 : 32;
    for (let c = -1; c < 5; c++) {
      const v = Math.floor(195 + (rand() - 0.5) * 40);
      sbCtx.fillStyle = `rgb(${v},${v},${v})`;
      sbCtx.beginPath();
      sbCtx.roundRect(c * 64 + off + 3, r * 32 + 3, 58, 26, 4);
      sbCtx.fill();
    }
  }
  const stoneBump = new THREE.CanvasTexture(sbCanvas);
  stoneBump.wrapS = stoneBump.wrapT = THREE.RepeatWrapping;
  stoneBump.anisotropy = maxAnisotropy;

  // 16. Soft alpine snow texture for North Hills biome
  const [snCanvas, snCtx] = createCanvas(256, 256);
  snCtx.fillStyle = '#e8f1f8';
  snCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    snCtx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.45)' : 'rgba(186,214,236,0.28)';
    snCtx.beginPath();
    snCtx.arc(x, y, 4 + rand() * 14, 0, Math.PI * 2);
    snCtx.fill();
  }
  const snow = new THREE.CanvasTexture(snCanvas);
  snow.colorSpace = THREE.SRGBColorSpace;
  snow.wrapS = snow.wrapT = THREE.RepeatWrapping;
  snow.repeat.set(3, 3);
  snow.anisotropy = maxAnisotropy;

  // 17. Royal Medic Lab Coat Front (matching Image 1: white coat, light-blue V-neck scrubs, buttons, pocket w/ red cross & pens, stethoscope!)
  const [mcCanvas, mcCtx] = createCanvas(256, 256);
  mcCtx.fillStyle = '#f8fafc';
  mcCtx.fillRect(0, 0, 256, 256);

  // Light blue inner V-neck scrubs shirt
  mcCtx.fillStyle = '#6da7cc';
  mcCtx.fillRect(88, 0, 80, 224);
  // Subtle V-neck shadow & collar seam
  mcCtx.strokeStyle = '#3d7294';
  mcCtx.lineWidth = 4;
  mcCtx.beginPath();
  mcCtx.moveTo(96, 0);
  mcCtx.lineTo(128, 72);
  mcCtx.lineTo(160, 0);
  mcCtx.stroke();
  // Coat lapels & seam lines
  mcCtx.strokeStyle = '#cbd5e1';
  mcCtx.lineWidth = 5;
  mcCtx.beginPath();
  mcCtx.moveTo(86, 0);
  mcCtx.lineTo(86, 224);
  mcCtx.moveTo(170, 0);
  mcCtx.lineTo(170, 224);
  mcCtx.stroke();
  // White coat buttons along left lapel edge
  mcCtx.fillStyle = '#e2e8f0';
  mcCtx.strokeStyle = '#94a3b8';
  mcCtx.lineWidth = 2;
  for (const by of [118, 166]) {
    mcCtx.beginPath();
    mcCtx.arc(76, by, 7, 0, Math.PI * 2);
    mcCtx.fill();
    mcCtx.stroke();
  }
  // Bottom white belt/hem seam
  mcCtx.fillStyle = '#f1f5f9';
  mcCtx.fillRect(0, 220, 256, 36);
  mcCtx.strokeStyle = '#cbd5e1';
  mcCtx.lineWidth = 4;
  mcCtx.strokeRect(2, 220, 252, 34);

  // Left chest pocket with tiny red & blue pens and crisp red cross!
  mcCtx.fillStyle = '#ffffff';
  mcCtx.strokeStyle = '#94a3b8';
  mcCtx.lineWidth = 3;
  mcCtx.beginPath();
  mcCtx.roundRect(176, 86, 62, 72, 6);
  mcCtx.fill();
  mcCtx.stroke();
  // Pens tucked inside pocket (blue, dark, red)
  mcCtx.fillStyle = '#1e3a8a';
  mcCtx.fillRect(210, 62, 6, 28);
  mcCtx.fillStyle = '#475569';
  mcCtx.fillRect(220, 58, 6, 32);
  mcCtx.fillStyle = '#dc2626';
  mcCtx.fillRect(229, 64, 6, 26);
  // Crisp Red Cross on pocket
  mcCtx.fillStyle = '#dc2626';
  mcCtx.fillRect(194, 118, 28, 10);
  mcCtx.fillRect(203, 109, 10, 28);

  // Stethoscope draped on both sides of chest (matching Image 1!)
  mcCtx.strokeStyle = '#1f2937';
  mcCtx.lineWidth = 10;
  mcCtx.lineCap = 'round';
  // Left tube (earpiece tips)
  mcCtx.beginPath();
  mcCtx.moveTo(64, 0);
  mcCtx.quadraticCurveTo(44, 64, 48, 128);
  mcCtx.quadraticCurveTo(50, 152, 38, 162);
  mcCtx.moveTo(48, 128);
  mcCtx.quadraticCurveTo(54, 152, 68, 160);
  mcCtx.stroke();
  mcCtx.fillStyle = '#64748b';
  mcCtx.beginPath();
  mcCtx.arc(36, 164, 6, 0, Math.PI * 2);
  mcCtx.arc(70, 162, 6, 0, Math.PI * 2);
  mcCtx.fill();
  // Right tube (round silver chestpiece diaphragm)
  mcCtx.beginPath();
  mcCtx.moveTo(192, 0);
  mcCtx.quadraticCurveTo(206, 48, 198, 92);
  mcCtx.stroke();
  mcCtx.fillStyle = '#475569';
  mcCtx.beginPath();
  mcCtx.arc(196, 100, 18, 0, Math.PI * 2);
  mcCtx.fill();
  mcCtx.fillStyle = '#e2e8f0';
  mcCtx.beginPath();
  mcCtx.arc(196, 100, 11, 0, Math.PI * 2);
  mcCtx.fill();
  // Small blue pen clipped near collar
  mcCtx.fillStyle = '#1d4ed8';
  mcCtx.fillRect(150, 74, 5, 26);

  const medicChest = new THREE.CanvasTexture(mcCanvas);
  medicChest.colorSpace = THREE.SRGBColorSpace;
  medicChest.anisotropy = maxAnisotropy;

  // 18. Royal Medic White Trousers w/ subtle coat seams
  const [mlCanvas, mlCtx] = createCanvas(128, 256);
  mlCtx.fillStyle = '#f8fafc';
  mlCtx.fillRect(0, 0, 128, 256);
  mlCtx.strokeStyle = '#cbd5e1';
  mlCtx.lineWidth = 4;
  mlCtx.strokeRect(10, 6, 108, 232);
  mlCtx.strokeRect(18, 18, 92, 54);
  const medicLeg = new THREE.CanvasTexture(mlCanvas);
  medicLeg.colorSpace = THREE.SRGBColorSpace;
  medicLeg.anisotropy = maxAnisotropy;

  // 19. Royal Medic White Cap Front Emblem (crisp red medical cross!)
  const [mcapCanvas, mcapCtx] = createCanvas(128, 96);
  mcapCtx.fillStyle = '#f8fafc';
  mcapCtx.fillRect(0, 0, 128, 96);
  mcapCtx.strokeStyle = '#cbd5e1';
  mcapCtx.lineWidth = 4;
  mcapCtx.strokeRect(2, 66, 124, 28);
  mcapCtx.fillStyle = '#dc2626';
  mcapCtx.fillRect(42, 34, 44, 16);
  mcapCtx.fillRect(56, 20, 16, 44);
  const medicCapFront = new THREE.CanvasTexture(mcapCanvas);
  medicCapFront.colorSpace = THREE.SRGBColorSpace;
  medicCapFront.anisotropy = maxAnisotropy;

  return {
    grass,
    grassBump,
    snow,
    courtyard,
    stone,
    stoneBump,
    wood,
    goldTrim,
    contactShadow,
    selectionRing,
    speedDust,
    kingFace,
    soldierFace,
    beretBadge,
    kingCapeBack,
    kingChest,
    kingLeg,
    medicChest,
    medicLeg,
    medicCapFront,
    dispose: () => {
      grass.dispose();
      grassBump.dispose();
      snow.dispose();
      courtyard.dispose();
      stone.dispose();
      stoneBump.dispose();
      wood.dispose();
      goldTrim.dispose();
      contactShadow.dispose();
      selectionRing.dispose();
      speedDust.dispose();
      kingFace.dispose();
      soldierFace.dispose();
      beretBadge.dispose();
      kingCapeBack.dispose();
      kingChest.dispose();
      kingLeg.dispose();
      medicChest.dispose();
      medicLeg.dispose();
      medicCapFront.dispose();
    },
  };
}
