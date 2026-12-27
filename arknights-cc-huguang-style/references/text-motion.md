# 弧光作战：文字动画逐帧表与代码

坐标为 1920×1080，帧号为 25fps。代码里的 `k` 是距该效果起点的帧数，原片起点帧写在每节标题里。所有函数只依赖帧号，可直接挂到暂停时间线上。字体用 TeX Gyre Adventor Bold（替代字体），文件放到项目的 `assets/fonts/`（本机现成一份：`/home/factory-user/arclight-pv-study/recreation/assets/fonts/adventor-bold.otf`）。

## 0. 公共函数

```js
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, p) => a + (b - a) * p;
const decay = (D, r, k) => (k < 0 ? D : D * Math.pow(r, k));

// 帧表插值：pts = [[k, v], ...]，k 递增
function kf(pts, k) {
  if (k <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    const [k1, v1] = pts[i], [k0, v0] = pts[i - 1];
    if (k <= k1) return lerp(v0, v1, (k - k0) / (k1 - k0));
  }
  return pts[pts.length - 1][1];
}

// 确定性随机，替代 Math.random
function hash(a, b = 0) {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
```

字体与通用样式：

```css
@font-face{font-family:'HG Geo';src:url('assets/fonts/adventor-bold.otf')}
.hg-t{position:absolute;white-space:nowrap;font-family:'HG Geo',sans-serif;font-weight:700;
  color:#DFDCD0;letter-spacing:-.025em;line-height:1;-webkit-text-stroke:.05em currentColor;paint-order:stroke fill}
```

Adventor Bold 度量（每 1000 单位）：大写高 739，x 高 554。font-size ≈ 目标大写高 / 0.739。

## 1. 主标题两端滑开（原片 n654，26.16s）

实测左缘（停位 61 与 1259）：

| k | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 8 | 11 | 16 | 22 | 36 | 46 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 左组 x | 136 | 117 | 104 | 96 | 88 | 82 | 78 | 73 | 69 | 67 | 64 | 62 | 61 |
| 右组 x | 1202 | 1217 | 1227 | 1235 | 1239 | 1244 | 1246 | 1252 | 1254 | 1255 | 1257 | 1258 | 1259 |

拟合误差约 2px 以内：

```js
const slideOut = (D, k) => D * (0.83 * Math.pow(0.73, k) + 0.17 * Math.pow(0.93, k));

function mainTitle(n, n0, left, right, crosses) {
  const k = n - n0, on = k >= 0;
  left.style.visibility = right.style.visibility = on ? 'visible' : 'hidden';
  if (!on) return;
  left.style.transform = `translateX(${slideOut(75, k)}px)`;
  right.style.transform = `translateX(${-slideOut(57, k)}px)`;
  // HUD 十字从内向外到位，比字快
  crosses.forEach((el) => {
    const dx = el.dataset.side === 'L' ? decay(114, 0.62, k) : -decay(71, 0.62, k);
    el.style.transform = `translateX(${dx}px)`;
  });
}
```

版式：大写高 62px（font-size 84px），top 使基线在 y≈573；右组「CONTRACT」后接小号「#」（高 43px）和大号「4」（高 85px）。

## 2. 变色放大离场（n757 起，30.28s）

| k | 颜色 | 缩放 | 通栏带 |
|---|---|---|---|
| 0 | 米白 | 1 | 无 |
| 1 | 灰蓝 `#6F7C82`（高光测得 `#A3ADB1`） | 1 | 无 |
| 2 | 青灰 `#5C8E99` | 1.28 | 无 |
| 3 | 隐藏 | | 青条 y492-518 与米白带 y521-651 |
| 4 起 | 隐藏 | | 青线 y530-583，上面放徽标卡 |

```js
function titleExit(n, n0, titleWrap, tealBar, paperBar) {
  const k = n - n0;
  const color = k <= 0 ? '#DFDCD0' : k === 1 ? '#6F7C82' : '#5C8E99';
  titleWrap.style.visibility = k < 3 ? 'visible' : 'hidden';
  titleWrap.style.color = color;
  titleWrap.style.transformOrigin = '960px 534px';
  titleWrap.style.transform = `scale(${k === 2 ? 1.28 : 1})`;
  paperBar.style.display = k === 3 ? 'block' : 'none';
  tealBar.style.display = k >= 3 ? 'block' : 'none';
  if (k === 3) { tealBar.style.top = '492px'; tealBar.style.height = '26px'; }
  if (k >= 4) { tealBar.style.top = '530px'; tealBar.style.height = '53px'; }
}
```

