import * as THREE from 'three';
import { textTexture, makeBarTexture, rnd } from './util.js';

const BLUE = '#2f6bff';
const BLUE_D = '#123a9e';
const GOLD = '#e8b23c';

/** 파란 대포: 화면 아래에서 길을 따라 달리는 플레이어 */
export function makeCannon() {
  const g = new THREE.Group();
  const blue = new THREE.MeshLambertMaterial({ color: BLUE });
  const blueD = new THREE.MeshLambertMaterial({ color: BLUE_D });
  const gold = new THREE.MeshLambertMaterial({ color: GOLD });
  const dark = new THREE.MeshLambertMaterial({ color: '#2a2118' });

  // 차체
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.9, 16), blue);
  body.position.y = 0.95;
  g.add(body);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.13, 8, 18), blueD);
  rim.rotation.x = Math.PI / 2; rim.position.y = 1.42;
  g.add(rim);
  // 포신
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 1.9, 14), blue);
  barrel.rotation.x = -Math.PI / 2 - 0.18;
  barrel.position.set(0, 1.35, -0.9);
  g.add(barrel);
  const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.28, 14), blueD);
  muzzle.rotation.x = Math.PI / 2; muzzle.position.set(0, 1.52, -1.85);
  g.add(muzzle);
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.3, 12), dark);
  hole.position.set(0, 1.5, -1.99); hole.rotation.y = Math.PI;
  g.add(hole);
  const flash = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 8, 6),
    new THREE.MeshBasicMaterial({ color: '#ffe28a', transparent: true, opacity: 0 }),
  );
  flash.position.set(0, 1.52, -2.1);
  g.add(flash);

  // 바퀴
  const wheels = [];
  const wheelGeo = new THREE.CylinderGeometry(0.52, 0.52, 0.36, 14);
  const hubGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.44, 8);
  for (const [x, z] of [[-1.0, -0.55], [1.0, -0.55], [-1.0, 0.62], [1.0, 0.62]]) {
    const wheel = new THREE.Group();
    const w = new THREE.Mesh(wheelGeo, gold);
    w.rotation.z = Math.PI / 2;
    wheel.add(w);
    const hub = new THREE.Mesh(hubGeo, dark);
    hub.rotation.z = Math.PI / 2;
    wheel.add(hub);
    wheel.position.set(x, 0.55, z);
    g.add(wheel);
    wheels.push(wheel);
  }
  // 작은 깃발
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.4, 6), blueD);
  pole.position.set(0.62, 2.0, 0.55);
  g.add(pole);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.5), new THREE.MeshLambertMaterial({ color: '#4b8bff', side: THREE.DoubleSide }));
  flag.position.set(1.02, 2.5, 0.55);
  g.add(flag);
  g.userData = { wheels, flash, muzzle };
  return g;
}

/** 게이트 한 짝 (왼쪽/오른쪽) */
export function makeGate(side, spec, width) {
  const g = new THREE.Group();
  const positive = spec.op !== '-' && spec.op !== '÷';
  const main = positive ? '#2f63ff' : '#c8323c';
  const dark = positive ? '#16327f' : '#6f1418';
  const label = spec.op === 'x' ? `×${spec.v}` : `${spec.op}${spec.v}`;
  const texture = textTexture(label, {
    bg: main, fg: '#ffffff', border: '#ffffff', w: 512, h: 256, size: 168,
    sub: positive ? '통과하면 늘어남' : '통과하면 줄어듦', subColor: positive ? '#cfe0ff' : '#ffd4d4',
    radius: 22, glow: true,
  });
  const banner = new THREE.Mesh(
    new THREE.PlaneGeometry(width * 0.92, width * 0.46),
    new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide, transparent: true }),
  );
  banner.position.y = 3.15;
  g.add(banner);
  const poleMat = new THREE.MeshLambertMaterial({ color: dark });
  for (const sx of [-1, 1]) {
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.22, 4.1, 0.22), poleMat);
    pole.position.set(sx * width * 0.47, 2.05, 0);
    g.add(pole);
  }
  const cloth = new THREE.Mesh(
    new THREE.PlaneGeometry(width * 0.92, 0.6),
    new THREE.MeshLambertMaterial({ color: main, side: THREE.DoubleSide }),
  );
  cloth.position.y = 1.1;
  g.add(cloth);
  g.userData = { banner, main, side, baseX: 0, label, positive };
  return g;
}

