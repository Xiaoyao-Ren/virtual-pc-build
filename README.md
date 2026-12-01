# 虚拟装机台

**简体中文** · [English](README.en.md)

在浏览器里亲手装一台电脑：从掀开 CPU 扣具，到按下开机键进入 BIOS，共 66 步。不是看视频，是自己动手：拨压杆、按内存、涂硅脂、拧螺丝、插线。装错了也不要紧，它会告诉你真机上可能怎样、该怎么改。

**在线体验：<https://virtual-pc-build.celeste-lussier.workers.dev>**（托管在境外，国内访问速度没有保证）

![打开 CPU 扣具](docs/images/start.png)
![箱内接线](docs/images/in-case.png)

## 适合谁

- 对硬件感兴趣，想装一台过过瘾。
- 准备装自己的第一台电脑，想先完整预演一遍。
- 装到某一步卡住，想只看那一步。步骤列表可以直接跳转，链接也能停在某一步。

## 特点

- **动作按真机拆开。** CPU 压杆要先压、再外拨、再抬起；内存两端同时按到底，卡扣自己合上；螺丝要一圈圈拧，对角交替。
- **允许犯错。** 内存没按到底、漏插供电、螺丝柱装错、保护膜没撕……大多数错误可以照样装下去，开机自检时再看后果，并带你一步步返修。明显会伤硬件的通电会先停下来说明。
- **引导可以关。** 开着时有高亮、圆圈和箭头；关掉后零件摆在桌上，随你装。
- **进度在链接里。** 装机状态可以编码成链接，没有账号，也没有后端。
- **手机也能用。** 可以用手指走完全程，电脑上更顺手。
- **弱网可用。** 首次加载约 3 MB，加载中断会自动重试，进度不丢。

## 这台机器

| 部件 | 参照产品 |
| --- | --- |
| 主板 | ASUS TUF GAMING B650-PLUS WIFI（AM5，ATX） |
| 处理器 | AMD Ryzen 7 7700X |
| 内存 | DDR5 UDIMM ×2 |
| 固态 | Lexar NM790 1 TB（M.2 2280） |
| 散热器 | Thermalright BA120 SE |
| 机箱 | Fractal Design North（玻璃侧板） |
| 电源 | CORSAIR RM850x（2024） |
| 显卡 | ASUS DUAL-RTX5060TI-O16G |
| 机箱风扇 | Aspect 14 ×2，选装 Aspect 12 |

