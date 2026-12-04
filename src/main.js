import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import './style.css';
import { Game } from './game/game.js';
import { stageFor, UPGRADES } from './game/stages.js';
import { loadProgress, saveProgress } from './game/progress.js';
import { fmt } from './game/util.js';

const $ = (sel) => document.querySelector(sel);
const progress = loadProgress();
let selected = Math.min(Math.max(0, progress.unlocked - 1), 9);

const hudEl = $('#hud');
const screens = {
  start: $('#screen-start'),
  pause: $('#screen-pause'),
  result: $('#screen-result'),
};
const toastEl = $('#toast');
let toastTimer = 0;
let lastHud = {};

function showScreen(name) {
  for (const [key, el] of Object.entries(screens)) el.classList.toggle('hidden', key !== name);
  hudEl.classList.toggle('hidden', name === 'start');
}
showScreen('start');

const ui = {
  hud(s) {
    if (hudEl.classList.contains('hidden')) return;
    const set = (sel, val) => {
      const el = $(sel);
      if (lastHud[sel] !== val) { el.textContent = val; lastHud[sel] = val; }
    };
    set('#hud-stage', String(s.stage));
    set('#hud-stage-name', s.name);
    set('#hud-army', fmt(s.army));
    set('#hud-enemy', fmt(s.enemies));
    set('#hud-coins', fmt(s.coins));
    const ratio = s.baseMaxHp ? Math.max(0, s.baseHp / s.baseMaxHp) : 0;
    const bar = $('#hud-basebar');
    if (bar.dataset.r !== ratio.toFixed(3)) { bar.style.width = `${(ratio * 100).toFixed(1)}%`; bar.dataset.r = ratio.toFixed(3); }
    const prog = Math.min(1, Math.max(0, s.progress));
    const pr = $('#hud-progress');
    if (pr.dataset.r !== prog.toFixed(3)) { pr.style.width = `${(prog * 100).toFixed(1)}%`; pr.dataset.r = prog.toFixed(3); }
    const marker = $('#hud-marker');
    marker.style.left = `calc(${(prog * 100).toFixed(1)}% - 6px)`;
  },
  toast(text) {
    toastEl.textContent = text;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1600);
  },
  onStart() {
    showScreen(null);
    hudEl.classList.remove('hidden');
    lastHud = {};
  },
  onEnd(r) {
    hudEl.classList.add('hidden');
    showResult(r);
  },
};

const game = new Game({ canvas: $('#scene'), ui, progress });
game.showMenu(selected);

/* ── 시작 화면 구성 ───────────────────────────── */
function renderCoins() {
  $('#menu-coins').textContent = fmt(progress.coins);
}
renderCoins();

function renderStages() {
  const row = $('#stage-row');
  row.innerHTML = '';
  const maxIndex = Math.max(4, Math.min(9, progress.unlocked - 1));
  const list = [];
  for (let i = 0; i <= maxIndex; i++) list.push(i);
  if (progress.cleared >= 5 && !list.includes(5)) list.push(5);
  for (const i of list) {
    const st = stageFor(i);
    const locked = i + 1 > progress.unlocked;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'stage-chip' + (i === selected ? ' on' : '') + (locked ? ' lock' : '');
    btn.innerHTML = `<b>${i + 1}. ${st.name}</b><span>${locked ? '잠김' : st.tag}</span>`;
    btn.disabled = locked;
    btn.onclick = () => {
      selected = i;
      game.showMenu(i);
      renderStages();
      renderPlay();
    };
    row.appendChild(btn);
  }
}

function renderUpgrades() {
  const list = $('#upgrade-list');
  list.innerHTML = '';
  for (const up of UPGRADES) {
    const lv = progress.upgrades[up.key] || 0;
    const maxed = lv >= up.max;
    const cost = up.cost(lv);
    const row = document.createElement('div');
    row.className = 'upg';
    row.innerHTML = `
      <div class="ico" aria-hidden="true">${up.icon}</div>
      <div>
        <div class="nm">${up.name}<span class="lv">Lv.${lv}</span></div>
        <div class="ds">${up.desc(lv)}</div>
      </div>
      <button class="buy" type="button" ${maxed || progress.coins < cost ? 'disabled' : ''}>
        ${maxed ? '최고' : `🪙 ${fmt(cost)}`}
      </button>`;
    row.querySelector('.buy').onclick = () => {
      if (maxed || progress.coins < cost) return;
      progress.coins -= cost;
      progress.upgrades[up.key] = lv + 1;
      saveProgress(progress);
      renderCoins();
      renderUpgrades();
      renderPlay();
      game.progress = progress;
    };
    list.appendChild(row);
  }
}