## 3. 色带与徽标卡同曲线上移（n764-783，30.56s）

```js
const RISE = [0, -1, -1, -3, -6, -8, -12, -16, -20, -28, -38, -50, -66, -87, -112, -144, -192, -301, -338, -525];
function riseTogether(n, n0, band, card, ring) {
  const k = clamp(n - n0, 0, RISE.length - 1);
  band.style.transform = card.style.transform = `translateY(${RISE[k]}px)`;
  const r = kf([[-3, 590], [-2, 567], [0, 549], [3, 535], [6, 530], [7, 529]], n - n0);
  ring.setAttribute('r', r);
}
```

青带顶部起点约 y=800（目测），底边实测从 951 走到 424。最后一帧后直接切镜，不减速。

## 4. 左标题逐字母级联（n784 起，31.36s）

50% 透明度帧实测：第一行 785.5、786、786.3、787、788、789、789.7、790、791.5、791.7、792.3；第二行 794、794.5、795、795、797、797、798、799。

```js
function splitChars(el) {
  const chars = [...el.textContent];
  el.textContent = '';
  return chars.map((c) => {
    const s = document.createElement('span');
    s.textContent = c;
    el.appendChild(s);
    return s;
  });
}

function cascade(n, n0, line1Spans, line2Spans, layer) {
  const k = n - n0;
  [line1Spans, line2Spans].forEach((spans, li) => {
    spans.forEach((s, i) => { s.style.opacity = clamp((k - li * 8.5 - i * 0.7) / 4); });
  });
  layer.style.transform = `translateX(${-0.72 * Math.max(0, n - (n0 + 10))}px)`;
}
```

版式：x=150（k=26 时），两行大写高 57px（font-size 77px），行顶 y492 与 y550。k=0 时 x 约 162，之后一直左移。
伴随元素：

| k | 元素 |
|---|---|
| 3 | 通栏青带 y501-593 闪 1 帧 |
| 4 起 | 86×86 青方块，左上角 (113,459)，压在首字母后 |
| 5 | 窄青带 y507-536 闪 1 帧 |
| 6 | 细黄线 1 帧 |
| 7 起 | 68×19 青色小条 (607,588)，随字层漂 |

## 5. 纹理小字（n784 起）

两组，各两行，字号 9px，行高 8px，组宽约 160 至 350px。n830 参考位置：组 A x1350-1700、y799-814；组 B x1377-1536、y863-875。整组跟标题同速左移。内容用自己的文字。

## 6. 大数字章节条（n882 起，35.28s）

亮度实测（每 2 帧）：#04 为 78、100、125、156、174、194、205、207；名称为 124、153、182、210。

```js
function chapterBar(n, n0, num, name) {
  const k = n - n0;
  num.style.opacity = kf([[0, 0], [2, 0.17], [4, 0.36], [6, 0.60], [8, 0.74], [10, 0.90], [12, 0.98], [14, 1]], k);
  name.style.opacity = kf([[0, 0], [2, 0.34], [4, 0.67], [6, 1]], k);
  num.style.transform = `translateX(${0.2 * Math.max(0, k)}px)`;
  name.style.transform = `translateX(${-0.2 * Math.max(0, k)}px)`;
}
```

版式：「#04」left 372、大写高 107px（y517-624）；红线 7×102px 在 (623,522)，`#8E0008`；名称两行首字母 x1161、y522、大写高 53px；青横带 y548-603，`#315758` 到 `#244949` 半透明。

## 7. 蓝图组合标提亮右滑（n1085 起，43.40s）

```js
const LIFT = ['#020910', '#04121E', '#132530', '#172932', '#364648', '#4F5C5B', '#68726C', '#A8B0A6', '#B6BEB3', '#C3CBBF', '#CDD5C9'];
function blueprintLockup(n, n0, el) {
  const k = clamp(n - n0, 0, 999);
  el.style.color = LIFT[Math.min(k, LIFT.length - 1)];
  // 停位 x=1247（左缘），起点在其左 60px
  el.style.transform = `translateX(${-decay(60, 0.86, k - 1)}px)`;
}
```

`#B6BEB3` 与 `#C3CBBF` 为插值，其余实测。