/** 통나무 바리케이드 */
export function makeBarricade(width, hp) {
  const g = new THREE.Group();
  const logMat = new THREE.MeshLambertMaterial({ color: '#9a6534' });
  const endMat = new THREE.MeshLambertMaterial({ color: '#c99a5f' });
  const rows = 3;
  const cols = Math.max(6, Math.round(width / 0.72));
  const logGeo = new THREE.CylinderGeometry(0.34, 0.34, 1, 10);
  logGeo.rotateZ(Math.PI / 2);
  const capGeo = new THREE.CircleGeometry(0.33, 10);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const log = new THREE.Mesh(logGeo, logMat);
      const x = (c - (cols - 1) / 2) * 0.72 + (r % 2 ? 0.16 : 0);
      log.position.set(x, 0.35 + r * 0.6, (r % 2 ? -0.08 : 0.08));
      log.scale.y = 0.72;
      g.add(log);
      if (c === 0 || c === cols - 1) {
        for (const sx of [-1, 1]) {
          const cap = new THREE.Mesh(capGeo, endMat);
          cap.rotation.y = sx * Math.PI / 2;
          cap.position.set(x + sx * 0.37, log.position.y, log.position.z);
          g.add(cap);
        }
      }
    }
  }
  // 묶은 밧줄
  const rope = new THREE.Mesh(new THREE.BoxGeometry(width * 0.98, 0.08, 0.1), new THREE.MeshLambertMaterial({ color: '#4a3320' }));
  rope.position.y = 1.35;
  g.add(rope);
  const bar = makeBarTexture('#ff5a4d');
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: bar.texture, transparent: true, depthTest: false }));
  sprite.scale.set(4.2, 0.6, 1);
  sprite.position.y = 2.15;
  sprite.renderOrder = 15;
  g.add(sprite);
  g.userData = { hp, maxHp: hp, bar, sprite };
  return g;
}

/** 적 기지 (성채) */
export function makeBase(width, hp) {
  const g = new THREE.Group();
  const stone = new THREE.MeshLambertMaterial({ color: '#6d5745' });
  const stone2 = new THREE.MeshLambertMaterial({ color: '#503f31' });
  const red = new THREE.MeshLambertMaterial({ color: '#a8232b' });
  const w = width * 1.05;
  const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 5.4, 2.2), stone);
  wall.position.y = 2.7;
  g.add(wall);
  for (let i = 0; i < 9; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w / 10, 1.0, 2.35), stone2);
    m.position.set(-w / 2 + (i + 0.5) * (w / 9), 5.7, 0);
    g.add(m);
  }
  for (const sx of [-1, 1]) {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.75, 8.4, 12), stone);
    tower.position.set(sx * (w / 2 - 0.4), 4.2, 0.2);
    g.add(tower);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.9, 2.0, 12), red);
    roof.position.set(sx * (w / 2 - 0.4), 9.4, 0.2);
    g.add(roof);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.9), new THREE.MeshLambertMaterial({ color: '#e63b3b', side: THREE.DoubleSide }));
    flag.position.set(sx * (w / 2 - 0.4) + 0.9, 10.6, 0.2);
    g.add(flag);
  }
  const door = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.6, 0.4), new THREE.MeshLambertMaterial({ color: '#2b1c10' }));
  door.position.set(0, 1.8, -1.15);
  g.add(door);
  const bar = makeBarTexture('#ff4d4d');
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: bar.texture, transparent: true, depthTest: false }));
  sprite.scale.set(9, 1.4, 1);
  sprite.position.y = 11.8;
  sprite.renderOrder = 15;
  g.add(sprite);
  g.userData = { hp, maxHp: hp, bar, sprite };
  return g;
}

/** 대포알 자국 / 예광탄 */
export class Bullets {
  constructor(scene, cap = 26) {
    const geo = new THREE.SphereGeometry(0.22, 8, 6);
    const mat = new THREE.MeshBasicMaterial({ color: '#9cc4ff' });
    this.mesh = new THREE.InstancedMesh(geo, mat, cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    scene.add(this.mesh);
    this.items = [];
    this.cap = cap;
    this.dummy = new THREE.Object3D();
  }

  fire(from, to, cb) {
    if (this.items.length >= this.cap) this.items.shift();
    this.items.push({ from: from.clone(), to: to.clone(), t: 0, dur: 0.18, cb });
  }

  update(dt) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.t += dt;
      if (it.t >= it.dur) {
        if (it.cb) it.cb();
        this.items.splice(i, 1);
      }
    }
    this.mesh.count = this.items.length;
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i];
      const k = Math.min(1, it.t / it.dur);
      this.dummy.position.lerpVectors(it.from, it.to, k);
      this.dummy.position.y += Math.sin(k * Math.PI) * 1.2;
      this.dummy.scale.setScalar(1 - k * 0.4);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  clear() { this.items.length = 0; this.mesh.count = 0; }
}
