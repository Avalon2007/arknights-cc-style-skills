# 净罪作战式文字动效：帧级参数与代码

所有数值基于 1920x1080、25fps。`n = Math.round(t * 25)`，`k = n - 起始帧`。表格里的数列是从原片逐帧量出来的位移或尺寸，直接查表即可还原手感；公式是对数列的拟合。标「目测」的是肉眼估的。时间点是原片时间（秒）。示例单词只是占位，换成自己的文案。

## 0. 总规律

1. 进场指数减速：每帧剩余距离乘 0.6 到 0.85。第一帧往往一下跨过一大半。
2. 中段不停：停稳后仍以 1 到 4px/帧匀速漂移，几乎没有完全静止的字。
3. 出场加速：每帧位移乘约 1.47，出画或被下一镜盖掉。
4. 换词是硬的：没有透明度淡入淡出，靠位移、裁切、描边、跳位出现。

## 1. 公共代码

```js
const FPS = 25, W = 1920, H = 1080, BAR = 129;
const C = { bg: '#141414', black: '#000000', white: '#E6E6E6', red: '#F8193D' };
const FONT = '"League Gothic", "Anton", "Antonio", sans-serif';

const frameOf = t => Math.round(t * FPS);
const at = (table, k) => table[Math.max(0, Math.min(k, table.length - 1))];

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// cap = 目标大写字高(px)；ratio = H 的墨迹宽 / 字高，原片窄体约 0.29 到 0.42
// 按墨迹宽排版而不是按 advance，换任何替代字体字距都一样紧
function layout(ctx, word, cap, ratio = 0.38, gap = 0.035, space = 0.7) {
  ctx.save();
  ctx.font = `100px ${FONT}`;
  const size = 100 * cap / ctx.measureText('H').actualBoundingBoxAscent;
  ctx.font = `${size}px ${FONT}`;
  const h = ctx.measureText('H');
  const sx = ratio * cap / (h.actualBoundingBoxLeft + h.actualBoundingBoxRight);
  let pos = 0, end = 0;
  const letters = [...word].map(ch => {
    if (ch === ' ') {
      const item = { ch, x: pos, w: 0 };
      pos += space * cap;
      return item;
    }
    const m = ctx.measureText(ch);
    const w = (m.actualBoundingBoxLeft + m.actualBoundingBoxRight) * sx;
    const item = { ch, x: pos + m.actualBoundingBoxLeft * sx, w };
    end = pos + w;
    pos = end + gap * cap;
    return item;
  });
  ctx.restore();
  return { letters, size, sx, cap, width: end };
}

function glyph(ctx, L, ch, x, baseline, o = {}) {
  ctx.save();
  ctx.translate(x, baseline);
  ctx.scale(L.sx * (o.kx || 1), o.ky || 1);
  ctx.font = `${L.size}px ${FONT}`;
  ctx.textBaseline = 'alphabetic';
  if (o.outline) {
    ctx.strokeStyle = o.color || C.red;
    ctx.lineWidth = o.lineWidth || 2;
    ctx.strokeText(ch, 0, 0);
  } else {
    ctx.fillStyle = o.color || C.red;
    ctx.fillText(ch, 0, 0);
  }
  ctx.restore();
}

function word(ctx, L, x, baseline, o = {}) {
  for (const l of L.letters) glyph(ctx, L, l.ch, x + l.x, baseline, o);
}

function frameBase(ctx, letterbox = true) {
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);
  if (letterbox) {
    ctx.fillStyle = C.black;
    ctx.fillRect(0, 0, W, BAR);
    ctx.fillRect(0, H - BAR, W, BAR);
  }
}
```

## 2. 追踪收拢飞入 + 加速上抽（DRAW / ME，26.44-27.24；STRAIN 45.6-46.3）

看起来：整词从右侧飞进来，字距先很散，边飞边收紧，停稳慢漂，最后加速向上抽走。

时间线（DRAW，f661 起）：
- 整词 x 相对终点的偏移：`954,356,256,198,158,128,106,88,72,60,50,40,34,26,22,16,12,8,6,2,0`。k≥1 约等于 `356 * 0.82^(k-1)`。
- 字母间距多出的量（终距约 124px，字宽 120px，字高 304px）：k0 为 96px，之后约 `43 * 0.83^(k-1)`。
- k=11（26.88）起向上：`6,10,16,24,36,50,70,96,136`，约 `6 * 1.47^(k-1)`。
- 第二个词 ME 晚 6 帧（26.68），字高只有前词的 0.6（184 对 304），位置错到右下。

