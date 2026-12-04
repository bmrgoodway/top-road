import * as THREE from 'three';
import { Road } from './road.js';
import { Crowd, Pops, FloatTexts } from './crowd.js';
import { makeCannon, makeGate, makeBarricade, makeBase, Bullets } from './entities.js';
import { stageFor } from './stages.js';
import { clamp, damp, fmt, rnd } from './util.js';
import { Audio } from './audio.js';
import { saveProgress } from './progress.js';

const CAP = 600;
const CART_SPEED = 9.2;

export class Game {
  constructor({ canvas, ui, progress }) {
    this.canvas = canvas;
    this.ui = ui;
    this.progress = progress;
    this.audio = new Audio();
    this.audio.setMuted(!!progress.muted);

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(46, 1, 0.5, 520);
    this.scene.background = new THREE.Color('#e6c9a3');
    this.scene.fog = new THREE.Fog('#e6c9a3', 55, 235);

    const hemi = new THREE.HemisphereLight('#fff4dc', '#7a4c28', 1.9);
    this.scene.add(hemi);
    const dir = new THREE.DirectionalLight('#fff0cf', 2.3);
    dir.position.set(-38, 70, 25);
    this.scene.add(dir);
    this.scene.add(new THREE.AmbientLight('#ffffff', 0.35));

    this.pops = new Pops(this.scene);
    this.texts = new FloatTexts(this.scene);
    this.bullets = new Bullets(this.scene);

    this.phase = 'menu';
    this.time = 0;
    this.lane = 0; this.laneCur = 0; this.armyLane = 0;
    this.keys = { left: false, right: false };
    this.inputAxis = 0;

    this.stageIndex = 0;
    this._raf = null;
    this._last = 0;
    this._saveAt = 0;
    this._hudAt = 0;
    this._menuS = 18;
    this.buildStage(0);
    this.bindResize();
    this.loop = this.loop.bind(this);
    this._raf = requestAnimationFrame(this.loop);
  }

  bindResize() {
    this.onResize = () => {
      const w = window.innerWidth, h = window.innerHeight;
      this.renderer.setSize(w, h, false);
      const aspect = w / h;
      this.camera.aspect = aspect;
      // 세로 화면에서도 길 양쪽 게이트가 보이도록 화면비에 맞춰 화각 조절
      const targetHalf = Math.tan(THREE.MathUtils.degToRad(24));
      let vfov = THREE.MathUtils.radToDeg(2 * Math.atan(targetHalf / Math.max(0.35, aspect)));
      vfov = clamp(vfov, 48, 70);
      this.camera.fov = vfov;
      this.camera.updateProjectionMatrix();
    };
    window.addEventListener('resize', this.onResize);
    this.onResize();
  }