function renderPlay() {
  const st = stageFor(selected);
  $('#play-label').textContent = `게임 시작 · ${st.name}`;
}

renderStages();
renderUpgrades();
renderPlay();

$('#btn-play').onclick = () => {
  selected = Math.min(selected, progress.unlocked - 1);
  game.start(selected);
};

/* ── 결과 ─────────────────────────────────────── */
let lastResult = null;
function showResult(r) {
  lastResult = r;
  const won = r.win;
  const badge = $('#result-badge');
  badge.textContent = won ? '승리!' : '패배';
  badge.classList.toggle('lose', !won);
  $('#result-title').textContent = won ? `${r.stage.name} 클리어!` : '군단이 무너졌다';
  $('#result-sub').textContent = won
    ? (r.stageIndex >= 4 ? '전설의 협곡을 뚫었습니다. 이제 끝없는 도전이 기다려요.' : '다음 협곡은 더 넓고 더 붉습니다.')
    : '게이트를 다시 골라 보세요. 파란 쪽으로 붙으면 군단이 불어납니다.';
  $('#result-stats').innerHTML = `
    <div class="stat"><b>${fmt(r.kills)}</b><span>쓰러뜨린 적</span></div>
    <div class="stat"><b>${fmt(Math.floor(r.army))}</b><span>남은 아군</span></div>
    <div class="stat"><b>🪙 ${fmt(r.reward)}</b><span>보상 코인</span></div>`;
  const nextBtn = $('#btn-next');
  nextBtn.classList.toggle('hidden', !won);
  nextBtn.textContent = '다음 스테이지';
  $('#btn-retry').textContent = won ? '이 스테이지 다시' : '다시 도전';
  showScreen('result');
  renderCoins();
  renderStages();
  renderUpgrades();
  hudEl.classList.add('hidden');
}

$('#btn-next').onclick = () => {
  if (!lastResult) return;
  selected = Math.min(lastResult.stageIndex + 1, 9);
  if (selected + 1 > progress.unlocked) selected = progress.unlocked - 1;
  game.start(selected);
  renderStages();
  renderPlay();
};
$('#btn-retry').onclick = () => game.start(lastResult ? lastResult.stageIndex : selected);
$('#btn-menu').onclick = () => {
  showScreen('start');
  game.showMenu(selected);
  renderCoins(); renderStages(); renderUpgrades(); renderPlay();
};

/* ── 일시정지 ─────────────────────────────────── */
function pause() {
  if (game.setPaused(true)) showScreen('pause');
}
$('#btn-pause').onclick = pause;
$('#btn-resume').onclick = () => { if (game.setPaused(false)) showScreen(null); hudEl.classList.remove('hidden'); };
$('#btn-restart').onclick = () => { showScreen(null); game.start(game.stageIndex); };
$('#btn-quit').onclick = () => {
  game.setPaused(false);
  game.showMenu(selected);
  showScreen('start');
  renderCoins(); renderStages(); renderUpgrades();
};
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

/* ── 소리 ─────────────────────────────────────── */
function syncSoundBtn() {
  const btn = $('#btn-sound');
  btn.textContent = progress.muted ? '🔇' : '🔊';
  btn.classList.toggle('off', !!progress.muted);
}
$('#btn-sound').onclick = () => { game.toggleMute(); syncSoundBtn(); };
syncSoundBtn();

/* ── 입력 (드래그·키보드) ─────────────────────── */
const canvas = $('#scene');
let dragging = false;
let lastX = 0;
canvas.addEventListener('pointerdown', (e) => {
  dragging = true; lastX = e.clientX;
  canvas.setPointerCapture?.(e.pointerId);
  game.audio.init();
});
canvas.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const dx = e.clientX - lastX;
  lastX = e.clientX;
  game.dragLane(dx);
});
const endDrag = () => { dragging = false; };
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('pointerleave', endDrag);

window.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { game.setKey('left', true); e.preventDefault(); }
  else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { game.setKey('right', true); e.preventDefault(); }
  else if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
    if (game.phase === 'playing') pause();
    else if (game.phase === 'paused') $('#btn-resume').click();
  }
});
window.addEventListener('keyup', (e) => {
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') game.setKey('left', false);
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') game.setKey('right', false);
});

/* 화면을 벗어나면 남은 입력을 풀어 둔다 */
window.addEventListener('blur', () => {
  game.setKey('left', false); game.setKey('right', false);
});

/* 디버그: 콘솔에서 상태 확인 */
window.__toproad = game;
