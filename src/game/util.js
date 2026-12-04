import * as THREE from 'three';

const texCache = new Map();

/** 캔버스에 글자를 그려 텍스처로 (게이트 배너·기지 간판 등) */
export function textTexture(text, {
  bg = '#2f63ff', fg = '#ffffff', w = 512, h = 256, border = null, font = 900,
  size = 150, sub = '', subColor = '#bcd2ff', radius = 26, glow = false,
} = {}) {
  const key = [text, bg, fg, w, h, border, font, size, sub, subColor, radius, glow].join('|');
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  if (radius > 0) {
    g.beginPath();
    const r = radius;
    g.moveTo(r, 0); g.lineTo(w - r, 0); g.quadraticCurveTo(w, 0, w, r);
    g.lineTo(w, h - r); g.quadraticCurveTo(w, h, w - r, h);
    g.lineTo(r, h); g.quadraticCurveTo(0, h, 0, h - r);
    g.lineTo(0, r); g.quadraticCurveTo(0, 0, r, 0); g.closePath();
    g.fillStyle = bg; g.fill();
    if (glow) { g.shadowColor = fg; g.shadowBlur = 30; }
    if (border) { g.lineWidth = 14; g.strokeStyle = border; g.stroke(); }
    g.shadowBlur = 0;
    g.fillStyle = fg;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `${font} ${sub ? size * 0.78 : size}px "Pretendard Variable", Pretendard, system-ui, sans-serif`;
    if (sub) {
      g.fillText(text, w / 2, h * 0.42);
      g.font = `800 ${Math.round(size * 0.32)}px "Pretendard Variable", Pretendard, system-ui, sans-serif`;
      g.fillStyle = subColor;
      g.fillText(sub, w / 2, h * 0.78);
    } else {
      g.fillText(text, w / 2, h / 2 + h * 0.02);
    }
  } else {
    g.clearRect(0, 0, w, h);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  texCache.set(key, tex);
  return tex;
}

/** 체력 바 텍스처를 실시간으로 다시 그리는 작은 도우미 */
export function makeBarTexture(color = '#ff4d4d', bg = 'rgba(20,12,6,.55)') {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 40;
  const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const draw = (ratio) => {
    g.clearRect(0, 0, 256, 40);
    g.fillStyle = bg;
    rrect(g, 0, 4, 256, 32, 16); g.fill();
    g.fillStyle = color;
    const w = Math.max(0, Math.min(1, ratio)) * 244;
    if (w > 2) { rrect(g, 6, 10, w, 20, 10); g.fill(); }
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 3;
    rrect(g, 2, 6, 252, 28, 14); g.stroke();
    tex.needsUpdate = true;
  };
  draw(1);
  return { texture: tex, draw };
}

function rrect(g, x, y, w, h, r) {
  const rr = Math.min(r, h / 2, w / 2);
  g.beginPath();
  g.moveTo(x + rr, y); g.lineTo(x + w - rr, y); g.quadraticCurveTo(x + w, y, x + w, y + rr);
  g.lineTo(x + w, y + h - rr); g.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  g.lineTo(x + rr, y + h); g.quadraticCurveTo(x, y + h, x, y + h - rr);
  g.lineTo(x, y + rr); g.quadraticCurveTo(x, y, x + rr, y); g.closePath();
}

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
export const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);

/** 숫자를 읽기 쉽게: 1234 -> 1.2천 */
export function fmt(n) {
  n = Math.floor(n);
  if (n < 10000) return n.toLocaleString('ko-KR');
  if (n < 100000000) return (n / 10000).toFixed(n < 100000 ? 1 : 0) + '만';
  return (n / 100000000).toFixed(1) + '억';
}
