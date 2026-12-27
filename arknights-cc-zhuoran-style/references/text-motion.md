# 文字动效逐帧细节与代码（浊燃作战，25fps，1920x1080）

时间为原片时间。像素值按 1920x1080。标「目测」的数来自看样张，没有逐像素量。
代码是 Canvas 2D 纯函数：输入全局帧号 n 和起始帧 s，不保存状态。替换成自己的文字和素材。
所有代码块按顺序拼在一个脚本里即可运行。

## 0. 公共部分

```js
const FPS = 25, W = 1920, H = 1080, BAR = 140;
const frameOf = (t) => Math.round(t * FPS + 1e-6);
const hash = (a, b = 0) => {
  let h = Math.imul((a | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x27d4eb2f, 0xc2b2ae35);
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12;
  return (h >>> 0) / 4294967296;
};
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const easeOut = (x) => 1 - Math.pow(1 - clamp01(x), 3);
const at = (table, i) => table[Math.max(0, Math.min(table.length - 1, i))];
const C = {
  red: '#CE080A', label: '#CA0514', deep: '#A90004', redBg: '#850E0C', bar: '#94000E',
  panel: '#323232', wine: '#701D23', paper: '#E0DFE3', black: '#000000', white: '#FFFFFF',
};
const F = {
  didone: "'Bodoni Moda','Italiana',serif",
  thin: "'Cormorant Garamond',serif",
  geo: "'Jost','League Spartan',sans-serif",
  cond: "'League Gothic','Antonio',sans-serif",
};

function text(ctx, str, x, y, { px = 40, font = F.geo, weight = 500, color = C.red,
  align = 'center', ls = 0, sx = 1, sy = 1, skew = 0, alpha = 1, fit = 0 } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.transform(1, 0, Math.tan(skew * Math.PI / 180), 1, 0, 0);
  ctx.globalAlpha *= alpha;
  ctx.font = `${weight} ${px}px ${font}`;
  ctx.letterSpacing = `${ls}px`;
  // fit: target width in px, so a substitute font keeps the measured layout
  const k = fit ? fit / (ctx.measureText(str).width - ls) : 1;
  ctx.scale(sx * k, sy);
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  // letterSpacing adds a trailing gap, so centring is computed by hand
  const w = ctx.measureText(str).width - ls;
  ctx.fillText(str, align === 'center' ? -w / 2 : align === 'right' ? -w : 0, 0);
  ctx.restore();
}
```

## T1 + T2 + T3 引导词、红预闪主标题、切片退场（13.28-14.52）

| 相对帧 k | 原片时间 | 画面 |
|---|---|---|
| 0-2 | 13.28-13.36 | 白色 LIKE，中心 y≈550，字距约 150px |
| 3-5 | 13.40-13.48 | 变为 LIKE A，整行重新居中 |
| 6-7 | 13.52-13.56 | 整行移到 y≈370（字距约 48px），主标题出现，两者都是红色 |
| 8-27 | 13.60-14.36 | 全部变白；主标题宽 1260 到 1272px，缓慢放大约 1% |
| 28-30 | 14.40-14.48 | 红色竖条和阶梯块，位置每帧变化，条变高变少 |
| 31 起 | 14.52 | 空 |

主标题实测：字高 240px，宽 1280px，中心 (942,550)。签名块与标题同时出现。

```js
function sliceClip(ctx, k, box) {
  const count = [46, 30, 14][k], wMin = [8, 8, 16][k], wMax = [30, 34, 40][k];
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const w = wMin + hash(i, k + 11) * (wMax - wMin);
    const tall = hash(i, k + 23) < [0.25, 0.3, 0.8][k];
    const h = tall ? box.h * (0.6 + 0.4 * hash(i, k)) : box.h * (0.1 + 0.2 * hash(i, k));
    const x = box.x + hash(i, k + 37) * (box.w - w);
    const y = box.y + hash(i, k + 41) * (box.h - h);
    ctx.rect(x, y, w, h);
  }
  ctx.clip();
}

function keywordTitle(ctx, n, s, kicker = ['LIKE', 'LIKE A'], word = 'PHOENIX') {
  const k = n - s;
  if (k < 0 || k > 30) return;
  const sub = { px: 24, weight: 700, color: C.white };
  if (k < 6) { text(ctx, kicker[k < 3 ? 0 : 1], 960, 550, { ...sub, ls: 140 }); return; }
  const color = k < 8 ? C.red : C.white;
  const grow = 1 + 0.01 * clamp01((k - 8) / 19);
  const main = { px: 330, font: F.didone, weight: 400, fit: 1260, sx: grow, sy: grow };
  if (k < 28) {
    text(ctx, kicker[1], 960, 370, { ...sub, color, ls: 40 });
    text(ctx, word, 942, 550, { ...main, color });
    return;
  }
  ctx.save();
  sliceClip(ctx, k - 28, { x: 302, y: 430, w: 1280, h: 240 });
  ctx.fillStyle = C.red;
  ctx.fillRect(302, 430, 1280, 240);
  ctx.restore();
}
```