```js
const IN_X = [954,356,256,198,158,128,106,88,72,60,50,40,34,26,22,16,12,8,6,2,0];
const EXIT_UP = [0,6,10,16,24,36,50,70,96,136,200,290,420];
const spreadExtra = k => k <= 0 ? 96 : 43 * Math.pow(0.83, k - 1);

function collapseIn(ctx, n, { start, text, x, baseline, cap = 304, exitAt = 11, color }) {
  const k = n - start;
  if (k < 0) return;
  const L = layout(ctx, text, cap);
  const dy = k < exitAt ? 0 : -at(EXIT_UP, k - exitAt + 1);
  L.letters.forEach((l, i) => {
    glyph(ctx, L, l.ch, x + l.x + at(IN_X, k) + i * spreadExtra(k), baseline + dy, { color });
  });
}
```

## 3. 进场减速 + 匀速漂 + 加速出（LET 那一句，29.16 起）

- 首词 x 实测：`302,138,112,96,86,78,70,66,62,58,54,50,48,46,44,40,38,36,34,30,26,20`。停稳段每帧左移 2 到 4px。
- 第二个词晚 3 帧，第三个词（29.60）改从底部升起，第四个词 29.96，竖排词 30.60。
- 这一句贴内容区上沿（y=130）开始，下一个词贴下沿（y 约 696-949），形成对角。

```js
const DRIFT = [264,100,74,58,48,40,32,28,24,20,16,12,10,8,6,2,0,-2,-4,-8,-12,-18,-28,-44,-70,-110];

function driftWord(ctx, n, { start, text, x, baseline, cap = 142, color, axis = 'x' }) {
  const k = n - start;
  if (k < 0) return;
  const d = at(DRIFT, k);
  word(ctx, layout(ctx, text, cap), x + (axis === 'x' ? d : 0), baseline + (axis === 'y' ? d : 0), { color });
}
```

## 4. 描边预告、实心从下钻出（FOG 那一句，42.72-43.96）

看起来：下一个字母先以细空心轮廓占位，实心字母从下面冲上来补进去，一帧一个字母往右走。字高 150px。

单字母实心 y 偏移（正值在下方）：`224,90,66,46,32,30,27,21,17,10,8,6,6,2,0,0,-2,-4,-7,-10,-14,-20,-26,-34,-44,-55,-70`。后半段负值是整行加速上移出场。

```js
const RISE_Y = [224,90,66,46,32,30,27,21,17,10,8,6,6,2,0,0,-2,-4,-7,-10,-14,-20,-26,-34,-44,-55,-70];

function outlineRise(ctx, n, { start, text, x, baseline, cap = 150, stagger = 1, color }) {
  const L = layout(ctx, text, cap);
  L.letters.forEach((l, i) => {
    const k = n - start - i * stagger;
    if (k < -1) return;
    if (k < 4) glyph(ctx, L, l.ch, x + l.x, baseline, { color, outline: true });
    if (k >= 0) glyph(ctx, L, l.ch, x + l.x, baseline + at(RISE_Y, k), { color });
  });
}
```

## 5. 空心领先一帧（CLARITY，44.04-44.48）

看起来：一个巨大的 1 到 2px 空心词先从底部冲上来，实心词完全同一条轨迹、晚 1 帧，所以头几帧上方拖着一层轮廓回声，停稳时重合（残留约 5 到 10px）。字高 450px，y 165-615。

实测轮廓偏移（44.04 起）：`340,229,168,127,97,74,56,42,31,22,14,9`，约每帧乘 0.75。实心首帧在 568px 处（44.08），之后等于轮廓的前一帧值。

```js
const LEAD_Y = [340,229,168,127,97,74,56,42,31,22,14,9,5,3,1,0];

function outlineLead(ctx, n, { start, text, x, baseline, cap = 450, color = C.white }) {
  const k = n - start;
  if (k < 0) return;
  const L = layout(ctx, text, cap);
  if (k >= 1) word(ctx, L, x, baseline + (k === 1 ? 568 : at(LEAD_Y, k - 1)), { color });
  word(ctx, L, x, baseline + at(LEAD_Y, k), { color, outline: true, lineWidth: 1.5 });
}
```

## 6. 逐字跳位归队（WITH 36.20-36.36，THE 36.40-36.48，DROWN THEM 40.32-40.72）

看起来：字母散在画面各处（大小和终稿一样），每帧有一个字母直接瞬移到自己的位置，不做补间。归位顺序打乱。全部到齐后整组一起加速上移。

- WITH：36.24 H，36.28 W，36.32 T，36.36 I（字母下标顺序 3,0,2,1）。
- 下一个词在散开时是白色，归位后仍白，再下一个词出现的那帧整组变红（36.60）。
- 归位后上移实测 y：`485,468,454,442,430,416,402,386,367,343,310`。

