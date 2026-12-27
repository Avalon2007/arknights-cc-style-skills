# arknights-cc-style-skills

明日方舟「危机合约」#1–#4 宣传 PV 的视觉与文字动效拆解，做成 4 个可直接交给 AI Agent 使用的 Skill。

四个 Skill 把每一季 PV 的**配色、字体、版式网格、逐帧文字动效、转场配方、分镜模板和硬规则**写到可以照着复刻的程度：不是“感觉参考”，而是带帧号、带 px 数值、带缓动公式和可复制代码的制作手册。

> 展示页：<https://avalon2007.github.io/arknights-cc-style-skills/>
>
> 中国大陆直连（WorkBuddy 托管）：<https://arknights-cc-archive.app.workbuddy.host/?sharecode=QYP4IK5XLC>
>
> 页面不依赖任何境外资源：字体全部自托管在 `docs/fonts/`（子集化 woff2，约 0.95 MB），不请求 Google Fonts，CSS / JS 均为本地文件。

---

## 四季一览

| # | Skill | 赛季 | 底色与强调色 | 字体气质 | 动效性格 | 适合 |
|---|---|---|---|---|---|---|
| 01 | [`arknights-cc-zhuoran-style`](./arknights-cc-zhuoran-style/) | 浊燃作战 · PYROLYSIS | 黑白灰实拍感 + 单一正红 | 多种字体混排，歌词即版面 | 硬出现、切片、换词、闪帧 | 强态度的歌词片 |
| 02 | [`arknights-cc-chaoxi-style`](./arknights-cc-chaoxi-style/) | 潮曦作战 · 深海水下 | 蓝黑水景 + 少量提灯黄 | 超细高对比衬线，纯白叠压 | 错帧飞入、错位换版、翻起 | 氛围叙事接杂志感字版 |
| 03 | [`arknights-cc-jingzui-style`](./arknights-cc-jingzui-style/) | 净罪作战 · 红与灰白 | 深灰 `#141414` + 暖红 `#F8193D` | 超窄巨型大写英文 | 减速进、漂、加速出，逐字跳位 | 踩点、高压迫感短片 |
| 04 | [`arknights-cc-huguang-style`](./arknights-cc-huguang-style/) | 弧光作战 · ARCLIGHT | 近黑青灰 + 米白 | 几何无衬线，少而停得住 | 指数缓出、色块先到再出字 | 系统与产品感片头 |

一支片子只选一季。要混用时只借一个动效配方，配色和字体仍跟主风格。

## 仓库结构

```
arknights-cc-style-skills/
├── arknights-cc-zhuoran-style/     #1 浊燃
│   ├── SKILL.md                    # 主 Skill：10 章制作规范
│   └── references/
│       ├── text-motion.md          # 逐帧动效参数与可复制代码
│       └── breakdown.md            # 整支 PV 拆解笔记
├── arknights-cc-chaoxi-style/      #2 潮曦
├── arknights-cc-jingzui-style/     #3 净罪
├── arknights-cc-huguang-style/     #4 弧光
├── docs/                           # 展示网页（GitHub Pages）
├── LICENSE
└── README.md
```

每份 `SKILL.md` 固定 10 章：气质与适用场景 / 配色 / 版式与字体 / 文字与字幕动效 / 转场配方 / 分镜与节奏模板 / 特效与材质 / 硬规则与禁忌 / 制作步骤 / 自检清单。

## 安装使用

把想用的那一季（或全部四季）复制到你的 Agent 的 skills 目录：

```bash
git clone https://github.com/Avalon2007/arknights-cc-style-skills.git

# Factory AI
cp -r arknights-cc-style-skills/arknights-cc-* ~/.factory/skills/

# WorkBuddy
cp -r arknights-cc-style-skills/arknights-cc-* ~/.workbuddy/skills/

# Claude Code
cp -r arknights-cc-style-skills/arknights-cc-* ~/.claude/skills/
```

之后直接用自然语言点名某一季即可，例如：

- 「用 `arknights-cc-jingzui-style` 给这首歌做一个 24 秒的净罪风格歌词片头」
- 「按 `arknights-cc-huguang-style` 的 R1 两端滑开，给产品发布片搭一版标题」
- 「潮曦风格，深蓝底白衬线巨字，留一段无字的世界观镜头」

Skill 默认面向 HyperFrames / HTML 逐帧动效工作流（`n = Math.round(t × 25)`，画面只由帧号决定）。拆解手法同样适用于其他剪辑与动效工具。

## 原始 PV 出处

| 赛季 | 官方 PV | 发布日期 | 时长 |
|---|---|---|---|
| #1 浊燃作战 | [BV12a4y1S7MR](https://www.bilibili.com/video/BV12a4y1S7MR/) | 2023-11-16 | 84.2 s |
| #2 潮曦作战 | [BV1tx421k7PP](https://www.bilibili.com/video/BV1tx421k7PP/) | 2024-03-23 | 77.1 s |
| #3 净罪作战 | [BV1znfZYDE8n](https://www.bilibili.com/video/BV1znfZYDE8n/) | 2025-01-31 | 86.3 s |
| #4 弧光作战 | [BV1vAtvzLEdx](https://www.bilibili.com/video/BV1vAtvzLEdx/) | 2025-08-10 | 91.0 s |

## 声明

- 本项目是非官方、非商业的粉丝学习笔记，与鹰角网络（Hypergryph）无关。
- PV 画面、徽记、标志与歌词版权归鹰角网络及相应权利人所有。本仓库**不包含**任何原片画面、素材、官方徽记或歌词全文，只记录通过逐帧观察与像素取样得到的参数、配方与手法分析，供学习动态排版与文字动效使用。
- 文中的字体均为开源替代建议，原片字体未经确认。
- 照着手册做新片时，请换成自己的素材、文字与图形。

## License

[MIT](./LICENSE)
