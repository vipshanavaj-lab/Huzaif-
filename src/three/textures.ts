import * as THREE from 'three';
import {
  OPTIMUM_LOGO_URL,
  OPTIMUM_MASCOT_URL,
  PROMO_PHOTO_URLS,
  PromoPhotoKey,
} from '../data/gameData';

export type TechBillboardKey =
  | 'optimum'
  | 'rlnc'
  | 'mump2p'
  | 'deram'
  | 'derom'
  | 'memory_layer';

export interface TextureLibrary {
  optimumLogoMap: THREE.Texture;
  visorFaceMap: THREE.Texture;
  asphaltMap: THREE.Texture;
  asphaltNormalMap: THREE.Texture;
  asphaltRoughnessMap: THREE.Texture;
  sidewalkMap: THREE.Texture;
  sidewalkNormalMap: THREE.Texture;
  grassMap: THREE.Texture;
  buildingWindowMap: THREE.Texture;
  buildingEmissiveMap: THREE.Texture;
  buildingNormalMap: THREE.Texture;
  buildingRoughnessMap: THREE.Texture;
  shopfrontMap: THREE.Texture;
  contactShadowMap: THREE.Texture;
  adSheenMap: THREE.Texture;
  puddleAlphaMap: THREE.Texture;
  snowFlakeMap: THREE.Texture;
  carbonWeaveMap: THREE.Texture;
  tireTreadMap: THREE.Texture;
  barkMap: THREE.Texture;
  lightPoolMap: THREE.Texture;
  fabricWeaveMap: THREE.Texture;
  fabricNormalMap: THREE.Texture;
  brushedMetalNormalMap: THREE.Texture;
  brushedMetalRoughnessMap: THREE.Texture;
  leatherNormalMap: THREE.Texture;
  clubFloorMap: THREE.Texture;
  clubFloorRoughnessMap: THREE.Texture;
  softGlowBeamMap: THREE.Texture;
  spotPoolMap: THREE.Texture;
  architecturalAoMap: THREE.Texture;
  airlinerSkinMap: THREE.Texture;
  airlinerSkinNormalMap: THREE.Texture;
  airlinerSkinEmissiveMap: THREE.Texture;
  billboardTextures: Map<string, THREE.Texture>;
  verticalAdTextures: Map<string, THREE.Texture>;
  streetAdTextures: Map<string, THREE.Texture>;
  shopAdTextures: Map<string, THREE.Texture>;
  techNameTextures: Map<TechBillboardKey, THREE.Texture>;
  billboardAspects: Map<string, number>;
  registerTexture: <T extends THREE.Texture>(tex: T, isSRGB?: boolean) => T;
  setMaxAnisotropy: (cap: number, allowReupload?: boolean) => void;
  dispose: () => void;
}

export function applyUv2(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const uv = geo.getAttribute('uv');
  if (uv && !geo.getAttribute('uv2')) {
    geo.setAttribute('uv2', uv.clone());
  }
  return geo;
}

type AssetKey = PromoPhotoKey | 'logo' | 'mascot';

const ASSET_ASPECTS: Record<AssetKey, number> = {
  kentLin: 514 / 647,
  murielMedard: 478 / 654,
  flash: 537 / 664,
  cryptosundayz: 664 / 808,
  theBlackBoy: 564 / 661,
  shariaronchain: 590 / 653,
  aqccapital: 547 / 561,
  tgogayi: 577 / 603,
  pixelPortrait: 1080 / 1065,
  navySuitPortrait: 1080 / 1120,
  sriramViswanath: 606 / 688,
  kishoriKonwar: 390 / 535,
  nancyLynch: 625 / 765,
  mascot: 387 / 437,
  logo: 794 / 993,
};

/**
 * Draws the exact Optimum pinched-oval / peanut infinity symbol onto a 2D canvas.
 */
export function drawOptimumSymbol(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  width: number,
  height: number,
  strokeStyle: string,
  lineWidth: number,
  glowColor?: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  if (glowColor) {
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = lineWidth * 1.4;
  }
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const rx = width * 0.5;
  const ry = height * 0.5;
  const waist = ry * 0.62;

  ctx.beginPath();
  ctx.moveTo(0, -waist);
  ctx.bezierCurveTo(rx * 0.36, -waist, rx * 0.44, -ry, rx * 0.68, -ry);
  ctx.bezierCurveTo(rx * 0.96, -ry, rx, -ry * 0.45, rx, 0);
  ctx.bezierCurveTo(rx, ry * 0.45, rx * 0.96, ry, rx * 0.68, ry);
  ctx.bezierCurveTo(rx * 0.44, ry, rx * 0.36, waist, 0, waist);
  ctx.bezierCurveTo(-rx * 0.36, waist, -rx * 0.44, ry, -rx * 0.68, ry);
  ctx.bezierCurveTo(-rx * 0.96, ry, -rx, ry * 0.45, -rx, 0);
  ctx.bezierCurveTo(-rx, -ry * 0.45, -rx * 0.96, -ry, -rx * 0.68, -ry);
  ctx.bezierCurveTo(-rx * 0.44, -ry, -rx * 0.36, -waist, 0, -waist);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

/**
 * Builds a true 3D extruded Optimum pinched-oval infinity sculpture geometry.
 */
export function createOptimum3DLogoGeometry(scale = 1, depth = 0.4): THREE.ExtrudeGeometry {
  const outer = new THREE.Shape();
  const hole = new THREE.Path();

  const buildPeanutPath = (path: THREE.Path | THREE.Shape, rx: number, ry: number, waistRatio: number) => {
    const w = ry * waistRatio;
    path.moveTo(0, -w);
    path.bezierCurveTo(rx * 0.36, -w, rx * 0.44, -ry, rx * 0.68, -ry);
    path.bezierCurveTo(rx * 0.98, -ry, rx, -ry * 0.45, rx, 0);
    path.bezierCurveTo(rx, ry * 0.45, rx * 0.98, ry, rx * 0.68, ry);
    path.bezierCurveTo(rx * 0.44, ry, rx * 0.36, w, 0, w);
    path.bezierCurveTo(-rx * 0.36, w, -rx * 0.44, ry, -rx * 0.68, ry);
    path.bezierCurveTo(-rx * 0.98, ry, -rx, ry * 0.45, -rx, 0);
    path.bezierCurveTo(-rx, -ry * 0.45, -rx * 0.98, -ry, -rx * 0.68, -ry);
    path.bezierCurveTo(-rx * 0.44, -ry, -rx * 0.36, -w, 0, -w);
  };

  buildPeanutPath(outer, 1.55 * scale, 0.92 * scale, 0.62);
  buildPeanutPath(hole, 1.06 * scale, 0.52 * scale, 0.52);
  outer.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(outer, {
    depth: depth * scale,
    bevelEnabled: true,
    bevelThickness: 0.12 * scale,
    bevelSize: 0.09 * scale,
    bevelSegments: 4,
    curveSegments: 28,
  });
  geo.center();
  return geo;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawChamferedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  c: number
) {
  ctx.beginPath();
  ctx.moveTo(x + c, y);
  ctx.lineTo(x + w - c, y);
  ctx.lineTo(x + w, y + c);
  ctx.lineTo(x + w, y + h - c);
  ctx.lineTo(x + w - c, y + h);
  ctx.lineTo(x + c, y + h);
  ctx.lineTo(x, y + h - c);
  ctx.lineTo(x, y + c);
  ctx.closePath();
}

function drawOriginalLogoPreserved(
  ctx: CanvasRenderingContext2D,
  logoImg: HTMLImageElement | null,
  x: number,
  y: number,
  boxW: number,
  boxH: number
) {
  ctx.save();
  if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
    const iw = logoImg.naturalWidth;
    const ih = logoImg.naturalHeight;
    const scale = Math.min(boxW / iw, boxH / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = x + (boxW - dw) * 0.5;
    const dy = y + (boxH - dh) * 0.5;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(logoImg, dx, dy, dw, dh);
  } else {
    ctx.fillStyle = '#1b2230';
    ctx.fillRect(x, y, boxW, boxH);
    drawOptimumSymbol(
      ctx,
      x + boxW * 0.5,
      y + boxH * 0.5,
      boxW * 0.7,
      boxH * 0.4,
      '#f8fafc',
      Math.max(4, Math.min(boxW, boxH) * 0.09)
    );
  }
  ctx.restore();
}

function drawOriginalPhotoExact(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  x: number,
  y: number,
  w: number,
  h: number,
  frameBorderColor: string
) {
  // Solid obsidian matte so exact-aspect uncropped photos sit cleanly inside rectangular LED cabinet
  ctx.save();
  ctx.fillStyle = '#070b12';
  ctx.fillRect(x, y, w, h);

  if (img && img.complete && img.naturalWidth > 0) {
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const innerPad = 4;
    const availW = w - innerPad * 2;
    const availH = h - innerPad * 2;
    const scale = Math.min(availW / iw, availH / ih);
    const dw = Math.round(iw * scale);
    const dh = Math.round(ih * scale);
    const dx = Math.round(x + (w - dw) * 0.5);
    const dy = Math.round(y + (h - dh) * 0.5);

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, dx, dy, dw, dh);

    // Subtle crisp border around the exact rectangular photo boundary (no overlay on image)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 2;
    ctx.strokeRect(dx - 1, dy - 1, dw + 2, dh + 2);
  }

  ctx.strokeStyle = frameBorderColor;
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}

function fitTextLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  font: string,
  color: string,
  align: CanvasTextAlign = 'left'
) {
  ctx.save();
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(text, x, y, maxWidth);
  ctx.restore();
}

export function createTextureLibrary(maxAnisotropy: number): TextureLibrary {
  const createdTextures: THREE.Texture[] = [];

  const register = <T extends THREE.Texture>(tex: T, isSRGB = true): T => {
    tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.anisotropy = Math.min(8, maxAnisotropy);
    tex.needsUpdate = true;
    createdTextures.push(tex);
    return tex;
  };

  const loadedImages = new Map<AssetKey, HTMLImageElement>();
  const assetDrawSubscribers = new Map<AssetKey, Array<() => void>>();

  const loadAssetImage = (key: AssetKey, url: string) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      loadedImages.set(key, img);
      const subs = assetDrawSubscribers.get(key);
      if (subs) subs.forEach((fn) => fn());
    };
    img.src = url;
  };

  loadAssetImage('logo', OPTIMUM_LOGO_URL);
  loadAssetImage('mascot', OPTIMUM_MASCOT_URL);
  (Object.keys(PROMO_PHOTO_URLS) as PromoPhotoKey[]).forEach((k) => {
    loadAssetImage(k, PROMO_PHOTO_URLS[k]);
  });

  const subscribeDraw = (keys: AssetKey[], drawFn: () => void) => {
    drawFn();
    keys.forEach((k) => {
      const list = assetDrawSubscribers.get(k) ?? [];
      list.push(drawFn);
      assetDrawSubscribers.set(k, list);
    });
  };

  // Official Optimum Logo Texture (exact 4:5 proportion matching 794x993 asset)
  const logoCanvas = document.createElement('canvas');
  logoCanvas.width = 512;
  logoCanvas.height = 640;
  const lCtx = logoCanvas.getContext('2d')!;
  const optimumLogoMap = register(new THREE.CanvasTexture(logoCanvas), true);
  subscribeDraw(['logo'], () => {
    const img = loadedImages.get('logo');
    if (img && img.complete && img.naturalWidth > 0) {
      lCtx.fillStyle = '#1b2230';
      lCtx.fillRect(0, 0, 512, 640);
      drawOriginalLogoPreserved(lCtx, img, 0, 0, 512, 640);
    } else {
      lCtx.fillStyle = '#1b2230';
      lCtx.fillRect(0, 0, 512, 640);
      drawOptimumSymbol(lCtx, 256, 320, 320, 175, '#e2e8f0', 44, 'rgba(255,255,255,0.45)');
    }
    optimumLogoMap.needsUpdate = true;
  });

  // Mascot Visor Texture
  const visorCanvas = document.createElement('canvas');
  visorCanvas.width = 512;
  visorCanvas.height = 256;
  const vCtx = visorCanvas.getContext('2d')!;
  const vGrad = vCtx.createLinearGradient(0, 0, 0, 256);
  vGrad.addColorStop(0, '#eef0ff');
  vGrad.addColorStop(0.55, '#dadfff');
  vGrad.addColorStop(1, '#bcc4f5');
  vCtx.fillStyle = vGrad;
  vCtx.fillRect(0, 0, 512, 256);
  vCtx.fillStyle = 'rgba(255,255,255,0.45)';
  vCtx.fillRect(28, 18, 456, 36);
  drawOptimumSymbol(vCtx, 256, 130, 210, 110, '#11131a', 26);
  const visorFaceMap = register(new THREE.CanvasTexture(visorCanvas), true);

  // High-detail Road Asphalt Albedo + Normal + Roughness PBR Maps
  const roadCanvas = document.createElement('canvas');
  roadCanvas.width = 512;
  roadCanvas.height = 512;
  const rCtx = roadCanvas.getContext('2d')!;
  rCtx.fillStyle = '#171d28';
  rCtx.fillRect(0, 0, 512, 512);

  const roadNormCanvas = document.createElement('canvas');
  roadNormCanvas.width = 512;
  roadNormCanvas.height = 512;
  const rnCtx = roadNormCanvas.getContext('2d')!;
  rnCtx.fillStyle = 'rgb(128,128,255)';
  rnCtx.fillRect(0, 0, 512, 512);

  const roadRoughCanvas = document.createElement('canvas');
  roadRoughCanvas.width = 512;
  roadRoughCanvas.height = 512;
  const rrCtx = roadRoughCanvas.getContext('2d')!;
  rrCtx.fillStyle = 'rgb(206,206,206)';
  rrCtx.fillRect(0, 0, 512, 512);

  // Fine mineral aggregate speckle & micro-bump (direct ImageData avoids 48,000 fillRect DOM calls!)
  let seed = 1337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const rImg = rCtx.getImageData(0, 0, 512, 512);
  const rnImg = rnCtx.getImageData(0, 0, 512, 512);
  const rrImg = rrCtx.getImageData(0, 0, 512, 512);
  const rData = rImg.data;
  const rnData = rnImg.data;
  const rrData = rrImg.data;
  for (let i = 0; i < 16000; i++) {
    const px = Math.min(510, (rand() * 512) | 0);
    const py = Math.min(510, (rand() * 512) | 0);
    const shade = 14 + ((rand() * 38) | 0);
    const nx = 108 + ((rand() * 40) | 0);
    const ny = 108 + ((rand() * 40) | 0);
    const rv = 168 + ((rand() * 82) | 0);
    for (let dy = 0; dy < 2; dy++) {
      const rowOff = (py + dy) * 512;
      for (let dx = 0; dx < 2; dx++) {
        const off = (rowOff + px + dx) * 4;
        rData[off] = shade;
        rData[off + 1] = shade + 4;
        rData[off + 2] = shade + 12;
        rData[off + 3] = 255;

        rnData[off] = nx;
        rnData[off + 1] = ny;
        rnData[off + 2] = 255;
        rnData[off + 3] = 255;

        rrData[off] = rv;
        rrData[off + 1] = rv;
        rrData[off + 2] = rv;
        rrData[off + 3] = 255;
      }
    }
  }
  rCtx.putImageData(rImg, 0, 0);
  rnCtx.putImageData(rnImg, 0, 0);
  rrCtx.putImageData(rrImg, 0, 0);
  // Subtle wheel-polished tire tracks (smoother roughness & darker albedo)
  rCtx.fillStyle = 'rgba(7,11,18,0.34)';
  rCtx.fillRect(62, 0, 76, 512);
  rCtx.fillRect(374, 0, 76, 512);
  rrCtx.fillStyle = 'rgba(116,116,116,0.52)';
  rrCtx.fillRect(62, 0, 76, 512);
  rrCtx.fillRect(374, 0, 76, 512);
  // Subtle expansion joints, gutter seams & centerline micro-wear
  rCtx.fillStyle = 'rgba(148,163,184,0.09)';
  rCtx.fillRect(252, 0, 8, 512);
  rCtx.fillStyle = 'rgba(9,13,22,0.36)';
  rCtx.fillRect(0, 0, 12, 512);
  rCtx.fillRect(500, 0, 12, 512);
  for (let sy = 0; sy < 512; sy += 128) {
    rCtx.fillStyle = 'rgba(8,12,20,0.22)';
    rCtx.fillRect(0, sy, 512, 2);
    rnCtx.fillStyle = 'rgb(128,96,255)';
    rnCtx.fillRect(0, sy, 512, 2);
  }

  const asphaltMap = register(new THREE.CanvasTexture(roadCanvas), true);
  asphaltMap.wrapS = THREE.RepeatWrapping;
  asphaltMap.wrapT = THREE.RepeatWrapping;
  asphaltMap.repeat.set(42, 42);

  const asphaltNormalMap = register(new THREE.CanvasTexture(roadNormCanvas), false);
  asphaltNormalMap.wrapS = THREE.RepeatWrapping;
  asphaltNormalMap.wrapT = THREE.RepeatWrapping;
  asphaltNormalMap.repeat.set(42, 42);

  const asphaltRoughnessMap = register(new THREE.CanvasTexture(roadRoughCanvas), false);
  asphaltRoughnessMap.wrapS = THREE.RepeatWrapping;
  asphaltRoughnessMap.wrapT = THREE.RepeatWrapping;
  asphaltRoughnessMap.repeat.set(42, 42);

  // Architectural Concrete Sidewalk Pavers + Grout Normal Map + Tactile Bevels
  const sideCanvas = document.createElement('canvas');
  sideCanvas.width = 512;
  sideCanvas.height = 512;
  const sCtx = sideCanvas.getContext('2d')!;
  sCtx.fillStyle = '#1e2738';
  sCtx.fillRect(0, 0, 512, 512);

  const sideNormCanvas = document.createElement('canvas');
  sideNormCanvas.width = 512;
  sideNormCanvas.height = 512;
  const snNormCtx = sideNormCanvas.getContext('2d')!;
  snNormCtx.fillStyle = 'rgb(128,128,255)';
  snNormCtx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 64) {
    for (let x = 0; x < 512; x += 64) {
      const tone = 64 + ((x + y) % 128 === 0 ? 15 : ((x * 3 + y) % 64 === 0 ? 7 : 0));
      sCtx.fillStyle = `rgb(${tone},${tone + 10},${tone + 24})`;
      sCtx.fillRect(x + 3, y + 3, 58, 58);
      sCtx.fillStyle = 'rgba(255,255,255,0.12)';
      sCtx.fillRect(x + 3, y + 3, 58, 2);
      sCtx.fillRect(x + 3, y + 3, 2, 58);
      sCtx.fillStyle = 'rgba(8,14,26,0.24)';
      sCtx.fillRect(x + 3, y + 59, 58, 2);
      sCtx.fillRect(x + 59, y + 3, 2, 58);

      // Grout normal bevels
      snNormCtx.fillStyle = 'rgb(128,88,255)';
      snNormCtx.fillRect(x, y, 64, 3);
      snNormCtx.fillStyle = 'rgb(88,128,255)';
      snNormCtx.fillRect(x, y, 3, 64);
    }
  }
  for (let i = 0; i < 4500; i++) {
    const gx = rand() * 512;
    const gy = rand() * 512;
    sCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(10,16,28,0.06)';
    sCtx.fillRect(gx, gy, 2, 2);
  }
  const sidewalkMap = register(new THREE.CanvasTexture(sideCanvas), true);
  sidewalkMap.wrapS = THREE.RepeatWrapping;
  sidewalkMap.wrapT = THREE.RepeatWrapping;
  sidewalkMap.repeat.set(8, 8);

  const sidewalkNormalMap = register(new THREE.CanvasTexture(sideNormCanvas), false);
  sidewalkNormalMap.wrapS = THREE.RepeatWrapping;
  sidewalkNormalMap.wrapT = THREE.RepeatWrapping;
  sidewalkNormalMap.repeat.set(8, 8);

  // Park Grass (multi-tone manicured blades)
  const grassCanvas = document.createElement('canvas');
  grassCanvas.width = 256;
  grassCanvas.height = 256;
  const gCtx = grassCanvas.getContext('2d')!;
  gCtx.fillStyle = '#184b30';
  gCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4800; i++) {
    gCtx.fillStyle = i % 3 === 0 ? '#277049' : i % 3 === 1 ? '#1e5c3a' : '#123924';
    gCtx.fillRect(rand() * 256, rand() * 256, 2, 3);
  }
  const grassMap = register(new THREE.CanvasTexture(grassCanvas), true);
  grassMap.wrapS = THREE.RepeatWrapping;
  grassMap.wrapT = THREE.RepeatWrapping;
  grassMap.repeat.set(4, 4);

  // Curtain-Wall Building Windows + Architectural Normal & Roughness Maps
  const winCanvas = document.createElement('canvas');
  winCanvas.width = 512;
  winCanvas.height = 512;
  const wCtx = winCanvas.getContext('2d')!;
  const emCanvas = document.createElement('canvas');
  emCanvas.width = 512;
  emCanvas.height = 512;
  const eCtx = emCanvas.getContext('2d')!;
  const winNormCanvas = document.createElement('canvas');
  winNormCanvas.width = 512;
  winNormCanvas.height = 512;
  const wnCtx = winNormCanvas.getContext('2d')!;
  const winRoughCanvas = document.createElement('canvas');
  winRoughCanvas.width = 512;
  winRoughCanvas.height = 512;
  const wrCtx = winRoughCanvas.getContext('2d')!;

  wCtx.fillStyle = '#0c1526';
  wCtx.fillRect(0, 0, 512, 512);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, 512, 512);
  wnCtx.fillStyle = 'rgb(128,128,255)';
  wnCtx.fillRect(0, 0, 512, 512);
  // Mullions/spandrels are brushed anodized metal (roughness ~0.52)
  wrCtx.fillStyle = 'rgb(136,136,136)';
  wrCtx.fillRect(0, 0, 512, 512);

  for (let row = 0; row < 16; row++) {
    wCtx.fillStyle = '#24334b';
    wCtx.fillRect(0, row * 32, 512, 7);
    wCtx.fillStyle = '#475e80';
    wCtx.fillRect(0, row * 32, 512, 2);
    // Raised spandrel ridge normal
    wnCtx.fillStyle = 'rgb(128,172,255)';
    wnCtx.fillRect(0, row * 32, 512, 2);
    wnCtx.fillStyle = 'rgb(128,84,255)';
    wnCtx.fillRect(0, row * 32 + 5, 512, 2);

    for (let col = 0; col < 12; col++) {
      const x = col * 42 + 5;
      const y = row * 32 + 8;
      const w = 34;
      const h = 21;
      const lit = (row * 7 + col * 13) % 5 !== 0;
      const grad = wCtx.createLinearGradient(x, y, x, y + h);
      grad.addColorStop(0, lit ? '#86b8e8' : '#1b2c47');
      grad.addColorStop(0.5, lit ? '#406b98' : '#132136');
      grad.addColorStop(1, lit ? '#223b59' : '#0e1726');
      wCtx.fillStyle = grad;
      wCtx.fillRect(x, y, w, h);

      // Architectural interior silhouette & glass sheen strips
      wCtx.fillStyle = 'rgba(15,23,42,0.3)';
      wCtx.fillRect(x + 1, y + 3, w - 2, 2);
      wCtx.fillRect(x + Math.floor(w * 0.52), y + 9, Math.floor(w * 0.4), h - 10);
      wCtx.fillStyle = 'rgba(255,255,255,0.22)';
      wCtx.fillRect(x + 2, y + 2, 7, h - 4);
      wCtx.fillRect(x + 11, y + 4, 3, h - 8);

      // Vertical mullion bevel normal & crisp mirror-like glass roughness (~0.09)
      wnCtx.fillStyle = 'rgb(92,128,255)';
      wnCtx.fillRect(x, y, 2, h);
      wnCtx.fillStyle = 'rgb(164,128,255)';
      wnCtx.fillRect(x + w - 2, y, 2, h);
      wrCtx.fillStyle = 'rgb(22,22,22)';
      wrCtx.fillRect(x, y, w, h);

      if (lit) {
        const warm = (row + col) % 4 === 0;
        const cool = (row * 3 + col) % 7 === 0;
        const cyan = (row * 5 + col * 2) % 11 === 0;
        eCtx.fillStyle = cyan ? '#67e8f9' : warm ? '#fde68a' : cool ? '#bae6fd' : '#7dd3fc';
        eCtx.fillRect(x + 3, y + 3, w - 6, h - 6);
        eCtx.fillStyle = 'rgba(255,255,255,0.25)';
        eCtx.fillRect(x + 4, y + 4, w - 8, 4);
      }
    }
  }
  const buildingWindowMap = register(new THREE.CanvasTexture(winCanvas), true);
  buildingWindowMap.wrapS = THREE.RepeatWrapping;
  buildingWindowMap.wrapT = THREE.RepeatWrapping;
  const buildingEmissiveMap = register(new THREE.CanvasTexture(emCanvas), true);
  buildingEmissiveMap.wrapS = THREE.RepeatWrapping;
  buildingEmissiveMap.wrapT = THREE.RepeatWrapping;
  const buildingNormalMap = register(new THREE.CanvasTexture(winNormCanvas), false);
  buildingNormalMap.wrapS = THREE.RepeatWrapping;
  buildingNormalMap.wrapT = THREE.RepeatWrapping;
  const buildingRoughnessMap = register(new THREE.CanvasTexture(winRoughCanvas), false);
  buildingRoughnessMap.wrapS = THREE.RepeatWrapping;
  buildingRoughnessMap.wrapT = THREE.RepeatWrapping;

  // Shopfront Glass
  const shopCanvas = document.createElement('canvas');
  shopCanvas.width = 512;
  shopCanvas.height = 128;
  const shfCtx = shopCanvas.getContext('2d')!;
  shfCtx.fillStyle = '#0f172a';
  shfCtx.fillRect(0, 0, 512, 128);
  for (let i = 0; i < 4; i++) {
    const sx = i * 128 + 10;
    const g = shfCtx.createLinearGradient(sx, 14, sx, 114);
    g.addColorStop(0, '#38bdf8');
    g.addColorStop(0.5, '#0284c7');
    g.addColorStop(1, '#0c4a6e');
    shfCtx.fillStyle = g;
    shfCtx.fillRect(sx, 14, 108, 100);
    shfCtx.fillStyle = 'rgba(255,255,255,0.24)';
    shfCtx.fillRect(sx + 8, 22, 22, 84);
  }
  const shopfrontMap = register(new THREE.CanvasTexture(shopCanvas), true);

  // Soft Contact Shadow
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 128;
  shCanvas.height = 128;
  const shCtx = shCanvas.getContext('2d')!;
  const rad = shCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  rad.addColorStop(0, 'rgba(0,0,0,0.72)');
  rad.addColorStop(0.6, 'rgba(0,0,0,0.26)');
  rad.addColorStop(1, 'rgba(0,0,0,0)');
  shCtx.fillStyle = rad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = register(new THREE.CanvasTexture(shCanvas), true);

  // Animated LED Light-Sweep Sheen
  const sheenCanvas = document.createElement('canvas');
  sheenCanvas.width = 256;
  sheenCanvas.height = 64;
  const snCtx = sheenCanvas.getContext('2d')!;
  const snGrad = snCtx.createLinearGradient(0, 0, 256, 0);
  snGrad.addColorStop(0, 'rgba(34,211,238,0)');
  snGrad.addColorStop(0.35, 'rgba(56,189,248,0.14)');
  snGrad.addColorStop(0.5, 'rgba(255,255,255,0.34)');
  snGrad.addColorStop(0.65, 'rgba(168,85,247,0.14)');
  snGrad.addColorStop(1, 'rgba(168,85,247,0)');
  snCtx.fillStyle = snGrad;
  snCtx.fillRect(0, 0, 256, 64);
  const adSheenMap = register(new THREE.CanvasTexture(sheenCanvas), true);

  // Organic Puddle Silhouette Alpha Mask (linear space)
  const puddleCanvas = document.createElement('canvas');
  puddleCanvas.width = 256;
  puddleCanvas.height = 256;
  const pCtx = puddleCanvas.getContext('2d')!;
  pCtx.fillStyle = '#000000';
  pCtx.fillRect(0, 0, 256, 256);
  const lobes: Array<[number, number, number]> = [
    [128, 128, 86],
    [156, 114, 58],
    [98, 144, 60],
    [146, 154, 52],
    [104, 106, 48],
  ];
  lobes.forEach(([lx, ly, lr]) => {
    const pg = pCtx.createRadialGradient(lx, ly, lr * 0.25, lx, ly, lr);
    pg.addColorStop(0, 'rgba(255,255,255,0.95)');
    pg.addColorStop(0.68, 'rgba(235,235,235,0.72)');
    pg.addColorStop(1, 'rgba(0,0,0,0)');
    pCtx.globalCompositeOperation = 'lighter';
    pCtx.fillStyle = pg;
    pCtx.beginPath();
    pCtx.arc(lx, ly, lr, 0, Math.PI * 2);
    pCtx.fill();
  });
  pCtx.globalCompositeOperation = 'source-over';
  const puddleAlphaMap = register(new THREE.CanvasTexture(puddleCanvas), false);

  // Soft Glowing Snowflake Particle Sprite
  const flakeCanvas = document.createElement('canvas');
  flakeCanvas.width = 64;
  flakeCanvas.height = 64;
  const fCtx = flakeCanvas.getContext('2d')!;
  const fg = fCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  fg.addColorStop(0, 'rgba(255,255,255,1)');
  fg.addColorStop(0.45, 'rgba(226,242,255,0.85)');
  fg.addColorStop(1, 'rgba(226,242,255,0)');
  fCtx.fillStyle = fg;
  fCtx.fillRect(0, 0, 64, 64);
  const snowFlakeMap = register(new THREE.CanvasTexture(flakeCanvas), true);

  // Carbon-Fiber Weave Map (for sports vehicles & trims)
  const carbonCanvas = document.createElement('canvas');
  carbonCanvas.width = 64;
  carbonCanvas.height = 64;
  const cbCtx = carbonCanvas.getContext('2d')!;
  cbCtx.fillStyle = '#0d121d';
  cbCtx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      const shift = (y / 8) % 2 === 0 ? 0 : 4;
      cbCtx.fillStyle = '#1b2436';
      cbCtx.fillRect((x + shift) % 64, y, 4, 6);
      cbCtx.fillStyle = '#131a28';
      cbCtx.fillRect((x + shift + 4) % 64, y + 2, 4, 6);
    }
  }
  const carbonWeaveMap = register(new THREE.CanvasTexture(carbonCanvas), true);
  carbonWeaveMap.wrapS = THREE.RepeatWrapping;
  carbonWeaveMap.wrapT = THREE.RepeatWrapping;
  carbonWeaveMap.repeat.set(6, 6);

  // Motorsport Tire Tread Map
  const tireCanvas = document.createElement('canvas');
  tireCanvas.width = 128;
  tireCanvas.height = 64;
  const tCtx = tireCanvas.getContext('2d')!;
  tCtx.fillStyle = '#151922';
  tCtx.fillRect(0, 0, 128, 64);
  tCtx.strokeStyle = '#090b10';
  tCtx.lineWidth = 3;
  for (let tx = 0; tx < 128; tx += 16) {
    tCtx.beginPath();
    tCtx.moveTo(tx, 6);
    tCtx.lineTo(tx + 8, 30);
    tCtx.moveTo(tx + 8, 34);
    tCtx.lineTo(tx, 58);
    tCtx.stroke();
  }
  tCtx.fillStyle = '#0a0d13';
  tCtx.fillRect(0, 30, 128, 4);
  const tireTreadMap = register(new THREE.CanvasTexture(tireCanvas), true);
  tireTreadMap.wrapS = THREE.RepeatWrapping;
  tireTreadMap.wrapT = THREE.RepeatWrapping;
  tireTreadMap.repeat.set(6, 1);

  // Natural Tree Bark Texture
  const barkCanvas = document.createElement('canvas');
  barkCanvas.width = 128;
  barkCanvas.height = 128;
  const bkCtx = barkCanvas.getContext('2d')!;
  bkCtx.fillStyle = '#573a24';
  bkCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 420; i++) {
    bkCtx.fillStyle = i % 2 === 0 ? '#3f2818' : '#704d31';
    bkCtx.fillRect(rand() * 128, rand() * 128, 2 + rand() * 2, 10 + rand() * 18);
  }
  const barkMap = register(new THREE.CanvasTexture(barkCanvas), true);
  barkMap.wrapS = THREE.RepeatWrapping;
  barkMap.wrapT = THREE.RepeatWrapping;
  barkMap.repeat.set(2, 2);

  // Streetlamp Night Light Pool (additive radial falloff, zero shader lights)
  const lpCanvas = document.createElement('canvas');
  lpCanvas.width = 128;
  lpCanvas.height = 128;
  const lpCtx = lpCanvas.getContext('2d')!;
  const lpg = lpCtx.createRadialGradient(64, 64, 3, 64, 64, 62);
  lpg.addColorStop(0, 'rgba(186,230,253,0.92)');
  lpg.addColorStop(0.38, 'rgba(125,211,252,0.42)');
  lpg.addColorStop(0.74, 'rgba(56,189,248,0.11)');
  lpg.addColorStop(1, 'rgba(56,189,248,0)');
  lpCtx.fillStyle = lpg;
  lpCtx.fillRect(0, 0, 128, 128);
  const lightPoolMap = register(new THREE.CanvasTexture(lpCanvas), true);

  // Woven Tech-Fabric Weave Albedo & Normal Map (for Mascot & NPC jackets/pants)
  const fabCanvas = document.createElement('canvas');
  fabCanvas.width = 128;
  fabCanvas.height = 128;
  const fbCtx = fabCanvas.getContext('2d')!;
  const fabNormCanvas = document.createElement('canvas');
  fabNormCanvas.width = 128;
  fabNormCanvas.height = 128;
  const fnCtx = fabNormCanvas.getContext('2d')!;
  fbCtx.fillStyle = '#e5e9f2';
  fbCtx.fillRect(0, 0, 128, 128);
  fnCtx.fillStyle = 'rgb(128,128,255)';
  fnCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 4) {
    for (let x = 0; x < 128; x += 4) {
      const diag = ((x + y) / 4) % 2 === 0;
      fbCtx.fillStyle = diag ? '#ffffff' : '#d2dae8';
      fbCtx.fillRect(x, y, 3, 3);
      fnCtx.fillStyle = diag ? 'rgb(142,142,255)' : 'rgb(114,114,255)';
      fnCtx.fillRect(x, y, 2, 2);
    }
  }
  const fabricWeaveMap = register(new THREE.CanvasTexture(fabCanvas), true);
  fabricWeaveMap.wrapS = THREE.RepeatWrapping;
  fabricWeaveMap.wrapT = THREE.RepeatWrapping;
  fabricWeaveMap.repeat.set(5, 5);

  const fabricNormalMap = register(new THREE.CanvasTexture(fabNormCanvas), false);
  fabricNormalMap.wrapS = THREE.RepeatWrapping;
  fabricNormalMap.wrapT = THREE.RepeatWrapping;
  fabricNormalMap.repeat.set(5, 5);

  // Brushed Anodized Metal Normal & Roughness Maps (for trusses, vehicles, architecture)
  const bmNormCanvas = document.createElement('canvas');
  bmNormCanvas.width = 128;
  bmNormCanvas.height = 128;
  const bmNCtx = bmNormCanvas.getContext('2d')!;
  const bmRoughCanvas = document.createElement('canvas');
  bmRoughCanvas.width = 128;
  bmRoughCanvas.height = 128;
  const bmRCtx = bmRoughCanvas.getContext('2d')!;
  bmNCtx.fillStyle = 'rgb(128,128,255)';
  bmNCtx.fillRect(0, 0, 128, 128);
  bmRCtx.fillStyle = 'rgb(88,88,88)';
  bmRCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y++) {
    const ny = 120 + Math.floor(rand() * 17);
    const rv = 64 + Math.floor(rand() * 54);
    bmNCtx.fillStyle = `rgb(128,${ny},255)`;
    bmNCtx.fillRect(0, y, 128, 1);
    bmRCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    bmRCtx.fillRect(0, y, 128, 1);
  }
  const brushedMetalNormalMap = register(new THREE.CanvasTexture(bmNormCanvas), false);
  brushedMetalNormalMap.wrapS = THREE.RepeatWrapping;
  brushedMetalNormalMap.wrapT = THREE.RepeatWrapping;
  brushedMetalNormalMap.repeat.set(3, 3);

  const brushedMetalRoughnessMap = register(new THREE.CanvasTexture(bmRoughCanvas), false);
  brushedMetalRoughnessMap.wrapS = THREE.RepeatWrapping;
  brushedMetalRoughnessMap.wrapT = THREE.RepeatWrapping;
  brushedMetalRoughnessMap.repeat.set(3, 3);

  // Pebbled Leather Normal Map (VIP lounge sofas & vehicle seats)
  const lthCanvas = document.createElement('canvas');
  lthCanvas.width = 128;
  lthCanvas.height = 128;
  const lthCtx = lthCanvas.getContext('2d')!;
  lthCtx.fillStyle = 'rgb(128,128,255)';
  lthCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 650; i++) {
    const lx = rand() * 124;
    const ly = rand() * 124;
    const nx = 112 + Math.floor(rand() * 32);
    const ny = 112 + Math.floor(rand() * 32);
    lthCtx.fillStyle = `rgb(${nx},${ny},255)`;
    lthCtx.beginPath();
    lthCtx.arc(lx, ly, 2.2, 0, Math.PI * 2);
    lthCtx.fill();
  }
  const leatherNormalMap = register(new THREE.CanvasTexture(lthCanvas), false);
  leatherNormalMap.wrapS = THREE.RepeatWrapping;
  leatherNormalMap.wrapT = THREE.RepeatWrapping;
  leatherNormalMap.repeat.set(4, 4);

  // Polished Obsidian Nightclub Floor Albedo & Specular Roughness Maps
  const cfCanvas = document.createElement('canvas');
  cfCanvas.width = 256;
  cfCanvas.height = 256;
  const cfCtx = cfCanvas.getContext('2d')!;
  const cfrCanvas = document.createElement('canvas');
  cfrCanvas.width = 256;
  cfrCanvas.height = 256;
  const cfrCtx = cfrCanvas.getContext('2d')!;
  cfCtx.fillStyle = '#090e1c';
  cfCtx.fillRect(0, 0, 256, 256);
  cfrCtx.fillStyle = 'rgb(42,42,42)';
  cfrCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 64) {
    for (let x = 0; x < 256; x += 64) {
      const shade = 11 + (((x + y) / 64) % 2) * 5;
      cfCtx.fillStyle = `rgb(${shade},${shade + 5},${shade + 18})`;
      cfCtx.fillRect(x + 2, y + 2, 60, 60);
      cfCtx.strokeStyle = 'rgba(56,189,248,0.08)';
      cfCtx.lineWidth = 1;
      cfCtx.strokeRect(x + 2, y + 2, 60, 60);

      const rough = (((x + y) / 64) % 2 === 0) ? 32 : 54;
      cfrCtx.fillStyle = `rgb(${rough},${rough},${rough})`;
      cfrCtx.fillRect(x + 2, y + 2, 60, 60);
      cfrCtx.fillStyle = 'rgb(165,165,165)';
      cfrCtx.fillRect(x, y, 64, 2);
      cfrCtx.fillRect(x, y, 2, 64);
    }
  }
  for (let i = 0; i < 900; i++) {
    const sx = rand() * 256;
    const sy = rand() * 256;
    cfCtx.fillStyle = i % 2 === 0 ? 'rgba(148,163,184,0.06)' : 'rgba(56,189,248,0.05)';
    cfCtx.fillRect(sx, sy, 2, 2);
  }
  const clubFloorMap = register(new THREE.CanvasTexture(cfCanvas), true);
  clubFloorMap.wrapS = THREE.RepeatWrapping;
  clubFloorMap.wrapT = THREE.RepeatWrapping;
  clubFloorMap.repeat.set(9, 9);

  const clubFloorRoughnessMap = register(new THREE.CanvasTexture(cfrCanvas), false);
  clubFloorRoughnessMap.wrapS = THREE.RepeatWrapping;
  clubFloorRoughnessMap.wrapT = THREE.RepeatWrapping;
  clubFloorRoughnessMap.repeat.set(9, 9);

  // Soft Volumetric Spotlight Shaft Gradient Texture (top bright -> bottom feathered fade)
  const beamCanvas = document.createElement('canvas');
  beamCanvas.width = 64;
  beamCanvas.height = 256;
  const bmCtx = beamCanvas.getContext('2d')!;
  const beamGrad = bmCtx.createLinearGradient(0, 0, 0, 256);
  beamGrad.addColorStop(0, 'rgba(255,255,255,0.95)');
  beamGrad.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  beamGrad.addColorStop(0.7, 'rgba(255,255,255,0.16)');
  beamGrad.addColorStop(1, 'rgba(255,255,255,0)');
  bmCtx.fillStyle = beamGrad;
  bmCtx.fillRect(0, 0, 64, 256);
  const softGlowBeamMap = register(new THREE.CanvasTexture(beamCanvas), true);

  // Nightclub Animated Floor Spotlight Pool Texture
  const spCanvas = document.createElement('canvas');
  spCanvas.width = 128;
  spCanvas.height = 128;
  const spCtx = spCanvas.getContext('2d')!;
  const spGrad = spCtx.createRadialGradient(64, 64, 4, 64, 64, 60);
  spGrad.addColorStop(0, 'rgba(255,255,255,0.95)');
  spGrad.addColorStop(0.45, 'rgba(255,255,255,0.48)');
  spGrad.addColorStop(0.8, 'rgba(255,255,255,0.1)');
  spGrad.addColorStop(1, 'rgba(255,255,255,0)');
  spCtx.fillStyle = spGrad;
  spCtx.fillRect(0, 0, 128, 128);
  const spotPoolMap = register(new THREE.CanvasTexture(spCanvas), true);

  // Architectural Edge/Crevice Ambient Occlusion Map (for aoMap + uv2)
  const aoCanvas = document.createElement('canvas');
  aoCanvas.width = 128;
  aoCanvas.height = 128;
  const aoCtx = aoCanvas.getContext('2d')!;
  aoCtx.fillStyle = '#ffffff';
  aoCtx.fillRect(0, 0, 128, 128);
  const aoV = aoCtx.createLinearGradient(0, 0, 0, 128);
  aoV.addColorStop(0, 'rgba(130,130,130,1)');
  aoV.addColorStop(0.14, 'rgba(255,255,255,1)');
  aoV.addColorStop(0.86, 'rgba(255,255,255,1)');
  aoV.addColorStop(1, 'rgba(110,110,110,1)');
  aoCtx.fillStyle = aoV;
  aoCtx.fillRect(0, 0, 128, 128);
  const aoH = aoCtx.createLinearGradient(0, 0, 128, 0);
  aoH.addColorStop(0, 'rgba(155,155,155,0.55)');
  aoH.addColorStop(0.12, 'rgba(255,255,255,0)');
  aoH.addColorStop(0.88, 'rgba(255,255,255,0)');
  aoH.addColorStop(1, 'rgba(155,155,155,0.55)');
  aoCtx.fillStyle = aoH;
  aoCtx.fillRect(0, 0, 128, 128);
  const architecturalAoMap = register(new THREE.CanvasTexture(aoCanvas), false);

  // Commercial Airliner Fuselage PBR Skin, Panel-Seam Normal & Illuminated Cabin Window Maps
  // Cylinder UV space: U = azimuth around barrel (0 = +Z seam / 0.25 & 0.75 = port/starboard mid-sides / 0.5 = bottom or top depending on Lathe),
  // Note: for LatheGeometry rotated to +Z, U wraps [0..1] around circumference (0=top/+Y, 0.25=+X starboard, 0.5=bottom/-Y, 0.75=-X port), V goes tail(0) -> nose(1).
  const airSkinCanvas = document.createElement('canvas');
  airSkinCanvas.width = 1024;
  airSkinCanvas.height = 512;
  const asCtx = airSkinCanvas.getContext('2d')!;
  const airNormCanvas = document.createElement('canvas');
  airNormCanvas.width = 512;
  airNormCanvas.height = 256;
  const anCtx = airNormCanvas.getContext('2d')!;
  const airEmCanvas = document.createElement('canvas');
  airEmCanvas.width = 1024;
  airEmCanvas.height = 512;
  const aeCtx = airEmCanvas.getContext('2d')!;

  // Clean pearl-aluminum upper fuselage & deep Optimum navy lower belly
  asCtx.fillStyle = '#edf2f7';
  asCtx.fillRect(0, 0, 1024, 512);
  anCtx.fillStyle = 'rgb(128,128,255)';
  anCtx.fillRect(0, 0, 512, 256);
  aeCtx.fillStyle = '#000000';
  aeCtx.fillRect(0, 0, 1024, 512);

  // Navy lower belly across U in [0.32..0.68] (on LatheGeometry rotated around X by +PI/2: V=tail->nose along Y, U=0..1 around Y)
  asCtx.fillStyle = '#0f1f3d';
  asCtx.fillRect(328, 0, 368, 512);
  // Crisp cyan Optimum cheatline pinstripe separating upper white & navy belly
  asCtx.fillStyle = '#0ea5e9';
  asCtx.fillRect(310, 0, 18, 512);
  asCtx.fillRect(696, 0, 18, 512);
  asCtx.fillStyle = '#38bdf8';
  asCtx.fillRect(304, 0, 5, 512);
  asCtx.fillRect(715, 0, 5, 512);

  // Subtle fuselage skin aluminum sheet panels & circumferential seam lines
  asCtx.strokeStyle = 'rgba(100, 116, 139, 0.22)';
  asCtx.lineWidth = 1.5;
  anCtx.strokeStyle = 'rgb(128, 104, 255)';
  anCtx.lineWidth = 1.5;
  for (let py = 36; py < 490; py += 42) {
    asCtx.beginPath();
    asCtx.moveTo(0, py);
    asCtx.lineTo(1024, py);
    asCtx.stroke();

    anCtx.beginPath();
    anCtx.moveTo(0, py * 0.5);
    anCtx.lineTo(512, py * 0.5);
    anCtx.stroke();
  }
  for (let px = 0; px < 1024; px += 96) {
    asCtx.beginPath();
    asCtx.moveTo(px, 0);
    asCtx.lineTo(px, 512);
    asCtx.stroke();
    anCtx.strokeStyle = 'rgb(104, 128, 255)';
    anCtx.beginPath();
    anCtx.moveTo(px * 0.5, 0);
    anCtx.lineTo(px * 0.5, 256);
    anCtx.stroke();
  }

  // Dual cabin passenger window rows on port (U ~ 0.74 -> X ~ 758) & starboard (U ~ 0.26 -> X ~ 266)
  // V goes from 0 (tail) to 1 (nose); canvas Y=0 is V=1 (nose), Y=512 is V=0 (tail)
  const drawFuselageDoor = (cx: number, cy: number) => {
    asCtx.fillStyle = '#dce4ef';
    asCtx.strokeStyle = '#334155';
    asCtx.lineWidth = 2;
    drawRoundedRectPath(asCtx, cx - 14, cy - 16, 28, 32, 6);
    asCtx.fill();
    asCtx.stroke();
    asCtx.fillStyle = '#0f172a';
    drawRoundedRectPath(asCtx, cx - 4, cy - 8, 8, 11, 2);
    asCtx.fill();
  };
  [256, 768].forEach((winX) => {
    // Forward & aft passenger boarding doors
    drawFuselageDoor(winX, 124);
    drawFuselageDoor(winX, 378);
    // 18 crisp oval passenger cabin windows
    for (let wy = 152; wy <= 356; wy += 12) {
      if (Math.abs(wy - 256) < 10) continue; // emergency exit spacing
      asCtx.fillStyle = '#1e293b';
      drawRoundedRectPath(asCtx, winX - 7, wy - 4, 14, 8, 3);
      asCtx.fill();
      asCtx.fillStyle = '#38bdf8';
      drawRoundedRectPath(asCtx, winX - 5, wy - 2.5, 10, 5, 2);
      asCtx.fill();

      aeCtx.fillStyle = wy % 24 === 0 ? '#bae6fd' : '#fef3c7';
      drawRoundedRectPath(aeCtx, winX - 5, wy - 2.5, 10, 5, 2);
      aeCtx.fill();
    }
  });

  const airlinerSkinMap = register(new THREE.CanvasTexture(airSkinCanvas), true);
  const airlinerSkinNormalMap = register(new THREE.CanvasTexture(airNormCanvas), false);
  const airlinerSkinEmissiveMap = register(new THREE.CanvasTexture(airEmCanvas), true);

  // =========================================================================
  // PURE ORIGINAL PHOTO BILLBOARDS — ZERO EXTRA LABELS OR NAMEPLATES
  // =========================================================================
  const billboardTextures = new Map<string, THREE.Texture>();
  const verticalAdTextures = new Map<string, THREE.Texture>();
  const streetAdTextures = new Map<string, THREE.Texture>();
  const shopAdTextures = new Map<string, THREE.Texture>();
  const billboardAspects = new Map<string, number>();

  const purePhotoCache = new Map<AssetKey, THREE.Texture>();

  const registerPurePhoto = (
    targetMap: Map<string, THREE.Texture>,
    key: string,
    photo: AssetKey
  ) => {
    const aspect = ASSET_ASPECTS[photo] ?? 1;
    billboardAspects.set(key, aspect);

    const existing = purePhotoCache.get(photo);
    if (existing) {
      targetMap.set(key, existing);
      return;
    }

    const initH = 768;
    const initW = Math.max(256, Math.round(initH * aspect));
    const c = document.createElement('canvas');
    c.width = initW;
    c.height = initH;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = photo === 'logo' ? '#1c222d' : '#0b101b';
    ctx.fillRect(0, 0, c.width, c.height);

    const tex = register(new THREE.CanvasTexture(c), true);
    purePhotoCache.set(photo, tex);
    targetMap.set(key, tex);

    subscribeDraw([photo], () => {
      const img = loadedImages.get(photo);
      if (img && img.complete && img.naturalWidth > 0 && img.naturalHeight > 0) {
        const maxDim = 1024;
        const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
        c.width = Math.max(64, Math.round(img.naturalWidth * scale));
        c.height = Math.max(64, Math.round(img.naturalHeight * scale));
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.clearRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        tex.needsUpdate = true;
      }
    });
  };

  // Building wall billboards
  registerPurePhoto(billboardTextures, 'optimum_hq', 'kentLin');
  registerPurePhoto(billboardTextures, 'optimum_hq_2', 'mascot');
  registerPurePhoto(billboardTextures, 'rlnc', 'shariaronchain');
  registerPurePhoto(billboardTextures, 'rlnc_2', 'theBlackBoy');
  registerPurePhoto(billboardTextures, 'mump2p', 'cryptosundayz');
  registerPurePhoto(billboardTextures, 'mump2p_2', 'tgogayi');
  registerPurePhoto(billboardTextures, 'deram', 'murielMedard');
  registerPurePhoto(billboardTextures, 'deram_2', 'kentLin');
  registerPurePhoto(billboardTextures, 'derom', 'flash');
  registerPurePhoto(billboardTextures, 'derom_2', 'shariaronchain');
  registerPurePhoto(billboardTextures, 'memory_layer', 'aqccapital');
  registerPurePhoto(billboardTextures, 'memory_layer_2', 'navySuitPortrait');

  // Rooftop & gantry billboards
  registerPurePhoto(billboardTextures, 'wide_optimum_hq', 'kentLin');
  registerPurePhoto(billboardTextures, 'wide_optimum_hq_2', 'mascot');
  registerPurePhoto(billboardTextures, 'wide_rlnc', 'shariaronchain');
  registerPurePhoto(billboardTextures, 'wide_mump2p', 'cryptosundayz');
  registerPurePhoto(billboardTextures, 'wide_mump2p_2', 'tgogayi');
  registerPurePhoto(billboardTextures, 'wide_deram', 'murielMedard');
  registerPurePhoto(billboardTextures, 'wide_deram_2', 'kentLin');
  registerPurePhoto(billboardTextures, 'wide_derom', 'flash');
  registerPurePhoto(billboardTextures, 'wide_memory_layer', 'aqccapital');
  registerPurePhoto(billboardTextures, 'wide_memory_layer_2', 'navySuitPortrait');

  // Vertical skyscraper wall billboards
  registerPurePhoto(verticalAdTextures, 'vert_optimum', 'mascot');
  registerPurePhoto(verticalAdTextures, 'vert_rlnc', 'theBlackBoy');
  registerPurePhoto(verticalAdTextures, 'vert_mump2p', 'cryptosundayz');
  registerPurePhoto(verticalAdTextures, 'vert_deram', 'murielMedard');
  registerPurePhoto(verticalAdTextures, 'vert_derom', 'flash');
  registerPurePhoto(verticalAdTextures, 'vert_memory_layer', 'aqccapital');

  // Lower podium billboards
  registerPurePhoto(shopAdTextures, 'shop_optimum', 'mascot');
  registerPurePhoto(shopAdTextures, 'shop_rlnc', 'theBlackBoy');
  registerPurePhoto(shopAdTextures, 'shop_mump2p', 'tgogayi');
  registerPurePhoto(shopAdTextures, 'shop_deram', 'kentLin');
  registerPurePhoto(shopAdTextures, 'shop_derom', 'flash');
  registerPurePhoto(shopAdTextures, 'shop_memory_layer', 'pixelPortrait');

  // Official OPTIMUM Logo Citywide Advertising Network (exact uncropped 794x993 asset)
  registerPurePhoto(billboardTextures, 'optimum_logo_led', 'logo');
  registerPurePhoto(streetAdTextures, 'optimum_kiosk', 'logo');
  registerPurePhoto(shopAdTextures, 'shop_optimum_logo', 'logo');

  // Optimum Academy & Campus Blank-Wall Reference Banners (exact original images preserved)
  registerPurePhoto(billboardTextures, 'academy_muriel', 'murielMedard');
  registerPurePhoto(billboardTextures, 'academy_navy_man', 'navySuitPortrait');
  registerPurePhoto(billboardTextures, 'academy_anime', 'theBlackBoy');
  registerPurePhoto(billboardTextures, 'academy_logo', 'logo');
  registerPurePhoto(billboardTextures, 'academy_kent', 'kentLin');
  registerPurePhoto(billboardTextures, 'academy_flash', 'flash');
  registerPurePhoto(billboardTextures, 'academy_sriram', 'sriramViswanath');
  registerPurePhoto(billboardTextures, 'academy_kishori', 'kishoriKonwar');
  registerPurePhoto(billboardTextures, 'nancy_lynch', 'nancyLynch');

  // =========================================================================
  // SIX DEDICATED FUTURISTIC TECHNOLOGY NAME BILLBOARDS (NO PHOTOGRAPHS)
  // =========================================================================
  const techNameTextures = new Map<TechBillboardKey, THREE.Texture>();
  const techRedrawCallbacks: Array<() => void> = [];

  const registerTechBillboard = (
    key: TechBillboardKey,
    drawDesign: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
  ) => {
    const w = 1280;
    const h = 448;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    const tex = register(new THREE.CanvasTexture(canvas), true);
    techNameTextures.set(key, tex);

    const render = () => {
      ctx.clearRect(0, 0, w, h);
      drawDesign(ctx, w, h);
      tex.needsUpdate = true;
    };
    render();
    techRedrawCallbacks.push(render);
  };

  const drawTechCornerBrackets = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    color: string,
    pad = 22,
    len = 34
  ) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 5;
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    const corners: Array<[number, number, number, number]> = [
      [pad, pad, 1, 1],
      [w - pad, pad, -1, 1],
      [pad, h - pad, 1, -1],
      [w - pad, h - pad, -1, -1],
    ];
    corners.forEach(([cx, cy, sx, sy]) => {
      ctx.beginPath();
      ctx.moveTo(cx + sx * len, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + sy * len);
      ctx.stroke();
    });
    ctx.restore();
  };

  // 1. OPTIMUM — Deep Cobalt Horizon + Neon Frame Grid + Giant Bold Wordmark
  registerTechBillboard('optimum', (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#040b1c');
    bg.addColorStop(0.5, '#071c3d');
    bg.addColorStop(1, '#0d1130');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Architectural perspective grid lines
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.lineWidth = 1.5;
    for (let gx = 0; gx <= w; gx += 64) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
    }
    for (let gy = 0; gy <= h; gy += 56) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }
    ctx.restore();

    const halo = ctx.createRadialGradient(w * 0.5, h * 0.5, 30, w * 0.5, h * 0.5, 520);
    halo.addColorStop(0, 'rgba(56, 189, 248, 0.36)');
    halo.addColorStop(0.55, 'rgba(168, 85, 247, 0.15)');
    halo.addColorStop(1, 'rgba(4, 11, 28, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, h);

    // Top & bottom neon horizon rails
    const topGrad = ctx.createLinearGradient(110, 0, w - 110, 0);
    topGrad.addColorStop(0, '#38bdf8');
    topGrad.addColorStop(0.5, '#e0f2fe');
    topGrad.addColorStop(1, '#a855f7');
    ctx.fillStyle = topGrad;
    ctx.fillRect(110, 62, w - 220, 6);
    ctx.fillRect(110, h - 68, w - 220, 6);

    ctx.save();
    ctx.font = '700 214px "Chakra Petch", "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 38;
    const textGrad = ctx.createLinearGradient(0, 95, 0, 355);
    textGrad.addColorStop(0, '#ffffff');
    textGrad.addColorStop(0.68, '#e0f2fe');
    textGrad.addColorStop(1, '#38bdf8');
    ctx.fillStyle = textGrad;
    ctx.fillText('OPTIMUM', w * 0.5, h * 0.515, 1120);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 2.5;
    ctx.strokeText('OPTIMUM', w * 0.5, h * 0.515, 1120);
    ctx.restore();

    drawTechCornerBrackets(ctx, w, h, '#38bdf8');
  });

  // 2. RLNC — Midnight Cyan Parity Lattice + Ultra-Bold Center Wordmark
  registerTechBillboard('rlnc', (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#04121d');
    bg.addColorStop(0.55, '#08253a');
    bg.addColorStop(1, '#120d31');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Triangular coding lattice lines on left & right wings
    ctx.save();
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.32)';
    ctx.lineWidth = 2.4;
    const leftPts: Array<[number, number]> = [
      [60, 82],
      [195, 62],
      [252, 220],
      [108, 248],
      [74, 370],
      [226, 384],
    ];
    const rightPts: Array<[number, number]> = [
      [w - 64, 82],
      [w - 200, 66],
      [w - 252, 224],
      [w - 110, 252],
      [w - 76, 370],
      [w - 228, 384],
    ];
    [leftPts, rightPts].forEach((pts) => {
      for (let i = 0; i < pts.length; i++) {
        for (let j = i + 1; j < pts.length; j++) {
          ctx.beginPath();
          ctx.moveTo(pts[i][0], pts[i][1]);
          ctx.lineTo(pts[j][0], pts[j][1]);
          ctx.stroke();
        }
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath();
        ctx.arc(pts[i][0], pts[i][1], 6.5, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    ctx.restore();

    const band = ctx.createRadialGradient(w * 0.5, h * 0.5, 40, w * 0.5, h * 0.5, 480);
    band.addColorStop(0, 'rgba(34, 211, 238, 0.3)');
    band.addColorStop(1, 'rgba(4, 18, 29, 0)');
    ctx.fillStyle = band;
    ctx.fillRect(0, 0, w, h);

    // Top & bottom geometric coding rails
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(w * 0.5 - 310, 58, 620, 6);
    ctx.fillRect(w * 0.5 - 310, h - 64, 295, 6);
    ctx.fillStyle = '#8b5cf6';
    ctx.fillRect(w * 0.5 + 15, h - 64, 295, 6);

    ctx.save();
    ctx.font = '700 256px "Chakra Petch", "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 40;
    ctx.fillStyle = '#ffffff';
    ctx.fillText('RLNC', w * 0.5, h * 0.52, 820);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 3.5;
    ctx.strokeText('RLNC', w * 0.5, h * 0.52, 820);
    ctx.restore();

    drawTechCornerBrackets(ctx, w, h, '#22d3ee');
  });

  // 3. mump2p — High-Speed Amber-Gold & Cyan Expressway Chevrons + Giant Kinetic Wordmark
  registerTechBillboard('mump2p', (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#140b03');
    bg.addColorStop(0.5, '#211406');
    bg.addColorStop(1, '#081a2b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    for (let i = -2; i < 16; i++) {
      const sx = i * 96;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(245, 158, 11, 0.09)' : 'rgba(34, 211, 238, 0.06)';
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx + 44, 0);
      ctx.lineTo(sx - 120, h);
      ctx.lineTo(sx - 164, h);
      ctx.closePath();
      ctx.fill();
    }

    const drawChevron = (x: number, y: number, col: string) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.shadowColor = col;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.moveTo(x - 24, y - 44);
      ctx.lineTo(x + 16, y);
      ctx.lineTo(x - 24, y + 44);
      ctx.stroke();
    };
    drawChevron(92, h * 0.5, '#f59e0b');
    drawChevron(142, h * 0.5, '#fbbf24');
    drawChevron(w - 144, h * 0.5, '#22d3ee');
    drawChevron(w - 94, h * 0.5, '#f59e0b');
    ctx.restore();

    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(195, 58, w - 390, 6);
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(195, h - 64, w - 390, 6);

    ctx.save();
    ctx.font = '700 220px "Chakra Petch", "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = 36;
    const grad = ctx.createLinearGradient(0, 96, 0, 354);
    grad.addColorStop(0, '#fffbeb');
    grad.addColorStop(0.65, '#fcd34d');
    grad.addColorStop(1, '#f59e0b');
    ctx.fillStyle = grad;
    ctx.fillText('mump2p', w * 0.5, h * 0.515, 880);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.strokeText('mump2p', w * 0.5, h * 0.515, 880);
    ctx.restore();

    drawTechCornerBrackets(ctx, w, h, '#f59e0b');
  });

  // 4. DeRAM — Emerald Silicon Memory Columns + Massive Mint Wordmark
  registerTechBillboard('deram', (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#031510');
    bg.addColorStop(0.5, '#062920');
    bg.addColorStop(1, '#041c26');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const drawBars = (startX: number, dir: number) => {
      const heights = [270, 200, 300, 160, 240];
      heights.forEach((bh, idx) => {
        const bx = startX + idx * 24 * dir;
        ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
        ctx.fillRect(bx, 68, 14, 312);
        const barGrad = ctx.createLinearGradient(0, 380 - bh, 0, 380);
        barGrad.addColorStop(0, '#34d399');
        barGrad.addColorStop(1, '#059669');
        ctx.fillStyle = barGrad;
        ctx.fillRect(bx, 380 - bh, 14, bh);
      });
    };
    drawBars(60, 1);
    drawBars(w - 74, -1);

    const glow = ctx.createRadialGradient(w * 0.5, h * 0.5, 28, w * 0.5, h * 0.5, 460);
    glow.addColorStop(0, 'rgba(16, 185, 129, 0.36)');
    glow.addColorStop(1, 'rgba(3, 21, 16, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#10b981';
    ctx.fillRect(230, 58, w - 460, 6);
    ctx.fillRect(230, h - 64, w - 460, 6);

    ctx.save();
    ctx.font = '700 236px "Chakra Petch", "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#10b981';
    ctx.shadowBlur = 36;
    const grad = ctx.createLinearGradient(0, 95, 0, 355);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.7, '#d1fae5');
    grad.addColorStop(1, '#10b981');
    ctx.fillStyle = grad;
    ctx.fillText('DeRAM', w * 0.5, h * 0.515, 860);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(110, 231, 183, 0.78)';
    ctx.lineWidth = 3;
    ctx.strokeText('DeRAM', w * 0.5, h * 0.515, 860);
    ctx.restore();

    drawTechCornerBrackets(ctx, w, h, '#10b981');
  });

  // 5. DeROM — Ultraviolet Cryptographic Vault Seals + Giant Lavender Typography
  registerTechBillboard('derom', (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#110722');
    bg.addColorStop(0.5, '#1f0e3d');
    bg.addColorStop(1, '#0b1533');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const drawSeal = (cx: number, cy: number) => {
      ctx.save();
      [114, 84, 52].forEach((r, idx) => {
        ctx.strokeStyle = idx === 1 ? 'rgba(56, 189, 248, 0.48)' : 'rgba(168, 85, 247, 0.52)';
        ctx.lineWidth = idx === 0 ? 4.5 : 2.5;
        ctx.setLineDash(idx === 1 ? [14, 10] : []);
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      });
      ctx.restore();
    };
    drawSeal(134, h * 0.5);
    drawSeal(w - 134, h * 0.5);

    const glow = ctx.createRadialGradient(w * 0.5, h * 0.5, 30, w * 0.5, h * 0.5, 450);
    glow.addColorStop(0, 'rgba(168, 85, 247, 0.38)');
    glow.addColorStop(1, 'rgba(16, 7, 32, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    const bar = ctx.createLinearGradient(255, 0, w - 255, 0);
    bar.addColorStop(0, '#a855f7');
    bar.addColorStop(0.5, '#38bdf8');
    bar.addColorStop(1, '#a855f7');
    ctx.fillStyle = bar;
    ctx.fillRect(255, 58, w - 510, 6);
    ctx.fillRect(255, h - 64, w - 510, 7);

    ctx.save();
    ctx.font = '700 236px "Chakra Petch", "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#a855f7';
    ctx.shadowBlur = 38;
    const grad = ctx.createLinearGradient(0, 95, 0, 355);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.68, '#f3e8ff');
    grad.addColorStop(1, '#c084fc');
    ctx.fillStyle = grad;
    ctx.fillText('DeROM', w * 0.5, h * 0.515, 830);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(216, 180, 254, 0.8)';
    ctx.lineWidth = 3;
    ctx.strokeText('DeROM', w * 0.5, h * 0.515, 830);
    ctx.restore();

    drawTechCornerBrackets(ctx, w, h, '#a855f7');
  });

  // 6. Memory Layer — Neon Lime & Cyan Distributed Bus Rails + Giant Display Title
  registerTechBillboard('memory_layer', (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#07140d');
    bg.addColorStop(0.5, '#0e2417');
    bg.addColorStop(1, '#071926');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    [54, h - 54].forEach((ry) => {
      ctx.strokeStyle = '#84cc16';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(80, ry);
      ctx.lineTo(w - 80, ry);
      ctx.stroke();

      for (let nx = 140; nx <= w - 140; nx += 140) {
        ctx.fillStyle = '#07130d';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(nx, ry, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    });
    ctx.restore();

    const glow = ctx.createRadialGradient(w * 0.5, h * 0.5, 30, w * 0.5, h * 0.5, 510);
    glow.addColorStop(0, 'rgba(132, 204, 22, 0.34)');
    glow.addColorStop(0.7, 'rgba(34, 211, 238, 0.14)');
    glow.addColorStop(1, 'rgba(7, 19, 13, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.font = '700 176px "Chakra Petch", "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#84cc16';
    ctx.shadowBlur = 36;
    const grad = ctx.createLinearGradient(0, 105, 0, 345);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.7, '#ecfccb');
    grad.addColorStop(1, '#84cc16');
    ctx.fillStyle = grad;
    ctx.fillText('Memory Layer', w * 0.5, h * 0.515, 1140);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(190, 242, 100, 0.78)';
    ctx.lineWidth = 2.8;
    ctx.strokeText('Memory Layer', w * 0.5, h * 0.515, 1140);
    ctx.restore();

    drawTechCornerBrackets(ctx, w, h, '#84cc16');
  });

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    document.fonts.ready.then(() => {
      techRedrawCallbacks.forEach((fn) => fn());
    });
  }

  return {
    optimumLogoMap,
    visorFaceMap,
    asphaltMap,
    asphaltNormalMap,
    asphaltRoughnessMap,
    sidewalkMap,
    sidewalkNormalMap,
    grassMap,
    buildingWindowMap,
    buildingEmissiveMap,
    buildingNormalMap,
    buildingRoughnessMap,
    shopfrontMap,
    contactShadowMap,
    adSheenMap,
    puddleAlphaMap,
    snowFlakeMap,
    carbonWeaveMap,
    tireTreadMap,
    barkMap,
    lightPoolMap,
    fabricWeaveMap,
    fabricNormalMap,
    brushedMetalNormalMap,
    brushedMetalRoughnessMap,
    leatherNormalMap,
    clubFloorMap,
    clubFloorRoughnessMap,
    softGlowBeamMap,
    spotPoolMap,
    architecturalAoMap,
    airlinerSkinMap,
    airlinerSkinNormalMap,
    airlinerSkinEmissiveMap,
    billboardTextures,
    verticalAdTextures,
    streetAdTextures,
    shopAdTextures,
    techNameTextures,
    billboardAspects,
    registerTexture: register,
    setMaxAnisotropy: (cap: number, allowReupload = false) => {
      const clamped = Math.max(1, Math.min(cap, maxAnisotropy));
      let anyChanged = false;
      for (let i = 0; i < createdTextures.length; i++) {
        const tex = createdTextures[i];
        if (tex.anisotropy !== clamped) {
          tex.anisotropy = clamped;
          if (allowReupload) {
            tex.needsUpdate = true;
          }
          anyChanged = true;
        }
      }
      void anyChanged;
    },
    dispose: () => {
      createdTextures.forEach((t) => t.dispose());
    },
  };
}
