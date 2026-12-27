# 潮曦作战 PV 文字动效逐帧细节

来源：https://www.bilibili.com/video/BV1tx421k7PP/ ，25fps，1920x1080。时间点是原片时间，`n = round(t*25)`。
坐标都是 1080p 像素。画面版权归鹰角网络，本文只记录动效参数。
标「目测」的值是看帧估的，其余是逐帧或像素测量所得。代码是对观察结果的近似实现，不是原工程。

## 0. 公共函数

所有配方都写成 `k = n - n0` 的纯函数，不用 `Math.random`，不依赖上一帧。

```js
const FPS = 25;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// keys = [[帧, 值], ...]，帧之间线性插值。直接填实测关键帧，比套缓动曲线更像原片。
const kf = (k, keys) => {
  if (k <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [f1, v1] = keys[i];
    if (k <= f1) {
      const [f0, v0] = keys[i - 1];
      return v0 + ((v1 - v0) * (k - f0)) / (f1 - f0);
    }
  }
  return keys[keys.length - 1][1];
};

const hash = (i, seed = 1) => {
  const x = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// 残余位移每帧乘 r。原片飞入字母的逐帧位移比约 0.4 到 0.55。
const settle = (k, from, r = 0.45) => (k < 0 ? from : from * Math.pow(r, k));
```

## 1. 逐字错帧飞入（UP FROM，43.76 至 44.48）

逐帧：
- 43.76 只有首字母 U 从上缘探入，同时灯旁出现两行极小字。
- 43.80 F 出现；43.84 P 以横向拉宽的实心块出现（宽约 288px，下一帧收到正常）；43.88 R；43.92 O（极窄的竖椭圆）；44.00 M（14px 宽的细片，从下缘进）。
- 每个字母首帧横向比例都不对（过宽或过窄），3 到 4 帧内归正。
- 位移：首帧跳得最大。R 的逐帧 x 位移为 -78、-33、-17、-10，之后稳定在约 -5px/帧。M 的 y 位移为 -70、-24、-11、-6。
- 到位后整组继续匀速左漂约 5px/帧（125px/s），直到退场。
- 同一个词里字高不同：U 约 279px，P 约 200px，FRO 约 178px，M 约 343px。U 和 M 是斜体，P、F、R、O 正体。

```js
const UP_FROM = [
  // ch, 落位左上 x/y, 字高, 起始帧偏移, 初始偏移, 初始横向比例(目测), 斜体
  { ch: 'U', x: 564, y: 192, cap: 279, d: 0, dx: 70, dy: -55, sx: 0.6, it: true },
  { ch: 'F', x: 583, y: 517, cap: 178, d: 1, dx: 65, dy: 40, sx: 0.4, it: false },
  { ch: 'P', x: 900, y: 356, cap: 200, d: 2, dx: 40, dy: 0, sx: 2.6, it: false },
  { ch: 'R', x: 702, y: 522, cap: 178, d: 3, dx: 110, dy: 30, sx: 0.4, it: false },
  { ch: 'O', x: 830, y: 520, cap: 178, d: 4, dx: 130, dy: 40, sx: 0.25, it: false },
  { ch: 'M', x: 1138, y: 592, cap: 343, d: 6, dx: 130, dy: 110, sx: 0.1, it: true },
];
const FLY_N0 = 1094; // 43.76
const FLY_HOME = 1101; // 44.04，上表落位坐标取自这一帧

function flyInState(n, L) {
  const k = n - FLY_N0 - L.d;
  return {
    visible: k >= 0,
    x: L.x - 5 * (n - FLY_HOME) + settle(k, L.dx),
    y: L.y + settle(k, L.dy),
    scaleX: 1 + settle(k, L.sx - 1, 0.35),
  };
}
```

实现要点：每个字母一个绝对定位的 `span`，`transform-origin: left top`，字号按 `cap / 字体的大写高比例` 换算。不要加透明度淡入，原片是直接出现。

## 2. 斜向切片错位换版（44.52 至 45.12）

逐帧：
- 44.52 字面被若干条斜线切开，错位约 8px。44.56 约 10px，44.60 约 20px，44.64 约 50px 且部分碎片缺失。
- 44.68 直接换成下一版（THE DUST 版式），同样是碎的，错位最大。
- 44.76 至 44.96 碎片逐步归位，45.12 完全干净。
- 切换帧与强拍 44.72 只差 1 帧。
- 背景水面不切，只切文字层。

