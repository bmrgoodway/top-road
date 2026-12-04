import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rnd } from './util.js';

function paint(geo, hex) {
  const c = new THREE.Color(hex);
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(arr, 3));
  return geo;
}

/** 병사 한 명을 상자·구슬로 만든 낮은 폴리 모델 (정점 색으로 칠함) */
export function soldierGeometry(primary, dark, skin = '#f0c69b') {
  const parts = [];
  const add = (geo, hex, x, y, z) => {
    geo.translate(x, y, z);
    parts.push(paint(geo, hex));
  };
  add(new THREE.BoxGeometry(0.17, 0.44, 0.2), dark, -0.14, 0.22, 0);
  add(new THREE.BoxGeometry(0.17, 0.44, 0.2), dark, 0.14, 0.22, 0);
  add(new THREE.BoxGeometry(0.58, 0.5, 0.34), primary, 0, 0.68, 0);
  add(new THREE.BoxGeometry(0.16, 0.4, 0.18), primary, -0.33, 0.68, 0);
  add(new THREE.BoxGeometry(0.16, 0.4, 0.18), primary, 0.33, 0.68, 0);
  add(new THREE.SphereGeometry(0.2, 8, 6), skin, 0, 1.02, 0);
  add(new THREE.SphereGeometry(0.215, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.56), primary, 0, 1.06, 0);
  add(new THREE.BoxGeometry(0.3, 0.3, 0.14), dark, 0, 0.72, 0.22); // 배낭
  const geo = mergeGeometries(parts, false);
  geo.computeBoundingSphere();
  return geo;
}

export class Crowd {
  constructor(scene, road, { primary, dark, cap = 600 }) {
    this.road = road;
    this.cap = cap;
    const geo = soldierGeometry(primary, dark);
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.mesh = new THREE.InstancedMesh(geo, mat, cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3);
    scene.add(this.mesh);

    this.dummy = new THREE.Object3D();
    this.color = new THREE.Color();
    this.jx = new Float32Array(cap);
    this.jz = new Float32Array(cap);
    this.ph = new Float32Array(cap);
    this.jit = new Float32Array(cap);
    for (let i = 0; i < cap; i++) {
      this.jx[i] = rnd(-0.16, 0.16);
      this.jz[i] = rnd(-0.2, 0.2);
      this.ph[i] = rnd(0, 6.28);
      this.jit[i] = rnd(0.88, 1.08);
    }
    this.maxCols = Math.max(6, Math.floor((road.width - 1.4) / 0.62));
    this.lastScale = 1;
  }

