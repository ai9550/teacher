// 找零題目與計分（純函式，之後多人版也共用）
import { STALLS, DIFFICULTY, BALANCE } from '../config.js';

const pick = arr => arr[Math.floor(Math.random() * arr.length)];
export const randInt = (min, max) => min + Math.floor(Math.random() * (max - min + 1));

// 依難度隨機產生餐點與付款金額，保證付款 ≥ 總價、找零不為負
export function makeBill(difficulty) {
  const d = DIFFICULTY[difficulty];
  const count = randInt(1, d.maxItems);
  const items = Array.from({ length: count }, () => pick(STALLS).id);
  const total = items.reduce((sum, id) => sum + stallById(id).price, 0);
  let paid;
  if (Math.random() < BALANCE.exactPayChance) {
    paid = total;
  } else {
    paid = pick(d.payOptions.filter(p => p > total));
  }
  return { items, total, paid, change: paid - total };
}

export function stallById(id) {
  return STALLS.find(s => s.id === id);
}

// 找零四選一：正確答案 + 3 個常見算錯的答案（差 5、差 10、差 100、把總價當找零），由小到大排
export function makeChoices({ change, total, paid }) {
  const near = [change + 10, change - 10, change + 5, change - 5, total];
  if (paid >= 500) near.push(change + 100, change - 100);
  const wrong = [...new Set(near)]
    .filter(v => v >= 0 && v <= paid && v !== change)
    .sort(() => Math.random() - 0.5)
    .slice(0, 3);
  for (let k = 3; wrong.length < 3; k++) {
    if (!wrong.includes(change + 5 * k)) wrong.push(change + 5 * k);
  }
  return [change, ...wrong].sort((a, b) => a - b);
}

// 送達收入：基本報酬 + 速度小費 + 連擊加成
export function calcPayout({ itemCount, remainFrac, combo }) {
  const base = itemCount * BALANCE.basePayPerItem;
  const speedTip = Math.round((BALANCE.maxSpeedTip * Math.max(0, remainFrac)) / 5) * 5;
  const comboBonus = Math.min(BALANCE.comboBonusMax, Math.max(0, combo - 1) * BALANCE.comboBonusStep);
  return { base, speedTip, comboBonus, total: base + speedTip + comboBonus };
}