```js
const SLICE_OUT_N0 = 1113; // 44.52
const SLICE_IN_N0 = 1117; // 44.68

function sliceAmp(n) {
  if (n >= SLICE_OUT_N0 && n < SLICE_IN_N0) {
    return kf(n - SLICE_OUT_N0, [[0, 8], [1, 10], [2, 20], [3, 50]]);
  }
  if (n >= SLICE_IN_N0) {
    // 入场归位曲线为目测
    return kf(n - SLICE_IN_N0, [[0, 140], [1, 110], [2, 80], [4, 40], [6, 18], [8, 8], [11, 0]]);
  }
  return 0;
}

// 返回第 i 条斜带的 clip-path 和沿切线方向的位移。slant 是带子上下端的水平差。
function sliceBand(n, i, count = 7, width = 1920, height = 1080, slant = 620) {
  const step = (width + slant) / count;
  const a = i * step;
  const b = a + step + 1;
  const clip = `polygon(${a}px 0, ${b}px 0, ${b - slant}px ${height}px, ${a - slant}px ${height}px)`;
  const s = (hash(i, 7) - 0.5) * 2 * sliceAmp(n);
  const len = Math.hypot(slant, height);
  return { clip, dx: (-slant / len) * s, dy: (height / len) * s };
}
```

实现要点：把整版文字复制 `count` 份叠放，每份套一个 `clipPath` 和 `translate`。归位后要恢复成单层，避免接缝。

## 3. 首字下沉阶梯版式（THE DUST TONIGHT，44.68 至 45.72）

- 三行，每行一个超大首字母加一串小型大写。首字母高约 253px，小字高约 74px，比例 3.4。
- 行距约 295px（首字母顶到顶），约等于首字母高的 1.16 倍。小字与首字母基线对齐。
- 首字母左缘：第一行约 x=800，后两行约 x=930 和 1060，逐行右移。第三行右端出画（到 x 约 1900 以外）。
- 左侧是超大「02」（高约 470px，细线连笔）、旋转 90 度的极小字、一条与水平约 54 度的 1px 斜线（约从 (756,221) 到 (264,909)）、左下角合约徽记。
- 整组持续漂移：右侧词组每帧约 x -2px、y +2px；「02」向左加速离场（45.00 到 45.64 从 x=79 到 x=0 以外）。

```js
function dustDrift(n) {
  const k = n - 1125; // 45.00
  return { x: -1.8 * k, y: 2.25 * k };
}
function chapterNumberX(n) {
  return kf(n - 1125, [[0, 79], [4, 66], [8, 57], [12, 41], [16, 0], [20, -120]]);
}
```

## 4. 字距塌缩与撑开（本片最常用的手法）

三处用法：
- DROWN（58.84 至 59.08）：58.84 所有字母叠在画面中央成一团白，6 帧撑满画宽。词宽 1551、1610、1674、1712、1752、1777、1792px（58.88 起逐帧）。字高同时从 351px 缩到 280px。
- 主标题（59.12 起）：4 帧内从叠死撑到约八成，之后约 30 帧慢慢到位，再往后整体以约 0.95px/帧匀速变宽直到 68.0。
- RAINING（45.96 至 46.04）：反向使用，词宽 968、895、816px，3 帧内字母互相叠进去作为退场。

```js
const spreadX = (homeCenterX, s, cx = 960) => cx + (homeCenterX - cx) * s;

const DROWN_N0 = 1471; // 58.84
const drownSpread = (n) =>
  kf(n - DROWN_N0, [[0, 0.3], [1, 0.865], [2, 0.898], [3, 0.934], [4, 0.955], [5, 0.978], [6, 0.992], [7, 1]]);
const drownScale = (n) =>
  kf(n - DROWN_N0, [[0, 1.5], [1, 1.25], [2, 1.1], [3, 1.06], [4, 1.04], [5, 1.01], [6, 1]]);

const TITLE_N0 = 1478; // 59.12
const titleSpread = (n) =>
  kf(n - TITLE_N0, [[0, 0.45], [1, 0.66], [2, 0.79], [3, 0.82], [5, 0.87], [12, 0.94], [42, 1]]);
// 到位后匀速放大：60.8 宽 1412px，68.0 宽 1583px
const titleScale = (n) => 1 + 0.00067 * Math.max(0, n - TITLE_N0 - 42);

const rainingSpread = (n) => kf(n - 1149, [[0, 1], [1, 0.92], [2, 0.84]]);
```