## 8. 抖动马赛克上字加缓入漂移（n1109 起，44.36s）

| k | 画面 |
|---|---|
| 0-1 | 整帧米白洗白 |
| 2-3 | 横向拉丝 |
| 4-5 | 有序抖动大像素，标题呈方块 |
| 6 起 | 清晰 |

漂移实测（标题左缘，k=6 为 n1115）：131、131、134、138、144、150、165、184、199、210，对应 n1115、1120、1130、1140、1150、1160、1180、1200、1215、1220。

```js
const DRIFT = [[6, 0], [11, 0], [21, 3], [31, 7], [41, 13], [51, 19], [71, 34], [91, 53], [106, 68], [111, 79]];
const driftX = (n, n0) => kf(DRIFT, n - n0);

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
// src 为已画好字与背景的全分辨率 canvas；block 取 12 左右
function ditherMosaic(ctx, src, block, dark, light) {
  const w = Math.ceil(src.width / block), h = Math.ceil(src.height / block);
  const small = new OffscreenCanvas(w, h), s = small.getContext('2d', { willReadFrequently: true });
  s.drawImage(src, 0, 0, w, h);
  const img = s.getImageData(0, 0, w, h), d = img.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const lum = (d[i] * 3 + d[i + 1] * 6 + d[i + 2]) / 2550;
      const c = lum > (BAYER[(y % 4) * 4 + (x % 4)] + 0.5) / 16 ? light : dark;
      d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
    }
  }
  s.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(small, 0, 0, w * block, h * block);
}
```

版式：「Battleplan / Arclight」x166-584、大写高 65px、行距 75px；8px 小字在 y643；「#4」在 (558,636)。

## 9. 竖色板带字扫场（n1214 起，48.56s）

```js
const WIPE_X = [1872, 1824, 1754, 1672, 1470, 1160, 745, 448, 255, 123, 17, 0];
function panelWipe(n, n0, panel, newScene) {
  const k = n - n0;
  if (k < 0) { panel.style.display = 'none'; newScene.style.visibility = 'hidden'; return; }
  const lead = WIPE_X[Math.min(k, WIPE_X.length - 1)];
  // 离场段为目测：n1226 起后沿跟着向左撤
  const tail = kf([[11, 1920], [14, 1750], [18, 0]], k);
  panel.style.display = k < 19 ? 'block' : 'none';
  panel.style.left = lead + 'px';
  panel.style.width = Math.max(0, tail - lead) + 'px';
  newScene.style.visibility = k >= 11 ? 'visible' : 'hidden';
  newScene.style.clipPath = k >= 19 ? 'none' : `inset(0 0 0 ${k >= 12 ? tail : 1920}px)`;
}
```

新标题单独放在色板之上，k=11 起可见，不受 newScene 的裁切影响。色板可用 `#407482` 与 `#5D8994` 两三块错宽拼成。

## 10. 右标题长尾滑入（n1228 起，49.12s）

首字母左缘实测：k0 1062、k4 1086、k8 1101、k12 1114、k22 1135、k32 1151、k47 1168、k92 1189。

```js
const longTail = (el, n, n0) => { el.style.transform = `translateX(${-decay(130, 0.965, Math.max(0, n - n0))}px)`; };
```

停位 x≈1192，行距 74px，大写高 67px。整镜持续减速。

## 11. 色块占位再出字（n1587 起，63.48s）

出字帧与 n1696 时的最终位置（左上角）：

```js
const WORDS = [
  { t: "There's", f: 1589, x: 198, y: 304, w: 145, slide: null },
  { t: 'no', f: 1598, x: 198, y: 358, w: 58, slide: null },
  { t: 'turning back', f: 1611, x: 625, y: 738, w: 262, slide: 'long' },
  { t: 'Tonight', f: 1645, x: 858, y: 226, w: 148, slide: null },
  { t: 'we', f: 1664, x: 945, y: 284, w: 62, slide: null },
  { t: 'will', f: 1674, x: 1217, y: 380, w: 68, slide: 'short' },
  { t: 'rise', f: 1681, x: 1461, y: 450, w: 72, slide: 'short' },
];

function ownOffset(slide, k) {
  if (slide === 'short') return -52 * Math.pow(0.86, k);
  if (slide === 'long') return -161 * (0.25 * Math.pow(0.75, k) + 0.75 * Math.pow(0.935, k));
  return 0;
}

// items[i] = { block, label }，DOM 顺序与 WORDS 一致
function wordBlocks(n, items, words = WORDS) {
  words.forEach((w, i) => {
    const { block, label } = items[i];
    const k = n - w.f;
    const layer = 1.07 * (1696 - n);
    const x = w.x + layer + (k >= 0 ? ownOffset(w.slide, k) : 0);
    const isBlock = w.slide !== 'long' && (k === -2 || k === -1);
    block.style.display = isBlock ? 'block' : 'none';
    label.style.display = k >= 0 ? 'block' : 'none';
    label.style.left = x + 'px';
    label.style.top = w.y + 'px';
    block.style.left = (w.x + 1.07 * (1696 - n) - 8) + 'px';
    block.style.top = (w.y - 2) + 'px';
    block.style.width = (w.w + 16) + 'px';
  });
}
```