```js
const HOP_UP = [0,-17,-31,-43,-55,-69,-83,-99,-118,-142,-175];

function hopSnap(ctx, n, { start, text, x, baseline, cap = 300, order, seed = 7,
  area = [80, 420, 1760, 880], leaveAt = Infinity, color }) {
  const k = n - start;
  if (k < 0) return;
  const L = layout(ctx, text, cap);
  const r = rng(seed);
  const seq = order || L.letters.map((_, i) => i).sort(() => r() - 0.5);
  const up = n < leaveAt ? 0 : at(HOP_UP, n - leaveAt);
  L.letters.forEach((l, i) => {
    const r2 = rng(seed * 97 + i);
    const home = [x + l.x, baseline];
    const away = [area[0] + r2() * (area[2] - area[0]), area[1] + r2() * (area[3] - area[1])];
    const p = k > seq.indexOf(i) ? home : away;
    glyph(ctx, L, l.ch, p[0], p[1] + up, { color });
  });
}
```

## 7. 乱序点亮（DEVIL 那一句，37.04-37.48）

字母位置不动，一帧亮一个，顺序是第 3、5、1、4、2 个（下标 `2,4,0,3,1`），两个词用同一顺序，每词 5 帧亮完。

```js
function scrambleLight(ctx, n, { start, text, x, baseline, cap = 380, order = [2,4,0,3,1], color }) {
  const k = n - start;
  const L = layout(ctx, text, cap);
  L.letters.forEach((l, i) => {
    const slot = order.indexOf(i);
    if (k >= (slot < 0 ? i : slot)) glyph(ctx, L, l.ch, x + l.x, baseline, { color });
  });
}
```

## 8. 横向切片故障归位（ROAR 那一句，33.72-34.04）

看起来：整行被切成若干横条（夹杂斜切口），各条左右错开，红色空心残影叠着；8 到 9 帧内错位归零，归零后词距再拉开。错位幅度（目测）：`160,110,80,55,35,20,10,0`。

```js
const GLITCH_AMP = [160,110,80,55,35,20,10,0];

function sliceGlitch(ctx, n, { start, text, x, baseline, cap = 185, bands = 9, color }) {
  const k = n - start;
  if (k < 0) return;
  const L = layout(ctx, text, cap);
  const amp = at(GLITCH_AMP, k);
  const top = baseline - cap, bh = cap / bands;
  const r = rng(1000 + k);
  for (let i = 0; i < bands; i++) {
    const dx = (r() * 2 - 1) * amp, skew = (r() - 0.5) * bh * (amp > 0 ? 1.6 : 0);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, top + i * bh);
    ctx.lineTo(W, top + i * bh + skew);
    ctx.lineTo(W, top + (i + 1) * bh + skew + 1);
    ctx.lineTo(0, top + (i + 1) * bh + 1);
    ctx.closePath();
    ctx.clip();
    if (amp > 0) word(ctx, L, x - dx * 0.6, baseline, { color, outline: true });
    word(ctx, L, x + dx, baseline, { color });
    ctx.restore();
  }
}
```

## 9. 放大错位炸开（34.64-35.44）

- 字高实测：34.44 前 182px，34.48 191px，34.64 247px，34.68 298px，34.72 306px，34.88 320px，35.04-35.20 325px。
- 奇偶字母上下错开，落差从 129px 增到 170px。
- 背后是一层更大的白色两行英文巨字，反向或异速移动。
- 35.32-35.44 字母碎开切走。

```js
const BLOW_CAP = [191,205,219,233,247,298,306,310,313,317,320,321,322,324,325];

function staggerBlow(ctx, n, { start, text, cx, cy, color }) {
  const k = n - start;
  if (k < 0) return;
  const cap = at(BLOW_CAP, k);
  const L = layout(ctx, text, cap);
  const drop = k < 4 ? 0 : 129 + 41 * Math.min(1, (k - 4) / 14);
  L.letters.forEach((l, i) => {
    glyph(ctx, L, l.ch, cx - L.width / 2 + l.x, cy + cap / 2 + (i % 2 ? -drop / 2 : drop / 2), { color });
  });
}
```

## 10. 超大词当擦除板（BE，29.96-30.56）

看起来：白色巨词（高 565px，y 214-779），首字母左侧是整块实心白、末字母的横臂拉到画外，从右向左横扫盖住整屏，扫到最左后硬切，新画面左上角只剩一个小小的同词回声。