实现要点：逐字绝对定位，用 `spreadX` 算每个字的中心。不要用 `letter-spacing` 过渡，负值大时各浏览器排版不稳定。字母重叠处直接实色叠加，不用混合模式。

## 5. 纵向翻转拉满（DOWN ON，46.96 至 47.36）

- 46.96 出现时字是压扁的叠字，47.00 更扁（约 79px 高，像翻面到侧边），47.04 起纵向弹开，47.08 到 757px，47.12 到位，最终约 820px，顶满遮幅内画面。无过冲。
- ON 组晚 2 帧，同样先扁后高：181、84、395、805px。
- 两组字母内部也是负字距叠排。旁边各有一个正常字号的极小衬线词作注脚。
- 47.32 至 47.36 被斜线切片打掉，47.40 换成新一版。

```js
const DOWN_N0 = 1174; // 46.96
function flipStretch(n, delay = 0) {
  const k = n - DOWN_N0 - delay;
  return {
    visible: k >= 0,
    scaleY: kf(k, [[0, 0.21], [1, 0.1], [2, 0.46], [3, 0.94], [4, 0.98], [5, 1]]),
    scaleX: kf(k, [[0, 0.59], [1, 0.66], [2, 0.7], [3, 0.98], [4, 1]]),
  };
}
```

`transform-origin` 放在词组中心（画面垂直中线 y=540）。

## 6. 单字轮闪（46.52 至 46.64）

46.52 一个超大的 D 顶出画面，46.56 缩成字高约 500px 的 D，46.60 是 O，46.64 是 W，46.68 所有字叠成一坨，46.72 展开成小字行。一帧一个字，居中，中间不留空帧。背景在 46.60 从金色硬切到蓝色，字母不受影响。

```js
const FLASH = [
  { ch: 'D', scale: 2.2 },
  { ch: 'D', scale: 1 },
  { ch: 'O', scale: 1 },
  { ch: 'W', scale: 1 },
];
const flashLetter = (n) => FLASH[n - 1163] || null; // 46.52 起
```

## 7. 超宽字距小字行加单帧闪烁（46.72 至 46.92）

- 两行衬线大写，居中在约 (960,552)，字高约 21px，两行几乎贴住。
- 宽度 797、871、911、925px（46.72、46.76、46.84、46.92），慢停式展开。
- 可见序列（逐帧从 46.72 起）：亮、亮、灭、亮、灭、亮，然后被下一版替换。

```js
function trackedLine(n) {
  const k = n - 1168;
  const on = [1, 1, 0, 1, 0, 1][k] === 1;
  return { visible: on, width: kf(k, [[0, 797], [1, 871], [3, 911], [5, 925]]) };
}
```

## 8. 镜像脚线（38.0 至 41.56）

- 同一句话左右各一份，单行，字高约 9px，字距极宽（单字步进约 32px），y 约 812。
- 左份约 x 86 到 655，右份约 x 1290 到 1838，中间让给主字。
- 约 12 帧淡入。之后两份缓慢互相远离，约 0.33px/帧。跨越两个背景硬切（39.64）保持不动。

```js
function footLine(n, side) {
  const k = n - 950; // 38.0
  const drift = 0.33 * Math.max(0, n - 974);
  const x = side === 'left' ? 86 - drift : 1290 + drift;
  return { x, y: 812, opacity: clamp(k / 12) };
}
```

## 9. 水面镜像字，分三波坠入（35.04 至 37.80）

- 版式：两行词放在左半，右半是它的水平镜像，关于 x=960 对称，像倒影。整体约 x 403 到 1519、y 306 到 728，单字高约 110px。
- 第一波（35.12 起）上行词，带从上方垂下的长竖笔；第二波（35.48 起）第二行；第三波（35.88 起）向下延伸的长竖笔。三个时间点都对上强拍 35.12、35.50、35.87。
- 单个笔画约 4 帧到位，带竖向拖影。
- 36.0 之后整版匀速缩小（跟镜头后拉），36.0 宽 1125px，37.8 宽 1063px。