原片的碎块仍能看出字母笔画走向。要更像原片，把 `fillRect` 换成 `text(word)`，并给每个块加 10 到 30px 水平错位。

## T4 灰框标签弹出与旋转归位（19.76-20.80）

遮挡面板到词框的几何（#323232）：

| 帧 | 时间 | x, y, w, h |
|---|---|---|
| 0-2 | 19.76-19.84 | 0, 140, 948, 800（第 2 帧时板后已换成新镜） |
| 3-4 | 19.88-19.92 | 256, 140, 290, 800 |
| 5 | 19.96 | 134, 304, 788, 450 |
| 6 起 | 20.00 | 134, 382, 636, 194（SWIPE 词框） |

AT 方框转角（目测）：19.96 起 0、-13、-45、+10、+5、0 度。词框与字错开 1 到 2 帧：框先到。

```js
const PANEL = [[0,140,948,800],[0,140,948,800],[0,140,948,800],[256,140,290,800],
  [256,140,290,800],[134,304,788,450],[134,382,636,194]];
function panelWipe(ctx, n, s) {
  const k = n - s;
  if (k < 0) return;
  const [x, y, w, h] = at(PANEL, k);
  ctx.fillStyle = C.panel;
  ctx.fillRect(x, y, w, h);
}
function labelBox(ctx, n, s, word, cx, cy, w, h, { spin = false, px = 150 } = {}) {
  const k = n - s;
  if (k < 0) return;
  const deg = spin ? at([0, -13, -45, 10, 5, 0], k) : 0;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(deg * Math.PI / 180);
  ctx.fillStyle = C.panel;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  if (k >= 1) text(ctx, word, 0, 0, { px, weight: 700, color: C.label });
  ctx.restore();
}
```

## T6 原位换词（20.96-21.08）

START 从右向左被 SLOWLY 覆盖。替换比例（目测）：20.96 约 40%，21.00 约 70%，21.04 约 95%，21.08 100%。

```js
function swapWord(ctx, n, s, from, to, cx, cy, box = { w: 900, h: 260 }, opt = { px: 210, weight: 700 }) {
  const p = n < s ? 0 : at([0.4, 0.7, 0.95, 1], n - s);
  const edge = cx + box.w / 2 - box.w * p;
  ctx.save(); ctx.beginPath(); ctx.rect(cx - box.w / 2, cy - box.h / 2, edge - (cx - box.w / 2), box.h); ctx.clip();
  text(ctx, from, cx, cy, opt); ctx.restore();
  ctx.save(); ctx.beginPath(); ctx.rect(edge, cy - box.h / 2, cx + box.w / 2 - edge, box.h); ctx.clip();
  text(ctx, to, cx, cy, opt); ctx.restore();
}
```

## T8 铺墙词组（22.00-22.88）

| 帧 k | 时间 | 状态 |
|---|---|---|
| 0 | 22.00 | 红底 #850E0C，深灰 #2F2F2F 字 |
| 1 | 22.04 | 黑底（只闪 1 帧） |
| 2 | 22.08 | 红底回来，签名块出现 |
| 3-8 | 22.12-22.32 | 横移每帧 14、8、6、4、2、2px |
| 9-17 | 22.36-22.68 | 静止 |
| 18-21 | 22.72-22.84 | scaleY 0.95、0.86、0.76、0.58（行顶基本不动） |
| 22 | 22.88 | 全黑 |

字高 148px，三行步距 212px，首行顶 y=260，词组横向周期约 604px。