- 首字母内白孔 x（30.08-30.56，对应代码里的 k=3 起）：`1250,1153,1089,1039,997,961,926,892,856,816,766,694,408`。帧差 `97,64,50,42,36,35,34,36,40,50,72,286`：快、慢（约 35px/帧）、快。
- 两字母间距同时从 292 收到 221px。

```js
// 前 3 个值是目测补的进场位置，之后是逐帧实测
const WIPE_X = [1600,1450,1340,1250,1153,1089,1039,997,961,926,892,856,816,766,694,408];
const WIPE_GAP = [71,40,24,16,10,6,4,2,1,0];

function wipeWord(ctx, n, { start, text, top = 214, cap = 565 }) {
  const k = n - start;
  if (k < 0 || k >= WIPE_X.length) return;
  const L = layout(ctx, text, cap, 0.42, 0.02);
  const x = at(WIPE_X, k) - L.letters[0].w * 0.5;
  const extra = at(WIPE_GAP, k - 3);
  const slab = 660 + Math.max(0, k - 2) * 60;
  ctx.fillStyle = C.white;
  ctx.fillRect(x - slab, top, slab + 4, cap);
  L.letters.forEach((l, i) => glyph(ctx, L, l.ch, x + l.x + i * extra, top + cap, { color: C.white }));
}
```

## 11. 下一句超大预告扫过（TO 那一句，27.16-27.32）

当前句还在画面里时（下面 `NEXT_Y` 为目测），下一句的前两个词以约 4 倍大小、红色从底部升起盖过来（3 到 4 帧），随即硬切到拼贴版式，同样的词以正常大小出现。之后大词的字母每 2 帧出一个（27.32 到 27.60）。

```js
const NEXT_Y = [720,420,180,60];

function nextLineWipe(ctx, n, { start, text, cap = 600 }) {
  const k = n - start;
  if (k < 0 || k >= NEXT_Y.length) return;
  const L = layout(ctx, text, cap);
  word(ctx, L, (W - L.width) / 2, H - BAR + at(NEXT_Y, k), { color: C.red });
}

function typeOn(ctx, n, { start, text, x, baseline, cap = 536, every = 2, color }) {
  const k = n - start;
  const L = layout(ctx, text, cap, 0.29);
  L.letters.forEach((l, i) => {
    if (k >= i * every) glyph(ctx, L, l.ch, x + l.x, baseline + at([60,18,4,0], k - i * every), { color });
  });
}
```

## 12. 重叠展开 + 加速推近 + 描边字阵（RISE 那一句，32.80-33.68）

- 整词宽度逐帧（32.84 起）：`550,612,644,665,678,691,700,708,714,718,726,730,736,744,754,762,774,786,802,819,844,874`。开头字母互相重叠（负字距），展开后匀速放大，最后加速推进切点。字高 188 到 228px。
- 背景三行同词的红色 1-2px 空心字横向滚动（滚动速度目测）。

```js
const SPREAD_W = [550,612,644,665,678,691,700,708,714,718,726,730,736,744,754,762,774,786,802,819,844,874];

function spreadWord(ctx, n, { start, text, cx = W / 2, cy = 553, color = C.white }) {
  const k = n - start;
  if (k < 0) return;
  const L = layout(ctx, text, 188, 0.38, 0.035, 0.35);
  const zoom = 1 + Math.max(0, k - 5) * 0.004 + Math.pow(Math.max(0, k - 14) / 7, 2) * 0.15;
  const target = at(SPREAD_W, k);
  const squeeze = (target / zoom - L.width) / Math.max(1, L.letters.length - 1);
  ctx.save();
  ctx.translate(cx, cy);
  const pitch = L.width + 60;
  for (let row = -1; row <= 1; row++) {
    for (let j = -2; j <= 2; j++) {
      word(ctx, L, j * pitch - ((n * 6 * (row || 1)) % pitch) - L.width / 2,
        row * 250 + 94, { outline: true, color: C.red });
    }
  }
  ctx.scale(zoom, zoom);
  const total = L.width + squeeze * (L.letters.length - 1);
  L.letters.forEach((l, i) => glyph(ctx, L, l.ch, -total / 2 + l.x + i * squeeze, 94, { color }));
  ctx.restore();
}
```

## 13. 阶梯文字墙（FELLED 段，38.00-39.28）

白色同一短句排成阶梯状多列平铺，列数一列列增加；每个词进来时字距很宽再收紧；39.12-39.28 从左边一列列撤掉。整段约 32 帧。列距、行距目测。