```js
const WAVES = [878, 887, 897]; // 35.12 / 35.48 / 35.88
function waterDrop(n, wave, fromY) {
  const k = n - WAVES[wave];
  const p = clamp(k / 4);
  return { opacity: p, dy: fromY * Math.pow(1 - p, 3), blurY: 14 * (1 - p) };
}
const waterScale = (n) => kf(n, [[900, 1], [945, 0.945]]);
```

镜像用一个 `scaleX(-1)` 的克隆层，保证两半逐帧一致。

## 10. 从水里浮出（WITHOUT A LIFELINE，39.72 至 40.56）

- 两行居中：小行字高约 37px 压在大行上缘，大行字高约 112px，总宽约 470px（x 728 到 1200，y 715 到 868）。
- 39.64 至 39.72 只是一个几乎看不见的矩形残影，之后淡入，约 40.5 完全清楚，全程约 20 帧。
- 淡入期间字形被水纹扰动；到位后字的下半仍比上半淡，像浸在水里。
- 对应人声 39.4 起的句子，比人声晚约 8 帧出现。

```js
function surfaceIn(n) {
  const k = n - 993; // 39.72
  return {
    opacity: kf(k, [[0, 0], [3, 0.15], [6, 0.3], [12, 0.7], [20, 1]]), // 曲线目测
    ripplePx: kf(k, [[0, 12], [20, 0]]),
  };
}
// CSS: -webkit-mask-image: linear-gradient(to bottom, #000 40%, rgba(0,0,0,.55) 100%);
```

水纹用 SVG `feTurbulence`（固定 `seed`）加 `feDisplacementMap`，`scale` 取 `ripplePx`。

## 11. 首尾字母回声拖影（YOU，47.84 至 49.48）

- 中间是正常的词，首字母向左、末字母向右各复制出 3 层左右的残影。
- 总宽 459（47.84）、901（47.96）、961（48.20）、1008（48.56）、1045px（48.80），先猛后缓。
- 48.96 起整组线性淡出，约 49.5 消失，同时徽章环从上方淡入，两者重叠约 8 帧。

```js
const YOU_N0 = 1196; // 47.84
const echoWidth = (n) =>
  kf(n - YOU_N0, [[0, 459], [3, 901], [6, 933], [9, 961], [12, 985], [18, 1008], [24, 1045]]);
const echoAlpha = (n) => kf(n - YOU_N0, [[28, 1], [41, 0.4], [46, 0]]);

function echoCopies(n, side, count = 3) {
  const half = (echoWidth(n) - 459) / 2;
  const dir = side === 'left' ? -1 : 1;
  return Array.from({ length: count }, (_, i) => ({
    dx: (dir * half * (i + 1)) / count,
    opacity: echoAlpha(n) * (1 - i * 0.22), // 层间透明度目测
  }));
}
```

## 12. 实心字转发丝描边并放大离场（47.64 至 47.72）

实心白字在 2 帧内抽掉填充，只剩约 1px 轮廓，同时继续放大冲出画面，47.76 换场时已消失。

```js
function hollowOut(n) {
  const k = n - 1191; // 47.64
  return {
    fillAlpha: kf(k, [[-1, 1], [0, 0.6], [1, 0]]),
    strokePx: k >= 0 ? 1 : 0,
    scale: kf(k, [[-1, 1], [2, 2.2]]), // 倍率目测
    visible: k <= 2,
  };
}
```

用 SVG `text` 实现，`vector-effect="non-scaling-stroke"` 保证放大后仍是 1px。

## 13. 主标题常驻与弧形捏腰（59.12 至 71.6）

- 两行衬线斜向大写，在 62.4 时第一行约 x 303 到 1610、y 345 到 505，第二行约 x 215 到 1675、y 505 到 692，第二行更宽更高，两行字面相接甚至互咬。
- 整块做了纵向捏腰：左右两端块高约 344px，中间约 300px（约 87%），上缘下凹、下缘上拱。
- 底下 y 约 806 有一行字高约 9px、超宽字距的系列名小字。
- 12 秒内背景换了 4 次，标题位置不动，只做匀速放大。这是本片收束段的结构。

```js
// x 为单字中心，返回该字的纵向比例（两端 1，中心 0.87）
const pinchScaleY = (x, cx = 960, half = 720) => 0.87 + 0.13 * Math.pow(clamp((x - cx) / half, -1, 1), 2);
```

