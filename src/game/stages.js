// 스테이지 설계. f = 길 전체에서의 위치(0~1), 게이트·통나무·기지 배치에 씁니다.
// gates: 한 줄에 게이트 두 개(왼쪽/오른쪽). lane(좌우 위치)으로 어느 쪽을 지날지 정합니다.

export const STAGES = [
  {
    id: 1, name: '바람 협곡', tag: '첫 번째 길',
    length: 330, amp: 9, phase: 0.4, width: 13,
    theme: { sand: '#e0bd88', cliff: '#8a5330', cliff2: '#5c3419', haze: '#e3c49b' },
    gates: [
      { f: 0.15, left: { op: '+', v: 3 }, right: { op: '+', v: 5 } },
      { f: 0.40, left: { op: 'x', v: 2 }, right: { op: '+', v: 6 } },
    ],
    barricades: [{ f: 0.26, hp: 60 }, { f: 0.60, hp: 120 }],
    baseHp: 110, enemySpeed: 7.5, armySpeed: 10,
    waves: [{ t: 3, n: 10 }, { t: 12, n: 12 }, { t: 22, n: 16 }],
    reward: 25,
  },
  {
    id: 2, name: '붉은 모래', tag: '넓은 길',
    length: 380, amp: 13, phase: 1.9, width: 13.5,
    theme: { sand: '#dfb47b', cliff: '#8f4f2c', cliff2: '#572f16', haze: '#e6c29a' },
    gates: [
      { f: 0.13, left: { op: '+', v: 4 }, right: { op: 'x', v: 2 } },
      { f: 0.36, left: { op: 'x', v: 3 }, right: { op: '+', v: 8 } },
      { f: 0.62, left: { op: '+', v: 10 }, right: { op: '-', v: 6 } },
    ],
    barricades: [{ f: 0.24, hp: 75 }, { f: 0.50, hp: 150 }, { f: 0.76, hp: 230 }],
    baseHp: 320, enemySpeed: 7.8, armySpeed: 10,
    waves: [{ t: 2, n: 14 }, { t: 9, n: 16 }, { t: 18, n: 22 }, { t: 28, n: 26 }],
    reward: 40,
  },
  {
    id: 3, name: '메아리 협곡', tag: '움직이는 게이트',
    length: 420, amp: 17, phase: 3.1, width: 13,
    theme: { sand: '#dcb887', cliff: '#7c4a2e', cliff2: '#4c2b15', haze: '#dfbd96' },
    gates: [
      { f: 0.12, left: { op: '+', v: 5 }, right: { op: 'x', v: 2 } },
      { f: 0.30, sway: 2.6, left: { op: 'x', v: 3 }, right: { op: '+', v: 9 } },
      { f: 0.48, left: { op: '÷', v: 2 }, right: { op: 'x', v: 2 } },
      { f: 0.70, sway: 3.0, left: { op: '+', v: 14 }, right: { op: '-', v: 8 } },
    ],
    barricades: [{ f: 0.21, hp: 85 }, { f: 0.41, hp: 170 }, { f: 0.60, hp: 270 }, { f: 0.82, hp: 380 }],
    baseHp: 900, enemySpeed: 8.0, armySpeed: 10,
    waves: [{ t: 2, n: 18 }, { t: 9, n: 20 }, { t: 17, n: 26 }, { t: 25, n: 30 }, { t: 34, n: 34 }],
    reward: 55,
  },
  {
    id: 4, name: '검은 절벽', tag: '함정의 길',
    length: 450, amp: 15, phase: 4.4, width: 12.5,
    theme: { sand: '#d4ad78', cliff: '#6a4229', cliff2: '#3b2312', haze: '#cbb08c' },
    gates: [
      { f: 0.10, left: { op: '÷', v: 2 }, right: { op: '+', v: 6 } },
      { f: 0.27, sway: 2.2, left: { op: 'x', v: 2 }, right: { op: '-', v: 10 } },
      { f: 0.44, left: { op: 'x', v: 4 }, right: { op: '+', v: 12 } },
      { f: 0.63, left: { op: '+', v: 18 }, right: { op: '÷', v: 2 } },
      { f: 0.80, sway: 3.2, left: { op: 'x', v: 3 }, right: { op: '+', v: 20 } },
    ],
    barricades: [{ f: 0.19, hp: 95 }, { f: 0.37, hp: 190 }, { f: 0.55, hp: 310 }, { f: 0.73, hp: 440 }],
    baseHp: 2000, enemySpeed: 8.2, armySpeed: 10,
    waves: [{ t: 2, n: 22 }, { t: 8, n: 24 }, { t: 15, n: 30 }, { t: 22, n: 34 }, { t: 30, n: 40 }, { t: 38, n: 44 }],
    reward: 70,
  },
  {
    id: 5, name: '왕의 요새', tag: '마지막 길',
    length: 500, amp: 19, phase: 5.6, width: 12.5,
    theme: { sand: '#d9b483', cliff: '#7a4b2c', cliff2: '#40250f', haze: '#dcc09b' },
    gates: [
      { f: 0.08, left: { op: '+', v: 7 }, right: { op: 'x', v: 2 } },
      { f: 0.23, sway: 2.8, left: { op: '-', v: 10 }, right: { op: 'x', v: 3 } },
      { f: 0.39, left: { op: 'x', v: 4 }, right: { op: '+', v: 16 } },
      { f: 0.55, sway: 3.4, left: { op: '+', v: 24 }, right: { op: '÷', v: 2 } },
      { f: 0.70, left: { op: 'x', v: 5 }, right: { op: '-', v: 14 } },
      { f: 0.85, sway: 2.4, left: { op: '+', v: 30 }, right: { op: 'x', v: 3 } },
    ],
    barricades: [{ f: 0.17, hp: 110 }, { f: 0.34, hp: 210 }, { f: 0.50, hp: 350 }, { f: 0.66, hp: 520 }, { f: 0.82, hp: 700 }],
    baseHp: 3800, enemySpeed: 8.4, armySpeed: 10,
    waves: [{ t: 2, n: 26 }, { t: 8, n: 30 }, { t: 14, n: 34 }, { t: 21, n: 40 }, { t: 28, n: 46 }, { t: 36, n: 50 }, { t: 44, n: 56 }],
    reward: 100,
  },
];