```js
function textWall(ctx, n, { start, words, cap = 86, cols = 5, rows = 3 }) {
  const k = n - start;
  if (k < 0) return;
  const removed = Math.max(0, Math.floor((k - 28) * 1.5));
  for (let c = removed; c < cols; c++) {
    const kc = k - c * 3;
    if (kc < 0) continue;
    for (let r = 0; r < rows; r++) {
      words.forEach((w, j) => {
        const kk = kc - j;
        if (kk < 0) return;
        const L = layout(ctx, w, cap);
        const x = 40 + c * 390 + (j % 2) * 90, y = 210 + r * 300 + j * cap * 1.05 + (c % 2) * 40;
        const extra = at([60,34,20,11,6,3,1,0], kk);
        L.letters.forEach((l, i) => glyph(ctx, L, l.ch, x + l.x + i * extra, y, { color: C.white }));
      });
    }
  }
}
```

## 14. 宽字距收拢 + 两侧描边复制（FELLED / BEFORE，39.32-40.20）

- 首词整词宽多出的量（39.32 起）：`274,161,101,62,38,21,10,3,0`，约每帧乘 0.6。第二个词晚 2 帧，错到右下，形成两级台阶（首词 x573-1100 y290-546，次词 x909-1500 y566-826）。
- 左右两侧放同词的红色空心复制。
- 之后整组加速放大：首词字高 255 到 276px（39.64-40.00）。
- 接着 40.24-40.28 字母纵向拉长飞出，40.32-40.68 变白色碎块散落，40.72 一帧归位并变红，停住；41.12-41.40 纵向拉伸退场，留描边残影。

```js
const TRACK_W = [274,161,101,62,38,21,10,3,0];

function trackSettle(ctx, n, { start, text, x, baseline, cap = 256, color = C.white, echo = true }) {
  const k = n - start;
  if (k < 0) return;
  const L = layout(ctx, text, cap);
  const extra = at(TRACK_W, k) / Math.max(1, L.letters.length - 1);
  const zoom = 1 + 0.08 * Math.pow(Math.max(0, Math.min(k - 8, 9)) / 9, 2);
  ctx.save();
  ctx.translate(x + L.width / 2, baseline - cap / 2);
  ctx.scale(zoom, zoom);
  const draw = (dx, o) => L.letters.forEach((l, i) =>
    glyph(ctx, L, l.ch, -L.width / 2 - at(TRACK_W, k) / 2 + l.x + i * extra + dx, cap / 2, o));
  if (echo) { draw(-L.width - 90, { outline: true }); draw(L.width + 90, { outline: true }); }
  draw(0, { color });
  ctx.restore();
}
```

## 15. 单词弹大（OUT，41.44-41.92）

高度从 54% 弹到 100%，宽度从 73% 起，两个方向不同速。字高 696px（约内容区的 85%），x 544-1376 居中。上一句的红色空心轮廓留在上下两端当底。

```js
const POP_H = [378,538,590,622,644,660,671,680,684,689,692,696];
const POP_W = [608,760,787,800,812,817,822,824,828,831,832,832];

function popWord(ctx, n, { start, text, cx = 960, cy = 540, cap = 696 }) {
  const k = n - start;
  if (k < 0) return;
  const L = layout(ctx, text, cap);
  const sy = at(POP_H, k) / 696, sx = at(POP_W, k) / 832;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(sx, sy);
  word(ctx, L, -L.width / 2, cap / 2, { color: C.red });
  ctx.restore();
}
```

## 16. 小写走马灯（45.00-45.60）

两行超大小写词横向移动，速度呈 U 形：每帧位移 `78,44,32,26,21,19,19,19,21,25,28,34,43,54`。整段只有 15 帧，是全片唯一的小写段落。

```js
const U_SPEED = [78,44,32,26,21,19,19,19,21,25,28,34,43,54];

function marquee(ctx, n, { start, rows, cap = 260 }) {
  const k = n - start;
  if (k < 0 || k > 14) return;
  let dist = 0;
  for (let i = 0; i < k; i++) dist += at(U_SPEED, i);
  rows.forEach((text, r) => {
    const L = layout(ctx, text, cap);
    const pitch = L.width + 140;
    for (let j = -1; j < 6; j++) {
      word(ctx, L, j * pitch - (dist % pitch) + r * 240, 420 + r * 340, { color: C.red });
    }
  });
}
```

## 17. 凸面扭曲 + 超大描边底（BLEED，47.68-48.48）

- 字像贴在鼓起的球面上：中间高、两端矮。背后是几倍大的红色细描边同词。
- 整体高度（47.68 起）：`686,680,640,614,586,567,554,547,543,540,541,544,548,554,560,567,578,593,613,644`，即缩入、停稳、再加速放大。宽 776 到 970px。
- 进来之前 47.64-47.68 由一根红色竖条扫开。

