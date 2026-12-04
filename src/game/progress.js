import { local } from '../store.js';

const KEY = 'progress';

const DEFAULT = {
  coins: 0,
  upgrades: { fire: 0, start: 0, attack: 0 },
  unlocked: 1,      // 열린 최고 스테이지 번호 (1부터)
  cleared: 0,       // 깬 스테이지 수
  best: 0,          // 무한 모드 최고 기록
  muted: false,
  totalKills: 0,
};

export function loadProgress() {
  const raw = local.get(KEY, null);
  const p = { ...DEFAULT, ...(raw && typeof raw === 'object' ? raw : {}) };
  p.upgrades = { ...DEFAULT.upgrades, ...(raw?.upgrades || {}) };
  return p;
}

export function saveProgress(p) {
  local.set(KEY, p);
}