// 5개를 깨면 계속 도전하는 무한 스테이지
export function stageFor(index) {
  if (index < STAGES.length) return STAGES[index];
  const n = index - STAGES.length + 1; // 1,2,3...
  const mult = Math.pow(1.15, n);
  const seed = n * 1.7;
  return {
    id: 5 + n, name: `무한 협곡 ${n}`, tag: '끝없는 도전',
    length: Math.min(760, 500 + n * 22), amp: 14 + (n % 4) * 3, phase: seed, width: 12.5,
    theme: { sand: '#d9b483', cliff: '#75472b', cliff2: '#3d2311', haze: '#d9bd97' },
    gates: [
      { f: 0.09, left: { op: '+', v: 8 }, right: { op: 'x', v: 2 } },
      { f: 0.25, sway: 2.6, left: { op: '-', v: 12 }, right: { op: 'x', v: 3 } },
      { f: 0.42, left: { op: 'x', v: 4 }, right: { op: '+', v: Math.round(18 * Math.min(3, mult)) } },
      { f: 0.58, sway: 3.2, left: { op: '+', v: Math.round(26 * Math.min(3, mult)) }, right: { op: '÷', v: 2 } },
      { f: 0.74, left: { op: 'x', v: 5 }, right: { op: '-', v: 16 } },
      { f: 0.87, left: { op: '+', v: Math.round(32 * Math.min(3, mult)) }, right: { op: 'x', v: 3 } },
    ],
    barricades: [
      { f: 0.18, hp: 120 * mult }, { f: 0.36, hp: 230 * mult }, { f: 0.53, hp: 360 * mult },
      { f: 0.69, hp: 520 * mult }, { f: 0.84, hp: 720 * mult },
    ],
    baseHp: 3200 * mult, enemySpeed: 8.4, armySpeed: 10,
    waves: [0, 7, 14, 21, 28, 36, 44, 52].map((t, i) => ({ t, n: Math.round((22 + i * 5) * mult) })),
    reward: Math.round(110 * mult),
  };
}

export const UPGRADES = [
  {
    key: 'fire', name: '연사 속도', icon: '💥', max: 10,
    cost: (l) => 40 + l * 35,
    desc: (l) => `사격 간격 ${(0.42 / (1 + 0.2 * l)).toFixed(2)}초`,
  },
  {
    key: 'start', name: '시작 병사', icon: '🛡️', max: 12,
    cost: (l) => 30 + l * 28,
    desc: (l) => `시작 아군 ${6 + l * 3}명`,
  },
  {
    key: 'attack', name: '공격력', icon: '⚔️', max: 10,
    cost: (l) => 55 + l * 45,
    desc: (l) => `전투·통나무 피해 ×${(1 + 0.2 * l).toFixed(1)}`,
  },
];