```js
const BULGE_H = [686,680,640,614,586,567,554,547,543,540,541,544,548,554,560,567,578,593,613,644];

function bulgeWord(ctx, n, off, { start, text, cap = 440 }) {
  const k = n - start;
  if (k < 0) return;
  const zoom = at(BULGE_H, k) / 540;
  const o = off.getContext('2d');
  const L = layout(o, text, cap);
  off.width = Math.ceil(L.width) + 8;
  off.height = Math.ceil(cap * 1.1);
  word(o, L, 4, cap * 1.05, { color: C.red });
  const big = layout(ctx, text, 900);
  word(ctx, big, (W - big.width) / 2, 990, { outline: true, color: C.red });
  for (let sx = 0; sx < off.width; sx += 4) {
    const u = sx / off.width * 2 - 1;
    const hk = (1 + 0.28 * (1 - u * u)) * zoom;
    ctx.drawImage(off, sx, 0, 4, off.height,
      W / 2 + (sx - off.width / 2) * zoom, H / 2 - off.height * hk / 2, 4 * zoom + 1, off.height * hk);
  }
}
```

## 18. 字母 I 变长条、变窗口、变遮罩（48.52-49.52）

- 白条宽（48.52 起）：`57,72,73,75,75,77,82,93,114,152,240,741`，末尾每帧近似翻倍。
- 白条上沿 y：`496,357,331,316,306,299,294,290,288,286,285,284`；高 357 到 488px。
- 49.00 白色变成窗口露出实拍或录屏画面，49.04 窗口再变成两个词的字形遮罩（`I am`），画面在字里缓慢平移；49.40 起光斑过曝转场。

```js
const BAR_W = [57,72,73,75,75,77,82,93,114,152,240,741];
const BAR_TOP = [496,357,331,316,306,299,294,290,288,286,285,284];
const BAR_H = [357,439,454,463,469,474,478,481,483,485,486,488];
const BAR_X = [935,928,928,927,927,925,919,906,880,831,720,0];

// mask 是一张 1920x1080 的独立透明画布：source-atop 在主画布上会连底色一起盖掉
function barToWindow(ctx, n, clip, mask, { start, text = 'I am' }) {
  const k = n - start;
  if (k < 0) return;
  if (k < BAR_W.length) {
    ctx.fillStyle = C.white;
    ctx.fillRect(at(BAR_X, k), at(BAR_TOP, k), at(BAR_W, k), at(BAR_H, k));
    return;
  }
  if (k === BAR_W.length) {
    ctx.drawImage(clip, 960, 200, 760, 640);
    return;
  }
  const m = mask.getContext('2d');
  m.clearRect(0, 0, W, H);
  const L = layout(m, text, 620);
  word(m, L, (W - L.width) / 2, 850, { color: C.white });
  m.save();
  m.globalCompositeOperation = 'source-atop';
  m.drawImage(clip, -(k - BAR_W.length) * 4, 0, W + 80, H);
  m.restore();
  ctx.drawImage(mask, 0, 0);
}
```

## 19. 红笔手写编号叠压巨型字（16.76-17.52）

- 16.80-16.92：白色（夹一块红色）矩形块依次擦过，露出两行超大白字（`CONTINGENCY` / `CONTRACT`），右对齐并出血。
- 大字左缘 x（16.88 起）：`752,699,656,620,590,563,540,517,498,480,460,445,427,407,383`，帧差 `53,43,36,30,27,23,23,19,18,20,15,18,20,24`（U 形速度）。
- 16.96-17.44（约 12 帧）红色笔刷写出编号，先写数字顶横，`#` 同步写，数字下弧 17.24-17.44 收尾。
- 17.52-17.56 白块擦出。

实现：把手写字做成 SVG path，用 `stroke-dasharray` 按帧露出；笔触用粗细不一的 path 或带毛边的遮罩（原片像笔刷，工具未知）。

```js
const TITLE_X = [752,699,656,620,590,563,540,517,498,480,460,445,427,407,383];

function scrawl(paths, n, { start, frames = 12 }) {
  const k = Math.max(0, Math.min(n - start, frames));
  paths.forEach((p, i) => {
    const len = p.getTotalLength();
    const delay = i / paths.length * 0.6;
    const q = Math.max(0, Math.min(1, (k / frames - delay) / (1 - delay)));
    p.style.strokeDasharray = len;
    p.style.strokeDashoffset = len * (1 - q);
  });
}
```

## 20. 衬线微字从固定边滑出（24.96-25.16）

右缘是固定遮罩，每行文字从遮罩后向左滑出，剩余偏移约 `85,27,12,0`px；第二行晚约 2 帧；最后编号标（`CC#3`）在 25.16 出现。每行约 4 帧。