逐字按 `pinchScaleY` 做 `scaleY`（原点在标题块中线 y=520）即可近似；要连续弧线需把文字画到 canvas 后逐列缩放。

## 14. 标题残影离场（69.2 至 71.76）

- 69.2 起两侧水幕压上来，标题复制出向左偏移的拖影层；到 70.0 背景全黑，只剩字。
- 字色从 #FFFFFF 变为带暖金和冷蓝边的象牙色 #F9F7EE。
- 71.12 前不透明度保持，之后 16 帧淡到 0，金属碎片从同一画面里飞出来接上。

```js
const EXIT_N0 = 1730; // 69.2
function titleExit(n) {
  const k = n - EXIT_N0;
  return {
    ghostDx: -kf(k, [[0, 0], [20, 90]]), // 位移量目测
    ghostAlpha: kf(k, [[0, 0], [8, 0.45], [48, 0.35], [64, 0]]),
    alpha: kf(k, [[48, 1], [52, 0.85], [56, 0.72], [60, 0.62], [66, 0]]),
  };
}
```

## 15. 片头标题故障（8.68 至 9.28）

- 8.68 起故障帧与干净帧交替：故障、净、故障、净、故障、弱，8.92 起连续故障。
- 故障内容是色散、色块马赛克、局部过曝。
- 9.16、9.20、9.24 字被纵向拉长（约 1.15、2.2、3 倍，目测），9.28 变成一团白光，9.32 切到灯塔的强光，白团接白光。

```js
function logoGlitch(n) {
  const k = n - 217; // 8.68
  if (k < 0 || k > 15) return { amp: 0, scaleY: 1, flash: 0 };
  const amp = k < 6 ? [1, 0, 1, 0, 1, 0.3][k] : 1;
  return {
    amp,
    scaleY: kf(n, [[228, 1], [229, 1.15], [230, 2.2], [231, 3]]),
    flash: n >= 232 ? 1 : 0,
  };
}
```

`amp` 为 1 的帧用 `hash(条带序号, n)` 决定水平错位和 RGB 偏移量。

## 16. 时装资讯卡标题的像素块解析（55.04 至 55.60）

这是片中插入的亮底资讯卡，风格和主体不同。标题先以灰色方块出现，再解析成字，约 12 帧；各词块到达时间略有先后。角色名大字（54.36 至 54.72）则是先描线后填黑，离场时随机掉字母。

```js
const mosaicSize = (n, delay = 0) => kf(n - 1378 - delay, [[0, 24], [4, 16], [8, 6], [12, 1]]);
```

canvas 实现：先缩小到 `1/mosaicSize` 再用 `imageSmoothingEnabled = false` 放大。

## 17. 定版锁定牌落位（73.48 至 74.88）

- 锁定牌从画面下缘进，边上移边缩小，强慢停。
- 以最终宽 662px 为 1：73.52 为 1.45，73.60 为 1.27，73.68 为 1.16，73.84 为 1.09，74.00 为 1.06，74.88 为 1。
- 中心 y：970、880、855、845、838、829。

```js
function lockup(n) {
  const k = n - 1838; // 73.52
  return {
    visible: k >= -1,
    scale: kf(k, [[0, 1.45], [2, 1.27], [4, 1.16], [6, 1.13], [8, 1.09], [12, 1.06], [34, 1]]),
    centerY: kf(k, [[0, 970], [2, 880], [4, 855], [8, 845], [12, 838], [34, 829]]),
  };
}
```

## 18. 接到 HyperFrames

```js
function renderFrame(n) {
  // 在这里按 n 调用上面的函数，写 style。同一个 n 必须得到同一幅画面。
  return n;
}

function registerTimeline(gsap, win, id, durationSec) {
  const tl = gsap.timeline({ paused: true });
  tl.to({}, { duration: durationSec, ease: 'none', onUpdate: () => renderFrame(Math.round(tl.time() * FPS)) });
  win.__timelines = win.__timelines || {};
  win.__timelines[id] = tl;
  return tl;
}
```

若只复用某个配方，把它的起始帧常量换成自己时间轴上的帧号；`UP_FROM`、`flyInState`、`dustDrift` 里写死的坐标是原片版式，换词时按自己的落位改。