  /** count: 실제 병사 수, front: 맨 앞 줄의 길 위치, lane: -1~1 좌우, dir: +1 앞으로 / -1 뒤로 */
  update({ count, front, lane, dir, time = 0 }) {
    const road = this.road;
    const n = Math.max(0, Math.floor(count));
    const R = Math.min(this.cap, n);
    this.mesh.count = R;
    if (R === 0) return;
    const merge = Math.max(1, Math.ceil(n / this.cap));
    const scale = (merge > 1 ? 1 + Math.min(1.15, Math.log2(merge) * 0.5) : 1);
    this.lastScale = scale;
    const cols = Math.max(5, Math.min(this.maxCols, Math.round(Math.sqrt(R * 1.9))));
    const center = lane * (road.half - 1.9);
    const dummy = this.dummy;
    const tint = merge > 1 ? 1 + Math.min(0.5, Math.log2(merge) * 0.18) : 1;

    for (let i = 0; i < R; i++) {
      const row = Math.floor(i / cols);
      const col = i % cols;
      const jitter = this.jit[i] * scale;
      const along = front + (dir > 0 ? -row * 0.78 : row * 0.78);
      const lat = center + (col - (cols - 1) / 2) * 0.62 + this.jx[i];
      const fr = road.frame(Math.max(0, along));
      dummy.position.copy(fr.pos).addScaledVector(fr.right, lat);
      dummy.position.y = Math.sin(time * 11 + this.ph[i]) * 0.045 * jitter + 0.02;
      dummy.rotation.set(0, Math.atan2(fr.tan.x, fr.tan.z) + (dir > 0 ? 0 : Math.PI), 0);
      dummy.scale.setScalar(jitter);
      dummy.updateMatrix();
      this.mesh.setMatrixAt(i, dummy.matrix);
      if (i < this.cap) {
        this.color.setRGB(tint, tint, tint);
        this.mesh.setColorAt(i, this.color);
      }
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  dispose(scene) {
    scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/** 충돌·폭발 티끌 (인스턴스 1번 그리기) */
export class Pops {
  constructor(scene, cap = 260) {
    const geo = new THREE.OctahedronGeometry(0.28, 0);
    const mat = new THREE.MeshBasicMaterial({ vertexColors: false, transparent: true, opacity: 0.95 });
    this.mesh = new THREE.InstancedMesh(geo, mat, cap);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    scene.add(this.mesh);
    this.cap = cap;
    this.items = [];
    this.dummy = new THREE.Object3D();
    this.color = new THREE.Color();
  }

  burst(pos, color = '#ffd166', n = 6, power = 6) {
    for (let i = 0; i < n; i++) {
      if (this.items.length >= this.cap) this.items.shift();
      this.items.push({
        p: pos.clone(),
        v: new THREE.Vector3(rnd(-1, 1), rnd(0.6, 1.8), rnd(-1, 1)).normalize().multiplyScalar(rnd(power * 0.4, power)),
        life: rnd(0.35, 0.7), max: 0.7, c: new THREE.Color(color), size: rnd(0.6, 1.4),
      });
    }
  }

  update(dt) {
    const items = this.items;
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      it.life -= dt;
      if (it.life <= 0) { items.splice(i, 1); continue; }
      it.v.y -= 14 * dt;
      it.p.addScaledVector(it.v, dt);
      if (it.p.y < 0.1) { it.p.y = 0.1; it.v.y *= -0.3; it.v.multiplyScalar(0.6); }
    }
    this.mesh.count = items.length;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const k = it.life / it.max;
      this.dummy.position.copy(it.p);
      this.dummy.rotation.set(it.life * 6, it.life * 9, 0);
      this.dummy.scale.setScalar(it.size * (0.4 + k * 0.9));
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.color.copy(it.c).multiplyScalar(0.6 + k * 0.6);
      this.mesh.setColorAt(i, this.color);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
  }

  clear() { this.items.length = 0; this.mesh.count = 0; }
}

/** "+8", "×3" 같은 글자가 떠오르는 효과 */
export class FloatTexts {
  constructor(scene, cap = 12) {
    this.scene = scene;
    this.pool = [];
    this.active = [];
    for (let i = 0; i < cap; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false }));
      sp.visible = false;
      sp.renderOrder = 20;
      scene.add(sp);
      this.pool.push(sp);
    }
    this.cache = new Map();
  }

  tex(text, color) {
    const key = text + color;
    if (this.cache.has(key)) return this.cache.get(key);
    const c = document.createElement('canvas');
    c.width = 256; c.height = 128;
    const g = c.getContext('2d');
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '900 84px "Pretendard Variable", Pretendard, system-ui, sans-serif';
    g.lineWidth = 16; g.strokeStyle = 'rgba(24,14,6,.85)';
    g.strokeText(text, 128, 68);
    g.fillStyle = color; g.fillText(text, 128, 68);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    this.cache.set(key, t);
    return t;
  }

  show(text, pos, color = '#ffe066', size = 4) {
    const sp = this.pool.find((p) => !p.visible) || this.pool[0];
    sp.material.map = this.tex(text, color);
    sp.material.opacity = 1;
    sp.position.copy(pos);
    sp.scale.set(size, size / 2, 1);
    sp.visible = true;
    sp.userData.life = 1.1;
    sp.userData.vy = 3.2;
    this.active.push(sp);
  }

  update(dt) {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const sp = this.active[i];
      sp.userData.life -= dt;
      sp.position.y += sp.userData.vy * dt;
      sp.userData.vy *= 0.94;
      sp.material.opacity = Math.min(1, sp.userData.life / 0.5);
      if (sp.userData.life <= 0) { sp.visible = false; this.active.splice(i, 1); }
    }
  }

  clear() {
    for (const sp of this.pool) sp.visible = false;
    this.active.length = 0;
  }
}
