import * as THREE from 'three';

/**
 * 100% procedural high-fidelity PBR texture generator (zero external 404s).
 * Produces concrete, speckled gym rubber, brushed & scratched steel,
 * diamond barbell knurling, oak platform planks, contact shadows, and
 * crisply embossed "SRUTHIKA REDDY'S GYM" + "20 KG" cast-iron plate faces.
 */

export interface ProceduralPBRPack {
  concreteMap: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  rubberMap: THREE.CanvasTexture;
  rubberBump: THREE.CanvasTexture;
  brushedSteelMap: THREE.CanvasTexture;
  brushedSteelRough: THREE.CanvasTexture;
  scratchedIronBump: THREE.CanvasTexture;
  knurlBump: THREE.CanvasTexture;
  knurlRough: THREE.CanvasTexture;
  oakPlatformMap: THREE.CanvasTexture;
  oakPlatformBump: THREE.CanvasTexture;
  plateFaceMap: THREE.CanvasTexture;
  plateFaceBump: THREE.CanvasTexture;
  plateEdgeBump: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h = w): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function finalize(
  canvas: HTMLCanvasElement,
  maxAniso: number,
  isColor: boolean,
  repX = 1,
  repY = 1
): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = repX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.wrapT = repY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.repeat.set(repX, repY);
  t.anisotropy = Math.min(maxAniso, 8);
  t.needsUpdate = true;
  return t;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export async function generateProceduralPBR(
  maxAnisotropy: number,
  isMobile: boolean,
  onProgress?: (pct: number) => void
): Promise<ProceduralPBRPack> {
  const res = isMobile ? 512 : 1024;
  const small = isMobile ? 256 : 512;
  const rand = seededRand(20260505);

  const yieldTick = () => new Promise<void>((resolve) => window.setTimeout(resolve, 16));

  // 1. Concrete Wall / Ceiling Textures (15%)
  const [conCanvas, cCtx] = makeCanvas(res);
  const [conBumpCanvas, cbCtx] = makeCanvas(res);
  cCtx.fillStyle = '#18181b';
  cCtx.fillRect(0, 0, res, res);
  cbCtx.fillStyle = '#808080';
  cbCtx.fillRect(0, 0, res, res);

  // Subtle architectural formwork panels + mottled concrete aggregate
  const panels = 4;
  const pw = res / panels;
  for (let i = 0; i < (isMobile ? 2200 : 5200); i++) {
    const x = rand() * res;
    const y = rand() * res;
    const r = 2 + rand() * (res * 0.022);
    const v = 18 + Math.floor(rand() * 24);
    cCtx.fillStyle = `rgba(${v},${v},${v + 2},0.16)`;
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();

    const bv = 95 + Math.floor(rand() * 75);
    cbCtx.fillStyle = `rgba(${bv},${bv},${bv},0.14)`;
    cbCtx.beginPath();
    cbCtx.arc(x, y, r, 0, Math.PI * 2);
    cbCtx.fill();
  }
  cCtx.strokeStyle = 'rgba(0,0,0,0.45)';
  cCtx.lineWidth = isMobile ? 2 : 3;
  cbCtx.strokeStyle = '#303030';
  cbCtx.lineWidth = isMobile ? 2 : 4;
  for (let p = 1; p < panels; p++) {
    cCtx.beginPath(); cCtx.moveTo(p * pw, 0); cCtx.lineTo(p * pw, res); cCtx.stroke();
    cbCtx.beginPath(); cbCtx.moveTo(p * pw, 0); cbCtx.lineTo(p * pw, res); cbCtx.stroke();
    cCtx.beginPath(); cCtx.moveTo(0, p * pw); cCtx.lineTo(res, p * pw); cCtx.stroke();
    cbCtx.beginPath(); cbCtx.moveTo(0, p * pw); cbCtx.lineTo(res, p * pw); cbCtx.stroke();
  }
  // Tie-rod dimples on formwork
  for (let gy = 0; gy < panels; gy++) {
    for (let gx = 0; gx < panels; gx++) {
      const tx = gx * pw + pw * 0.5;
      const ty = gy * pw + pw * 0.5;
      cCtx.fillStyle = 'rgba(0,0,0,0.55)';
      cCtx.beginPath(); cCtx.arc(tx, ty, isMobile ? 3 : 5, 0, Math.PI * 2); cCtx.fill();
    }
  }
  const concreteMap = finalize(conCanvas, maxAnisotropy, true, 3, 2);
  const concreteBump = finalize(conBumpCanvas, maxAnisotropy, false, 3, 2);
  onProgress?.(22);
  await yieldTick();

  // 2. Heavy-Duty Speckled Vulcanized Rubber Floor (38%)
  const [rubCanvas, rCtx] = makeCanvas(res);
  const [rubBumpCanvas, rbCtx] = makeCanvas(res);
  rCtx.fillStyle = '#0e0e10';
  rCtx.fillRect(0, 0, res, res);
  rbCtx.fillStyle = '#707070';
  rbCtx.fillRect(0, 0, res, res);

  for (let i = 0; i < (isMobile ? 4200 : 11000); i++) {
    const x = rand() * res;
    const y = rand() * res;
    const sz = 1 + rand() * (isMobile ? 2.4 : 3.2);
    const bright = rand() > 0.88 ? 64 + Math.floor(rand() * 34) : 14 + Math.floor(rand() * 20);
    rCtx.fillStyle = `rgb(${bright},${bright},${bright + (bright > 50 ? -2 : 1)})`;
    rCtx.fillRect(x, y, sz, sz);

    const b = 85 + Math.floor(rand() * 90);
    rbCtx.fillStyle = `rgb(${b},${b},${b})`;
    rbCtx.fillRect(x, y, sz, sz);
  }
  // Tile seams (1 m × 1 m rubber mat grid)
  rCtx.strokeStyle = 'rgba(0,0,0,0.85)';
  rCtx.lineWidth = isMobile ? 3 : 5;
  rbCtx.strokeStyle = '#141414';
  rbCtx.lineWidth = isMobile ? 3 : 5;
  rCtx.strokeRect(2, 2, res - 4, res - 4);
  rbCtx.strokeRect(2, 2, res - 4, res - 4);
  rCtx.beginPath(); rCtx.moveTo(res / 2, 0); rCtx.lineTo(res / 2, res); rCtx.moveTo(0, res / 2); rCtx.lineTo(res, res / 2); rCtx.stroke();
  rbCtx.beginPath(); rbCtx.moveTo(res / 2, 0); rbCtx.lineTo(res / 2, res); rbCtx.moveTo(0, res / 2); rbCtx.lineTo(res, res / 2); rbCtx.stroke();

  const rubberMap = finalize(rubCanvas, maxAnisotropy, true, 6, 6);
  const rubberBump = finalize(rubBumpCanvas, maxAnisotropy, false, 6, 6);
  onProgress?.(40);
  await yieldTick();

  // 3. Brushed & Scratched Steel + Cast Iron Maps (56%)
  const [stCanvas, sCtx] = makeCanvas(small);
  const [srCanvas, srCtx] = makeCanvas(small);
  const [scBumpCanvas, scCtx] = makeCanvas(small);
  sCtx.fillStyle = '#8A8F98';
  sCtx.fillRect(0, 0, small, small);
  srCtx.fillStyle = '#585858';
  srCtx.fillRect(0, 0, small, small);
  scCtx.fillStyle = '#808080';
  scCtx.fillRect(0, 0, small, small);

  for (let y = 0; y < small; y++) {
    const d = Math.floor((rand() - 0.5) * 26);
    sCtx.fillStyle = `rgb(${138 + d},${143 + d},${152 + d})`;
    sCtx.fillRect(0, y, small, 1);

    const rd = 68 + Math.floor((rand() - 0.5) * 48);
    srCtx.fillStyle = `rgb(${rd},${rd},${rd})`;
    srCtx.fillRect(0, y, small, 1);
  }
  // Micro-scratches from honest gym use
  for (let i = 0; i < (isMobile ? 80 : 180); i++) {
    const x1 = rand() * small;
    const y1 = rand() * small;
    const len = 18 + rand() * 85;
    const ang = (rand() - 0.5) * 0.55;
    const x2 = x1 + Math.cos(ang) * len;
    const y2 = y1 + Math.sin(ang) * len;
    const dark = rand() > 0.5;
    scCtx.strokeStyle = dark ? 'rgba(35,35,35,0.45)' : 'rgba(220,220,220,0.4)';
    scCtx.lineWidth = 0.8 + rand() * 1.2;
    scCtx.beginPath(); scCtx.moveTo(x1, y1); scCtx.lineTo(x2, y2); scCtx.stroke();

    srCtx.strokeStyle = dark ? 'rgba(130,130,130,0.38)' : 'rgba(42,42,42,0.32)';
    srCtx.lineWidth = 0.8;
    srCtx.beginPath(); srCtx.moveTo(x1, y1); srCtx.lineTo(x2, y2); srCtx.stroke();
  }
  const brushedSteelMap = finalize(stCanvas, maxAnisotropy, true, 2, 2);
  const brushedSteelRough = finalize(srCanvas, maxAnisotropy, false, 2, 2);
  const scratchedIronBump = finalize(scBumpCanvas, maxAnisotropy, false, 2, 2);
  onProgress?.(56);
  await yieldTick();

  // 4. Deep Competition Diamond Knurling for the 2.2 m Olympic Bar (72%)
  const knSize = small;
  const [knCanvas, knCtx] = makeCanvas(knSize);
  const [knRCanvas, knRCtx] = makeCanvas(knSize);
  knCtx.fillStyle = '#202020';
  knCtx.fillRect(0, 0, knSize, knSize);
  knRCtx.fillStyle = '#9e9e9e';
  knRCtx.fillRect(0, 0, knSize, knSize);

  const pitch = isMobile ? 8 : 10;
  for (let y = 0; y < knSize; y += pitch) {
    for (let x = 0; x < knSize; x += pitch) {
      // Crisp 4-facet raised pyramid diamond per tooth
      const cx = x + pitch * 0.5;
      const cy = y + pitch * 0.5;
      const grad = knCtx.createRadialGradient(cx, cy, 0.5, cx, cy, pitch * 0.62);
      grad.addColorStop(0, '#f2f2f2');
      grad.addColorStop(0.5, '#a8a8a8');
      grad.addColorStop(1, '#1a1a1a');
      knCtx.fillStyle = grad;
      knCtx.beginPath();
      knCtx.moveTo(cx, y + 0.5);
      knCtx.lineTo(x + pitch - 0.5, cy);
      knCtx.lineTo(cx, y + pitch - 0.5);
      knCtx.lineTo(x + 0.5, cy);
      knCtx.closePath();
      knCtx.fill();

      // Tops of knurl pyramids slightly shinier where hands wear steel
      knRCtx.fillStyle = '#5a5a5a';
      knRCtx.fillRect(cx - 1.5, cy - 1.5, 3, 3);
    }
  }
  // Faint white gym chalk caught inside deep diamond grooves
  for (let i = 0; i < (isMobile ? 250 : 600); i++) {
    const x = rand() * knSize;
    const y = rand() * knSize;
    knRCtx.fillStyle = 'rgba(235,235,235,0.25)';
    knRCtx.fillRect(x, y, 2, 2);
  }
  const knurlBump = finalize(knCanvas, maxAnisotropy, false, 36, 4);
  const knurlRough = finalize(knRCanvas, maxAnisotropy, false, 36, 4);
  onProgress?.(72);
  await yieldTick();

  // 5. Smoked Dark Oak Lifting Platform Center (82%)
  const [oakCanvas, oCtx] = makeCanvas(small);
  const [oakBCanvas, obCtx] = makeCanvas(small);
  oCtx.fillStyle = '#251c16';
  oCtx.fillRect(0, 0, small, small);
  obCtx.fillStyle = '#7c7c7c';
  obCtx.fillRect(0, 0, small, small);
  const planks = 6;
  const plH = small / planks;
  for (let p = 0; p < planks; p++) {
    const shade = 28 + Math.floor(rand() * 18);
    oCtx.fillStyle = `rgb(${shade + 12},${shade + 4},${shade - 3})`;
    oCtx.fillRect(0, p * plH, small, plH - 1);
    for (let g = 0; g < 18; g++) {
      const gy = p * plH + rand() * plH;
      oCtx.strokeStyle = rand() > 0.5 ? 'rgba(0,0,0,0.22)' : 'rgba(90,68,48,0.14)';
      oCtx.lineWidth = 1;
      oCtx.beginPath();
      oCtx.moveTo(0, gy);
      oCtx.bezierCurveTo(small * 0.3, gy + (rand() - 0.5) * 6, small * 0.7, gy + (rand() - 0.5) * 6, small, gy);
      oCtx.stroke();

      obCtx.strokeStyle = 'rgba(55,55,55,0.35)';
      obCtx.beginPath(); obCtx.moveTo(0, gy); obCtx.lineTo(small, gy); obCtx.stroke();
    }
    oCtx.fillStyle = '#0c0907';
    oCtx.fillRect(0, (p + 1) * plH - 2, small, 2);
    obCtx.fillStyle = '#181818';
    obCtx.fillRect(0, (p + 1) * plH - 2, small, 2);
  }
  const oakPlatformMap = finalize(oakCanvas, maxAnisotropy, true, 1, 1);
  const oakPlatformBump = finalize(oakBCanvas, maxAnisotropy, false, 1, 1);
  onProgress?.(82);
  await yieldTick();

  // 6. Embossed 45 cm Competition Plate Face: "SRUTHIKA REDDY'S GYM" & "20 KG" (94%)
  const pRes = isMobile ? 512 : 1024;
  const [pfCanvas, pfCtx] = makeCanvas(pRes);
  const [pbCanvas, pbCtx] = makeCanvas(pRes);
  const cx = pRes / 2;
  const cy = pRes / 2;

  // Base dark raw cast-iron charcoal
  pfCtx.fillStyle = '#1d1e22';
  pfCtx.fillRect(0, 0, pRes, pRes);
  pbCtx.fillStyle = '#686868';
  pbCtx.fillRect(0, 0, pRes, pRes);

  // Subtle concentric lathe turning marks + sand-cast grain
  for (let i = 0; i < (isMobile ? 2500 : 6500); i++) {
    const a = rand() * Math.PI * 2;
    const rad = pRes * 0.1 + rand() * pRes * 0.4;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    const g = 24 + Math.floor(rand() * 24);
    pfCtx.fillStyle = `rgba(${g},${g + 1},${g + 3},0.35)`;
    pfCtx.fillRect(x, y, 2, 2);

    const b = 86 + Math.floor(rand() * 48);
    pbCtx.fillStyle = `rgba(${b},${b},${b},0.28)`;
    pbCtx.fillRect(x, y, 2, 2);
  }

  // Deep machined outer lip ring & recessed center dish
  const dishGrad = pfCtx.createRadialGradient(cx, cy, pRes * 0.14, cx, cy, pRes * 0.48);
  dishGrad.addColorStop(0, '#2a2c31');
  dishGrad.addColorStop(0.32, '#18191d');
  dishGrad.addColorStop(0.84, '#1b1c20');
  dishGrad.addColorStop(0.92, '#3a3d45');
  dishGrad.addColorStop(1, '#1d1e22');
  pfCtx.fillStyle = dishGrad;
  pfCtx.beginPath();
  pfCtx.arc(cx, cy, pRes * 0.49, 0, Math.PI * 2);
  pfCtx.fill();

  pbCtx.strokeStyle = '#dcdcdc';
  pbCtx.lineWidth = pRes * 0.036;
  pbCtx.beginPath();
  pbCtx.arc(cx, cy, pRes * 0.455, 0, Math.PI * 2);
  pbCtx.stroke();

  pbCtx.strokeStyle = '#363636';
  pbCtx.lineWidth = pRes * 0.012;
  pbCtx.beginPath();
  pbCtx.arc(cx, cy, pRes * 0.415, 0, Math.PI * 2);
  pbCtx.stroke();

  // Helper to draw curved embossed text along circular arc
  const drawArcText = (
    ctx: CanvasRenderingContext2D,
    text: string,
    radius: number,
    centerAngle: number,
    spreadRad: number,
    color: string,
    fontSize: number
  ) => {
    ctx.save();
    ctx.font = `700 ${fontSize}px "Barlow Condensed", sans-serif`;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const step = spreadRad / Math.max(text.length - 1, 1);
    const startAngle = centerAngle - spreadRad * 0.5;
    for (let i = 0; i < text.length; i++) {
      const a = startAngle + i * step;
      ctx.save();
      ctx.translate(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
      ctx.rotate(a + Math.PI / 2);
      ctx.fillText(text[i], 0, 0);
      ctx.restore();
    }
    ctx.restore();
  };

  // Curved top emboss: "SRUTHIKA REDDY'S GYM"
  const txtRadius = pRes * 0.315;
  const topFont = Math.round(pRes * 0.068);
  drawArcText(pfCtx, "SRUTHIKA REDDY'S GYM", txtRadius, -Math.PI / 2, Math.PI * 0.92, '#b4b9c2', topFont);
  drawArcText(pbCtx, "SRUTHIKA REDDY'S GYM", txtRadius, -Math.PI / 2, Math.PI * 0.92, '#f8f8f8', topFont);

  // Curved bottom emboss: "20 KG" (bold raised relief)
  const drawBottomText = (ctx: CanvasRenderingContext2D, color: string, size: number) => {
    ctx.save();
    ctx.font = `700 ${size}px "Barlow Condensed", sans-serif`;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('20 KG', cx, cy + pRes * 0.305);
    ctx.restore();
  };
  drawBottomText(pfCtx, '#d6dadf', Math.round(pRes * 0.115));
  drawBottomText(pbCtx, '#ffffff', Math.round(pRes * 0.115));

  // Crisp left/right calibration notches
  const drawSideMarks = (ctx: CanvasRenderingContext2D, color: string) => {
    ctx.save();
    ctx.font = `600 ${Math.round(pRes * 0.04)}px "Barlow Condensed", sans-serif`;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('HYD', cx - pRes * 0.315, cy);
    ctx.fillText('450MM', cx + pRes * 0.315, cy);
    ctx.restore();
  };
  drawSideMarks(pfCtx, '#8A8F98');
  drawSideMarks(pbCtx, '#ececec');

  // Subtle chalk smudge across iron face
  for (let i = 0; i < 6; i++) {
    const sx = cx + (rand() - 0.5) * pRes * 0.5;
    const sy = cy + (rand() - 0.5) * pRes * 0.5;
    const sr = pRes * (0.06 + rand() * 0.08);
    const cg = pfCtx.createRadialGradient(sx, sy, 2, sx, sy, sr);
    cg.addColorStop(0, 'rgba(242,240,235,0.065)');
    cg.addColorStop(1, 'rgba(242,240,235,0.0)');
    pfCtx.fillStyle = cg;
    pfCtx.fillRect(0, 0, pRes, pRes);
  }

  const plateFaceMap = finalize(pfCanvas, maxAnisotropy, true, 1, 1);
  const plateFaceBump = finalize(pbCanvas, maxAnisotropy, false, 1, 1);

  // Plate edge radial cast embossing ("SRUTHIKA REDDY'S GYM · 20 KG")
  const [peCanvas, peCtx] = makeCanvas(isMobile ? 512 : 1024, 128);
  peCtx.fillStyle = '#505050';
  peCtx.fillRect(0, 0, peCanvas.width, 128);
  peCtx.fillStyle = '#f5f5f5';
  peCtx.font = `700 ${isMobile ? 28 : 42}px "Barlow Condensed", sans-serif`;
  peCtx.textAlign = 'center';
  peCtx.textBaseline = 'middle';
  peCtx.fillText("SRUTHIKA REDDY'S GYM   ·   20 KG   ·   SRUTHIKA REDDY'S GYM   ·   20 KG", peCanvas.width / 2, 64);
  const plateEdgeBump = finalize(peCanvas, maxAnisotropy, false, 1, 1);

  // 7. Radial contact shadow disc
  const [csCanvas, csCtx] = makeCanvas(256);
  const csGrad = csCtx.createRadialGradient(128, 128, 14, 128, 128, 124);
  csGrad.addColorStop(0, 'rgba(0,0,0,0.82)');
  csGrad.addColorStop(0.55, 'rgba(0,0,0,0.36)');
  csGrad.addColorStop(1, 'rgba(0,0,0,0.0)');
  csCtx.fillStyle = csGrad;
  csCtx.fillRect(0, 0, 256, 256);
  const contactShadow = finalize(csCanvas, maxAnisotropy, true, 1, 1);

  onProgress?.(98);

  return {
    concreteMap,
    concreteBump,
    rubberMap,
    rubberBump,
    brushedSteelMap,
    brushedSteelRough,
    scratchedIronBump,
    knurlBump,
    knurlRough,
    oakPlatformMap,
    oakPlatformBump,
    plateFaceMap,
    plateFaceBump,
    plateEdgeBump,
    contactShadow,
    dispose: () => {
      [
        concreteMap,
        concreteBump,
        rubberMap,
        rubberBump,
        brushedSteelMap,
        brushedSteelRough,
        scratchedIronBump,
        knurlBump,
        knurlRough,
        oakPlatformMap,
        oakPlatformBump,
        plateFaceMap,
        plateFaceBump,
        plateEdgeBump,
        contactShadow,
      ].forEach((t) => t.dispose());
    },
  };
}