```js
const WALL_DX = [0, 0, 0, 14, 8, 6, 4, 2, 2];
function wordWall(ctx, n, s, phrase = 'GLAZE ASTRAY') {
  const k = n - s;
  if (k < 0 || k > 22) return;
  ctx.fillStyle = k === 1 || k === 22 ? C.black : C.redBg;
  ctx.fillRect(0, BAR, W, H - BAR * 2);
  if (k === 22) return;
  const off = WALL_DX.slice(0, k + 1).reduce((a, b) => a + b, 0);
  const sq = k >= 18 ? at([0.95, 0.86, 0.76, 0.58], k - 18) : 1;
  const step = 604;
  for (let row = 0; row < 3; row++) {
    ctx.save();
    ctx.translate(0, 260 + row * 212);
    ctx.scale(1, sq);
    for (let x = -step + (off % step); x < W; x += step) {
      text(ctx, phrase, x, 74, { px: 210, font: F.cond, weight: 400, color: '#2F2F2F', align: 'left', fit: 562 });
    }
    ctx.restore();
  }
}
```

## T10 逐词收拢小歌词（23.20-23.56）

左缘 167，两行同样内容，字高 26px，行步距 72px。23.20 三个词词距很大（第 3 词约在 x=1250/2），8 帧内收紧；23.32 第 4 词从右侧出现再靠拢。终态词左缘约 167、340、430、567。

```js
function convergeWords(ctx, n, s, words, endX, y = 627) {
  const k = n - s;
  if (k < 0) return;
  words.forEach((w, i) => {
    const born = i === 3 ? 3 : 0;
    if (k < born) return;
    const spread = 1 + 0.5 * (1 - easeOut((k - born) / 8));
    const x = endX[0] + (endX[i] - endX[0]) * spread;
    for (const dy of [0, 72]) text(ctx, w, x, y + dy, { px: 34, weight: 600, color: C.label, align: 'left' });
  });
}
```

## T13 红条收线（24.48-24.56，28.80-28.92）

| 处 | 第 1 帧 | 第 2 帧 | 第 3 帧 |
|---|---|---|---|
| 24.48 | y=356 高 74 | y=698 高 24 | 约 1px 线 |
| 28.84 | y=356 高 384 | y=532 高 34 | 消失 |

```js
const BAR_A = [[356, 74], [698, 24], [700, 2]];
const BAR_B = [[356, 384], [532, 34]];
function redBar(ctx, n, s, table = BAR_A) {
  const k = n - s;
  if (k < 0 || k >= table.length) return;
  ctx.fillStyle = C.bar;
  ctx.fillRect(0, table[k][0], W, table[k][1]);
}
```

## T14 + T15 镜像拉开与闪灭（24.72-25.44）

总宽逐帧：602、708、1020、1130、1180、1212、1230、1244、1250px，之后保持。字高 104px，中心约 (762,562)。
闪灭：25.28 亮，25.32 灭，25.36 亮，25.40 灭，25.44 亮，25.48 切场。

```js
const MIRROR_W = [602, 708, 1020, 1130, 1180, 1212, 1230, 1244, 1250];
const BLINK = [1, 0, 1, 0, 1];
function mirrorSplit(ctx, n, s, word = 'PAIN AWAY', cx = 760, cy = 562) {
  const k = n - s;
  if (k < 0 || k > 18) return;
  if (k >= 14 && !BLINK[k - 14]) return;
  const total = at(MIRROR_W, k);
  const w = 680;
  for (const dir of [1, -1]) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(dir, 1);
    text(ctx, word, -total / 2 + w / 2, 0, { px: 146, weight: 700, fit: w });
    ctx.restore();
  }
}
```

总宽小于单词宽时两份重叠，这正是原片开头几帧的样子。

## T16 徽标砸入与歌词字距收拢（25.72-26.28）

徽标终态：x=1376、y=486、104x142px。进场高度：25.76 约 770，25.80 332，25.84 240，25.88 142（倍率 5.4、2.34、1.69、1）。底图在 25.80 由火焰硬切到墨流，徽标不动、继续缩。
歌词条：左缘 188 到 168，宽 398 到 348px，用 12 帧（25.84-26.28）收拢；17px 主词，8px 标签在上方 20px；两条方括号底线在 y=710（x 148-626，702-1180），刻度高 13px。