目前只有这一套配置。更多配件见[计划](#计划)。

## 内容怎么核实

装机教学写错一句，可能让人弄坏真硬件，所以准确性放在第一位。

- 每条步骤、提醒和开机现象都带出处。官方说明书优先，其次是有公信力的社区教程。
- 出处不足的内容只标为“提示”，不写成定论。查不到的灯态、温度、风扇表现，不编。
- 本模拟自身的限制写成“本演练……”，不冒充真机规则。
- 内容由 AI 编写，再由独立的 AI 会话打开原始说明书逐条审查。最近一次核对 361 项，列出 101 条问题，逐条处理结果见[落实表](docs/superpowers/plans/2026-12-01-plan8-逐条落实.md)，审查原文见 [docs/content](docs/content)。
- **没有经过人工审核。** 标“估算”的尺寸是模型取值，不是实物尺寸。

> **实物操作请以你自己硬件的说明书为准。**

## 本地运行

需要 Node 24。

```sh
git clone https://github.com/Xiaoyao-Ren/virtual-pc-build.git
cd virtual-pc-build
npm ci
npm run dev
```

| 命令 | 作用 |
| --- | --- |
| `npm run dev` | 开发服务器 |
| `npm run build` | 类型检查并构建到 `dist/`，模型压缩成带哈希的 `.glb.gz` |
| `npm test` | 单元与场景测试 |
| `npm run test:models` | 模型测试，含 Blender 穿模检查，需要 Blender 4.5 |
| `npm run lint` | oxlint |
| `npm run walkthrough` | 用本机 Chrome 的真实指针事件走完 66 步，桌面和手机各三组随机落点 |
| `node scripts/build-models.mjs` | 用 Blender 重新生成全部模型和预览图 |
| `python3 scripts/trial/pack.py` | 打包离线试用版（先构建） |

部署见 [docs/上线.md](docs/上线.md)。

## 怎么实现

技术栈：Vite、React、TypeScript、React Three Fiber（three.js）、zustand。三维模型全部由 Blender Python 脚本生成，没有人工建模，也没有用图片转三维。

```text
blender/        Blender 脚本：每个零件一个文件，尺寸集中在 lib/
public/models/  脚本导出的 GLB
src/engine/     装机引擎：状态、动作、条件、引导、开机规则、链接编码。不含具体硬件
src/content/    内容数据：零件、安装位、动作、步骤、犯错、开机规则、出处
src/interaction/ 拖动、按压、转圈等手势的纯逻辑
src/scene/      三维场景、相机、吸附、线缆、提示圈
src/ui/         引导面板、零件托盘、开机面板
scripts/        模型构建、真实指针走查、试用包
docs/           设计、调研、审查记录、每个阶段的计划和遗留
```

几条设计原则：

- **规则是数据。** “零件插在哪、依赖什么、会和什么冲突、装错会怎样”写在 `src/content/`，引导、自由操作和开机自检共用同一套规则。
- **不锁死顺序。** 引导只计算“建议的下一步”，物理上做得到的就允许。
- **模型可测。** 测试直接读 GLB：孔位是否同轴、插头能否插到底、防呆方向对不对、装配时有没有穿模。
- **镜头不乱转。** 同一步里拿起放下不转视角，换步骤走最短角度。

## 计划

顺序可能调整，按收到的反馈决定。

1. **让一套引擎支持多套配置。** 现在场景和界面里还有几处直接引用这台机器的内容，要改成按配置加载、零件可以替换，旧链接仍能打开。
2. **同装法换型号。** 从第二款显卡、电源、内存开始，把“装法”和“型号”分开，参数化生成模型。
3. **新装法。** 12V-2x6 供电、一体式水冷、Intel 平台、SATA 硬盘、更多机箱和主板规格。
4. **型号库与兼容检查。** 显卡长度、散热器高度、电源尺寸等。模型分两档：参照级（逐项核实）和通用级（尺寸准、外观通用，界面标明）。
5. **其他。** 英文界面、国内访问。

## 已知限制

- 只有一套配置，界面只有中文。
- 走线是预设路径，不能自己理线。
- 不模拟力度、温度曲线和真实的物理碰撞。
- BIOS 和报错画面是教学重绘，不是固件截图。
- 各阶段的遗留见 [docs/superpowers/plans](docs/superpowers/plans) 里的 `*-deferred.md`。
- 调研时用到的视频字幕和截图属于原作者，没有放进仓库，文档里保留了出处和时间点。

## 参与

- **内容有误**：最欢迎。请开 issue，附说明书页码、链接或实物照片。
- **操作不顺手**：说明设备、浏览器、第几步，最好带截图或当时的链接。
- **代码和模型**：请先开 issue 说一声。改内容要带出处；改模型请改 Blender 脚本，不要手工改 GLB，约定见 [docs/models-convention.md](docs/models-convention.md)。提交前请跑 `npm test`、`npm run test:models` 和 `npm run lint`。

## 致谢

操作手法参考了 B 站[硬件茶谈《全动画三维装机教程》](https://www.bilibili.com/video/BV1BG4y137mG/)等社区教程，与本项目没有合作关系。全部资料见 [src/content/sources.ts](src/content/sources.ts)。

## 许可证

按目录划分：

- **代码**：[MIT](LICENSE)。`src/`（不含 `src/content/`）、`scripts/` 和根目录的配置文件。
- **模型与装机内容**：[CC BY-NC 4.0](LICENSE-CONTENT)，署名、**不得商用**。`blender/`（建模脚本）、`public/models/`、`previews/`、`src/content/`、`docs/`，以及由建模脚本生成的模型。

产品名称、外观和商标归各自所有者，不在许可范围内。本项目与上述品牌无关，未获其授权或认可。
