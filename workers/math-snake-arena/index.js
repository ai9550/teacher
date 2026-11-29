import { DurableObject } from "cloudflare:workers";
const MATH_UNIT_OPTIONS = [
  { value: "u1", label: "第 1 單元：10000 以內的數" },
  { value: "u2", label: "第 2 單元：10000 以內的加減" },
  { value: "u3", label: "第 3 單元：毫米與數線" },
  { value: "u4", label: "第 4 單元：乘法" },
  { value: "u5", label: "第 5 單元：角與形狀" },
  { value: "u6", label: "第 6 單元：除法" },
  { value: "u7", label: "第 7 單元：公斤與公克" },
  { value: "u8", label: "第 8 單元：分數" },
  { value: "u9", label: "第 9 單元：列表與規律" }
];
const KX5A_UNIT_OPTIONS = [
  { value: "u1", label: "第 1 單元：多位小數與加減" },
  { value: "u2", label: "第 2 單元：因數與公因數" },
  { value: "u3", label: "第 3 單元：倍數與公倍數" },
  { value: "u4", label: "第 4 單元：擴分、約分與通分" },
  { value: "u5", label: "第 5 單元：多邊形與扇形" },
  { value: "u6", label: "第 6 單元：異分母分數的加減" },
  { value: "u7", label: "第 7 單元：線對稱圖形" },
  { value: "u8", label: "第 8 單元：整數四則運算" },
  { value: "u9", label: "第 9 單元：面積" },
  { value: "u10", label: "第 10 單元：柱體、錐體和球" }
];
function getUnitOptionsFor(curriculum) {
  return curriculum === "kangxuan5a" ? KX5A_UNIT_OPTIONS : MATH_UNIT_OPTIONS;
}
function normalizeCurriculum(raw) {
  return raw === "kangxuan5a" ? "kangxuan5a" : "hanlin3a";
}
function normalizeMathUnits(input, curriculum = "hanlin3a") {
  const opts = getUnitOptionsFor(curriculum);
  const validSet = new Set(opts.map((u) => u.value));
  if (Array.isArray(input)) {
    const picked = opts.map((u) => u.value).filter((v) => input.includes(v));
    return picked.length > 0 ? picked : ["u1"];
  }
  if (typeof input === "string") {
    if (input === "all") return opts.map((u) => u.value);
    const parts = input.split(",").map((s) => s.trim()).filter((v) => validSet.has(v));
    const picked = opts.map((u) => u.value).filter((v) => parts.includes(v));
    return picked.length > 0 ? picked : ["u1"];
  }
  return ["u1"];
}
function getMathUnitLabel(unit, curriculum = "hanlin3a") {
  const opts = getUnitOptionsFor(curriculum);
  return opts.find((u) => u.value === unit)?.label ?? (curriculum === "kangxuan5a" ? "第 1～10 單元" : "第 1～9 單元");
}
const GRID_WIDTH = 88;
const GRID_HEIGHT = 56;
const RESOURCES_PER_QUIZ = 30;
const TARGET_RESOURCES = 224;
const PLAYER_COLORS = [
  "#EF4444",
  // Red
  "#3B82F6",
  // Blue
  "#10B981",
  // Emerald
  "#F59E0B",
  // Amber
  "#8B5CF6",
  // Violet
  "#EC4899",
  // Pink
  "#06B6D4",
  // Cyan
  "#F97316"
  // Orange
];
function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}
function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
function makeNumericOptions(answer, candidates, format = (n) => String(n)) {
  const set = /* @__PURE__ */ new Set([answer]);
  for (const c of shuffle(candidates)) {
    if (set.size >= 4) break;
    if (c >= 0 && c !== answer) set.add(c);
  }
  while (set.size < 4) {
    const fallback = Math.max(0, answer + randInt(-10, 15));
    if (fallback !== answer) set.add(fallback);
  }
  return shuffle(Array.from(set)).map(format);
}
function buildQuestion(unit, prompt, answer, options, curriculum = "hanlin3a", svg = "") {
  const q = {
    id: crypto.randomUUID(),
    unit,
    unitLabel: getMathUnitLabel(unit, curriculum),
    prompt,
    answer,
    options: shuffle(options)
  };
  if (svg) q.svg = svg;
  return q;
}
function genUnit1() {
  const kind = randInt(1, 4);
  if (kind === 1) {
    const th = randInt(1, 8);
    const hu = randInt(1, 9);
    const ans = th * 1e3 + hu * 100;
    return buildQuestion(
      "u1",
      `${th} 個千和 ${hu} 個百，合起來是多少？`,
      String(ans),
      makeNumericOptions(ans, [
        th * 1e3 + hu * 10,
        hu * 1e3 + th * 100,
        ans + 100,
        ans + 1e3,
        Math.max(100, ans - 100)
      ])
    );
  }
  if (kind === 2) {
    const k = randInt(1, 5);
    const h = randInt(1, 8);
    const ans = k * 1e3 + h * 100;
    return buildQuestion(
      "u1",
      `${k} 張 1000 元和 ${h} 張 100 元，共有幾元？`,
      `${ans} 元`,
      makeNumericOptions(
        ans,
        [ans + 100, ans - 100, ans + 1e3, k * 100 + h * 10],
        (n) => `${n} 元`
      )
    );
  }
  if (kind === 3) {
    const th = randInt(1, 9);
    const hu = randInt(0, 9);
    const te = randInt(0, 9);
    const on = randInt(0, 9);
    const num = th * 1e3 + hu * 100 + te * 10 + on;
    return buildQuestion(
      "u1",
      `數字 ${num} 中，「千位」數字是多少？`,
      String(th),
      makeNumericOptions(th, [hu, te, on, th % 9 + 1, Math.max(1, th - 1)])
    );
  }
  const base = randInt(2, 7) * 1e3;
  const nums = [
    base + randInt(10, 90),
    base + randInt(110, 390),
    base + randInt(410, 690),
    base + randInt(710, 980)
  ];
  const maxVal = Math.max(...nums);
  return buildQuestion(
    "u1",
    "下面哪一個數「最大」？",
    String(maxVal),
    nums.map(String)
  );
}
function genUnit2() {
  const kind = randInt(1, 3);
  if (kind === 1) {
    const a4 = randInt(10, 45) * 100;
    const b4 = randInt(5, 35) * 100;
    const ans2 = a4 + b4;
    return buildQuestion(
      "u2",
      `${a4} + ${b4} = ?`,
      String(ans2),
      makeNumericOptions(ans2, [ans2 + 100, ans2 - 100, ans2 + 1e3, ans2 - 200])
    );
  }
  if (kind === 2) {
    const a4 = randInt(30, 80) * 100;
    const b4 = randInt(5, 25) * 100;
    const ans2 = a4 - b4;
    return buildQuestion(
      "u2",
      `${a4} − ${b4} = ?`,
      String(ans2),
      makeNumericOptions(ans2, [ans2 + 100, ans2 - 100, ans2 + 200, ans2 + 1e3])
    );
  }
  const a1 = randInt(1, 4);
  const a2 = randInt(1, 4);
  const a3 = randInt(1, 4);
  const b1 = randInt(1, 4);
  const b2 = randInt(1, 4);
  const b3 = randInt(1, 4);
  const a = a1 * 1e3 + a2 * 100 + a3 * 10;
  const b = b1 * 1e3 + b2 * 100 + b3 * 10;
  const ans = a + b;
  return buildQuestion(
    "u2",
    `${a} + ${b} = ?`,
    String(ans),
    makeNumericOptions(ans, [ans + 10, ans - 10, ans + 100, ans - 100])
  );
}
function genUnit3() {
  const kind = randInt(1, 4);
  if (kind === 1) {
    const cm = randInt(2, 12);
    const ans = cm * 10;
    return buildQuestion(
      "u3",
      `${cm} 公分等於幾毫米？`,
      `${ans} 毫米`,
      makeNumericOptions(
        ans,
        [cm, cm * 100, ans + 10, Math.max(10, ans - 10)],
        (n) => `${n} 毫米`
      )
    );
  }
  if (kind === 2) {
    const cm = randInt(1, 8);
    const mm = randInt(1, 9);
    const ans = cm * 10 + mm;
    return buildQuestion(
      "u3",
      `${cm} 公分 ${mm} 毫米等於幾毫米？`,
      `${ans} 毫米`,
      makeNumericOptions(
        ans,
        [cm + mm, ans + 10, ans - 10, mm * 10 + cm],
        (n) => `${n} 毫米`
      )
    );
  }
  if (kind === 3) {
    const a = randInt(2, 6);
    const b = randInt(1, 5);
    const ans = a + b;
    return buildQuestion(
      "u3",
      `數線上，從 ${a * 10} 往右數 ${b * 10} 格會到哪裡？`,
      String(ans * 10),
      makeNumericOptions(ans * 10, [
        (ans + 1) * 10,
        Math.max(0, (ans - 1) * 10),
        Math.abs(a - b) * 10,
        (ans + 2) * 10
      ])
    );
  }
  const mmVal = randInt(2, 9) * 10;
  const cmVal = mmVal / 10;
  return buildQuestion(
    "u3",
    `${mmVal} 毫米等於幾公分？`,
    `${cmVal} 公分`,
    makeNumericOptions(cmVal, [cmVal + 1, cmVal - 1, mmVal, cmVal + 2], (n) => `${n} 公分`)
  );
}
function genUnit4() {
  const kind = randInt(1, 4);
  if (kind === 1) {
    const a = randInt(2, 9) * 10;
    const b2 = randInt(2, 6);
    const ans = a * b2;
    return buildQuestion(
      "u4",
      `${a} × ${b2} = ?`,
      String(ans),
      makeNumericOptions(ans, [ans + 10, ans - 10, ans + a, Math.max(10, ans - a)])
    );
  }
  if (kind === 2) {
    const tens = randInt(1, 3);
    const ones = randInt(1, 3);
    const b2 = randInt(2, 3);
    const a = tens * 10 + ones;
    const ans = a * b2;
    return buildQuestion(
      "u4",
      `${a} × ${b2} = ?`,
      String(ans),
      makeNumericOptions(ans, [ans + b2, ans - b2, ans + 10, Math.max(2, ans - 10)])
    );
  }
  if (kind === 3) {
    const a = randInt(1, 4) * 100;
    const b2 = randInt(2, 4);
    const ans = a * b2;
    return buildQuestion(
      "u4",
      `${a} × ${b2} = ?`,
      String(ans),
      makeNumericOptions(ans, [ans + 100, ans - 100, ans / 10, ans + a])
    );
  }
  const h = randInt(1, 3);
  const b = randInt(2, 4);
  const near = h * 100 - pick([1, 2, 3]);
  const est = h * 100 * b;
  return buildQuestion(
    "u4",
    `估估看，${near} × ${b} 大約是多少？`,
    String(est),
    makeNumericOptions(est, [est + 100, est - 100, est + 200, Math.max(100, est - 200)])
  );
}
const UNIT5_BANK = [
  {
    prompt: "一個角有幾個頂點和幾條邊？",
    answer: "1 個頂點、2 條邊",
    options: ["1 個頂點、2 條邊", "2 個頂點、1 條邊", "2 個頂點、2 條邊", "1 個頂點、3 條邊"]
  },
  {
    prompt: "正方形有幾個直角？",
    answer: "4 個",
    options: ["4 個", "2 個", "3 個", "1 個"]
  },
  {
    prompt: "長方形有幾個直角？",
    answer: "4 個",
    options: ["4 個", "2 個", "3 個", "0 個"]
  },
  {
    prompt: "關於「角的大小」，哪一句話是正確的？",
    answer: "兩邊張開越大，角越大",
    options: [
      "兩邊張開越大，角越大",
      "邊畫得越長，角越大",
      "邊畫得越短，角越小",
      "所有的角都一樣大"
    ]
  },
  {
    prompt: "正方形的 4 條邊有什麼特色？",
    answer: "4 條邊都一樣長",
    options: ["4 條邊都一樣長", "只有 2 條邊一樣長", "4 條邊都不一樣長", "沒有直角"]
  },
  {
    prompt: "長方形的邊有什麼特色？",
    answer: "兩組對邊分別一樣長",
    options: ["兩組對邊分別一樣長", "4 條邊一定都一樣長", "只有 3 條邊", "沒有直角"]
  },
  {
    prompt: "我們常用哪一個工具來檢查是不是「直角」？",
    answer: "三角板的直角",
    options: ["三角板的直角", "圓規", "量杯", "天平"]
  },
  {
    prompt: "一張正方形的色紙，四個角都是什麼角？",
    answer: "直角",
    options: ["直角", "比直角小的角", "比直角大的角", "不是角"]
  },
  {
    prompt: "把一個角的兩條邊畫長一點，這個角會變大嗎？",
    answer: "不會，一樣大",
    options: ["不會，一樣大", "會變大", "會變小", "會變成直角"]
  },
  {
    prompt: "一個長方形共有幾條邊？",
    answer: "4 條邊",
    options: ["4 條邊", "3 條邊", "5 條邊", "6 條邊"]
  }
];
function genUnit5() {
  const item = pick(UNIT5_BANK);
  return buildQuestion("u5", item.prompt, item.answer, item.options);
}
function genUnit6() {
  const kind = randInt(1, 3);
  if (kind === 1) {
    const b2 = randInt(2, 9);
    const ans = randInt(2, 9);
    const a2 = b2 * ans;
    return buildQuestion(
      "u6",
      `${a2} ÷ ${b2} = ?`,
      String(ans),
      makeNumericOptions(ans, [ans + 1, ans - 1, ans + 2, Math.max(1, ans - 2)])
    );
  }
  if (kind === 2) {
    const people = randInt(2, 8);
    const each = randInt(2, 9);
    const total = people * each;
    return buildQuestion(
      "u6",
      `${total} 顆糖果平分給 ${people} 人，每人有幾顆？`,
      `${each} 顆`,
      makeNumericOptions(each, [each + 1, each - 1, each + 2, people], (n) => `${n} 顆`)
    );
  }
  const b = randInt(3, 6);
  const q = randInt(2, 5);
  const r = randInt(1, b - 1);
  const a = b * q + r;
  return buildQuestion(
    "u6",
    `${a} ÷ ${b} 的「餘數」是多少？`,
    String(r),
    makeNumericOptions(r, [0, r + 1, Math.max(0, r - 1), q, b])
  );
}
function genUnit7() {
  const kind = randInt(1, 4);
  if (kind === 1) {
    const kg = randInt(1, 6);
    const ans2 = kg * 1e3;
    return buildQuestion(
      "u7",
      `${kg} 公斤等於幾公克？`,
      `${ans2} 公克`,
      makeNumericOptions(
        ans2,
        [kg * 100, kg * 10, ans2 + 1e3, Math.max(100, ans2 - 500)],
        (n) => `${n} 公克`
      )
    );
  }
  if (kind === 2) {
    const kg = randInt(1, 4);
    const g = pick([100, 200, 300, 500, 600, 800]);
    const ans2 = kg * 1e3 + g;
    return buildQuestion(
      "u7",
      `${kg} 公斤 ${g} 公克等於幾公克？`,
      `${ans2} 公克`,
      makeNumericOptions(
        ans2,
        [ans2 + 100, ans2 - 100, kg * 100 + g, ans2 + 1e3],
        (n) => `${n} 公克`
      )
    );
  }
  if (kind === 3) {
    const kg = randInt(2, 7);
    const g = kg * 1e3;
    return buildQuestion(
      "u7",
      `${g} 公克等於幾公斤？`,
      `${kg} 公斤`,
      makeNumericOptions(kg, [kg + 1, kg - 1, kg * 10, kg + 2], (n) => `${n} 公斤`)
    );
  }
  const a = randInt(1, 4) * 100;
  const b = randInt(1, 5) * 100;
  const ans = a + b;
  return buildQuestion(
    "u7",
    `蘋果重 ${a} 公克、橘子重 ${b} 公克，合起來重幾公克？`,
    `${ans} 公克`,
    makeNumericOptions(ans, [ans + 100, Math.max(100, ans - 100), ans + 200, ans + 50], (n) => `${n} 公克`)
  );
}
function genUnit8() {
  const kind = randInt(1, 4);
  if (kind === 1) {
    const den2 = randInt(4, 9);
    const num = randInt(1, den2 - 1);
    const ans2 = `${num}/${den2}`;
    const opts = /* @__PURE__ */ new Set([ans2]);
    opts.add(`${den2}/${num}`);
    opts.add(`${Math.min(den2, num + 1)}/${den2}`);
    opts.add(`${Math.max(1, num - 1)}/${den2}`);
    opts.add(`1/${den2}`);
    opts.add(`${num}/${den2 + 1}`);
    return buildQuestion(
      "u8",
      `1 個披薩平分成 ${den2} 塊，吃了 ${num} 塊，是吃了幾個披薩？`,
      ans2,
      Array.from(opts).slice(0, 4)
    );
  }
  if (kind === 2) {
    const den2 = randInt(3, 10);
    return buildQuestion(
      "u8",
      `幾個 1/${den2} 合起來剛好等於 1？`,
      `${den2} 個`,
      makeNumericOptions(den2, [den2 - 1, den2 + 1, 1, den2 + 2], (n) => `${n} 個`)
    );
  }
  if (kind === 3) {
    const den2 = randInt(5, 9);
    const a = randInt(1, den2 - 3);
    const b = a + randInt(1, 2);
    const ans2 = `${b}/${den2}`;
    return buildQuestion(
      "u8",
      `哪一個分數比較「大」？（分母都是 ${den2}）`,
      ans2,
      [`${b}/${den2}`, `${a}/${den2}`, `${Math.max(1, a - 1)}/${den2}`, `0/${den2}`]
    );
  }
  const den = randInt(4, 8);
  const ans = `${den}/${den}`;
  return buildQuestion(
    "u8",
    `下面哪一個分數等於「1」？`,
    ans,
    [ans, `1/${den}`, `${den - 1}/${den}`, `2/${den}`]
  );
}
const UNIT9_PATTERN_BANK = [
  {
    prompt: "找規律：○ △ ○ △ ○ ( ? )",
    answer: "△",
    options: ["△", "○", "□", "★"]
  },
  {
    prompt: "找規律：★ ★ ● ★ ★ ● ★ ★ ( ? )",
    answer: "●",
    options: ["●", "★", "▲", "■"]
  },
  {
    prompt: "找規律：🔴 🔵 🟡 🔴 🔵 ( ? )",
    answer: "🟡",
    options: ["🟡", "🔴", "🔵", "🟢"]
  },
  {
    prompt: "統計表格中，畫 1 個「正」字代表幾票？",
    answer: "5 票",
    options: ["5 票", "4 票", "3 票", "10 票"]
  },
  {
    prompt: "統計表格中，畫 3 個「正」字代表幾票？",
    answer: "15 票",
    options: ["15 票", "10 票", "12 票", "20 票"]
  },
  {
    prompt: "統計表格中，2 個「正」字再多 2 畫，代表幾票？",
    answer: "12 票",
    options: ["12 票", "10 票", "14 票", "7 票"]
  }
];
function genUnit9() {
  if (Math.random() < 0.5) {
    const item = pick(UNIT9_PATTERN_BANK);
    return buildQuestion("u9", item.prompt, item.answer, item.options);
  }
  const step = pick([2, 3, 5, 10]);
  const start = randInt(1, 5) * step;
  const seq = [start, start + step, start + step * 2, start + step * 3];
  const ans = start + step * 4;
  return buildQuestion(
    "u9",
    `找數字規律：${seq.join("、")}、( ? )`,
    String(ans),
    makeNumericOptions(ans, [ans + step, ans - step, ans + 1, ans + 2])
  );
}
const ALL_UNITS = [
  "u1",
  "u2",
  "u3",
  "u4",
  "u5",
  "u6",
  "u7",
  "u8",
  "u9"
];
function gcd(a, b) {
  let x = Math.abs(a), y = Math.abs(b);
  while (y) { const t = x % y; x = y; y = t; }
  return x || 1;
}
function lcm(a, b) {
  return Math.abs(a * b) / gcd(a, b);
}
function simplifyFrac(n, d) {
  const g = gcd(n, d);
  return [n / g, d / g];
}
function fmtFrac(n, d) {
  const [sn, sd] = simplifyFrac(n, d);
  return sd === 1 ? String(sn) : `${sn}/${sd}`;
}
function makeUniqueOptions(answer, candidates) {
  const set = new Set([answer]);
  for (const c of shuffle(candidates)) {
    if (set.size >= 4) break;
    if (c && c !== answer) set.add(c);
  }
  return Array.from(set).slice(0, 4);
}
function buildKx5a(unit, prompt, answer, options, svg = "") {
  return buildQuestion(unit, prompt, answer, options, "kangxuan5a", svg);
}
// ===== 內建幾何圖形 SVG 繪製器 =====
function wrapSvg(inner, w = 260, h = 150) {
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" style="max-height:145px;display:block;" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
}
function svgRegularPoly(sides, color = "#38bdf8", showAxis = false, axisCount = 0) {
  const cx = 130, cy = 75, r = 52;
  const pts = [];
  for (let i = 0; i < sides; i++) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / sides;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  const poly = `<polygon points="${pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ")}" fill="${color}28" stroke="${color}" stroke-width="3" stroke-linejoin="round"/>`;
  const dots = pts.map((p) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="4" fill="#fde047"/>`).join("");
  let axis = "";
  if (showAxis && axisCount > 0) {
    axis = `<line x1="${cx}" y1="${cy - r - 12}" x2="${cx}" y2="${cy + r + 12}" stroke="#f43f5e" stroke-width="2" stroke-dasharray="5 4"/>`;
  }
  return wrapSvg(poly + dots + axis);
}
function svgSector(deg) {
  const cx = 130, cy = 76, r = 52;
  const rad = (deg * Math.PI) / 180;
  const x2 = cx + r * Math.cos(-rad);
  const y2 = cy + r * Math.sin(-rad);
  const large = deg > 180 ? 1 : 0;
  return wrapSvg(`
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#475569" stroke-width="2" stroke-dasharray="5 4"/>
    <path d="M ${cx} ${cy} L ${cx + r} ${cy} A ${r} ${r} 0 ${large} 0 ${x2.toFixed(1)} ${y2.toFixed(1)} Z" fill="#38bdf844" stroke="#38bdf8" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="${cx}" cy="${cy}" r="3.5" fill="#fde047"/>
    <text x="${cx + 16}" y="${cy - 10}" fill="#fde047" font-size="14" font-weight="800">${deg}°</text>
  `);
}
function svgTriangleAngles(a, b) {
  return wrapSvg(`
    <polygon points="48,125 212,125 142,26" fill="#38bdf828" stroke="#38bdf8" stroke-width="3" stroke-linejoin="round"/>
    <text x="72" y="117" fill="#fde047" font-size="15" font-weight="800">${a}°</text>
    <text x="164" y="117" fill="#fde047" font-size="15" font-weight="800">${b}°</text>
    <text x="134" y="54" fill="#fb7185" font-size="16" font-weight="900">?°</text>
  `);
}
function svgShapeSymmetry(kind) {
  if (kind === "square") return wrapSvg(`<rect x="82" y="27" width="96" height="96" fill="#38bdf828" stroke="#38bdf8" stroke-width="3"/><line x1="130" y1="14" x2="130" y2="136" stroke="#f43f5e" stroke-width="2" stroke-dasharray="5 4"/>`);
  if (kind === "rect") return wrapSvg(`<rect x="55" y="37" width="150" height="76" fill="#38bdf828" stroke="#38bdf8" stroke-width="3"/><line x1="130" y1="22" x2="130" y2="128" stroke="#f43f5e" stroke-width="2" stroke-dasharray="5 4"/>`);
  if (kind === "tri3") return svgRegularPoly(3, "#4ade80", true, 1);
  if (kind === "hex6") return svgRegularPoly(6, "#a78bfa", true, 1);
  if (kind === "circle") return wrapSvg(`<circle cx="130" cy="75" r="50" fill="#38bdf828" stroke="#38bdf8" stroke-width="3"/><line x1="130" y1="14" x2="130" y2="136" stroke="#f43f5e" stroke-width="2" stroke-dasharray="5 4"/>`);
  if (kind === "para") return wrapSvg(`<polygon points="75,35 205,35 185,115 55,115" fill="#f59e0b28" stroke="#f59e0b" stroke-width="3"/>`);
  if (kind === "iso") return wrapSvg(`<polygon points="130,22 72,126 188,126" fill="#38bdf828" stroke="#38bdf8" stroke-width="3"/><line x1="130" y1="12" x2="130" y2="136" stroke="#f43f5e" stroke-width="2" stroke-dasharray="5 4"/>`);
  return wrapSvg(`
    <polygon points="130,24 62,75 130,126 198,75" fill="#38bdf822" stroke="#38bdf8" stroke-width="2.5"/>
    <line x1="130" y1="12" x2="130" y2="138" stroke="#f43f5e" stroke-width="2.5" stroke-dasharray="5 4"/>
    <line x1="62" y1="75" x2="198" y2="75" stroke="#fde047" stroke-width="2" stroke-dasharray="3 3"/>
    <rect x="130" y="65" width="10" height="10" fill="none" stroke="#fde047" stroke-width="1.8"/>
    <circle cx="62" cy="75" r="4.5" fill="#fde047"/><text x="44" y="79" fill="#fde047" font-size="14" font-weight="800">A</text>
    <circle cx="198" cy="75" r="4.5" fill="#fde047"/><text x="206" y="79" fill="#fde047" font-size="14" font-weight="800">A'</text>
  `);
}
function svgAreaParallelogram(base, h) {
  return wrapSvg(`
    <polygon points="78,30 212,30 182,118 48,118" fill="#38bdf828" stroke="#38bdf8" stroke-width="3" stroke-linejoin="round"/>
    <line x1="78" y1="30" x2="78" y2="118" stroke="#fb7185" stroke-width="2.5" stroke-dasharray="5 4"/>
    <rect x="78" y="106" width="12" height="12" fill="none" stroke="#fb7185" stroke-width="2"/>
    <text x="115" y="140" fill="#fde047" font-size="15" font-weight="800" text-anchor="middle">底 ${base} cm</text>
    <text x="86" y="78" fill="#fb7185" font-size="14" font-weight="800">高 ${h} cm</text>
  `);
}
function svgAreaTriangle(base, h) {
  return wrapSvg(`
    <polygon points="48,118 212,118 148,26" fill="#4ade8028" stroke="#4ade80" stroke-width="3" stroke-linejoin="round"/>
    <line x1="148" y1="26" x2="148" y2="118" stroke="#fb7185" stroke-width="2.5" stroke-dasharray="5 4"/>
    <rect x="148" y="106" width="12" height="12" fill="none" stroke="#fb7185" stroke-width="2"/>
    <text x="130" y="140" fill="#fde047" font-size="15" font-weight="800" text-anchor="middle">底 ${base} cm</text>
    <text x="155" y="78" fill="#fb7185" font-size="14" font-weight="800">高 ${h} cm</text>
  `);
}
function svgAreaTrapezoid(top, bot, h) {
  return wrapSvg(`
    <polygon points="88,30 172,30 212,116 48,116" fill="#a78bfa28" stroke="#a78bfa" stroke-width="3" stroke-linejoin="round"/>
    <line x1="88" y1="30" x2="88" y2="116" stroke="#fb7185" stroke-width="2.5" stroke-dasharray="5 4"/>
    <rect x="88" y="104" width="12" height="12" fill="none" stroke="#fb7185" stroke-width="2"/>
    <text x="130" y="22" fill="#7dd3fc" font-size="14" font-weight="800" text-anchor="middle">上底 ${top} cm</text>
    <text x="130" y="138" fill="#fde047" font-size="14" font-weight="800" text-anchor="middle">下底 ${bot} cm</text>
    <text x="95" y="78" fill="#fb7185" font-size="14" font-weight="800">高 ${h} cm</text>
  `);
}
function svgSolid(kind) {
  if (kind === "prism4") return wrapSvg(`
    <polygon points="82,42 158,42 182,24 106,24" fill="#38bdf844" stroke="#38bdf8" stroke-width="2.5"/>
    <rect x="82" y="42" width="76" height="82" fill="#38bdf824" stroke="#38bdf8" stroke-width="2.5"/>
    <polygon points="158,42 182,24 182,106 158,124" fill="#38bdf833" stroke="#38bdf8" stroke-width="2.5"/>
    <line x1="106" y1="24" x2="106" y2="106" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="4 3"/>
    <line x1="82" y1="124" x2="106" y2="106" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="4 3"/>
    <line x1="106" y1="106" x2="182" y2="106" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="4 3"/>
  `);
  if (kind === "prism5") return wrapSvg(`
    <polygon points="130,18 176,32 162,52 98,52 84,32" fill="#38bdf844" stroke="#38bdf8" stroke-width="2.5"/>
    <polyline points="84,32 84,106 98,126 162,126 176,106 176,32" fill="#38bdf822" stroke="#38bdf8" stroke-width="2.5"/>
    <line x1="98" y1="52" x2="98" y2="126" stroke="#38bdf8" stroke-width="2.5"/>
    <line x1="162" y1="52" x2="162" y2="126" stroke="#38bdf8" stroke-width="2.5"/>
    <line x1="130" y1="18" x2="130" y2="92" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="4 3"/>
  `);
  if (kind === "pyramid4") return wrapSvg(`
    <polygon points="130,20 72,116 158,126 196,94" fill="#fbbf2424" stroke="#fbbf24" stroke-width="2.5" stroke-linejoin="round"/>
    <line x1="130" y1="20" x2="158" y2="126" stroke="#fbbf24" stroke-width="2.5"/>
    <line x1="130" y1="20" x2="112" y2="88" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="4 3"/>
    <line x1="72" y1="116" x2="112" y2="88" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="4 3"/>
    <line x1="112" y1="88" x2="196" y2="94" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="4 3"/>
  `);
  if (kind === "pyramid3") return wrapSvg(`
    <polygon points="130,20 72,116 188,116" fill="#4ade8024" stroke="#4ade80" stroke-width="2.5" stroke-linejoin="round"/>
    <line x1="130" y1="20" x2="138" y2="130" stroke="#4ade80" stroke-width="2.5"/>
    <line x1="72" y1="116" x2="138" y2="130" stroke="#4ade80" stroke-width="2.5"/>
    <line x1="188" y1="116" x2="138" y2="130" stroke="#4ade80" stroke-width="2.5"/>
  `);
  if (kind === "cylinder") return wrapSvg(`
    <ellipse cx="130" cy="36" rx="46" ry="15" fill="#38bdf844" stroke="#38bdf8" stroke-width="2.5"/>
    <path d="M 84 36 L 84 114 A 46 15 0 0 0 176 114 L 176 36" fill="#38bdf822" stroke="#38bdf8" stroke-width="2.5"/>
    <ellipse cx="130" cy="114" rx="46" ry="15" fill="none" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="4 3"/>
  `);
  if (kind === "cone") return wrapSvg(`
    <path d="M 130 22 L 80 116 A 50 15 0 0 0 180 116 Z" fill="#f472b628" stroke="#f472b6" stroke-width="2.5" stroke-linejoin="round"/>
    <ellipse cx="130" cy="116" rx="50" ry="15" fill="none" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="4 3"/>
  `);
  return wrapSvg(`
    <defs><radialGradient id="sg" cx="35%" cy="35%" r="65%"><stop offset="0%" stop-color="#bae6fd"/><stop offset="45%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#1e3a8a"/></radialGradient></defs>
    <circle cx="130" cy="75" r="52" fill="url(#sg)" stroke="#7dd3fc" stroke-width="2"/>
    <ellipse cx="130" cy="75" rx="52" ry="16" fill="none" stroke="#fde047" stroke-width="2" stroke-dasharray="5 4"/>
  `);
}
// 康軒五上 第 1 單元：多位小數與加減
function genKx5aUnit1() {
  const kind = randInt(1, 4);
  if (kind === 1) {
    const ones = randInt(1, 8), tenths = randInt(1, 9), hund = randInt(0, 9), thou = randInt(1, 9);
    const numStr = `${ones}.${tenths}${hund}${thou}`;
    const askPlace = pick([
      { name: "十分位", val: tenths },
      { name: "百分位", val: hund },
      { name: "千分位", val: thou }
    ]);
    return buildKx5a("u1", `小數 ${numStr} 中，「${askPlace.name}」的數字是多少？`, String(askPlace.val),
      makeNumericOptions(askPlace.val, [ones, tenths, hund, thou, (askPlace.val + 1) % 10, (askPlace.val + 2) % 10]));
  }
  if (kind === 2) {
    const cnt = pick([5, 12, 25, 36, 48, 75, 120, 250]);
    const ans = (cnt / 1000).toString();
    const cands = [(cnt / 100).toString(), (cnt / 10).toString(), ((cnt + 10) / 1000).toString(), ((cnt + 1) / 1000).toString()];
    return buildKx5a("u1", `${cnt} 個 0.001 合起來是多少？`, ans, makeUniqueOptions(ans, cands));
  }
  if (kind === 3) {
    const isAdd = Math.random() < 0.55;
    if (isAdd) {
      const a = randInt(105, 485) / 100;
      const b = randInt(105, 395) / 1000;
      const ansNum = Math.round((a + b) * 1000) / 1000;
      const ans = String(ansNum);
      return buildKx5a("u1", `${a} + ${b} = ?`, ans, makeUniqueOptions(ans, [
        String(Math.round((ansNum + 0.1) * 1000) / 1000),
        String(Math.round((ansNum + 0.01) * 1000) / 1000),
        String(Math.round(Math.max(0.001, ansNum - 0.1) * 1000) / 1000),
        String(Math.round((ansNum + 0.002) * 1000) / 1000)
      ]));
    }
    const a = randInt(32, 79) / 10;
    const b = randInt(105, 295) / 100;
    const ansNum = Math.round((a - b) * 100) / 100;
    const ans = String(ansNum);
    return buildKx5a("u1", `${a} − ${b} = ?`, ans, makeUniqueOptions(ans, [
      String(Math.round((ansNum + 0.1) * 100) / 100),
      String(Math.round(Math.max(0.01, ansNum - 0.1) * 100) / 100),
      String(Math.round((ansNum + 0.05) * 100) / 100),
      String(Math.round((ansNum + 1) * 100) / 100)
    ]));
  }
  const base = randInt(1, 9);
  const t1 = randInt(1, 8);
  const t2 = pick([2, 3, 4, 6, 7, 8]);
  const t3 = randInt(1, 9);
  const raw = `${base}.${t1}${t2}${t3}`;
  const rounded = (Math.round(Number(raw) * 10) / 10).toFixed(1);
  return buildKx5a("u1", `把 ${raw} 用四捨五入法取概數到小數第一位是多少？`, rounded, makeUniqueOptions(rounded, [
    `${base}.${t1}`,
    `${base}.${Math.min(9, t1 + 1)}`,
    `${base}.${Math.max(0, t1 - 1)}`,
    `${base}.${t1}${t2}`
  ]));
}
// 康軒五上 第 2 單元：因數與公因數
function genKx5aUnit2() {
  const kind = randInt(1, 4);
  if (kind === 1) {
    const target = pick([18, 24, 28, 30, 32, 36, 42, 48]);
    const factors = [];
    const nonFactors = [];
    for (let i = 2; i <= target / 2; i++) {
      if (target % i === 0) factors.push(i);
      else nonFactors.push(i);
    }
    const ans = pick(factors);
    return buildKx5a("u2", `下面哪一個數是 ${target} 的因數？`, String(ans),
      makeNumericOptions(ans, nonFactors.slice(0, 8)));
  }
  if (kind === 2) {
    const n = pick([6, 8, 9, 10, 12, 14, 15, 16, 18, 20, 24]);
    let count = 0;
    for (let i = 1; i <= n; i++) if (n % i === 0) count++;
    return buildKx5a("u2", `數字 ${n} 共有幾個因數？`, `${count} 個`,
      makeNumericOptions(count, [count + 1, count - 1, count + 2, Math.max(2, count - 2)], (x) => `${x} 個`));
  }
  if (kind === 3) {
    const pair = pick([[12, 18], [16, 24], [18, 27], [20, 30], [24, 36], [15, 25], [14, 21], [28, 42]]);
    const g = gcd(pair[0], pair[1]);
    return buildKx5a("u2", `${pair[0]} 和 ${pair[1]} 的「最大公因數」是多少？`, String(g),
      makeNumericOptions(g, [g * 2, Math.max(1, Math.floor(g / 2)), g + 2, g + 3, 1]));
  }
  const pair = pick([[12, 18], [16, 24], [20, 28], [18, 30], [15, 20]]);
  const g = gcd(pair[0], pair[1]);
  return buildKx5a("u2", `把 ${pair[0]} 顆蘋果和 ${pair[1]} 顆橘子平分裝袋，每袋兩種水果都剛好一樣多，最多可裝成幾袋？`, `${g} 袋`,
    makeNumericOptions(g, [g * 2, Math.max(1, g - 1), g + 1, g + 2], (x) => `${x} 袋`));
}
// 康軒五上 第 3 單元：倍數與公倍數（含 2、3、5、10 的倍數）
function genKx5aUnit3() {
  const kind = randInt(1, 4);
  if (kind === 1) {
    const mult3 = pick([42, 51, 63, 72, 84, 96, 114, 123, 135, 147]);
    const non3 = [mult3 + 1, mult3 + 2, mult3 - 1, mult3 + 4, mult3 - 2].filter((n) => n % 3 !== 0);
    return buildKx5a("u3", `下面哪一個數是「3 的倍數」？`, String(mult3), makeNumericOptions(mult3, non3));
  }
  if (kind === 2) {
    const ans = pick([30, 40, 50, 60, 70, 80, 90, 120]);
    return buildKx5a("u3", `下面哪一個數「同時是 2 和 5 的倍數」？`, String(ans),
      makeNumericOptions(ans, [ans + 2, ans + 5, ans - 5, ans + 4, ans - 2]));
  }
  if (kind === 3) {
    const pair = pick([[4, 6], [6, 8], [6, 9], [8, 12], [5, 8], [9, 12], [6, 10], [4, 10]]);
    const l = lcm(pair[0], pair[1]);
    return buildKx5a("u3", `${pair[0]} 和 ${pair[1]} 的「最小公倍數」是多少？`, String(l),
      makeNumericOptions(l, [pair[0] * pair[1], l * 2, Math.max(2, l - pair[0]), l + pair[1], gcd(pair[0], pair[1])]));
  }
  const base = pick([6, 7, 8, 9]);
  const limit = pick([50, 60, 70]);
  const ans = Math.floor(limit / base) * base;
  return buildKx5a("u3", `在 1～${limit} 中，${base} 的「最大倍數」是多少？`, String(ans),
    makeNumericOptions(ans, [ans - base, ans + 1, ans - 1, limit]));
}
// 康軒五上 第 4 單元：擴分、約分與通分
function genKx5aUnit4() {
  const kind = randInt(1, 4);
  if (kind === 1) {
    const a = randInt(2, 5), b = pick([3, 4, 5, 6, 7, 8].filter((x) => x > a && gcd(a, x) === 1));
    const ans = `${a}/${b} 個`;
    return buildKx5a("u4", `把 ${a} 個大餅平分給 ${b} 人，每人可以分到幾個大餅？`, ans,
      makeUniqueOptions(ans, [`${b}/${a} 個`, `1/${b} 個`, `${a}/${b + 1} 個`, `${a + 1}/${b} 個`]));
  }
  if (kind === 2) {
    const n = randInt(1, 4), d = pick([3, 4, 5, 6, 7].filter((x) => x > n && gcd(n, x) === 1));
    const k = randInt(2, 5);
    const ans = n * k;
    return buildKx5a("u4", `把 ${n}/${d} 擴分成分母是 ${d * k} 的分數，分子會變成多少？`, String(ans),
      makeNumericOptions(ans, [n + k, d * k, ans + 1, Math.max(1, ans - 1), n * (k + 1)]));
  }
  if (kind === 3) {
    const [sn, sd] = pick([[1, 2], [1, 3], [2, 3], [3, 4], [2, 5], [3, 5], [4, 5], [5, 6]]);
    const k = randInt(2, 5);
    const ans = `${sn}/${sd}`;
    return buildKx5a("u4", `把 ${sn * k}/${sd * k} 約分後，等於下面哪一個最簡分數？`, ans,
      makeUniqueOptions(ans, [`${sn}/${sd + 1}`, `${Math.min(sd - 1, sn + 1)}/${sd}`, `${sd}/${sn}`, `${sn * 2}/${sd * 2}`]));
  }
  const pair = pick([
    { a: "2/3", b: "3/5", big: "2/3" },
    { a: "3/4", b: "5/7", big: "3/4" },
    { a: "5/6", b: "4/5", big: "5/6" },
    { a: "3/5", b: "4/7", big: "3/5" },
    { a: "5/8", b: "2/3", big: "2/3" },
    { a: "4/9", b: "1/2", big: "1/2" }
  ]);
  const small = pair.big === pair.a ? pair.b : pair.a;
  return buildKx5a("u4", `比較分數大小：${pair.a} 和 ${pair.b} 哪一個比較大？`, pair.big,
    [pair.big, small, "一樣大", "無法比較"]);
}
// 康軒五上 第 5 單元：多邊形與扇形
const KX5A_UNIT5_BANK = [
  { prompt: "下面哪一組長度「可以」圍成一個三角形？", answer: "3cm、4cm、5cm", options: ["3cm、4cm、5cm", "2cm、3cm、6cm", "2cm、2cm、5cm", "1cm、4cm、5cm"], svg: () => svgRegularPoly(3, "#4ade80") },
  { prompt: "下面哪一組長度「不能」圍成三角形？", answer: "3cm、4cm、8cm", options: ["3cm、4cm、8cm", "4cm、5cm、6cm", "5cm、5cm、5cm", "3cm、5cm、7cm"], svg: () => svgRegularPoly(3, "#fb7185") },
  { prompt: "一個多邊形要符合什麼條件才叫做「正多邊形」？", answer: "每條邊一樣長，且每個角一樣大", options: ["每條邊一樣長，且每個角一樣大", "只要每條邊一樣長就好", "只要每個角一樣大就好", "必須有 4 條邊以上"], svg: () => svgRegularPoly(5, "#38bdf8") },
  { prompt: "任何一個三角形的三個內角加起來是幾度？", answer: "180°", options: ["180°", "90°", "270°", "360°"], svg: () => svgRegularPoly(3, "#38bdf8") },
  { prompt: "任何一個四邊形的四個內角加起來是幾度？", answer: "360°", options: ["360°", "180°", "270°", "540°"], svg: () => svgRegularPoly(4, "#a78bfa") },
  { prompt: "正三角形的每一個內角都是幾度？", answer: "60°", options: ["60°", "45°", "90°", "120°"], svg: () => svgRegularPoly(3, "#4ade80") },
  { prompt: "如圖，1/4 圓的扇形，它的圓心角是幾度？", answer: "90°", options: ["90°", "60°", "120°", "45°"], svg: () => svgSector(90) },
  { prompt: "如圖，1/6 圓的扇形，它的圓心角是幾度？", answer: "60°", options: ["60°", "45°", "90°", "120°"], svg: () => svgSector(60) },
  { prompt: "如圖，圓心角 120° 的扇形，是幾分之幾圓？", answer: "1/3 圓", options: ["1/3 圓", "1/4 圓", "1/6 圓", "1/2 圓"], svg: () => svgSector(120) },
  { prompt: "如圖，由 6 條直線邊圍成的六邊形，共有幾個頂點？", answer: "6 個", options: ["6 個", "5 個", "7 個", "8 個"], svg: () => svgRegularPoly(6, "#38bdf8") }
];
function genKx5aUnit5() {
  if (Math.random() < 0.65) {
    const item = pick(KX5A_UNIT5_BANK);
    return buildKx5a("u5", item.prompt, item.answer, item.options, item.svg ? item.svg() : "");
  }
  const a = pick([35, 40, 45, 50, 55, 65, 70]);
  const b = pick([40, 50, 55, 60, 65, 75]);
  const c = 180 - a - b;
  return buildKx5a("u5", `如圖，三角形兩個內角分別是 ${a}° 和 ${b}°，第三個角是幾度？`, `${c}°`,
    makeNumericOptions(c, [c + 10, Math.max(10, c - 10), 180 - a, 90 - Math.abs(a - b)], (n) => `${n}°`),
    svgTriangleAngles(a, b));
}
// 康軒五上 第 6 單元：異分母分數的加減
function genKx5aUnit6() {
  const problems = [
    { q: "1/2 + 1/3 = ?", n: 5, d: 6 },
    { q: "1/2 + 1/4 = ?", n: 3, d: 4 },
    { q: "1/3 + 1/4 = ?", n: 7, d: 12 },
    { q: "1/4 + 1/6 = ?", n: 5, d: 12 },
    { q: "2/3 + 1/4 = ?", n: 11, d: 12 },
    { q: "1/2 + 1/5 = ?", n: 7, d: 10 },
    { q: "1/3 + 1/6 = ?", n: 1, d: 2 },
    { q: "2/5 + 1/2 = ?", n: 9, d: 10 },
    { q: "1/2 − 1/3 = ?", n: 1, d: 6 },
    { q: "3/4 − 1/3 = ?", n: 5, d: 12 },
    { q: "5/6 − 1/4 = ?", n: 7, d: 12 },
    { q: "3/5 − 1/2 = ?", n: 1, d: 10 },
    { q: "2/3 − 1/6 = ?", n: 1, d: 2 },
    { q: "7/8 − 1/4 = ?", n: 5, d: 8 },
    { q: "5/6 − 1/3 = ?", n: 1, d: 2 },
    { q: "4/5 − 1/2 = ?", n: 3, d: 10 }
  ];
  const item = pick(problems);
  const ans = fmtFrac(item.n, item.d);
  const cands = [
    fmtFrac(item.n + 1, item.d),
    fmtFrac(Math.max(1, item.n - 1), item.d),
    fmtFrac(item.n, item.d + 1),
    fmtFrac(item.n + 2, item.d + 2),
    `${item.n}/${item.d + 2}`
  ];
  return buildKx5a("u6", item.q, ans, makeUniqueOptions(ans, cands));
}
// 康軒五上 第 7 單元：線對稱圖形
const KX5A_UNIT7_BANK = [
  { prompt: "如圖，正方形共有幾條對稱軸？", answer: "4 條", options: ["4 條", "2 條", "1 條", "8 條"], kind: "square" },
  { prompt: "如圖，長方形（非正方形）共有幾條對稱軸？", answer: "2 條", options: ["2 條", "4 條", "1 條", "0 條"], kind: "rect" },
  { prompt: "如圖，正三角形共有幾條對稱軸？", answer: "3 條", options: ["3 條", "1 條", "2 條", "6 條"], kind: "tri3" },
  { prompt: "如圖，正六邊形共有幾條對稱軸？", answer: "6 條", options: ["6 條", "3 條", "12 條", "4 條"], kind: "hex6" },
  { prompt: "如圖，圓形共有幾條對稱軸？", answer: "無限多條", options: ["無限多條", "4 條", "2 條", "1 條"], kind: "circle" },
  { prompt: "如圖，一般的平行四邊形（非長方形、非菱形）有幾條對稱軸？", answer: "0 條", options: ["0 條", "2 條", "4 條", "1 條"], kind: "para" },
  { prompt: "如圖，線對稱圖形中，對稱點 A 和 A' 的連線與對稱軸有什麼關係？", answer: "互相垂直，且到對稱軸距離相等", options: ["互相垂直，且到對稱軸距離相等", "互相平行", "長度一定等於對稱軸", "沒有任何關係"], kind: "points" },
  { prompt: "線對稱圖形對摺後完全重合的邊，稱為對稱邊，它們的長度如何？", answer: "一樣長", options: ["一樣長", "左邊比較長", "相差 1 公分", "不一定相等"], kind: "points" },
  { prompt: "英文字母「A、H、M、N」中，哪一個「不是」線對稱圖形？", answer: "N", options: ["N", "A", "H", "M"], kind: "points" },
  { prompt: "如圖，等腰三角形（非正三角形）有幾條對稱軸？", answer: "1 條", options: ["1 條", "2 條", "3 條", "0 條"], kind: "iso" }
];
function genKx5aUnit7() {
  const item = pick(KX5A_UNIT7_BANK);
  return buildKx5a("u7", item.prompt, item.answer, item.options, svgShapeSymmetry(item.kind));
}
// 康軒五上 第 8 單元：整數四則運算
function genKx5aUnit8() {
  const kind = randInt(1, 4);
  if (kind === 1) {
    const a = randInt(12, 45), b = randInt(3, 9), c = randInt(3, 8);
    const ans = a + b * c;
    return buildKx5a("u8", `${a} + ${b} × ${c} = ?`, String(ans),
      makeNumericOptions(ans, [(a + b) * c, ans + 10, Math.max(1, ans - 10), a + b + c]));
  }
  if (kind === 2) {
    const k = randInt(4, 18);
    const d1 = pick([4, 5, 25]);
    const d2 = d1 === 25 ? 4 : d1 === 5 ? 2 : 5;
    const total = k * d1 * d2;
    return buildKx5a("u8", `巧算連除：${total} ÷ ${d1} ÷ ${d2} = ?`, String(k),
      makeNumericOptions(k, [k * 10, k + 2, Math.max(1, k - 2), k * 2]));
  }
  if (kind === 3) {
    const base = randInt(12, 48);
    const m1 = pick([3, 4, 6, 7]), m2 = 10 - m1;
    const ans = base * 10;
    return buildKx5a("u8", `用分配律巧算：${base} × ${m1} + ${base} × ${m2} = ?`, String(ans),
      makeNumericOptions(ans, [ans + base, ans - base, base * m1, ans + 10]));
  }
  const avg = randInt(75, 95);
  const diff = pick([4, 6, 8, 10]);
  const s1 = avg - diff, s2 = avg, s3 = avg + diff;
  return buildKx5a("u8", `小明三次數學小考分別得 ${s1}、${s2}、${s3} 分，平均是幾分？`, `${avg} 分`,
    makeNumericOptions(avg, [avg + 2, avg - 2, avg + 5, avg - 5], (n) => `${n} 分`));
}
// 康軒五上 第 9 單元：面積
function genKx5aUnit9() {
  const kind = randInt(1, 4);
  if (kind === 1) {
    const base = randInt(6, 18), h = randInt(4, 12);
    const ans = base * h;
    return buildKx5a("u9", `如圖，平行四邊形的面積是多少？`, `${ans} 平方公分`,
      makeNumericOptions(ans, [Math.floor(ans / 2), (base + h) * 2, ans + base, Math.max(4, ans - h)], (n) => `${n} 平方公分`),
      svgAreaParallelogram(base, h));
  }
  if (kind === 2) {
    const base = randInt(4, 10) * 2, h = randInt(5, 13);
    const ans = base * h / 2;
    return buildKx5a("u9", `如圖，三角形的面積是多少？`, `${ans} 平方公分`,
      makeNumericOptions(ans, [base * h, ans + base, Math.max(4, ans - 10), base + h], (n) => `${n} 平方公分`),
      svgAreaTriangle(base, h));
  }
  if (kind === 3) {
    const top = randInt(4, 10), bot = top + randInt(2, 8);
    const h = randInt(3, 6) * 2;
    const ans = (top + bot) * h / 2;
    return buildKx5a("u9", `如圖，梯形的面積是多少？`, `${ans} 平方公分`,
      makeNumericOptions(ans, [(top + bot) * h, top * bot, ans + h, Math.max(6, ans - h)], (n) => `${n} 平方公分`),
      svgAreaTrapezoid(top, bot, h));
  }
  const formulas = [
    { prompt: "三角形的面積計算公式是什麼？", answer: "底 × 高 ÷ 2", options: ["底 × 高 ÷ 2", "底 × 高", "(底 + 高) × 2", "底 × 高 × 2"], svg: svgAreaTriangle("?", "?") },
    { prompt: "梯形的面積計算公式是什麼？", answer: "(上底 + 下底) × 高 ÷ 2", options: ["(上底 + 下底) × 高 ÷ 2", "(上底 + 下底) × 高", "上底 × 下底 ÷ 2", "上底 × 高 ÷ 2"], svg: svgAreaTrapezoid("?", "?", "?") },
    { prompt: "平行四邊形的面積計算公式是什麼？", answer: "底 × 高", options: ["底 × 高", "底 × 高 ÷ 2", "(底 + 高) × 2", "底 + 高"], svg: svgAreaParallelogram("?", "?") }
  ];
  const f = pick(formulas);
  return buildKx5a("u9", f.prompt, f.answer, f.options, f.svg);
}
// 康軒五上 第 10 單元：柱體、錐體和球
const KX5A_UNIT10_BANK = [
  { prompt: "如圖，角柱的「側面」都是什麼形狀？", answer: "長方形", options: ["長方形", "三角形", "圓形", "梯形"], kind: "prism4" },
  { prompt: "如圖，角錐的「側面」都是什麼形狀？", answer: "三角形", options: ["三角形", "長方形", "正方形", "圓形"], kind: "pyramid4" },
  { prompt: "如圖，五角柱共有幾個面？", answer: "7 個面", options: ["7 個面", "5 個面", "6 個面", "10 個面"], kind: "prism5" },
  { prompt: "六角柱共有幾個頂點？", answer: "12 個頂點", options: ["12 個頂點", "6 個頂點", "8 個頂點", "18 個頂點"], kind: "prism5" },
  { prompt: "如圖，四角柱共有幾條邊？", answer: "12 條邊", options: ["12 條邊", "8 條邊", "6 條邊", "10 條邊"], kind: "prism4" },
  { prompt: "五角錐共有幾個頂點？", answer: "6 個頂點", options: ["6 個頂點", "5 個頂點", "10 個頂點", "7 個頂點"], kind: "pyramid4" },
  { prompt: "如圖，四角錐共有幾個面？", answer: "5 個面", options: ["5 個面", "4 個面", "6 個面", "8 個面"], kind: "pyramid4" },
  { prompt: "如圖，三角錐共有幾條邊？", answer: "6 條邊", options: ["6 條邊", "4 條邊", "9 條邊", "3 條邊"], kind: "pyramid3" },
  { prompt: "如圖，圓柱的展開圖是由哪些圖形組成的？", answer: "2 個圓形和 1 個長方形", options: ["2 個圓形和 1 個長方形", "1 個圓形和 1 個扇形", "2 個圓形和 1 個三角形", "1 個圓形和 2 個長方形"], kind: "cylinder" },
  { prompt: "如圖，圓錐的展開圖是由哪些圖形組成的？", answer: "1 個圓形和 1 個扇形", options: ["1 個圓形和 1 個扇形", "2 個圓形和 1 個長方形", "1 個圓形和 1 個長方形", "2 個扇形"], kind: "cone" },
  { prompt: "如圖，用刀子將一顆球切開，切面一定是什麼形狀？", answer: "圓形", options: ["圓形", "橢圓形", "正方形", "三角形"], kind: "sphere" }
];
function genKx5aUnit10() {
  const item = pick(KX5A_UNIT10_BANK);
  return buildKx5a("u10", item.prompt, item.answer, item.options, svgSolid(item.kind));
}
function generateMathQuestion(selectedUnits, curriculum = "hanlin3a") {
  const units = normalizeMathUnits(selectedUnits, curriculum);
  const unit = pick(units);
  if (curriculum === "kangxuan5a") {
    switch (unit) {
      case "u1": return genKx5aUnit1();
      case "u2": return genKx5aUnit2();
      case "u3": return genKx5aUnit3();
      case "u4": return genKx5aUnit4();
      case "u5": return genKx5aUnit5();
      case "u6": return genKx5aUnit6();
      case "u7": return genKx5aUnit7();
      case "u8": return genKx5aUnit8();
      case "u9": return genKx5aUnit9();
      case "u10": return genKx5aUnit10();
      default: return genKx5aUnit1();
    }
  }
  switch (unit) {
    case "u1":
      return genUnit1();
    case "u2":
      return genUnit2();
    case "u3":
      return genUnit3();
    case "u4":
      return genUnit4();
    case "u5":
      return genUnit5();
    case "u6":
      return genUnit6();
    case "u7":
      return genUnit7();
    case "u8":
      return genUnit8();
    case "u9":
      return genUnit9();
    default:
      return genUnit1();
  }
}
const OPPOSITE_DIR = {
  up: "down",
  down: "up",
  left: "right",
  right: "left"
};
const DIR_DELTA = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 }
};
function generateRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}
function getTableNames(curriculum) {
  return curriculum === "kangxuan5a"
    ? { matches: "snake_kx5a_matches", scores: "snake_kx5a_scores" }
    : { matches: "snake1123_matches", scores: "snake1123_scores" };
}
async function ensureD1Schema(db, curriculum = "hanlin3a") {
  const tables = getTableNames(curriculum);
  await db.batch([
    db.prepare(`
      CREATE TABLE IF NOT EXISTS ${tables.matches} (
        id TEXT PRIMARY KEY,
        room_code TEXT NOT NULL,
        math_ops TEXT NOT NULL,
        duration_sec INTEGER NOT NULL,
        player_count INTEGER NOT NULL,
        ended_at TEXT NOT NULL
      )
    `),
    db.prepare(`
      CREATE TABLE IF NOT EXISTS ${tables.scores} (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        match_id TEXT NOT NULL,
        room_code TEXT NOT NULL,
        player_name TEXT NOT NULL,
        score INTEGER NOT NULL,
        resources_collected INTEGER NOT NULL,
        math_correct INTEGER NOT NULL,
        math_total INTEGER NOT NULL,
        rank INTEGER NOT NULL,
        created_at TEXT NOT NULL
      )
    `)
  ]);
}
class SnakeRoom extends DurableObject {
  roomCode = "";
  curriculum = "hanlin3a";
  phase = "lobby";
  settings = {
    maxPlayers: 8,
    mathUnit: "u1",
    mathUnits: ["u1"],
    durationSec: 180
  };
  players = /* @__PURE__ */ new Map();
  resources = [];
  nextResourceId = 1;
  endsAtMs = 0;
  rankings = [];
  hostSockets = /* @__PURE__ */ new Set();
  playerSockets = /* @__PURE__ */ new Map();
  tickTimer = null;
  constructor(ctx, env) {
    super(ctx, env);
  }
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname.endsWith("/init")) {
      const code2 = url.searchParams.get("code") || "";
      if (code2) this.roomCode = code2.toUpperCase();
      const cur = url.searchParams.get("curriculum");
      if (cur) this.curriculum = normalizeCurriculum(cur);
      return Response.json({ ok: true, roomCode: this.roomCode, curriculum: this.curriculum });
    }
    if (url.pathname.endsWith("/info")) {
      return Response.json({
        roomCode: this.roomCode,
        phase: this.phase,
        settings: this.settings,
        playerCount: this.players.size
      });
    }
    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("Expected WebSocket upgrade", { status: 426 });
    }
    const role = url.searchParams.get("role") || "player";
    const code = url.searchParams.get("code") || this.roomCode;
    if (code && !this.roomCode) {
      this.roomCode = code.toUpperCase();
    }
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    server.accept();
    if (role === "host") {
      this.handleHostSocket(server);
    } else {
      const rawName = (url.searchParams.get("name") || "").trim().slice(0, 14);
      const requestedId = (url.searchParams.get("playerId") || "").trim();
      this.handlePlayerSocket(server, rawName, requestedId);
    }
    return new Response(null, { status: 101, webSocket: client });
  }
  handleHostSocket(ws) {
    this.hostSockets.add(ws);
    this.safeSend(ws, { type: "welcome", role: "host", roomCode: this.roomCode });
    this.safeSend(ws, { type: "state", state: this.getSnapshot() });
    ws.addEventListener("message", (event) => {
      try {
        const msg = JSON.parse(String(event.data));
        this.onHostMessage(msg);
      } catch {
      }
    });
    ws.addEventListener("close", () => {
      this.hostSockets.delete(ws);
    });
    ws.addEventListener("error", () => {
      this.hostSockets.delete(ws);
    });
  }
  handlePlayerSocket(ws, rawName, requestedId) {
    if (!rawName && !requestedId) {
      this.safeSend(ws, { type: "preview_state", state: this.getSnapshot() });
      this.playerSockets.set(ws, "__preview__");
      ws.addEventListener("message", (event) => {
        try {
          const msg = JSON.parse(String(event.data));
          if (msg.type === "join" && typeof msg.name === "string") {
            const clean = msg.name.trim().slice(0, 14);
            if (!clean) {
              this.safeSend(ws, { type: "error", message: "請輸入你的名字！" });
              return;
            }
            this.attachPlayer(ws, clean, typeof msg.playerId === "string" ? msg.playerId : "");
          } else {
            const pid = this.playerSockets.get(ws);
            if (pid && pid !== "__preview__") {
              this.onPlayerMessage(ws, pid, msg);
            }
          }
        } catch {
        }
      });
      ws.addEventListener("close", () => this.onPlayerClose(ws));
      ws.addEventListener("error", () => this.onPlayerClose(ws));
      return;
    }
    this.attachPlayer(ws, rawName || "小蛇玩家", requestedId);
    ws.addEventListener("message", (event) => {
      try {
        const msg = JSON.parse(String(event.data));
        const pid = this.playerSockets.get(ws);
        if (pid && pid !== "__preview__") {
          this.onPlayerMessage(ws, pid, msg);
        }
      } catch {
      }
    });
    ws.addEventListener("close", () => this.onPlayerClose(ws));
    ws.addEventListener("error", () => this.onPlayerClose(ws));
  }
  attachPlayer(ws, name, requestedId) {
    let player = requestedId ? this.players.get(requestedId) : void 0;
    if (player) {
      player.connected = true;
      if (name) player.name = name;
      for (const [sock, pid] of this.playerSockets.entries()) {
        if (pid === player.id && sock !== ws) {
          this.playerSockets.delete(sock);
          try {
            sock.close(1e3, "Replaced by new session");
          } catch {
          }
        }
      }
      this.playerSockets.set(ws, player.id);
    } else {
      if (this.players.size >= this.settings.maxPlayers) {
        this.safeSend(ws, {
          type: "error",
          message: `房間人數已滿（上限 ${this.settings.maxPlayers} 人）`
        });
        return;
      }
      const id = crypto.randomUUID().slice(0, 8);
      const color = this.pickAvailableColor();
      player = {
        id,
        name,
        color,
        connected: true,
        score: 0,
        resourcesCollected: 0,
        resourceProgress: 0,
        mathCorrect: 0,
        mathTotal: 0,
        pendingQuestion: null,
        invulnerableTicks: 15,
        dir: "right",
        nextDir: "right",
        growPending: 0,
        segments: []
      };
      if (this.phase === "playing") {
        this.spawnSnake(player);
      }
      this.players.set(id, player);
      this.playerSockets.set(ws, id);
    }
    this.safeSend(ws, {
      type: "welcome",
      role: "player",
      roomCode: this.roomCode,
      playerId: player.id,
      playerName: player.name,
      color: player.color
    });
    if (player.pendingQuestion) {
      const { answer: _hidden, ...publicQ } = player.pendingQuestion;
      this.safeSend(ws, { type: "math_question", question: publicQ });
    }
    this.broadcastState();
  }
  onPlayerClose(ws) {
    const pid = this.playerSockets.get(ws);
    this.playerSockets.delete(ws);
    if (!pid || pid === "__preview__") return;
    const player = this.players.get(pid);
    if (!player) return;
    if (this.phase === "lobby") {
      this.players.delete(pid);
    } else {
      player.connected = false;
    }
    this.broadcastState();
  }
  onHostMessage(msg) {
    switch (msg.type) {
      case "update_settings": {
        if (this.phase !== "lobby") return;
        const maxPlayers = Number(msg.maxPlayers);
        if (Number.isFinite(maxPlayers)) {
          this.settings.maxPlayers = Math.max(2, Math.min(8, Math.round(maxPlayers)));
        }
        const durationSec = Number(msg.durationSec);
        if (Number.isFinite(durationSec)) {
          this.settings.durationSec = Math.max(30, Math.min(600, Math.round(durationSec)));
        }
        if (Array.isArray(msg.mathUnits)) {
          const normalized = normalizeMathUnits(msg.mathUnits, this.curriculum);
          this.settings.mathUnits = normalized;
          this.settings.mathUnit = normalized.join(",");
        } else if (typeof msg.mathUnit === "string") {
          const normalized = normalizeMathUnits(msg.mathUnit, this.curriculum);
          this.settings.mathUnits = normalized;
          this.settings.mathUnit = normalized.join(",");
        }
        this.broadcastState();
        break;
      }
      case "kick_player": {
        const targetId = String(msg.playerId || "");
        if (!targetId || !this.players.has(targetId)) return;
        this.players.delete(targetId);
        for (const [sock, pid] of this.playerSockets.entries()) {
          if (pid === targetId) {
            this.safeSend(sock, {
              type: "kicked",
              message: "房主已將你移出房間。"
            });
            this.playerSockets.delete(sock);
            try {
              sock.close(4001, "Kicked by host");
            } catch {
            }
          }
        }
        this.broadcastState();
        break;
      }
      case "start_game": {
        if (this.phase !== "lobby") return;
        this.startGame();
        break;
      }
      case "end_game": {
        if (this.phase === "playing") {
          void this.finishGame();
        }
        break;
      }
      case "reset_lobby": {
        this.stopTickLoop();
        this.phase = "lobby";
        this.endsAtMs = 0;
        this.rankings = [];
        this.resources = [];
        for (const [id, p] of this.players.entries()) {
          if (!p.connected) {
            this.players.delete(id);
            continue;
          }
          p.score = 0;
          p.resourcesCollected = 0;
          p.resourceProgress = 0;
          p.mathCorrect = 0;
          p.mathTotal = 0;
          p.pendingQuestion = null;
          p.segments = [];
          p.invulnerableTicks = 0;
        }
        this.broadcastState();
        break;
      }
    }
  }
  onPlayerMessage(ws, playerId, msg) {
    const player = this.players.get(playerId);
    if (!player) return;
    if (msg.type === "set_dir" && this.phase === "playing") {
      const dir = msg.dir;
      if (dir !== "up" && dir !== "down" && dir !== "left" && dir !== "right") return;
      player.nextDir = dir;
      return;
    }
    if (msg.type === "answer_math" && this.phase === "playing") {
      const q = player.pendingQuestion;
      if (!q) return;
      if (String(msg.questionId || "") !== q.id) return;
      const choice = String(msg.choice ?? "");
      const isCorrect = choice === q.answer;
      player.mathTotal += 1;
      if (isCorrect) {
        player.mathCorrect += 1;
        player.score += 50;
        player.growPending += 2;
      }
      player.pendingQuestion = null;
      player.invulnerableTicks = 12;
      this.safeSend(ws, {
        type: "math_result",
        correct: isCorrect,
        correctAnswer: q.answer,
        bonus: isCorrect ? 50 : 0
      });
      this.broadcastState();
    }
  }
  startGame() {
    this.phase = "playing";
    this.rankings = [];
    this.resources = [];
    this.endsAtMs = Date.now() + this.settings.durationSec * 1e3;
    for (const p of this.players.values()) {
      p.score = 0;
      p.resourcesCollected = 0;
      p.resourceProgress = 0;
      p.mathCorrect = 0;
      p.mathTotal = 0;
      p.pendingQuestion = null;
      p.growPending = 0;
      this.spawnSnake(p);
    }
    this.refillResources();
    this.broadcastState();
    this.startTickLoop();
  }
  startTickLoop() {
    this.stopTickLoop();
    this.tickTimer = setInterval(() => {
      this.stepGame();
    }, 135);
  }
  stopTickLoop() {
    if (this.tickTimer !== null) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
  }
  stepGame() {
    if (this.phase !== "playing") {
      this.stopTickLoop();
      return;
    }
    if (Date.now() >= this.endsAtMs) {
      void this.finishGame();
      return;
    }
    const bodyCells = /* @__PURE__ */ new Map();
    for (const p of this.players.values()) {
      if (!p.connected || p.segments.length === 0 || p.pendingQuestion) continue;
      for (let i = 0; i < p.segments.length; i++) {
        const seg = p.segments[i];
        bodyCells.set(`${seg.x},${seg.y}`, p.id);
      }
    }
    for (const p of this.players.values()) {
      if (!p.connected) continue;
      if (p.segments.length === 0) {
        this.spawnSnake(p);
        continue;
      }
      if (p.pendingQuestion) {
        continue;
      }
      if (p.invulnerableTicks > 0) {
        p.invulnerableTicks -= 1;
      }
      p.dir = p.nextDir;
      const head = p.segments[0];
      const delta = DIR_DELTA[p.dir];
      const nextHead = { x: head.x + delta.x, y: head.y + delta.y };
      const hitWall = nextHead.x < 0 || nextHead.x >= GRID_WIDTH || nextHead.y < 0 || nextHead.y >= GRID_HEIGHT;
      const cellOwner = bodyCells.get(`${nextHead.x},${nextHead.y}`);
      const hitBody = p.invulnerableTicks === 0 && cellOwner !== void 0 && cellOwner !== p.id;
      if (hitWall || hitBody) {
        p.score = Math.max(0, p.score - 5);
        this.spawnSnake(p);
        continue;
      }
      p.segments.unshift(nextHead);
      if (p.growPending > 0 && p.segments.length < 24) {
        p.growPending -= 1;
      } else {
        p.segments.pop();
      }
      const resIdx = this.resources.findIndex(
        (r) => r.x === nextHead.x && r.y === nextHead.y
      );
      if (resIdx !== -1) {
        this.resources.splice(resIdx, 1);
        p.score += 2;
        p.resourcesCollected += 1;
        p.resourceProgress += 1;
        if (p.segments.length < 24) {
          p.growPending += 1;
        }
        if (p.resourceProgress >= RESOURCES_PER_QUIZ) {
          p.resourceProgress = 0;
          const question = generateMathQuestion(this.settings.mathUnits ?? this.settings.mathUnit, this.curriculum);
          p.pendingQuestion = question;
          const { answer: _hidden, ...publicQ } = question;
          this.sendToPlayer(p.id, { type: "math_question", question: publicQ });
        }
      }
    }
    this.refillResources();
    this.broadcastState();
  }
  async finishGame() {
    if (this.phase === "ended") return;
    this.stopTickLoop();
    this.phase = "ended";
    this.endsAtMs = 0;
    for (const p of this.players.values()) {
      p.pendingQuestion = null;
    }
    const sorted = Array.from(this.players.values()).sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.mathCorrect !== a.mathCorrect) return b.mathCorrect - a.mathCorrect;
      return b.resourcesCollected - a.resourcesCollected;
    });
    this.rankings = sorted.map((p, idx) => ({
      rank: idx + 1,
      playerId: p.id,
      name: p.name,
      color: p.color,
      score: p.score,
      resourcesCollected: p.resourcesCollected,
      mathCorrect: p.mathCorrect,
      mathTotal: p.mathTotal
    }));
    this.broadcastState();
    if (this.rankings.length > 0 && this.env.DB) {
      try {
        await ensureD1Schema(this.env.DB, this.curriculum);
        const tables = getTableNames(this.curriculum);
        const matchId = crypto.randomUUID();
        const nowIso = (/* @__PURE__ */ new Date()).toISOString();
        const stmts = [
          this.env.DB.prepare(
            `INSERT INTO ${tables.matches} (id, room_code, math_ops, duration_sec, player_count, ended_at)
             VALUES (?, ?, ?, ?, ?, ?)`
          ).bind(
            matchId,
            this.roomCode || "ROOM",
            this.settings.mathUnit,
            this.settings.durationSec,
            this.rankings.length,
            nowIso
          )
        ];
        for (const r of this.rankings) {
          stmts.push(
            this.env.DB.prepare(
              `INSERT INTO ${tables.scores} (match_id, room_code, player_name, score, resources_collected, math_correct, math_total, rank, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
            ).bind(
              matchId,
              this.roomCode || "ROOM",
              r.name,
              r.score,
              r.resourcesCollected,
              r.mathCorrect,
              r.mathTotal,
              r.rank,
              nowIso
            )
          );
        }
        await this.env.DB.batch(stmts);
      } catch (err) {
        console.error("Failed to save match to D1:", err);
      }
    }
  }
  spawnSnake(player) {
    const occupied = /* @__PURE__ */ new Set();
    for (const p of this.players.values()) {
      if (p.id === player.id) continue;
      for (const seg of p.segments) {
        occupied.add(`${seg.x},${seg.y}`);
      }
    }
    const dirs = ["right", "left", "up", "down"];
    let bestX = Math.floor(GRID_WIDTH / 2);
    let bestY = Math.floor(GRID_HEIGHT / 2);
    let bestDir = "right";
    for (let attempt = 0; attempt < 60; attempt++) {
      const x = 4 + Math.floor(Math.random() * (GRID_WIDTH - 8));
      const y = 4 + Math.floor(Math.random() * (GRID_HEIGHT - 8));
      const dir = dirs[Math.floor(Math.random() * dirs.length)];
      const back2 = DIR_DELTA[OPPOSITE_DIR[dir]];
      const pts = [
        { x, y },
        { x: x + back2.x, y: y + back2.y },
        { x: x + back2.x * 2, y: y + back2.y * 2 }
      ];
      const clear = pts.every((pt) => !occupied.has(`${pt.x},${pt.y}`));
      if (clear) {
        bestX = x;
        bestY = y;
        bestDir = dir;
        break;
      }
    }
    const back = DIR_DELTA[OPPOSITE_DIR[bestDir]];
    player.dir = bestDir;
    player.nextDir = bestDir;
    player.growPending = 0;
    player.invulnerableTicks = 15;
    player.segments = [
      { x: bestX, y: bestY },
      { x: bestX + back.x, y: bestY + back.y },
      { x: bestX + back.x * 2, y: bestY + back.y * 2 }
    ];
  }
  refillResources() {
    if (this.resources.length >= TARGET_RESOURCES) return;
    const occupied = /* @__PURE__ */ new Set();
    for (const r of this.resources) occupied.add(`${r.x},${r.y}`);
    for (const p of this.players.values()) {
      for (const seg of p.segments) occupied.add(`${seg.x},${seg.y}`);
    }
    let tries = 0;
    while (this.resources.length < TARGET_RESOURCES && tries < 250) {
      tries++;
      const x = Math.floor(Math.random() * GRID_WIDTH);
      const y = Math.floor(Math.random() * GRID_HEIGHT);
      const key = `${x},${y}`;
      if (occupied.has(key)) continue;
      occupied.add(key);
      this.resources.push({
        id: this.nextResourceId++,
        x,
        y,
        kind: this.nextResourceId % 3
      });
    }
  }
  pickAvailableColor() {
    const used = new Set(Array.from(this.players.values()).map((p) => p.color));
    for (const c of PLAYER_COLORS) {
      if (!used.has(c)) return c;
    }
    return PLAYER_COLORS[this.players.size % PLAYER_COLORS.length];
  }
  getSnapshot() {
    const remainingSec = this.phase === "playing" ? Math.max(0, Math.ceil((this.endsAtMs - Date.now()) / 1e3)) : this.settings.durationSec;
    const players = Array.from(this.players.values()).map((p) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      connected: p.connected,
      score: p.score,
      resourcesCollected: p.resourcesCollected,
      resourceProgress: p.resourceProgress,
      mathCorrect: p.mathCorrect,
      mathTotal: p.mathTotal,
      answeringMath: p.pendingQuestion !== null,
      invulnerableTicks: p.invulnerableTicks,
      dir: p.dir,
      segments: p.segments
    }));
    return {
      roomCode: this.roomCode,
      curriculum: this.curriculum,
      phase: this.phase,
      gridWidth: GRID_WIDTH,
      gridHeight: GRID_HEIGHT,
      resourcesPerQuiz: RESOURCES_PER_QUIZ,
      settings: this.settings,
      remainingSec,
      players,
      resources: this.resources,
      rankings: this.rankings
    };
  }
  broadcastState() {
    const payload = JSON.stringify({ type: "state", state: this.getSnapshot() });
    for (const ws of this.hostSockets) {
      this.safeSendRaw(ws, payload);
    }
    for (const ws of this.playerSockets.keys()) {
      this.safeSendRaw(ws, payload);
    }
  }
  sendToPlayer(playerId, data) {
    const raw = JSON.stringify(data);
    for (const [ws, pid] of this.playerSockets.entries()) {
      if (pid === playerId) {
        this.safeSendRaw(ws, raw);
      }
    }
  }
  safeSend(ws, data) {
    this.safeSendRaw(ws, JSON.stringify(data));
  }
  safeSendRaw(ws, raw) {
    try {
      ws.send(raw);
    } catch {
    }
  }
}
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization"
};
function jsonWithCors(data, init) {
  const headers = new Headers(init?.headers);
  for (const [k, v] of Object.entries(CORS_HEADERS)) {
    headers.set(k, v);
  }
  return Response.json(data, { ...init, headers });
}
const worker = {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS" && url.pathname.startsWith("/api/")) {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }
    if (url.pathname === "/api/rooms" && request.method === "POST") {
      const code = generateRoomCode();
      const curriculum = normalizeCurriculum(url.searchParams.get("curriculum"));
      const id = env.SNAKE_ROOMS.idFromName(code);
      const stub = env.SNAKE_ROOMS.get(id);
      await stub.fetch(`https://room.internal/init?code=${code}&curriculum=${curriculum}`);
      return jsonWithCors({ roomCode: code, curriculum });
    }
    const infoMatch = url.pathname.match(/^\/api\/rooms\/([A-Za-z0-9]{4,8})$/);
    if (infoMatch && request.method === "GET") {
      const code = infoMatch[1].toUpperCase();
      const id = env.SNAKE_ROOMS.idFromName(code);
      const stub = env.SNAKE_ROOMS.get(id);
      const resp = await stub.fetch(`https://room.internal/info`);
      const body = await resp.json();
      return jsonWithCors(body, { status: resp.status });
    }
    if (url.pathname === "/api/leaderboard/clear" && request.method === "POST") {
      const expectedToken = env.ADMIN_TOKEN;
      if (!expectedToken || request.headers.get("Authorization") !== `Bearer ${expectedToken}`) {
        return jsonWithCors({ error: "Unauthorized" }, { status: 401 });
      }
      try {
        const curriculum = normalizeCurriculum(url.searchParams.get("curriculum"));
        const tables = getTableNames(curriculum);
        await ensureD1Schema(env.DB, curriculum);
        await env.DB.batch([
          env.DB.prepare(`DELETE FROM ${tables.scores}`),
          env.DB.prepare(`DELETE FROM ${tables.matches}`)
        ]);
        return jsonWithCors({ ok: true });
      } catch (err) {
        return jsonWithCors(
          { error: err instanceof Error ? err.message : "DB error" },
          { status: 500 }
        );
      }
    }
    if (url.pathname === "/api/leaderboard" && request.method === "GET") {
      try {
        const curriculum = normalizeCurriculum(url.searchParams.get("curriculum"));
        const tables = getTableNames(curriculum);
        await ensureD1Schema(env.DB, curriculum);
        const top = await env.DB.prepare(
          `SELECT player_name, score, resources_collected, math_correct, math_total, room_code, created_at
           FROM ${tables.scores}
           ORDER BY score DESC, math_correct DESC
           LIMIT 15`
        ).all();
        return jsonWithCors({ scores: top.results ?? [] });
      } catch (err) {
        return jsonWithCors(
          { scores: [], error: err instanceof Error ? err.message : "DB error" },
          { status: 500 }
        );
      }
    }
    const wsMatch = url.pathname.match(/^\/ws\/([A-Za-z0-9]{4,8})$/);
    if (wsMatch) {
      const code = wsMatch[1].toUpperCase();
      const id = env.SNAKE_ROOMS.idFromName(code);
      const stub = env.SNAKE_ROOMS.get(id);
      const forwardUrl = new URL(request.url);
      forwardUrl.searchParams.set("code", code);
      return stub.fetch(new Request(forwardUrl.toString(), request));
    }
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }
    return new Response("Not Found", { status: 404 });
  }
};
const workerEntry = worker ?? {};
export {
  SnakeRoom,
  workerEntry as default
};
//# sourceMappingURL=index.js.map
