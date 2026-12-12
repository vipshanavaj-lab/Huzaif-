import { GraphicsQuality } from '../types/game';

export interface DeviceRecommendation {
  recommended: GraphicsQuality;
  reason: string;
  isMobile: boolean;
  isSoftwareGl: boolean;
  tierScore: number;
}

let cachedRecommendation: DeviceRecommendation | null = null;

export function detectRecommendedGraphics(): DeviceRecommendation {
  if (cachedRecommendation) return cachedRecommendation;

  let isSoftwareGl = false;
  let gpuName = '';

  if (typeof document !== 'undefined') {
    try {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) {
        isSoftwareGl = true;
      } else {
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        gpuName = String(gl.getParameter(param) || '');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpuName);
      }
    } catch {
      isSoftwareGl = false;
    }
  }

  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  const ua = nav?.userAgent ?? '';
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  const cores = nav?.hardwareConcurrency ?? 4;
  const mem = (nav as (Navigator & { deviceMemory?: number }) | undefined)?.deviceMemory ?? 4;
  const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 3) : 1;

  // Detect flagship vs entry mobile GPUs
  const isLowMobileGpu = /Mali-G5[0-7]|Mali-G3|Mali-T|Adreno \(TM\) [345]|Adreno \(TM\) 61|PowerVR/i.test(
    gpuName
  );
  const isMidMobileGpu = /Mali-G6|Mali-G7[0-6]|Adreno \(TM\) 6[2-5]/i.test(gpuName);
  const isHighDesktopGpu = /RTX|GTX|Radeon RX|Apple M|Arc|Iris Xe/i.test(gpuName);

  let tierScore = 60;
  if (isSoftwareGl) tierScore = 10;
  else if (isMobile) {
    tierScore = 52;
    if (cores <= 4) tierScore -= 14;
    if (mem <= 3) tierScore -= 16;
    else if (mem <= 4) tierScore -= 8;
    if (isLowMobileGpu) tierScore -= 18;
    else if (isMidMobileGpu) tierScore -= 5;
    if (dpr >= 2.6 && mem <= 4) tierScore -= 6;
  } else {
    tierScore = 76;
    if (cores >= 8 && mem >= 8) tierScore += 12;
    if (isHighDesktopGpu) tierScore += 15;
    if (cores <= 2 || mem <= 2) tierScore -= 35;
  }

  let recommended: GraphicsQuality = 'high';
  let reason = 'High-detail profile for modern desktop GPUs';

  if (isSoftwareGl || tierScore < 38 || cores <= 2 || mem <= 2) {
    recommended = 'low';
    reason = isSoftwareGl
      ? 'Software WebGL detected — battery & frame-rate priority'
      : `Entry device (${cores} cores / ${mem}GB RAM) — smooth frame-rate priority`;
  } else if (isMobile) {
    recommended = 'medium';
    reason = 'Android balanced profile — crisp shadows & smooth 30-60 FPS';
  } else if (tierScore >= 90) {
    recommended = 'ultra';
    reason = 'High-performance GPU detected — full 2048px shadows & reflections';
  }

  cachedRecommendation = {
    recommended,
    reason,
    isMobile,
    isSoftwareGl,
    tierScore,
  };
  return cachedRecommendation;
}