样式：字 `#F9FBEC`、font-size 42px；块 `#EDF0D5`、高 41px。Tonight 在色块前另有 2 帧细条（268×27）。

## 12. 横带劈开（n1609，64.36s）

| k | 状态 |
|---|---|
| 0 | 通栏 `#D7CBBB`，y730-790 |
| 1 | 高 17px（y≈749）分段条，带一个缺口 |
| 2 起 | 词组落在缺口里，分段条青白相间保留 |

```js
function splitBar(n, n0, ctx, gap = [610, 905]) {
  const k = n - n0;
  if (k < 0) return;
  if (k === 0) { ctx.fillStyle = '#D7CBBB'; ctx.fillRect(0, 730, 1920, 60); return; }
  let x = 0;
  for (let i = 0; x < 1920; i++) {
    const len = 40 + Math.floor(hash(i, 1) * 220);
    const end = Math.min(x + len, 1920);
    ctx.fillStyle = hash(i, 2) > 0.5 ? '#D7CBBB' : '#53858E';
    if (end < gap[0] || x > gap[1]) ctx.fillRect(x, 741, len, 17);
    x = end + 6 + Math.floor(hash(i, 3) * 30);
  }
}
```

## 13. 中线增粗吞屏（n1702-1710，68.08s）

```js
function swallow(n, n0, ctx) {
  const k = n - n0;
  if (k < 0 || k > 7) return;
  const h = [2, 2, 3, 3, 20, 20, 20, 470][k];
  const cy = [555, 555, 535, 535, 528, 528, 528, 530][k];
  ctx.fillStyle = '#D7CBBB';
  ctx.fillRect(0, cy - h / 2, 1920, h);
}
```

k=8 硬切下一镜。奇数帧的厚度取相邻实测值。

## 14. 重影标签与刻度三跳（n440 起，17.60s）

```js
function ghostLabel(el) { el.style.textShadow = '14px 9px 0 rgba(94,120,126,.35)'; }

function tickFlicker(n, n0, el) {
  const k = n - n0;
  el.style.opacity = k < 0 ? 0 : k < 3 ? 0.2 : k < 13 ? [0.6, 0.93, 0.6, 0.2][(k - 3) % 4] : 1;
}
```

标签色 `#5E787E`，大写高 16px；刻度数字 x 从 312 起每 95 至 100px 一个，顶 y≈240。

## 15. 卡列指数上推（n347 起，13.88s）

```js
const cardRise = (col, n, n0) => { col.style.transform = `translateY(${decay(282, 0.83, Math.max(0, n - n0))}px)`; };
```

#04 标签停位 y≈408。

## 16. 时装段

漂移与标签（n1770 起）：

```js
function fashionDrift(n, n0, ghost, tag, mint) {
  const k = Math.max(0, n - n0);
  ghost.style.transform = `translateX(${-0.6 * k}px)`;
  tag.style.transform = `translateX(${-0.84 * k}px)`;
  // 停位记为 353，位移表为原片读数
  mint.style.transform = `translateX(${kf([[3, -278], [6, -218], [10, -163], [15, -113], [20, -77], [30, -30], [40, 0]], k)}px)`;
}
```

双色扫入（n1862 起）。两份同样的文字叠放，下层蓝 `#5BBEE5`，上层深 `#343435`，各自用 clip-path 揭开：