```js
const MICRO_DX = [200,85,27,12,0];

function microReveal(ctx, n, { start, lines, right = 1780, top = 520, size = 20 }) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, right, H);
  ctx.clip();
  ctx.font = `${size}px "EB Garamond", "Times New Roman", serif`;
  ctx.textAlign = 'right';
  ctx.fillStyle = C.white;
  lines.forEach((s, i) => {
    const k = n - start - i * 2;
    if (k >= 0) ctx.fillText(s, right + at(MICRO_DX, k), top + i * size * 1.15);
  });
  ctx.restore();
}
```

## 21. 衬线小字阶梯块（30.7-31.6 等）

三行缩进的小衬线大写（机构名两词 + 编号，或当前歌词的单词复述），沿对角线重复 3 到 4 组；另有顶底导航条式小标、旋转 90 度的侧边小标、左下角四个一组的散点复述。字高约 14 到 18px（目测）。

```js
function microStair(ctx, n, { start, lines, x = 200, y = 250, dx = 260, dy = 110, count = 4, size = 22 }) {
  ctx.save();
  ctx.font = `${size}px "EB Garamond", "Times New Roman", serif`;
  ctx.fillStyle = C.white;
  for (let g = 0; g < count; g++) {
    if (n - start < g * 2) break;
    lines.forEach((s, i) => ctx.fillText(s, x + g * dx + i * size, y + g * dy + i * size));
  }
  ctx.restore();
}
```

## 22. 跑马灯条（27.28 起贯穿歌词段）

黑底区域下部一条横带：重斜体窄体词 + 细斜体词交替，周期 357px，每帧左移 3px（75px/s），位于 y 913-938。

```js
function ticker(ctx, n, { y = 934, period = 357, speed = 3, a = 'CONTINGENCY', b = 'CONTRACT' }) {
  ctx.save();
  ctx.fillStyle = C.white;
  const off = (n * speed) % period;
  for (let x = -off; x < W; x += period) {
    ctx.font = `italic 700 26px ${FONT}`;
    ctx.fillText(a, x, y);
    const wa = ctx.measureText(a).width;
    ctx.font = `italic 300 26px ${FONT}`;
    ctx.fillText(b, x + wa + 8, y);
  }
  ctx.restore();
}
```

## 23. 竖排词靠右（LIFTED，30.68-31.60）

整词顺时针转 90 度（从上往下读），占满内容区高度（y 162-949），钉在右缘（x 约 1600-1919）。左缘 x 每 2 帧：`1752,1700,1670,1648,1634,1622,1614,1608,1602,1596,1586,1558`，随后向左出并带网点横纹故障（31.64）。

```js
const SIDE_X = [1752,1700,1670,1648,1634,1622,1614,1608,1602,1596,1586,1558];

function sideWord(ctx, n, { start, text, cap = 320 }) {
  const k = n - start;
  if (k < 0 || k >= SIDE_X.length * 2) return;
  const i = k >> 1;
  const x = at(SIDE_X, i) + (at(SIDE_X, i + 1) - at(SIDE_X, i)) * (k % 2) / 2;
  const L = layout(ctx, text, cap);
  ctx.save();
  ctx.translate(x, BAR + 33);
  ctx.rotate(Math.PI / 2);
  ctx.scale(787 / L.width, 1);
  word(ctx, L, 0, 0, { color: C.red });
  ctx.restore();
}
```

## 24. 巨型编号标题卡（10.96-11.28）

- 半色调网点黑白背景，超大红色编号从 x≥1082 顶到右缘。
- 编号顶部 y 减速下滑：`130,156,164,170,174,177,180,182`。
- 左下两行小标题上升减速：`216,180,160,148,140,134,130`（相对各自终点约 `86,50,30,18,10,4,0`），第二行晚 2 帧。x 77-447。

```js
const NUM_Y = [130,156,164,170,174,177,180,182];
const LINE_DY = [86,50,30,18,10,4,0];

function numberCard(ctx, n, { start, num, lines }) {
  const k = n - start;
  if (k < 0) return;
  const big = layout(ctx, num, 800, 0.45);
  word(ctx, big, W - big.width, at(NUM_Y, k) + 800, { color: C.red });
  lines.forEach((s, i) => {
    if (k >= i * 2) word(ctx, layout(ctx, s, 58), 77, 780 + i * 72 + at(LINE_DY, k - i * 2), { color: C.red });
  });
}
```

## 25. 红色自下填满 + 反相（11.28-11.40）

3 帧：红色填到 30%、70%、100%（从下往上），第 4 帧反相成深灰底红色标志，停约 6 帧到 11.64。

