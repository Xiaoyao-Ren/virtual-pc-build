# 虚拟装机台

**简体中文** · [English](README.en.md)

在浏览器里选好配件，从打开 CPU 扣具一路装到进入 BIOS。原版 AMD 风冷机有 66 步，i7 + RTX 5090 的水冷预设有 71 步，其余配置按所选硬件生成步骤。你可以打开引导，也可以按自己的顺序拨压杆、固定冷排、拧螺丝和接线。开机自检会根据实际安装状态给出排查方法。

在线版首页可以选择完整配件目录，也可以直接载入原版入门、AMD 游戏机或 Intel 旗舰预设。站点托管在境外。[开始装机](https://virtual-pc-build.celeste-lussier.workers.dev)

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
- **按配置加载。** 选配页只需界面和缩略图。进入装机台后，每套配置只下载用到的压缩模型。下载中断可以重试并保留装机进度。

## 可选整机

首页可从原版入门、AMD 游戏机或 Intel 旗舰开始，再逐项更换。处理器决定对应的主板。机箱、散热、显卡、电源、内存和磁盘可以单独选择。

| 部件 | 可选型号 |
| --- | --- |
| AMD AM5 · TUF B650-PLUS WIFI | Ryzen 5 9600X、Ryzen 7 7700X、Ryzen 7 9800X3D |
| Intel LGA1700 · TUF Z790-PLUS WIFI DDR5 | Core i5-14400F、Core i7-14700K。14400F 需要把显示器接到独显。 |
| 显卡 | ASUS Dual RTX 5060 Ti、RTX 5070 FE、RTX 5090 FE、NVIDIA RTX PRO 6000 Blackwell Workstation Edition、SAPPHIRE PULSE RX 9060 XT / RX 9070 XT |
| 机箱与 CPU 散热 | Fractal North 黑色或 North XL 白色；BA120 SE 风冷或 NAUTILUS 240 / 360 RS 顶置水冷。360 mm 顶置使用 XL。 |
| 电源与内存 | 2024 款 RM850x / RM1000x；标准 2 × 16 GB 或 Kingston FURY Beast 2 × 16 / 2 × 32 GB。 |
| 存储 | Lexar NM790 1 TB、Samsung 870 EVO 1 TB、2.5 英寸 BarraCuda ST1000LM048 或 3.5 英寸 ST2000DM008。可以只装 M.2、只装一块 SATA 盘，或各装一块。 |

安装 SATA 盘时要立起机箱、拆钢侧板、取出对应托架、固定硬盘，然后接好主板和电源两条线的各个端点。BIOS 按实际插接状态逐盘识别，演练用的空盘没有可引导系统。RX 9070 XT 使用双 8 针供电和随卡支架，5090 FE 预设使用 North XL、RM1000x 和原生 16 针线。RTX PRO 6000 工作站版搭配 RM1000x，显示器可接显卡的任一 DP 口。

自由装机的「查看安装位置」只移动镜头，便于查看板背扣具、冷排孔和机尾接口。配置菜单可复制当前进度或重新选配。原版步骤和进度链接继续打开相应机器。

## 内容怎么核实

装机教学写错一句，可能让人弄坏真硬件，所以准确性放在第一位。

- 每条步骤、提醒和开机现象都带出处。官方说明书优先，其次是有公信力的社区教程。
- 出处不足的内容只标为“提示”，不写成定论。查不到的灯态、温度、风扇表现，不编。
- 本模拟自身的限制写成“本演练……”，不冒充真机规则。
- 内容由 AI 编写，再由独立的 AI 会话打开原始说明书逐条审查。12 月 1 日的审查核对 361 项，列出 101 条问题（[落实表](docs/superpowers/plans/2026-12-01-plan8-逐条落实.md)）。12 月 3 日针对新增的 Intel 平台、顶置水冷、新显卡和 SATA 存储再做三路审查，列出 94 条问题，除前脸拆装 1 条延后外均已处理（[裁定与分工](docs/superpowers/plans/2026-12-03-plan11-计划10内容审查落实.md)，逐条结果 [A](docs/superpowers/plans/2026-12-03-plan11-逐条落实-A.md)、[B](docs/superpowers/plans/2026-12-03-plan11-逐条落实-B.md)、[C](docs/superpowers/plans/2026-12-03-plan11-逐条落实-C.md)）。审查原文见 [docs/content](docs/content)。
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
| `npm run test:catalog` | 枚举可启动组合，校验内容与 GLB 绑定、整机预算、装配、点亮、存储识别与进度恢复 |
| `npm run test:models` | 模型测试，含 Blender 穿模检查，需要 Blender 4.5 |
| `npm run lint` | oxlint |
| `npm run walkthrough` | 用本机 Chrome 在桌面和手机各跑三组落点。默认验证原版 66 步，可指定配置验证 Intel 的 71 步。[走查用法](scripts/walkthrough/README.md) |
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

首轮目录、型号来源与本地验收记录见[分阶段计划](docs/superpowers/plans/2026-12-02-plan10-可选配置与装机扩展.md)。

英文界面与国内访问优化也在项目计划内。

## 已知限制

- 目前每套整机最多使用一块 M.2 和一块 SATA 盘，水冷采用顶置一体式。界面语言为中文。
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

操作手法参考了 B 站[硬件茶谈《全动画三维装机教程》](https://www.bilibili.com/video/BV1BG4y137mG/)等社区教程，与本项目没有合作关系。各步骤的「资料出处」列出当前配置采用的手册，另见[原版资料表](src/content/sources.ts)与[扩展配件调研](docs/research/2026-12-02-首轮可选装机配件调研.md)。

## 许可证

按目录划分：

- **代码**：[MIT](LICENSE)。`src/`（不含 `src/content/`）、`scripts/` 和根目录的配置文件。
- **模型与装机内容**：[CC BY-NC 4.0](LICENSE-CONTENT)，署名、**不得商用**。`blender/`（建模脚本）、`public/models/`、`previews/`、`src/content/`、`docs/`，以及由建模脚本生成的模型。

产品名称、外观和商标归各自所有者，不在许可范围内。本项目与上述品牌无关，未获其授权或认可。