```js
const BLUE = [1371, 1390, 1435, 1493, 1559, 1610, 1660, 1695, 1725, 1750, 1771, 1788, 1797, 1818, 1830, 1840, 1849, 1855, 1861, 1867, 1871, 1874, 1875];
const DARK = [1383, 1435, 1499, 1568, 1623, 1667, 1700, 1731, 1755, 1775, 1791, 1806, 1821, 1832, 1842, 1851, 1858, 1863, 1868, 1872, 1876];
function twoToneSweep(n, n0, blueEl, darkEl, left = 1345, width = 540) {
  const k = n - n0;
  const at = (arr, i) => (i < 0 ? left : i >= arr.length ? left + width : arr[i]);
  blueEl.style.clipPath = `inset(0 ${left + width - at(BLUE, k)}px 0 0)`;
  darkEl.style.clipPath = `inset(0 ${left + width - at(DARK, k - 3)}px 0 0)`;
}
```

生长条、灰块后滑出、打字机（n0 分别为 1871、1868、1871）：

```js
function tagBars(n, n0, darkBar, orangeBar) {
  const k = n - n0;
  darkBar.style.width = (k < 0 ? 0 : k === 0 ? 87 : 154) + 'px';
  orangeBar.style.width = (k < 2 ? 0 : 197 - decay(160, 0.8, k - 2)) + 'px';
}

function blockThenSlide(n, n0, block, textRight, textInside) {
  const k = n - n0;
  block.style.width = (k < 0 ? 0 : k === 0 ? 48 : 103) + 'px';
  const off = -decay(85, 0.75, Math.max(0, k - 2));
  [textRight, textInside].forEach((el) => {
    el.style.visibility = k >= 2 ? 'visible' : 'hidden';
    el.style.transform = `translateX(${off}px)`;
  });
}

const typeOn = (el, full, n, n0, cps = 3.5) => { el.textContent = full.slice(0, clamp(Math.floor((n - n0 + 1) * cps), 0, full.length)); };
```

灰块 x1443 起、y946-968、`#808080`。textRight 放在 `left:1546px; overflow:hidden` 的容器里，textInside 放在与灰块同范围的裁切容器里，滑动时才会「从后面出来」。深条 x1568、橙条 x1723、y718-746。

## 17. 过曝定版（n2025 起，81.00s）

整帧均值实测：2025:192、2028:186、2036:171、2048:146、2060:137、2100:111、2160:75、2180:42、2190:25、2200:8、2204:0。

```js
function endCard(n, n0, stage, whiteVeil, blackVeil, triLine, sideL, sideR) {
  const k = n - n0;
  stage.style.transform = `scale(${1 + 0.0008 * (75 - k)})`;
  whiteVeil.style.opacity = kf([[0, 0.75], [3, 0.65], [11, 0.45], [23, 0.2], [35, 0.08], [75, 0]], k);
  blackVeil.style.opacity = kf([[75, 0], [135, 0.32], [155, 0.62], [165, 0.77], [175, 0.93], [179, 1]], k);
  const half = k < 2 ? 0 : Math.max(0, 955 - decay(580, 0.85, k - 2));
  triLine.style.clipPath = `inset(0 ${960 - half}px)`;
  sideL.style.transform = `translateX(${0.57 * (k - 75)}px)`;
  sideR.style.transform = `translateX(${-0.8 * (k - 75)}px)`;
}
```

白罩与黑罩的透明度是按帧均值反推的近似值。三色线：`linear-gradient(90deg,#8A2226 0 33.33%,#E3A83D 0 66.66%,#89C7AE 0)`，高 6px，贴底 y1074。两侧标签从白里显出靠白罩回落即可，左侧约 k=3 起可辨，右侧约 k=18 起。

## 18. 马赛克解析（n1770-1777，转场但常与字一起用）

```js
const MOSAIC = [64, 16, 16, 8, 8, 8, 4, 1];
function mosaic(ctx, src, n, n0) {
  const k = n - n0;
  const b = k < 0 || k >= MOSAIC.length ? 1 : MOSAIC[k];
  const w = Math.ceil(src.width / b), h = Math.ceil(src.height / b);
  const s = new OffscreenCanvas(w, h);
  s.getContext('2d').drawImage(src, 0, 0, w, h);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(s, 0, 0, w * b, h * b);
}
```

## 来源与精度

位置与帧号为像素级读数，约 ±2px、±1 帧。指数公式是对读数的拟合，不是工程原值。标「目测」的部分没有逐帧量过。