```js
function redFill(ctx, n, { start, drawLockup }) {
  const k = n - start;
  if (k < 0) return;
  if (k < 3) {
    const h = (H - 2 * BAR) * [0.3, 0.7, 1][k];
    ctx.fillStyle = C.red;
    ctx.fillRect(0, H - BAR - h, W, h);
    if (k === 2) drawLockup(ctx, C.bg);
  } else {
    frameBase(ctx);
    drawLockup(ctx, C.red);
  }
}
```

## 26. 像素拉丝、网点、1bit 抖动

拉丝（15.00-15.20、19.12-19.28、24.80、53.04 段等）：按列取一行像素向下或向上拉长，约 5 到 6 帧，强度先升后降。

```js
const SMEAR = [0.15,0.5,1,1,0.6,0.25];

function pixelSmear(ctx, src, n, { start, maxLen = 700, colW = 4, seed = 3 }) {
  const k = n - start;
  ctx.drawImage(src, 0, 0);
  if (k < 0 || k >= SMEAR.length) return;
  const r = rng(seed);
  for (let x = 0; x < W; x += colW) {
    const y = BAR + r() * (H - 2 * BAR);
    const len = Math.min(r() * maxLen * SMEAR[k], H - BAR - y);
    ctx.drawImage(src, x, y, colW, 1, x, y, colW, len);
  }
}
```

网点与抖动（10.96 背景、16.76 单帧、53.64-54.08）：

```js
const BAYER = [0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];

function dither1bit(ctx, w, h, cell = 4, dark = C.bg, light = C.white) {
  const d = ctx.getImageData(0, 0, w, h).data;
  for (let y = 0; y < h; y += cell) {
    for (let x = 0; x < w; x += cell) {
      const i = (y * w + x) * 4;
      const lum = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
      const th = (BAYER[((y / cell) & 3) * 4 + ((x / cell) & 3)] + 0.5) * 16;
      ctx.fillStyle = lum > th ? light : dark;
      ctx.fillRect(x, y, cell, cell);
    }
  }
}
```

## 27. 结尾落版与衣装页字效

- 落版（81.08-81.20）：白色团块 1 帧，红色像素化 1 帧，粉色纵向拉丝 1 帧，到位；两侧红色几何条向外滑开。徽记 x 约 815-1150 y 250-656，字组 x 692-1228 y 735-827。停到 84.4，84.8-86.1 淡出。
- 衣装页是另一套浅色版式（55.12-68.24），里面的字效：手写体从左到右写出约 25 帧（55.6-56.56）；花体加斜向遮罩擦出约 20 帧（58.6-59.4）；红色缎带中文标语约 8 帧淡入（59.12-59.44）；花体字母由竖向碎条拼合约 10 帧（63.20-63.60）；弧形排列的英文小标。这部分是商品宣传页版式，做赛季风格视频时默认不用。

## 28. HyperFrames 接法

- 根节点写 `data-fps="25"`、`data-duration`，画布 1920x1080。
- 用 `hf-seek` 事件驱动 canvas，所有画面只由时间决定；随机一律用上面的 `rng(seed)`。
- League Gothic 和 EB Garamond 是 HyperFrames 自带字体，按名字即可用；Anton、Antonio 等需要放进 `assets/fonts/` 并写 `@font-face`。这些都是替代字体，原片字体未识别。
- 文字量测依赖字体已加载，用 `buildReady` 等字体。

```html
<div id="root" data-composition-id="main" data-width="1920" data-height="1080" data-duration="4" data-fps="25">
  <canvas id="c" width="1920" height="1080"></canvas>
</div>
<script>
  const ctx = document.getElementById('c').getContext('2d');
  let last = 0;
  function renderAt(t) {
    last = t;
    const n = frameOf(t);
    frameBase(ctx);
    ticker(ctx, n, {});
    if (n < 30) collapseIn(ctx, n, { start: 2, text: 'DRAW', x: 300, baseline: 578 });
    else if (n < 60) outlineLead(ctx, n, { start: 30, text: 'CLARITY', x: 494, baseline: 615 });
    else popWord(ctx, n, { start: 60, text: 'OUT' });
  }
  window.addEventListener('hf-seek', e => renderAt(e.detail.time));
  window.__hf = window.__hf || {};
  window.__hf.buildReady = window.__hf.buildReady || {};
  window.__hf.buildReady.fonts = document.fonts.load('200px "League Gothic"').then(() => renderAt(last));
  renderAt(0);
</script>
<script>
  window.__timelines = window.__timelines || {};
  window.__timelines.main = gsap.timeline({ paused: true });
</script>
```

（`gsap` 按 HyperFrames 项目模板引入；时间线本身是空的，画面由 `hf-seek` 画。）
