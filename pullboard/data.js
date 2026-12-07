/* 뽑기판 원정대: 수치와 판 생성 규칙 */
(function () {
  const DEFS = {
    dino: { name: '고무 공룡', icon: '🦖', hp: 60, atk: 4, int: 12, kind: 'melee', role: '맨 앞에서 버틴다' },
    soldier: { name: '양철 병정', icon: '💂', hp: 30, atk: 6, int: 10, kind: 'melee', role: '고른 근접 공격' },
    robot: { name: '태엽 로봇', icon: '🤖', hp: 24, atk: 4, int: 5, kind: 'melee', role: '두 배 빠르게 때린다' },
    cowboy: { name: '딱총 총잡이', icon: '🤠', hp: 16, atk: 9, int: 11, kind: 'ranged', role: '맨 뒤의 적을 쏜다' },
    wizard: { name: '구슬 마법사', icon: '🧙', hp: 14, atk: 3, int: 12, kind: 'aoe', role: '모든 적을 때린다' }
  };
  const ORDER = ['dino', 'soldier', 'robot', 'cowboy', 'wizard'];
  const FOE = {
    A: { name: '생쥐', icon: '🐀', hp: 20, atk: 4, int: 10, kind: 'melee' },
    F: { name: '바퀴벌레', icon: '🪳', hp: 9, atk: 2, int: 5, kind: 'melee' },
    R: { name: '거미', icon: '🕷️', hp: 14, atk: 6, int: 12, kind: 'ranged' },
    1: { name: '도둑고양이', icon: '🐈', hp: 220, atk: 14, int: 12, kind: 'melee' },
    2: { name: '올빼미 대장', icon: '🦉', hp: 600, atk: 12, int: 12, kind: 'aoe' }
  };
  const K = 0.3, PULLS = 6, CAP = 8;

  function genBoard(up, rnd) {
    let again = 2 + up.again, gold = up.gold, atk = 2, hp = 2, unit = 9 + 2 * up.less;
    let blank = 25 - again - gold - atk - hp - unit;
    while (blank < 2) { unit--; blank++; }
    const pick = () => ORDER[Math.floor(rnd() * ORDER.length)];
    const cells = [];
    for (let i = 0; i < unit; i++) cells.push({ c: 'unit', k: pick(), lvl: 1 });
    for (let i = 0; i < gold; i++) cells.push({ c: 'gold', k: pick(), lvl: 2 });
    for (let i = 0; i < again; i++) cells.push({ c: 'again' });
    for (let i = 0; i < atk; i++) cells.push({ c: 'atk' });
    for (let i = 0; i < hp; i++) cells.push({ c: 'hp' });
    for (let i = 0; i < blank; i++) cells.push({ c: 'blank' });
    for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
    cells.forEach((cell, i) => {
      const x = i % 5, y = (i / 5) | 0; let n = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx, ny = y + dy;
        if (nx >= 0 && nx < 5 && ny >= 0 && ny < 5 && cells[ny * 5 + nx].c !== 'blank') n++;
      }
      cell.hint = n; cell.open = false; cell.peek = false;
    });
    for (let i = 0; i < up.peek * 2; i++) cells[Math.floor(rnd() * 25)].peek = true;
    return cells;
  }

  const REWARDS = [
    { id: 'pulls', t: '손가락 골무', d: '매일 밤 뜯기 +1' },
    { id: 'less', t: '후한 주인아저씨', d: '꽝 2칸이 장난감 칸으로 바뀐다' },
    { id: 'peek', t: '불빛에 비춰 보기', d: '판을 받을 때 2칸의 속이 미리 비친다' },
    { id: 'gold', t: '황금 칸', d: '★ 장난감이 든 칸 +1' },
    { id: 'again', t: '한 번 더 칸', d: '꽝 1칸이 한 번 더 칸으로 바뀐다' },
    { id: 'atk', t: '새 건전지', d: '모든 장난감 공격 +2' },
    { id: 'hp', t: '튼튼한 접착제', d: '모든 장난감 체력 +10' },
    { id: 'life', t: '반창고', d: '목숨 +1' }
  ];

  const API = { DEFS, ORDER, FOE, K, PULLS, CAP, genBoard, REWARDS };
  if (typeof module !== 'undefined') module.exports = API; else window.PB = API;
})();