```js
const EMBLEM_SCALE = [5.4, 2.34, 1.69, 1];
function emblemSlam(ctx, n, s, drawEmblem) {
  const k = n - s;
  if (k < 0) return;
  ctx.save();
  ctx.translate(1428, 557);
  const z = at(EMBLEM_SCALE, k);
  ctx.scale(z, z);
  drawEmblem(ctx);
  ctx.restore();
}
function lyricStrip(ctx, n, s, line, labels = ['NEW SEASON', 'BATTLEPLAN PYROLYSIS', 'CONTINGENCY CONTRACT']) {
  const k = n - s;
  if (k < 0) return;
  const p = easeOut(k / 12);
  ctx.save();
  ctx.font = `700 24px ${F.geo}`;
  const natural = ctx.measureText(line).width;
  const width = 398 - 50 * p;
  const ls = (width - natural) / Math.max(1, line.length - 1);
  text(ctx, line, 188 - 20 * p, 596, { px: 24, weight: 700, color: C.label, ls, align: 'left' });
  [162, 280, 506].forEach((x, i) => text(ctx, labels[i], x, 571, { px: i === 1 ? 12 : 9, weight: 600, color: C.label, align: 'left', ls: i === 1 ? 2 : 0 }));
  ctx.strokeStyle = C.deep; ctx.lineWidth = 2;
  for (const [a, b] of [[148, 626], [702, 1180]]) {
    ctx.beginPath(); ctx.moveTo(a, 697); ctx.lineTo(a, 710); ctx.lineTo(b, 710); ctx.lineTo(b, 697); ctx.stroke();
  }
  ctx.restore();
}
```

## T17 环形歌词阵（26.88-27.64）

显示表（从 26.88 起逐帧）：亮亮灭，之后亮 13 帧，灭，亮亮，灭。原片每 5 帧有 1 帧画面与前一帧相同（27.08、27.28、27.48），推断是低帧率动画层嵌进 25fps。圆心约在画面右中部（推断，徽标附近），旋转量沿弧约 50px/帧（目测）。

```js
const RING_ON = [1,1,0,1,1,1,1,1,1,1,1,1,1,1,1,1,0,1,1];
function ringText(ctx, n, s, line, cx = 1450, cy = 560) {
  const k = n - s;
  if (k < 0 || !RING_ON[k]) return;
  const held = k - Math.floor(k / 5);
  [[190, 30, 1], [330, 74, -1], [480, 40, 1], [620, 46, -1]].forEach(([r, px, dir], ring) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(dir * held * (50 / r) + ring * 1.7);
    ctx.font = `700 ${px}px ${F.geo}`;
    const str = `${line} `;
    const circ = 2 * Math.PI * r;
    let used = 0;
    for (let i = 0; used < circ * 0.92; i++) {
      const ch = str[i % str.length];
      const w = ctx.measureText(ch).width;
      ctx.save();
      ctx.rotate((used + w / 2) / r);
      text(ctx, ch, 0, -r, { px, weight: 700 });
      ctx.restore();
      used += w;
    }
    ctx.restore();
  });
}
```

## T19 斜体跑马灯（28.92-30.12）

逐帧位移（向左）：44、16、6px，之后恒定 2px。主字约 42px（y 694-735），下挂约 14px 高的超小标签行（y 748-763）。

```js
function marquee(ctx, n, s, chunk, step = 750, y = 715) {
  const k = n - s;
  if (k < 0) return;
  let off = 0;
  for (let i = 1; i <= k; i++) off += at([44, 16, 6, 2], i - 1);
  for (let x = -(off % step); x < W; x += step) {
    text(ctx, chunk, x, y, { px: 44, weight: 600, font: F.geo, skew: -12, align: 'left' });
    text(ctx, 'CONTINGENCY CONTRACT', x + 90, y + 40, { px: 12, weight: 600, align: 'left' });
  }
}
```

## T20 斜线拉正铺排（30.16-30.52）

30.16 只能看到一片斜的红线；30.20、30.24 逐渐立正；30.28 起三行叠压稳定；30.52 消失。笔画边缘有逐行错位的锯齿。