  clearStage() {
    if (this.world) {
      this.scene.remove(this.world);
      this.world.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          if (o.material.map && o.material.map.__keep !== true) { /* 공용 텍스처 캐시는 그대로 */ }
          o.material.dispose();
        }
      });
      this.world = null;
    }
    this.gates = [];
    this.barricades = [];
    this.base = null;
    this.allyCrowd = null;
    this.enemyCrowd = null;
    this.army = 0; this.enemies = 0;
    this.armyFront = 0; this.enemyFront = 0;
    this.pops.clear(); this.texts.clear(); this.bullets.clear();
  }

  buildStage(index) {
    this.clearStage();
    this.stageIndex = index;
    const stage = stageFor(index);
    this.stage = stage;
    this.road = new Road(stage);
    const W = this.road.width;
    this.world = new THREE.Group();
    this.scene.add(this.world);
    this.road.build(this.world);
    this.scene.fog.color.set(stage.theme.haze);
    this.scene.background.set(stage.theme.haze);

    // 대포
    this.cannon = makeCannon();
    this.world.add(this.cannon);

    // 게이트
    for (const row of stage.gates) {
      const s = row.f * this.road.length;
      const group = new THREE.Group();
      const half = W / 2;
      const gw = half - 0.55;
      let leftMesh = null, rightMesh = null;
      if (row.right) {
        leftMesh = makeGate(-1, row.left, gw);
        leftMesh.position.x = -half / 2;
        group.add(leftMesh);
        rightMesh = makeGate(1, row.right, gw);
        rightMesh.position.x = half / 2;
        group.add(rightMesh);
      } else {
        leftMesh = makeGate(0, row.left, W - 0.8);
        group.add(leftMesh);
      }
      const fr = this.road.frame(s);
      group.position.copy(fr.pos);
      group.rotation.y = Math.atan2(fr.tan.x, fr.tan.z) + Math.PI;
      this.world.add(group);
      this.gates.push({
        s, group, left: leftMesh, right: rightMesh, sway: row.sway || 0,
        spec: row.left, specR: row.right, used: false, offset: 0, pop: 0,
      });
    }

    // 통나무
    for (const b of stage.barricades) {
      const s = b.f * this.road.length;
      const mesh = makeBarricade(W - 0.6, b.hp);
      const fr = this.road.frame(s);
      mesh.position.copy(fr.pos);
      mesh.rotation.y = Math.atan2(fr.tan.x, fr.tan.z) + Math.PI;
      this.world.add(mesh);
      this.barricades.push({ s, hp: b.hp, maxHp: b.hp, mesh, alive: true, shake: 0 });
    }

    // 적 기지
    this.baseS = this.road.length * 0.93;
    this.base = makeBase(W, stage.baseHp);
    {
      const fr = this.road.frame(this.baseS);
      this.base.position.copy(fr.pos);
      this.base.rotation.y = Math.atan2(fr.tan.x, fr.tan.z) + Math.PI;
      this.base.userData.hp = stage.baseHp;
      this.world.add(this.base);
    }

    // 군중
    this.allyCrowd = new Crowd(this.world, this.road, { primary: '#2f6bff', dark: '#12336e', cap: CAP });
    this.enemyCrowd = new Crowd(this.world, this.road, { primary: '#e8402f', dark: '#7d1a12', cap: CAP });
    this.enemyCrowd.mesh.visible = true;

    this.resetRun();
  }

  resetRun() {
    const up = this.progress.upgrades;
    this.army = 6 + up.start * 3;
    this.enemies = 0;
    this.sCart = 10;
    this.armyFront = 15;
    this.enemyFront = this.baseS - 6;
    this.lane = 0; this.laneCur = 0; this.armyLane = 0;
    this.shotTimer = 0;
    this.waveIndex = 0;
    this.time = 0;
    this.baseHp = this.stage.baseHp;
    this.baseMaxHp = this.stage.baseHp;
    this.baseHpBar = 1;
    this.kills = 0;
    this.coinFrac = 0;
    this.sessionCoins = 0;
    this.attackMul = 1 + this.progress.upgrades.attack * 0.2;
    this.fireInterval = 0.42 / (1 + this.progress.upgrades.fire * 0.2);
    this.baseShake = 0;
    this.camShake = 0;
    this.engaged = false;
    for (const g of this.gates) { g.used = false; g.offset = 0; g.pop = 0; }
    for (const b of this.barricades) {
      b.hp = b.maxHp; b.alive = true; b.mesh.visible = true; b.shake = 0;
      b.mesh.userData.bar.draw(1);
    }
    this.base.userData.bar.draw(1);
    this.pops.clear(); this.texts.clear(); this.bullets.clear();
    this.updateCrowds(0);
    this.updateCamera(0, true);
  }

  start(index) {
    if (index !== this.stageIndex || this.phase === 'over') this.buildStage(index);
    else this.resetRun();
    this.phase = 'playing';
    this.audio.init();
    this.ui.onStart?.(this.stage);
    this.pushHud(true);
  }

  showMenu(index = this.stageIndex) {
    if (index !== this.stageIndex) this.buildStage(index);
    this.phase = 'menu';
    this._menuS = 16;
    this.army = 0;
    this.enemies = 0;
    this.updateCrowds(0);
    this.pushHud(true);
  }

  setPaused(p) {
    if (this.phase === 'playing' && p) { this.phase = 'paused'; return true; }
    if (this.phase === 'paused' && !p) { this.phase = 'playing'; return true; }
    return false;
  }

  toggleMute() {
    this.progress.muted = !this.progress.muted;
    this.audio.setMuted(this.progress.muted);
    saveProgress(this.progress);
    return this.progress.muted;
  }

  // ---- 입력 ----
  setInputAxis(v) { this.inputAxis = clamp(v, -1, 1); }
  dragLane(dx) {
    this.lane = clamp(this.lane + dx / (window.innerWidth * 0.32), -1, 1);
  }
  setKey(dir, down) { this.keys[dir] = down; }

  applyOp(count, spec) {
    if (!spec) return count;
    let v = count;
    if (spec.op === '+') v = count + spec.v;
    else if (spec.op === '-') v = Math.max(0, count - spec.v);
    else if (spec.op === 'x') v = Math.round(count * spec.v);
    else if (spec.op === '÷') v = Math.floor(count / spec.v);
    return clamp(v, 0, 99999);
  }

  opLabel(spec) {
    if (!spec) return '';
    return spec.op === 'x' ? `×${spec.v}` : `${spec.op}${spec.v}`;
  }

  // ---- 시뮬레이션 ----
  update(dt) {
    if (this.phase === 'menu') {
      this._menuS += dt * 7;
      if (this._menuS > this.road.length * 0.55) this._menuS = 10;
      this.updateCamera(dt, false, this._menuS);
      this.cannon.position.copy(this.road.point(this._menuS, 0, 0));
      const fr = this.road.frame(this._menuS);
      this.cannon.rotation.y = Math.atan2(fr.tan.x, fr.tan.z) + Math.PI;
      this.updateCrowds(dt);
      return;
    }
    if (this.phase !== 'playing') {
      this.updateCrowds(dt * 0.2);
      return;
    }

    this.time += dt;

    // 좌우 이동
    let axis = this.inputAxis;
    if (this.keys.left) axis -= 1;
    if (this.keys.right) axis += 1;
    this.lane = clamp(this.lane + axis * dt * 1.7, -1, 1);
    this.laneCur = damp(this.laneCur, this.lane, 9, dt);
    this.armyLane = damp(this.armyLane, this.laneCur, 2.6, dt);

    // 대포는 군대 뒤를 따라간다
    const cartLimit = Math.max(this.sCart, this.armyFront - 12);
    this.sCart = damp(this.sCart, Math.min(cartLimit, this.sCart + CART_SPEED * 2), 2.2, dt);
    if (this.sCart < this.armyFront - 12) this.sCart = Math.min(this.armyFront - 12, this.sCart + CART_SPEED * dt);

    // 앞으로 나아가는 군대 (다음 통나무·기지에서 멈춤)
    let stopAt = this.baseS - 6.5;
    let nextBar = null;
    for (const b of this.barricades) {
      if (b.alive && b.s > this.armyFront - 3) { nextBar = b; break; }
    }
    if (nextBar) stopAt = Math.min(stopAt, nextBar.s - 2.4);

    // 적과 만나면 그 자리에서 교전 (아군이 없으면 대포까지 밀고 내려온다)
    this.engaged = false;
    if (this.enemies > 0) {
      const contactLine = this.army > 0.5 ? this.armyFront : this.sCart + 3.5;
      if (this.enemyFront > contactLine + 1.1) {
        this.enemyFront -= this.stage.enemySpeed * dt;
        if (this.enemyFront < contactLine + 1.1) this.enemyFront = contactLine + 1.1;
      }
      if (this.army > 0.5 && this.enemyFront <= this.armyFront + 1.6 && this.enemyFront >= this.armyFront - 2) {
        this.engaged = true;
        stopAt = Math.min(stopAt, this.armyFront);
      }
    }
    // 군대가 전멸하면 남은 병사가 대포 앞에서 다시 모인다
    if (this.army < 0.5 && this.armyFront > this.sCart + 6) {
      this.armyFront = Math.max(this.sCart + 6, this.armyFront - 26 * dt);
    }
    this.armyFront = Math.min(stopAt, this.armyFront + this.stage.armySpeed * dt);

    // 게이트 통과
    for (const g of this.gates) {
      if (g.used) continue;
      if (g.sway) g.offset = Math.sin(this.time * 1.15 + g.s) * g.sway;
      if (this.armyFront >= g.s) {
        g.used = true;
        const worldLat = this.armyLane * (this.road.half - 1.9);
        const spec = (g.right && worldLat > g.offset) ? g.specR : g.spec;
        const before = this.army;
        this.army = this.applyOp(this.army, spec);
        const positive = spec.op === '+' || spec.op === 'x';
        this.audio.gate(positive);
        const p = this.road.point(g.s, g.offset + (spec === g.specR ? 2.2 : -2.2), 4.4);
        this.texts.show(this.opLabel(spec), p, positive ? '#ffe066' : '#ff7a7a', 3.6);
        if (spec.op === 'x' && positive) this.texts.show(`${fmt(before)} → ${fmt(this.army)}`, p.clone().setY(6.0), '#ffffff', 2.9);
        this.pops.burst(p, positive ? '#7fb0ff' : '#ff7a7a', 12, 8);
        g.pop = 1;
        this.camShake = Math.min(1, this.camShake + 0.5);
      }
    }

    // 통나무 공격
    if (nextBar && this.army > 0) {
      const at = this.armyFront >= nextBar.s - 2.6;
      if (at) {
        nextBar.hp -= this.army * 0.42 * this.attackMul * dt;
        nextBar.shake = Math.min(1, nextBar.shake + dt * 4);
        if (Math.random() < dt * 9) {
          const p = this.road.point(nextBar.s - 1.6, rnd(-3, 3), rnd(0.6, 2.4));
          this.pops.burst(p, '#ffb066', 2, 4);
        }
        if (nextBar.hp <= 0) {
          nextBar.alive = false;
          nextBar.mesh.visible = false;
          this.audio.hit();
          this.camShake = 1;
          const p = this.road.point(nextBar.s, 0, 1.5);
          this.pops.burst(p, '#c99a5f', 30, 12);
          this.texts.show('통나무 파괴!', p.clone().setY(3.6), '#ffe066', 3.2);
        }
      }
    }

    // 기지 공격
    if (this.armyFront >= this.baseS - 7 && this.baseHp > 0 && this.army > 0) {
      this.baseHp -= this.army * 0.32 * this.attackMul * dt;
      this.baseShake = 1;
      if (Math.random() < dt * 10) {
        const p = this.road.point(this.baseS - 5, rnd(-4, 4), rnd(1, 5));
        this.pops.burst(p, '#ff8a5c', 3, 6);
      }
      if (this.baseHp <= 0) { this.baseHp = 0; return this.finish(true); }
    }
    this.base.userData.bar.draw(clamp(this.baseHp / this.baseMaxHp, 0, 1));

    // 교전: 수가 많고 공격력이 높은 쪽이 살아남는다
    if (this.engaged && this.army > 0 && this.enemies > 0) {
      const killEnemies = Math.min(this.enemies, this.army * 0.55 * this.attackMul * dt);
      const killAllies = Math.min(this.army, this.enemies * 0.3 * dt);
      this.enemies -= killEnemies;
      this.army -= killAllies;
      this.kills += killEnemies;
      this.addCoins(killEnemies * 0.7);
      if (Math.random() < dt * 16) {
        const p = this.road.point(this.armyFront + 0.5, rnd(-4, 4), rnd(0.5, 2.2));
        this.pops.burst(p, Math.random() < 0.5 ? '#7fb0ff' : '#ff6a5a', 3, 5);
        this.audio.clash();
      }
    }

    // 적이 대포 앞까지 오면 패배
    if (this.enemies > 0 && this.enemyFront <= this.sCart + 6) {
      return this.finish(false);
    }

    // 웨이브 (아군 규모에 맞춰 조금씩 커진다 — 잘 키운 만큼 적도 강해진다)
    const waves = this.stage.waves;
    const cap = this.stageIndex < 5 ? [2.5, 4, 8, 12, 16][this.stageIndex] : 5;
    const waveScale = clamp(this.army / 90, 1, cap);
    while (this.waveIndex < waves.length && this.time >= waves[this.waveIndex].t) {
      const n = Math.max(1, Math.round(waves[this.waveIndex].n * waveScale));
      if (this.enemies <= 0.5) this.enemyFront = this.baseS - 6.5;
      this.enemies += n;
      this.waveIndex++;
      this.ui.toast(`적 군단 ${fmt(n)}명 몰려온다!`);
    }

    // 사격
    this.shotTimer -= dt;
    if (this.shotTimer <= 0) {
      this.shotTimer += this.fireInterval;
      this.shoot();
    }

    this.updateCrowds(dt);
    this.updateCamera(dt);
    this.updateVisuals(dt);

    this._hudAt += dt;
    if (this._hudAt > 0.08) { this._hudAt = 0; this.pushHud(); }
  }

  shoot() {
    const fr = this.road.frame(this.sCart);
    const muzzle = new THREE.Vector3(0, 1.5, -2.0).applyMatrix4(this.cannon.matrixWorld);
    const target = this.road.point(this.armyFront - 1.2, this.armyLane * (this.road.half - 2) + rnd(-2.2, 2.2), 0.6);
    muzzle.copy(this.road.point(this.sCart - 1.6, this.laneCur * 2.4, 1.5));
    this.audio.shot();
    this.bullets.fire(muzzle, target, () => {
      if (this.phase !== 'playing') return;
      this.army = Math.min(99999, this.army + 1);
      if (Math.random() < 0.5) this.pops.burst(target, '#9cc4ff', 1, 3);
    });
    const flash = this.cannon.userData.flash;
    flash.material.opacity = 0.95;
    flash.scale.setScalar(1 + Math.random() * 0.5);
  }

  addCoins(n) {
    this.coinFrac += n;
    if (this.coinFrac >= 1) {
      const add = Math.floor(this.coinFrac);
      this.coinFrac -= add;
      this.progress.coins += add;
      this.sessionCoins += add;
    }
  }

  updateCrowds(dt) {
    const t = this.time;
    if (this.allyCrowd) {
      this.allyCrowd.update({ count: this.army, front: this.armyFront, lane: this.armyLane, dir: 1, time: t });
    }
    if (this.enemyCrowd) {
      this.enemyCrowd.update({ count: this.enemies, front: this.enemyFront, lane: Math.sin(t * 0.7) * 0.12, dir: -1, time: t });
    }
    if (this.cannon) {
      const laneLat = this.laneCur * (this.road.half - 2.1);
      const p = this.road.point(this.sCart, laneLat, 0);
      const fr = this.road.frame(this.sCart);
      this.cannon.position.lerp(p, dt ? 0.5 : 1);
      this.cannon.rotation.y = Math.atan2(fr.tan.x, fr.tan.z) + Math.PI;
      const w = this.cannon.userData.wheels;
      for (const wheel of w) wheel.rotation.x -= dt * 6;
    }
  }

  updateCamera(dt, snap = false, menuS = null) {
    if (!this.road) return;
    const s = menuS ?? this.sCart;
    const laneLat = menuS ? 0 : this.laneCur * 2.4;
    const height = menuS ? 20 : 20;
    const aim = Math.min(s + 18, this.road.length - 5);
    const pos = this.road.point(s - 16, laneLat, height);
    const look = this.road.point(aim, laneLat * 0.5, 0.5);
    if (snap) {
      this.camera.position.copy(pos);
    } else {
      this.camera.position.lerp(pos, 1 - Math.exp(-7 * dt));
    }
    if (this.camShake > 0.001) {
      this.camShake *= Math.exp(-6 * dt);
      const k = this.camShake * 0.6;
      this.camera.position.x += (Math.random() - 0.5) * k;
      this.camera.position.y += (Math.random() - 0.5) * k;
    }
    this.camera.lookAt(look);
  }

  updateVisuals(dt) {
    // 총구 불빛
    if (this.cannon) {
      const flash = this.cannon.userData.flash;
      flash.material.opacity = Math.max(0, flash.material.opacity - dt * 9);
    }
    // 게이트 통과 연출
    for (const g of this.gates) {
      const chosen = g.right ? (this.armyLane * (this.road.half - 1.9) > g.offset ? g.right : g.left) : g.left;
      if (g.sway) {
        for (const m of [g.left, g.right]) if (m) m.position.x = (m === g.right ? 1 : -1) * (this.road.width / 4) + g.offset;
      }
      if (g.pop > 0) {
        g.pop = Math.max(0, g.pop - dt * 1.6);
        if (chosen) { chosen.scale.setScalar(1 + g.pop * 0.22); chosen.rotation.z = Math.sin(this.time * 30) * g.pop * 0.06; }
      } else if (!g.used) {
        const act = 1 + Math.sin(this.time * 3) * 0.02;
        if (g.left) { g.left.scale.setScalar(g.left === chosen ? act : 0.94); g.left.rotation.z = 0; }
        if (g.right) { g.right.scale.setScalar(g.right === chosen ? act : 0.94); g.right.rotation.z = 0; }
      }
    }
    // 통나무 흔들림
    for (const b of this.barricades) {
      if (!b.alive) continue;
      b.shake = Math.max(0, b.shake - dt * 2.4);
      b.mesh.rotation.z = Math.sin(this.time * 45) * b.shake * 0.03;
      b.mesh.userData.bar.draw(clamp(b.hp / b.maxHp, 0, 1));
    }
    if (this.base) {
      this.baseShake = Math.max(0, this.baseShake - dt * 2);
      this.base.position.y = Math.abs(Math.sin(this.time * 30)) * this.baseShake * 0.16;
    }
    this.pops.update(dt);
    this.texts.update(dt);
    this.bullets.update(dt);
  }

  finish(win) {
    if (this.phase === 'over') return;
    this.phase = 'over';
    const stage = this.stage;
    let reward = 0;
    if (win) {
      this.audio.win();
      const p = this.progress;
      const stageNo = this.stageIndex + 1;
      reward = stage.reward + Math.floor(this.kills * 0.3);
      p.coins += reward;
      p.cleared = Math.max(p.cleared, stageNo);
      p.unlocked = Math.max(p.unlocked, stageNo + 1);
      if (stageNo >= 5) p.best = Math.max(p.best || 0, stageNo);
      p.totalKills = (p.totalKills || 0) + Math.floor(this.kills);
      saveProgress(p);
      this.pops.burst(this.road.point(this.baseS - 4, 0, 5), '#ffd166', 60, 16);
    } else {
      this.audio.lose();
      saveProgress(this.progress);
      this.camShake = 1.4;
      this.pops.burst(this.road.point(this.sCart + 3, 0, 2), '#ff6a5a', 40, 14);
    }
    this.pushHud(true);
    this.ui.onEnd?.({
      win, stage, stageIndex: this.stageIndex, reward,
      kills: Math.floor(this.kills), coins: this.progress.coins,
      army: Math.floor(this.army), baseHp: Math.max(0, Math.round(this.baseHp)),
    });
  }

  pushHud(force = false) {
    const progress = clamp(this.armyFront / Math.max(1, this.baseS - 6), 0, 1);
    this.ui.hud?.({
      stage: this.stage.id, name: this.stage.name,
      army: Math.floor(this.army), enemies: Math.ceil(this.enemies),
      baseHp: Math.max(0, this.baseHp), baseMaxHp: this.baseMaxHp,
      coins: this.progress.coins, progress,
      barricade: this.barricades.find((b) => b.alive && b.s > this.armyFront - 3) || null,
    });
  }

  loop(now) {
    this._raf = requestAnimationFrame(this.loop);
    if (!this._last) this._last = now;
    let dt = (now - this._last) / 1000;
    this._last = now;
    dt = Math.min(dt, 0.06);
    try {
      this.update(dt);
      this.renderer.render(this.scene, this.camera);
    } catch (err) {
      console.error(err);
      cancelAnimationFrame(this._raf);
      this._raf = null;
    }
  }
}
