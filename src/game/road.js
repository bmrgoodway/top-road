import * as THREE from 'three';
import { rnd } from './util.js';

const UP = new THREE.Vector3(0, 1, 0);

function sandTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#e3c391'; g.fillRect(0, 0, 256, 512);
  // 모래 알갱이
  for (let i = 0; i < 5200; i++) {
    const x = Math.random() * 256, y = Math.random() * 512;
    const l = rnd(-16, 12);
    g.fillStyle = `rgba(${180 + l},${140 + l},${96 + l},${rnd(0.15, 0.5)})`;
    g.fillRect(x, y, rnd(1, 2.4), rnd(1, 2.4));
  }
  // 길 가장자리를 살짝 어둡게
  const edge = g.createLinearGradient(0, 0, 256, 0);
  edge.addColorStop(0, 'rgba(120,78,40,.42)');
  edge.addColorStop(0.12, 'rgba(120,78,40,0)');
  edge.addColorStop(0.88, 'rgba(120,78,40,0)');
  edge.addColorStop(1, 'rgba(120,78,40,.42)');
  g.fillStyle = edge; g.fillRect(0, 0, 256, 512);
  // 바퀴 자국
  g.strokeStyle = 'rgba(150,110,66,.35)'; g.lineWidth = 5;
  for (const x of [70, 100, 160, 190]) {
    g.beginPath();
    for (let y = 0; y <= 512; y += 8) g.lineTo(x + Math.sin(y * 0.02 + x) * 4, y);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

export class Road {
  constructor(stage) {
    this.stage = stage;
    this.width = stage.width ?? 13;
    this.half = this.width / 2;
    const pts = [];
    const segs = 26;
    const step = stage.length / segs;
    for (let i = 0; i <= segs; i++) {
      const z = 40 - i * step;
      const x = Math.sin(i * 0.62 + stage.phase) * stage.amp * 0.55
        + Math.sin(i * 0.27 + stage.phase * 1.7) * stage.amp * 0.75;
      pts.push(new THREE.Vector3(x, 0, z));
    }
    this.curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5);
    this.length = this.curve.getLength();
    this._p = new THREE.Vector3();
    this._t = new THREE.Vector3();
  }

  u(s) { return Math.min(1, Math.max(0, s / this.length)); }

  frame(s) {
    const u = this.u(s);
    const pos = this.curve.getPointAt(u, new THREE.Vector3());
    const tan = this.curve.getTangentAt(u, new THREE.Vector3()).normalize();
    const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
    return { pos, tan, right };
  }

  /** 길 위 좌표(s: 앞으로 간 거리, lat: 오른쪽 +) → 월드 위치 */
  point(s, lat = 0, y = 0) {
    const { pos, right } = this.frame(s);
    return pos.addScaledVector(right, lat).setY(y);
  }

  build(scene) {
    const group = new THREE.Group();
    const theme = this.stage.theme;
    const step = 2;
    const n = Math.floor(this.length / step);

    const buildRibbon = (outerWidth, yBump, color, tex = null) => {
      const pos = [], uv = [], idx = [];
      for (let i = 0; i <= n; i++) {
        const s = i * step;
        const fr = this.frame(s);
        const p1 = fr.pos.clone().addScaledVector(fr.right, -outerWidth / 2).setY(yBump);
        const p2 = fr.pos.clone().addScaledVector(fr.right, outerWidth / 2).setY(yBump);
        pos.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
        uv.push(0, s / 16, 1, s / 16);
        if (i < n) {
          const a = i * 2;
          idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const mat = tex
        ? new THREE.MeshLambertMaterial({ map: tex, color })
        : new THREE.MeshLambertMaterial({ color });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.receiveShadow = false;
      return mesh;
    };

    // 어깨(모래) → 길(모래 텍스처)
    group.add(buildRibbon(this.width + 5, -0.22, '#c99f6c'));
    const roadMesh = buildRibbon(this.width, 0, '#ffffff', sandTexture());
    group.add(roadMesh);

    // 협곡 벽: 길 양옆에서 바깥으로 기울며 솟는 벽 (중간 줄로 바위 결을 준다)
    for (const side of [-1, 1]) {
      const pos = [], col = [], idx = [];
      const cLow = new THREE.Color(theme.cliff2).multiplyScalar(0.72);
      const cMid = new THREE.Color(theme.cliff);
      const cHigh = new THREE.Color(theme.cliff).lerp(new THREE.Color('#c08a5a'), 0.45);
      const rows = 3;
      for (let i = 0; i <= n; i++) {
        const s = i * step;
        const fr = this.frame(s);
        const wob = Math.sin(s * 0.09 + side) * 2.2 + Math.sin(s * 0.031) * 3.4;
        const wob2 = Math.sin(s * 0.17 + 1.3) * 1.6 + Math.sin(s * 0.061 + 2.7) * 2.4;
        const pts = [
          [this.half + 2.2, -1.4, cLow],
          [this.half + 5.2 + wob2 * 0.45, 4.6 + wob * 0.7, cMid],
          [this.half + 9.5 + wob * 0.25, 12.5 + wob * 1.1, cHigh],
        ];
        for (const [lat, y, c] of pts) {
          const p = fr.pos.clone().addScaledVector(fr.right, side * lat).setY(y);
          pos.push(p.x, p.y, p.z);
          col.push(c.r, c.g, c.b);
        }
        if (i < n) {
          const a = i * rows;
          for (let r = 0; r < rows - 1; r++) {
            const b = a + r;
            if (side > 0) idx.push(b, b + rows, b + 1, b + 1, b + rows, b + rows + 1);
            else idx.push(b, b + 1, b + rows, b + 1, b + rows + 1, b + rows);
          }
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
      group.add(new THREE.Mesh(geo, mat));
    }

    // 바위: 양쪽 벽에 낮은 폴리 바위를 흩뿌려 협곡 질감
    const rockGeo = new THREE.IcosahedronGeometry(1, 0);
    const rockMat = new THREE.MeshLambertMaterial({ vertexColors: false });
    const count = 150;
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, count);
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    const palette = ['#7a4526', '#8d5733', '#5e3418', '#a1683d', '#6b3d20'];
    let k = 0;
    for (let i = 0; i < count; i++) {
      const s = rnd(0, this.length);
      const side = Math.random() < 0.5 ? -1 : 1;
      const lat = side * rnd(this.half + 2.4, this.half + 6.8);
      // 벽의 기울기를 따라 바위를 박아 넣어 떠 보이지 않게
      const t = (Math.abs(lat) - this.half - 2.2) / 7.3;
      const wallY = -1.4 + Math.max(0, Math.min(1, t)) * 13.9;
      const sc = rnd(0.7, 2.2);
      const y = wallY - sc * 0.4 + rnd(-0.9, 0.6);
      const p = this.point(s, lat, y);
      dummy.position.copy(p);
      dummy.rotation.set(rnd(0, 6.28), rnd(0, 6.28), rnd(0, 6.28));
      dummy.scale.set(sc * rnd(0.8, 1.4), sc * rnd(0.7, 1.3), sc * rnd(0.8, 1.4));
      dummy.updateMatrix();
      rocks.setMatrixAt(k, dummy.matrix);
      col.set(palette[i % palette.length]);
      rocks.setColorAt(k, col);
      k++;
    }
    rocks.count = k;
    rocks.instanceMatrix.needsUpdate = true;
    group.add(rocks);

    // 먼 곳 바닥(구멍 방지용)
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(1200, 1400),
      new THREE.MeshLambertMaterial({ color: '#6b4021' }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, -2.2, -this.length / 2);
    group.add(floor);

    scene.add(group);
    this.group = group;
    return group;
  }
}