```js
function jaggedText(ctx, n, str, x, y, opt, amp = 8, rowH = 14) {
  const half = opt.px;
  for (let top = y - half; top < y + half; top += rowH) {
    const dx = (hash(n, Math.round(top)) - 0.5) * 2 * amp;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, top, W, rowH); ctx.clip();
    text(ctx, str, x + dx, y, opt);
    ctx.restore();
  }
}
function skewAssemble(ctx, n, s, str = 'FEATHERS') {
  const k = n - s;
  if (k < 0 || k > 8) return;
  const skew = -60 * (1 - easeOut(k / 5));
  [260, 540, 820].forEach((y, i) => jaggedText(ctx, n, str, 960 + (i - 1) * 90, y,
    { px: 380, font: F.thin, weight: 300, color: C.label, skew, sy: 1.3 }, 6));
}
```

## T21 白闪进出（30.88-31.48）

白 1 帧，空 1 帧，红 12 帧（30.96-31.40，锯齿每帧变化），空 1 帧，白 1 帧（版位有偏移），结束。字高 654px，宽 1775px，左右镜像。

```js
function flashInOut(ctx, n, s, word = 'BACK') {
  const k = n - s;
  if (k < 0 || k > 15 || k === 1 || k === 14) return;
  const color = k === 0 || k === 15 ? C.white : C.deep;
  const shift = k === 15 ? -140 : 0;
  for (const dir of [1, -1]) {
    ctx.save();
    ctx.beginPath(); ctx.rect(dir > 0 ? 0 : W / 2, 0, W / 2, H); ctx.clip();
    ctx.translate(W / 2 + shift, 0);
    ctx.scale(dir, 1);
    ctx.translate(-W / 2, 0);
    jaggedText(ctx, n, word, 510, 530, { px: 640, font: F.didone, weight: 400, color, sx: 0.6, sy: 1.45 }, k > 1 && k < 14 ? 9 : 0, 40);
    ctx.restore();
  }
}
```

## T22 终章抽底（73.12-74.52）

| 帧 k | 时间 | 状态 |
|---|---|---|
| 0 | 73.12 | 第 1 行前半（LIKE）硬出现，底图是灰白原野 |
| 10 | 73.52 | 整组两行到齐 |
| 19 | 73.88 | 底图抽成纯黑（遮幅边界随之消失），字不变 |
| 29 | 74.28 | 字消失，纯黑 |
| 35 | 74.52 | 硬切火焰 |

整组宽度 73.56 为 1288px，74.16 为 1328px（每帧约 +2px）。

```js
function finale(ctx, n, s, drawPlate) {
  const k = n - s;
  if (k < 0 || k >= 35) return;
  if (k < 19) drawPlate(ctx); else { ctx.fillStyle = C.black; ctx.fillRect(0, 0, W, H); }
  if (k >= 29) return;
  const g = 1 + 0.0017 * k;
  const o = { px: 280, font: F.didone, weight: 400, sx: g };
  ctx.save();
  ctx.font = `400 280px ${F.didone}`;
  const squeeze = 1290 / ctx.measureText('LIKE THE').width;
  ctx.restore();
  const left = 952 - 645 * g;
  text(ctx, k < 10 ? 'LIKE' : 'LIKE THE', left, 434, { ...o, sx: g * squeeze, align: 'left' });
  if (k >= 10) text(ctx, 'PHOENIX', 952, 686, { ...o, fit: 1290 });
}
```

## T23 灰块拼装锁定标题（78.84-79.28）

78.84 在内容底部长出半透明浅灰细条；78.88 加高；78.92-79.00 图标与单词在灰块里露出；79.04-79.24 灰块缩成小方块；79.28 干净。终态框约 x 636-1262、y 741-847。

```js
function lockupBuild(ctx, n, s, drawLockup, box = { x: 636, y: 741, w: 626, h: 107 }) {
  const k = n - s;
  if (k < 0) return;
  if (k >= 2) {
    ctx.save(); ctx.beginPath();
    ctx.rect(box.x, box.y, box.w * clamp01((k - 1) / 6), box.h); ctx.clip();
    drawLockup(ctx, box);
    ctx.restore();
  }
  if (k >= 11) return;
  ctx.fillStyle = 'rgba(225,215,215,0.5)';
  if (k < 2) {
    const h = at([14, 45], k);
    ctx.fillRect(box.x, box.y + box.h - h, box.w, h);
    return;
  }
  const rest = 1 - (k - 2) / 9;
  for (let i = 0; i < 6; i++) {
    const w = box.w * 0.34 * rest * (0.5 + hash(i, k));
    const h = box.h * rest * (0.4 + 0.6 * hash(i, k + 7));
    ctx.fillRect(box.x + hash(i, 3) * (box.w - w), box.y + hash(i, 5) * (box.h - h), w, h);
  }
}
```

## 固定构件：签名块、角框、遮幅、色散

```js
function signature(ctx, color = C.white) {
  ctx.save();
  ctx.strokeStyle = color; ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    ctx.beginPath(); ctx.moveTo(957, 737); ctx.lineTo(957 + 14 * Math.cos(a), 737 + 14 * Math.sin(a)); ctx.stroke();
  }
  ctx.restore();
  text(ctx, 'YOUR SEASON TITLE', 958, 773, { px: 14, weight: 700, color });
  text(ctx, 'SECOND LINE TRACKED VERY WIDE', 962, 782, { px: 8, weight: 600, color, ls: 7 });
  text(ctx, 'SERIES NAME', 957, 802, { px: 11, weight: 600, color });
}
function frameBrackets(ctx, color = C.label) {
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 2;
  for (const [x, d] of [[128, 14], [1790, -14]]) {
    ctx.beginPath(); ctx.moveTo(x + d, 300); ctx.lineTo(x, 300); ctx.lineTo(x, 779); ctx.lineTo(x + d, 779); ctx.stroke();
  }
  ctx.restore();
}
function letterbox(ctx) {
  ctx.fillStyle = C.black;
  ctx.fillRect(0, 0, W, BAR); ctx.fillRect(0, H - BAR, W, BAR);
}
```

色散建议做在整帧输出上：B 通道右移约 2px，R 通道左移 2 到 4px。可用 SVG `feColorMatrix` 拆通道加 `feOffset` 再 `feBlend mode="screen"`。

## 转场用：竖向像素拖尾、频闪

```js
function pixelDrip(ctx, n, strength, seed = 1) {
  if (strength <= 0) return;
  for (let x = 300; x < 1500; x += 6) {
    if (hash(x, seed) > 0.75) continue;
    const y = BAR + hash(x, seed + 1) * 200;
    const len = strength * (200 + hash(x, n + seed) * 600);
    ctx.drawImage(ctx.canvas, x, y, 6, 1, x, y, 6, Math.min(len, H - BAR - y));
  }
}
const strobeBlack = (n, s, cycles = 11) => n >= s && n < s + cycles * 4 && (n - s) % 4 < 2;
```

`strobeBlack` 对应 52.68-54.28：2 帧黑、2 帧亮（原片首个黑帧在 52.68）。

## 接入 HyperFrames

```js
function mount(renderFrame, duration, id) {
  const canvas = document.getElementById('stage');
  const ctx = canvas.getContext('2d');
  const tl = gsap.timeline({ paused: true });
  const draw = () => { ctx.clearRect(0, 0, W, H); renderFrame(ctx, frameOf(tl.time())); };
  tl.to({}, { duration, ease: 'none', onUpdate: draw });
  window.__timelines = window.__timelines || {};
  window.__timelines[id] = tl;
  document.fonts.ready.then(draw);
}
```

`document.fonts.ready` 只等已经被页面请求过的字体。用本地 `@font-face` 时，先对每个字体调 `document.fonts.load()` 再渲染。

## 与节拍、人声的对应

| 文字事件 | 时间 | 最近强起音 | 差 |
|---|---|---|---|
| PHOENIX | 13.52 | 13.65 | 早 0.13s |
| SWIPE | 20.00 | 20.00 | 0 |
| START | 20.80 | 20.77 | 0.03 |
| 铺墙 | 22.00 | 22.01 | 0.01 |
| 小歌词 | 23.20 | 23.29 | 0.09 |
| All | 24.32 | 24.33 | 0.01 |
| 徽标歌词条 | 25.72 | 25.65 | 0.07 |
| 跑马灯 | 28.92 | 28.83 | 0.09 |
| 斜线铺排 | 30.16 | 30.15 | 0.01 |
| LIKE | 73.12 | 73.27 | 0.15 |
| THE PHOENIX | 73.52 | 73.65 | 0.13 |

做法：文字可以比起音早 0 到 4 帧，不要晚。
