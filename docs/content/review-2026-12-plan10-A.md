# 虚拟装机台 · 计划 10 内容独立审查 A

2026-12-03。审查分支 `feat/plan11-content-review`，基准提交 `dbc62e4`，差异范围 `b8001f2..dbc62e4`。行号以基准提交为准。

**应优先修正的实物指引**有四组。Z790 底边两个 SATA 座的 L 形舌反了 180°，两颗 Intel CPU 与插座共同使用了一组错位的定位键，Z790 内存槽隔键和 FURY 正面字样对应的缺口方向与原图相反，利民 LGA1700 支架的错误提示还会让人拿 AMD 红色胶柱。模型内部能对接，照搬到真机却会遇到阻力或使用错误的扣具。

## 参照组合与核查方法

- Intel 组合为华硕 **TUF GAMING Z790-PLUS WIFI（DDR5）**，分别搭配 Core i7-14700K、Core i5-14400F。AMD 组合为 **TUF GAMING B650-PLUS WIFI**，分别搭配 Ryzen 5 9600X、Ryzen 7 9800X3D。四颗 CPU 各配一次 Kingston FURY Beast 黑色非 RGB 的 **KF560C30BBEK2-32** 和 **KF560C30BBEK2-64**。风冷使用 Thermalright Burst Assassin 120 SE、TL-C12C 和随盒扣具。复现选用标准 North、RM850x 2024 和一张独显。
- 对照差异、型号适配函数、步骤、错误拦截、来源映射、POST 判定、BIOS 绘字、模型生成代码和发布的 GLB。另核对两份项目说明的差异。`reference-products.md` 本轮唯一的修改是显卡轻载风扇，超出本路范围。作者笔记与既有报告均未作为实物证据。
- 厂商 PDF 下载到本路独立临时目录，以隔离模式 Python 逐页渲染相关图页。放大比较插座、板边插口、针位、配件滑块和扣具选孔，用华硕同型号元件面原照复核方向。在项目正常内容构建入口展开八组配置，调用实际 POST 判定与 BIOS 画面数据函数，分别核对型号、单条/双条容量和视频输出。缺独显一项另在同一示例状态去掉显卡放置记录，属于判定分支检查。对齐已发布 GLB 的板、塔、风扇和 DIMM 节点测算模型余量。
- 未操作真机，未测夹紧力、实际净空、训练时间或温度，未在浏览器里逐个拖拽。文中把数据表、实拍、演练实算分别注明。页码以 **PDF 阅读器从 1 起算**，另有注明的图号和印刷页可作交叉定位。

## 核查项与计数

共 **58 项**。每项按一个可单独核对的产品特征、动作或状态计一次。同一事实在两个容量、多个步骤或相同族系的两颗 CPU 上重复出现，合并计数。问题表按可独立落实的修改计数，共 **32 条**。其中错误 15 条、缺漏 9 条、过度断言 0 条、措辞 4 条、出处不符 4 条。严重度为高 8 条、中 14 条、低 10 条。

| 子类 | 项数 | 核查项 |
|---|---:|---|
| Intel CPU 与插座 | 10 | 封装尺寸、定位缺口、Pin 1 标志、顶盖识别字、开杆、开载板、置入与落座检查、载板锁定、压杆护套、PnP 保护盖脱出与保管 |
| Z790 板上接口 | 13 | CPU_FAN/CPU_OPT/AIO_PUMP、CHA_FAN1、底边机箱扇接针、PANEL 开机键、PANEL 电源灯、AAFP、两种前置 USB、M.2_1 方向与快扣、其他 M.2 散热片、主 PCIe 槽丝印、Q-Release、SATA 编号及开口、SATA 舌键方向 |
| CPU 供电与选配 | 6 | 主板双 8 针及编号、夹扣与凸缘、模组端与板端、单路与双路全空诊断、CPU 和插座配对、功率建议的口径 |
| BA120 SE 的 LGA1700 扣具 | 9 | 原装加固件、C 背板档位、M 胶柱、D 扣具孔位与方向、E 螺丝、塔体与弹簧螺丝、风扇及 4 针线、背板拆卸提示、返修换膏说明 |
| Ryzen 9000 | 5 | 封装与方向标、两款顶盖刻字、核显、B650 固件支持、CPU 直连 M.2 能力 |
| FURY Beast | 8 | 确切套条料号、单/双面颗粒与秩、单条/套装容量、JEDEC 与配置文件、两板推荐槽位、卡扣与缺口、马甲外廓与标记、内存侧风扇间隙 |
| POST 与 BIOS | 7 | 四个 CPU 识别名、分槽与总容量显示、速率文字、i5-14400F 主板 HDMI 诊断、有核显机型的视频输出、Q-LED 定位及含义、CPU_FAN 提示及固件版本依据 |

## 实际打开的出处

| 原件及定位 | 核到的内容 |
|---|---|
| 华硕 E21279，[板图 1-2][Z14]、[插座注意事项 1-4][Z16]、[DIMM 1-5][Z17]、[扩展槽 1-7][Z19]、[风扇 1-9][Z21]、[供电 1-10][Z22] | 型号为 DDR5 版。看板上相对位置、槽名、单/双条插法、风扇插座各自针序与额定值、两只 ATX_12V 的编号。 |
| 同册，[M.2 1-11][Z23]、[SATA 1-12][Z24]、[前置 USB 1-13][Z25]、[AAFP 1-19][Z31]、[PANEL 1-20][Z32]、[Q-LED 1-22][Z34] | 四个 M.2、SATA 分组与两种插口正视图、USB 两种防呆形态、音频缺针、开关/灯针序、四灯颜色与诊断局限。 |
| 同册，[CPU 2-1][Z35]、[2-2 图 2–5][Z36]、[内存 2-6][Z40]、[拆 M.2 盖][Z41]、[垫块、快扣][Z42]、[揭膜与回盖][Z46]、[双 EPS 2-14][Z48]、[PCIe 释放 2-19][Z53]、[后置 I/O][Z55] | 看动作箭头、配合面、保护盖和护套的区别，以及双 EPS 图中连接两端的 AND。 |
| 华硕 [Z790 元件面原照][ZPHOTO]、[Q-Release 特写][QR]、[CPU 安装 FAQ 1047659][FAQ] | 放大核对插座自由边与铰链、Q-LED 横列、快拆件、M.2 裸槽、SATA 舌片和 DIMM 活动端。FAQ 的 Intel 图可与 AMD 图分开核对。 |
| 华硕 B650 E21902 v3，[板图][B12]、[内存拓扑和推荐插法][B22]、[内存拆装图][B23]。[B650 规格页 Storage][BSPEC] | 同一块 B650 的 A2/B2、单端卡扣，以及 Ryzen 9000/7000 搭配 M.2_1 的代际。 |
| Intel [i7-14700K 规格][I7]、[i5-14400F 规格][I5]、[F 后缀说明 000027144][IF]、[封装文件 740518 Rev.015 图 2-1，第 9–10 页][IMARK]、[导热材料 000005576][TIM] | 尺寸、插座、功耗规格、UHD Graphics 770、F 款独显要求、短边定位口相对位置和顶盖字样字段、重新安装时清洁旧膏。 |
| 华硕 [Z790 CPU 支持页][ZQ]与[该页厂商原始数据][ZAPI]、[Z790 BIOS 发布记录][ZBIOS]、[Intel 700 系列 BIOS 手册第 7 页][BI7]、[第 58 页][BI58]、[第 74 页][BI74] | 逐行核到 14700K B-0、14400F B-0/C-0。对照微码更新、EZ Mode 信息区、主显示选择、多显示与低速告警设置。 |
| AMD [9600X][A5]、[9800X3D][A7]。TechSpot 作者拍摄的 [9600X][AP5]、[9800X3D][AP7] 顶面照片 | AMD 型号规格确认 AM5 和 Radeon Graphics。实拍看顶盖轮廓、封装方向三角、型号行及批号区布局。 |
| 华硕 [B650 CPU 支持表][BQ]及[BIOS 发布记录][BBIOS] | 核对 9600X、9800X3D 对应行，检查 2613、3024、3281 发布项。支持表的历史行不一致，详见末节。 |
| Kingston [KF560C30BBEK2-32 第 1 页][K32]、[第 2 页图][K32D]、[KF560C30BBEK2-64 第 1 页][K64]、[第 2 页图][K64D] | 套装和每条容量、DRAM 颗粒数、JEDEC、XMP/EXPO、非 RGB 马甲总高/厚及正面标记。 |
| 利民 [Burst Assassin 120 SE 安装折页第 1 页][BA]、[规格页][BAP]。海盗船 [RMx 2024 手册，线材清单和 Step 2][RMX] | 对照 Intel 与 AMD 三栏的滑块、孔位、胶柱、螺丝及风扇安装次序。RM850x/RM1000x 配套 CPU/EPS 两根，各为主板 4+4 端。 |

## 容易看反的实物方位

下文均以**元件面朝人、后置 I/O 在左、CPU 供电边在上**为准。翻到板背装 C 背板时应按四孔实物对齐，不能把元件面示意图原样套到背面。

| 部位 | 可在实物找到的参照 |
|---|---|
| LGA1700 | 压杆沿插座右侧。握点在右下，压杆转轴在上，载板铰链在下。松杆时先下压、向右侧脱钩，握住慢抬。提起靠 EPS 的载板自由边。CPU 顶面方向三角在左下，Ryzen AM5 的同一观察方向在左上。金属杆上的细长护套与载板上的大片保护盖是两件。 [华硕板照][ZPHOTO]、[Intel 安装图][Z36]、[两种插座的安装 FAQ][FAQ] |
| Z790 供电与内存 | 左上沿从后置 I/O 向内依次是 ATX_12V_2、ATX_12V_1。两个座供夹扣扣住的凸缘都在板顶边一侧。DIMM 从 CPU 向右依次 A1、A2、B1、B2。两块主板双条选第 2、4 槽。 [Z790 布局][Z14]、[Z790 DIMM][Z17]、[B650 DIMM][B22] |
| Z790 诊断和扩展 | 最上方金属加固长槽丝印 PCIEX16(G5)。沿槽尾的快拆连杆向右，在 DIMM 外侧、19 针 U32G1_78 左边找到 Q-Release。Q-LED 在 DIMM 上方沿板顶横排，向右依次 CPU、DRAM、VGA、BOOT，再往右是 CPU_OPT。 [元件面原照][ZPHOTO]、[快拆特写][QR]、[Q-LED][Z34] |
| Z790 SATA | 板右边上下依次 SATA6G_1、_2，开口朝板外。底边从左往右是 CHA_FAN3、SATA6G_3、SATA6G_4、CHA_FAN4、PANEL。_3/_4 面向人，直视座口可见舌片长边靠上，短折边在左端向下。不要从线头的配合面照抄板端图。 [针脚与座口图][Z24]、[原照底边][ZPHOTO] |
| Z790 前面板 | 板正视图中 PANEL 左下角为 Pin 1。上排自左为 PLED+（2）、PLED−（4）、PWRBTN#（6）、GND（8）。HD Audio 接底边左侧的 AAFP，空位对第 8 针。24 针主供电下方先是 U32G2_C9，再往下才是 U32G1_78。 [PANEL][Z32]、[AAFP][Z31]、[USB][Z25] |

## 需要修改的内容

严重度按照搬到真机的后果评定。会损坏针脚、插座或使扣具不能正确装配的列为高。影响定位、诊断或返修的列为中。仅影响识别用语或查证路径的列为低。摘录栏保留原文中的型号、符号和大小写，机械问题摘录决定形状或姿态的代码。

| 编号 | 类别 | 严重度 | 文件:行号 | 现文逐字摘录 | 问题 | 建议替换文案或改法 | 出处及定位 |
|---|---|---|---|---|---|---|---|
| IA-01 | 错误 | 高 | `blender/lib/sata_storage.py:79`，Z790 调用 `blender/parts/motherboard_z790_atx.py:329` | `(90, 0, 90) if side else (0, 0, 0)` | 底边 _3/_4 没有绕插拔轴转向。结合第 61–66 行的 L 形截面，模型从元件面看是右端上折。手册和原照都是左端下折。按模型方向插真线会顶住塑料舌。 | 给 Z790 的两个朝上口单独绕插拔轴转 180°，让板座、插头吸附姿态和线缆出口同步。保留原端口编号，分别用正视板照检查 _3 和 _4。 | [华硕 1-12，C/D 座口][Z24]、[元件面原照底边][ZPHOTO] |
| IA-02 | 错误 | 高 | `blender/lib/lga1700.py:10`，插座沿用 `blender/parts/motherboard_z790_atx.py:110` | `KEYS = [(-10.9, LENGTH / 2), (11.6, LENGTH / 2), (-12.9, -LENGTH / 2), (8.4, -LENGTH / 2)]` | 两个短边的缺口被排成四种横坐标。Intel 顶视图里上、下同列缺口分别对齐，防转来自整对位置相对于封装中线的偏置。模型的 CPU 和座一起错位，演练仍然能装。 | 以 Pin 1 在左下的图 2-1 同步改 CPU 轮廓和板座四键。上下同列对齐，两列整体保留偏置。验证正向自然落座，转 180° 时由键阻挡。不要把图上量取的坐标写成厂商公差。 | [Intel 图 2-1，第 9 页][IMARK]、[华硕 2-2 图 3][Z36] |
| IA-03 | 错误 | 高 | `src/content/am5/cooler.ts:94`，Intel 适配 `src/content/liquid/intel-air.ts:135` | `先放好四个红色胶柱，再放支架。` | 两条 D 支架放早时，Intel 组合都弹出这句。红 H 是 AM4/5 件，LGA1700 使用蓝 M。照做会用错散热器的支撑件。 | 分别覆写两条 Intel 支架的阻止文案为「先把四个蓝色 M 胶柱套在 C 背板露出的螺座上，再放 D 支架」。保留 AMD 组合的红 H 提示。 | [利民第 1 页，配件 H/M 及三平台安装图][BA] |
| IA-04 | 缺漏 | 高 | `src/content/intel/platform.ts:121` | `从正上方轻放，检查四角是否平稳；若有翘起，垂直提起重新对位。` | Intel 重写置入步骤时丢掉了落座前检查歪针、异物的提示。只看四角是否平，仍可能把 CPU 压在已有异常的插座上。 | 在轻放前加「先目视检查插座触点和 CPU 接触面。发现歪针、异物或损伤就停手，勿触碰针脚。」在四角检查后加「不要平推、摇晃或按压 CPU」。 | [华硕 1-4 插座注意事项][Z16]、[CPU 安装 FAQ][FAQ]、[2-2 图 3][Z36] |
| IA-05 | 缺漏 | 高 | `src/content/processor-memory.ts:118`，原提示拼装于 `src/content/am5/steps.ts:90` | `默认按 JEDEC 4800 MT/s 启动，6000 MT/s 对应内存配置文件。` | 选择任一 FURY 套装后，速率说明替换了装第一条 A2 时的整段提醒。两块板的活动端、固定端、缺口不合就停和 DDR4 不能装均到第二条才可见。第一次操作可能硬掰固定端。 | 把料号/速率追加到原提醒。第一条开始前就给出「只打开靠板顶的活动扣，另一端是固定导槽。选从 CPU 起第 2 槽 A2，缺口不合或阻力异常就停手。」 | [Z790 1-5 与推荐槽][Z17]、[2-6 图 1–3][Z40]、[B650 1-12][B22]、[1-13][B23] |
| IA-06 | 错误 | 中 | `src/content/liquid/intel-air.ts:147`，继承文字见 `src/content/liquid/nautilus.ts:189` | `将主板移回板托，先取下四根立柱。` | 尝试拆利民 C 背板时弹出水冷的拆柱提示。此套件是四颗 E 螺丝和套上的 M 胶柱，用户找不到四根能旋出的立柱。 | 为风冷背板设置专用返修提示。「先断电。如已装塔体，先按步骤拆下风扇、塔体。托稳板背，依次卸 E 螺丝、D 支架、蓝色 M 胶柱，再托住并取下 C 背板。插座原有加固件留在板上。」 | [利民第 1 页，Intel 1700 栏与零件清单][BA] |
| IA-07 | 缺漏 | 中 | `blender/parts/ba120_lga1700_backplate.py:17`，步骤见 `src/content/liquid/intel-air.ts:24` | `cylinder('Slider bushing',2,5,(x,y,.2),mat=steel,parent=root)` | 模型用四个固定圆柱代表滑块。步骤却让人把滑动螺座调到 1700，图中无方形滑块、滑道或档位参照，无法按教学物找对要移动的零件。 | 依折页画出四角滑块及两档位置，展示四角一致选 1700。若保持固定动作，步骤写「本演练已预设 1700。真机先把背板四角滑块都推到 1700 档，再从板背对孔。」 | [利民第 1 页，115X 与 1700 两栏的 Slider position 放大图][BA] |
| IA-08 | 错误 | 高 | `blender/parts/ba120_lga1700_bracket.py:16` | `holes=[circle(x,y,2.05) for x,hy in [(0,39),(-12,45)] for y in [-hy,hy]])` | 每个 D 支架弯耳只画两个分离圆孔。真件供 Intel 选档的是相邻两瓣连通孔，另有独立的 AMD 孔。照模型分辨不出 115X 与 1700 的孔位，四颗螺丝无法自然对齐时容易被硬拧。 | 按折页放大框画出连通孔两瓣及独立 AMD 孔，1700 的螺丝落在图示那一瓣。步骤补「四处能直落后再带上 E 螺丝，勿靠拧紧螺丝把错位的扣具拉过来」。 | [利民第 1 页，三平台 mounting hole 放大图][BA] |
| IA-09 | 错误 | 低 | `blender/parts/ba120_lga1700_bracket.py:19` | `screw('bracket.screw'+end,(0,y,BRACKET_THICKNESS+FIT),3.45,1.55,1.63,10.8,.7,2,steel,root)` | 两颗 E 随每条 D 支架出现，注释也称预装。折页把 E ×4 单列为零件，装配图画为从上方逐颗放入。当前模型会让人等着在支架上找到螺丝。 | 放好 D 后再呈现四颗 E，或写清「演练将 E 螺丝预放在孔位。真机从配件包取四颗 E，从正面装入」。塔体上的弹簧螺丝另行保留。 | [利民第 1 页，D/E 零件与 Intel 装配图][BA] |
| IA-10 | 错误 | 中 | `blender/parts/motherboard_z790_atx.py:358`，排列见 `blender/parts/motherboard_am5_atx.py:778` | `b.board_controllers(led_x=237, led_row=49)` | 四个实际发光节点沿板右边纵排，靠近 24 针座。实板在 DIMM 上方沿板顶横排。照现在的黑屏诊断去看，会在完全不同的位置找灯。 | 给 Z790 独立的四个坐标，连同文字与发光材质移动。对照原照从左到右检查 CPU 红、DRAM 黄、VGA 白、BOOT 黄绿，右边留出 CPU_OPT。 | [华硕 1-2 图中 18][Z14]、[1-22][Z34]、[元件面原照上缘][ZPHOTO] |
| IA-11 | 错误 | 中 | `blender/parts/motherboard_z790_atx.py:353`，指路文案 `src/content/intel/platform.ts:155` | `release = island('PCIe Slot Q-Release', 208, 162)` | 小圆柱设在 B2 正下方，原照的操作件却在 B2 外侧和 19 针座之间，带箭纹，下面的连杆通到主槽槽尾。现在模型和文字让人找错按压点。 | 按同型号特写重做外形和命中区。文案改「找到 U32G1_78 内侧、DIMM 外侧的 Q-Release 按钮，按下让顶部长槽的卡扣打开」。 | [华硕 Q-Release 实物特写][QR]、[2-19][Z53] |
| IA-12 | 措辞 | 中 | `src/content/am5/gpu.ts:27`，Intel 换操作件处 `src/content/intel/platform.ts:69` | `先按下槽尾卡扣` | Intel 的正常步骤改成远端 Q-Release，但尝试取出仍被锁住的卡时，阻止文字让用户伸手去槽尾。卡已遮住槽尾时，两条指导冲突。 | Intel 拆卸阻止提示改为「先断电，解除挡板与线缆固定，托住卡，按主板的 Q-Release 释放槽尾卡扣」。让相关安装提示也指向同一操作件。 | [华硕 2-19，To release an expansion card][Z53] |
| IA-13 | 错误 | 中 | `blender/parts/motherboard_z790_atx.py:318` | `for x, row, width in [(116, 236, 110), (125, 264, 212)]:` | 第一项在中部 M.2_2 上造出一块实板没有的散热片。原照上能直接看到 M.2_2 的接口和 2242/2260/2280 固定点，用户可能把附近其他件误作要拆的盖。 | 去掉中部虚构盖，露出 M.2_2 的接口与固定点。保留 M.2_1 的短盖和下方跨 M.2_3/4 的长盖。 | [华硕板图 1-2][Z14]、[拆盖图 2-7][Z41]、[元件面原照中下部][ZPHOTO] |
| IA-14 | 措辞 | 中 | `src/content/am5/fans.ts:187`，Z790 坐标 `blender/parts/motherboard_z790_atx.py:373` | `在 M.2_1 靠后置 I/O 的一端找到 CHA_FAN1` | 标准 North 加 Z790 的后扇步骤沿用了 B650 的定位语。Z790 的 CHA_FAN1 在 CPU 左下、M.2_1 散热片上方，和靠后置 I/O 的 M.2 接口端有一段距离。 | 此组合改成「在 CPU 插座左下方、M.2_1 散热片上方找印有 CHA_FAN1 的四针座。对准导向舌插入。」 | [华硕 1-2 布局][Z14]、[1-9 图 D][Z21] |
| IA-15 | 错误 | 中 | `src/content/am5/gpu.ts:126`，同文件第 48、122 行 | `拧下 PCIEX16_1 对应的两片挡片螺丝` | Intel 组合的挡片步骤和操作拦截仍显示 B650 槽名。Z790 的第一条加固长槽丝印 PCIEX16(G5)，下面另有 PCIEX16(G4)。 | 按平台提供面向用户的槽名，将本组合标题、正文和拦截文字统一为「顶部加固长槽 PCIEX16(G5)」。可保留通用程序节点 ID。 | [华硕 1-2 布局][Z14]、[1-7 扩展槽][Z19] |
| IA-16 | 出处不符 | 低 | `src/content/intel/sources.ts:24` | `section('z790.m2', '§2.1.4 M.2_1 散热片、单面盘橡胶垫和 Q-Latch', 41)` | 第 41 页只给拆盖。点开单面盘垫块、Q-Latch 或揭保护膜步骤的这个出处，找不到所述动作。三者分在不同页。 | 按步骤分引用。拆盖链接第 41 页，M.2_1 的单面盘垫块及快扣链接第 42 页，揭膜和回盖链接第 46 页。 | [华硕 2-7][Z41]、[2-8 图 B–E][Z42]、[2-12 步骤 4–6][Z46] |
| IA-17 | 出处不符 | 低 | `src/content/intel/sources.ts:63`，音频引用见 `src/content/am5/frontpanel.ts:13` | `'asus.panel': 'z790.panel',` | B650 手册把 PANEL 与 AAFP 放在同页，Z790 分页。Intel 的 HD Audio 步骤和返修却指到 PANEL 开机键图，看不到 AAFP 的空针。 | 为 AAFP 单列引用并用于安装与 `post.frontAudio`。开关和电源灯保留在 PANEL 页。 | [华硕 1-19 项 15，AAFP][Z31]、[1-20 项 16，PANEL][Z32] |
| IA-18 | 出处不符 | 低 | `src/content/am5/post.ts:123`，Intel 风冷规则继承处 `src/content/liquid/intel-air.ts:155` | `AMD 要求清除两面的旧膏再重新涂抹。` | Z790 搭配利民风冷的旧膏返修仍引用 AMD。清洁动作有对应的 Intel 说明，当前平台归属会让人误以为选错 CPU。 | 此规则改「重新安装散热器前，清除顶盖和底座上的旧导热膏，待表面洁净、干燥后重新涂膏。」Intel 组合引用 Intel 的拆除与重涂说明和利民折页。 | [Intel 000005576，When do I need to reapply TIM / How to remove TIM][TIM]、[利民第 1 页][BA] |
| IA-19 | 错误 | 低 | `blender/parts/cpu_i7_14700k.py:45`，i5-14400F 共用此生成器 | `('LGA1700', -11, -2.4, 1.55),` | 这个字符串被刻在两颗处理器顶盖上，Intel 桌面封装图在品牌、型号下方标识的是生产识别字段，另有顶盖上的 Pin 1 标志。现图容易让人按虚构刻字辨认接口。 | 顶盖保留对应型号，按图示加入顶盖方向三角。批次字段可作简化或省略。将「LGA1700」放在演练零件说明。 | [Intel 740518 图 2-1，第 9 页][IMARK]、[第 10 页字段说明][IMARK10] |
| IA-20 | 错误 | 低 | `blender/parts/cpu_am5.py:51`，两颗新 Ryzen 共用第 50–51 行 | `label('Land count etch', 'LGA 1718', 1.25, (-10, -6.2, 4.3252), ink, root)` | 两颗新 Ryzen 顶盖都印有虚构的「LGA 1718」。两份实拍在 RYZEN 下方可读到完整的「AMD Ryzen 5 9600X」或「AMD Ryzen 7 9800X3D」，再下方是识别码区。 | 按两个具体料号写完整型号行，删去实物上没有的触点数刻字。如教学需要触点数，移到文字说明。 | [9600X 顶面实拍][AP5]、[9800X3D 顶面实拍][AP7] |
| IA-21 | 缺漏 | 中 | `src/content/processor-memory.ts:49` | `本演练采用支持 i5-14400F 的 Z790 固件。该处理器需要独立显卡。` | 选 i5 后用循环表述替换了原有的最低版本提示。支持表有这个型号 B-0 与 C-0 两条记录，都明确列出 1205，适合在旧库存主板或换 CPU 前核查。 | 改「华硕列出 i5-14400F 的 B-0、C-0 均自 BIOS 1205 起验证。真机先核对主板型号与固件版本，并按本型号支持页选用含后续稳定性更新的正式版。14400F 需要独立显卡。」同页可给 i7 说明补上最低识别版本与后续更新的区别。 | [华硕 CPU 表，按 I5-14400F 筛选][ZQ]、[表格原始数据][ZAPI]、[BIOS 1802、1820 发布项][ZBIOS] |
| IA-22 | 缺漏 | 中 | `src/content/processor-memory.ts:83`，共用条件 `src/content/am5/post.ts:312` | `when: all(isSet('display.board'), gpuReady)` | 14400F 无独显且线在主板时，面板已用文字说明装卡、供电和换口。实际诊断规则因要求独显已就绪而不触发，实算为无信号、无对应规则，不能点「排错」返回装卡步骤。已有卡但插错口时则可以。 | 将已有文字接到可操作的返修规则。无卡时从断电、装卡和供电开始，有就绪卡时只引导换口。不要从无画面进一步断言固定灯态或主板一定停在哪个 POST 阶段。 | [Intel 000027144，F 款独显要求][IF]、[华硕 1-22，Q-LED 诊断范围][Z34] |
| IA-23 | 措辞 | 低 | `src/scene/monitor-screen.ts:77`，数值由 `src/content/processor-memory.ts:104` 设置 | `'标称 ' + image.speed + ' MT/s'` | FURY 配置的 BIOS 简图写成「标称 4800 MT/s」，而这两个套装标售 DDR5-6000。4800 是选定的 JEDEC 默认档，两种数字各有所指。 | FURY 组合显示「默认 JEDEC · 4800 MT/s」或「本次速率 4800 MT/s」。保留安装提示里的「6000 MT/s 对应 XMP/EXPO」。 | [Kingston 32 GB 第 1 页][K32]、[64 GB 第 1 页][K64] |
| IA-24 | 缺漏 | 中 | `src/content/am5/steps.ts:128`，FURY 适配见 `src/content/processor-memory.ts:114` | `本演练按折页所示，在内存侧装风扇。` | 两种 FURY 都高 34.9 mm。更换内存后，安装前风扇的步骤没有讲如何检查马甲、扇框与钢丝扣是否互相顶住。发布模型的静态位置容得下两条，不能据此推算所有实机的净空。 | 选 FURY 加 BA120 SE 时加「这两款马甲总高 34.9 mm。先确认 A2、B2 均已扣好。把风扇就位，目视确认扇框和钢丝扣没有压住内存，风扇线离开叶轮，再固定钢丝扣。」 | [Kingston 32 GB 尺寸图][K32D]、[64 GB 尺寸图][K64D]、[利民风扇安装图][BA] |
| IA-25 | 措辞 | 低 | `src/content/am5/steps.ts:259`，新 CPU 适配 `src/content/processor-memory.ts:57` | `本板搭配 Ryzen 7000 时，M.2_1 支持 PCIe 5.0 ×4。` | 选 9600X 或 9800X3D 后，步骤仍只解释 7000 系列。华硕规格页把 9000 和 7000 明确列在同一组，该句让人无法据此判断当前 CPU。 | 在这两颗 Ryzen 的配置中改为「本板搭配当前 Ryzen 9000 处理器时，M.2_1 支持 PCIe 5.0 ×4。NM790 自身为 PCIe 4.0 ×4。」保留对 M.2_3 共享带宽的说明。 | [华硕 B650 规格，Storage 的 9000 & 7000 行][BSPEC] |
| IA-26 | 缺漏 | 中 | `blender/parts/motherboard_z790_atx.py:203` | `holes=[circle(0, 0, 1.04, 16)],` | 细长压杆护套建成闭合圆管，操作时直接消失。实物安装图 4C 表示从金属杆侧方取下，现形状无法沿该方向脱离，容易让人沿杆硬拉穿过弯钩。 | 画出可侧向脱开的纵向开口，手势或文字说明「扶住抬起的压杆，从侧面取下保护套」。无需给出未公布的开缝尺寸。 | [华硕 2-2 图 4C 及页底警告][Z36] |
| IA-27 | 错误 | 低 | `blender/lib/fury_beast.py:33` | `label('Module capacity', str(module_gb)+' GB', 2.1, (47.0,7.3,3.0), ink, face)` | 正面品牌马甲凭空多出 16 GB/32 GB 容量字样。两个料号的原厂正视图在这里都没有容量标，演练会教人按错位置区分套条。 | 正面按原图保留铭牌图案。容量在选择器、零件详情或 BIOS 分槽处显示。若要在模型贴纸上复原确切标识，先取得相应零售批次的贴纸实拍。 | [Kingston 32 GB 第 2 页][K32D]、[64 GB 第 2 页][K64D] |
| IA-28 | 错误 | 高 | `blender/parts/motherboard_z790_atx.py:337`，槽内隔键见 `blender/parts/motherboard_am5_atx.py:402` | `(0, DIMM_KEY_X, seat+1.725)` | Z790 复用正 Y 朝板顶的槽局部坐标，隔键由正的 1.425 mm 偏向板顶，较长触点排落在板底侧。放大华硕元件面原照，较长触点排在板顶活动扣一侧，隔键偏向板底。模型中条、槽仍能相配，会教人反向压条。 | 以板顶活动扣和板底固定导槽为基准，校正四槽隔键、两段触点及内存就位姿态。活动扣继续在板顶。在正视图逐一核对较长的一段朝板顶，缺口不合时禁止下压。 | [华硕元件面原照，四条 DIMM][ZPHOTO]、[1-5 槽图][Z17]、[2-6 对键动作][Z40] |
| IA-29 | 错误 | 高 | `blender/lib/fury_beast.py:30`，裸板缺口参数见 `blender/lib/am5_dimensions.py:5` | `label('Front lettering', text, size, (x,y,2.925), ink, face)` | 型号字样从此面正读时，模型缺口在中线右边。Kingston 第 2 页上方的**带马甲正视图**中，字样正读、金手指朝下时，缺口在中线左边。下方另有从另一面读的裸板尺寸图，两者不可原样叠用。即使插槽隔键改正，光改板座也修不好单根教材的观察方向。 | 从马甲正读面校对缺口、两段金手指与正反贴图。可将马甲及铭牌组件正确翻到裸条另一面，保持字样正读。最后用独立的金士顿正视图和华硕板照各验一次，不要只测软件里能否装入。 | [KF560C30BBEK2-32 第 2 页上下两套图][K32D]、[64 GB 同页][K64D] |
| IA-30 | 缺漏 | 中 | `blender/parts/motherboard_z790_atx.py:334`，钻孔见 `blender/parts/motherboard_am5_atx.py:115` | `b.board_blank(CX, ROW, 39, 39)` | 四处只开了以 78 mm 间距布置的单圆孔。华硕此板原照可见每角向对角方向延伸的双位置孔口。选利民 C 背板时，用户在实板上会遇到模型没有展示的选位。 | 按这一型号的 PCB 原照重画四个双位置孔口。在 C 背板步骤说明四角均用 1700 档，对应较大孔距。板面照片只能校验轮廓，不应用它推算螺纹规格或推荐其他扣具。 | [华硕元件面原照，插座四角][ZPHOTO]、[利民 1700 滑块图][BA] |
| IA-31 | 缺漏 | 中 | `src/content/processor-memory.ts:50`，原提醒见 `src/content/am5/steps.ts:187` | `使用 AM5 插座。演练采用 B650 BIOS 3281，支持这颗处理器。` | 这句对演练的说明属实，但覆盖了更换 CPU 前核对实板 BIOS 的提醒。早期出货的 B650 也有相同 AM5 插座，外形能装入并不能确认旧固件已支持 Ryzen 9000。 | 保留 3281，并加「真机换装前，核对主板完整型号、当前 BIOS 和该 CPU 的支持记录。版本过旧时先按华硕对应主板的说明更新。」不要将 3281 写成这两款的最低版本。 | [华硕 B650 处理器清单][BQ]、[B650 BIOS 2613、3024、3281 发布记录][BBIOS] |
| IA-32 | 出处不符 | 低 | `src/content/intel/sources.ts:46`，保盖步骤 `src/content/am5/steps.ts:215` | `以后拆下 CPU 寄修主板时，应装回原盖，保护插槽针脚。` | 文案正确。Intel 组合把该步的 AMD 来源合并为 Z790 锁杆图和通用准备页。第 36 页图 5 能看到盖脱出，但没有寄修要求。 | 给收盖步骤加入 Z790 手册第 16 页「CPU socket」的 PnP cap/RMA 段，同时保留第 36 页供查看脱盖动作。 | [华硕 1-4，RMA 与 PnP cap][Z16]、[2-2 图 5][Z36] |

## 已核对无误

| 项目 | 核对结果 |
|---|---|
| 平台、型号和供电预算 | 选配将两个 Intel 型号归到 Z790/LGA1700，把两颗 Ryzen 9000 归到 B650/AM5。显式选到异平台时有插座不匹配提示。界面把功率建议标为「显卡厂商建议电源」，与按所选显卡取整机建议值的代码一致。Intel 给出 i7 的基础/最大睿频功耗 125/253 W，i5 为 65/148 W，此数值不能代替整机电源建议。 [Intel i7][I7]、[i5][I5]、[AMD 9600X][A5]、[9800X3D][A7] |
| LGA1700 主要动作 | 37.5 × 45 mm 长方形封装，两个短边各两处缺口，方向三角在左下。演练的压杆先下压脱钩、控制回弹、翻开载板、垂直落座、轻下载板、锁紧前先取下杆护套、扣住压杆及收好自动脱出的大片保护盖，顺序符合手册。寄修空插座时要保存并装回原保护盖。 [Intel 图 2-1][IMARK]、[华硕 1-4][Z16]、[2-1][Z35]、[2-2][Z36] |
| Ryzen 封装和固件 | 两颗 Ryzen 有 AM5 的缺口式顶盖外形、方向标和 Radeon Graphics（2 个图形核心）。B650 选择的 3281 可作为已支持这两颗处理器的演练版本。型号行应分别报告 Ryzen 5 9600X、Ryzen 7 9800X3D。程序按实际选择替换。 [AMD 9600X][A5]、[9800X3D][A7]、[B650 支持表][BQ]、[BIOS 记录][BBIOS] |
| 双 EPS | 这款 Z790 的手册在两只 8 针插头之间明确标 AND。两根原配 CPU 线各自把模组侧一体 8 针接电源，板端 4+4 并齐扣好，两线可对调。示例实算中，两座全空触发缺 CPU 供电规则，只有一路触发补接提示，文字保留了真机单路启动表现的不确定性。勿混用 PCIe 6+2。 [主板 1-10][Z22]、[2-14][Z48]、[RMx 线材与安装][RMX] |
| 风扇、前面板与 M.2_1 | 板顶中央 CPU_FAN 挨 AIO_PUMP，CPU_OPT 在右。四个 CHA_FAN 的相对区域正确，手册额定上限各 1 A/12 W。开机键 6/8 无极性，PLED 2 正 4 负。AAFP 缺第 8 针，19 针 USB 缺针和 Type-C 防呆对应各自独立插座。M.2_1 在加固长槽上方，接口靠后置 I/O，CPU 提供 PCIe 4.0 ×4。单面盘可选加垫，双面盘不加随附小垫，压平后从元件面顺时针扣住 Q-Latch，揭导热垫膜后回盖。 [风扇][Z21]、[前置 USB][Z25]、[AAFP][Z31]、[PANEL][Z32]、[M.2 规格][Z23]、[安装][Z42]、[回盖][Z46] |
| BA120 SE 装配主线 | 保留 Intel 插座原有加固件，从板背加配套 C 背板，板正面上蓝 M、两条 D 和四颗 E。支架位于 CPU 两侧、中央螺柱朝塔体，先固定塔体再用两侧钢丝扣装风扇，四针 PWM 线接 CPU_FAN。初装主线已经区分 H、M，IA-03 发生在放错顺序时的拦截分支。 [利民折页，Intel 1700 栏与风扇接线][BA] |
| FURY 规格与容量 | 两套的 SPD 都给 JEDEC DDR5-4800、CL40-39-39、1.1 V。DDR5-6000、CL30-36-36、1.4 V 是 XMP/EXPO 配置。两套外廓同为 133.35 × 34.9 × 6.62 mm。每条 16 GB 为 1Rx8、8 颗，每条 32 GB 为 2Rx8、16 颗。模型相应区分一面与两面有颗粒。八组内容展开后，单/双条识别分别为 16/32 GB、32/64 GB，A2 和 B2 各自有到位判定。 [32 GB 数据表][K32]、[尺寸与器件面][K32D]、[64 GB 数据表][K64]、[尺寸与器件面][K64D] |
| 两板推荐槽与风扇间隙 | 两板均为单条 A2，双条 A2+B2。把发布 GLB 的 `SLOT_mb.cooler.tower`、`SLOT_cooler.fan` 和两个 DIMM 座变换到同一坐标系，以已导出默认姿态的风扇和马甲包围盒沿板宽取差。B650 对 A2/B2 约 **9.7/28.7 mm**，Z790 约 **5.7/23.7 mm**，两种容量结果相同。这是正向装配模型的横向净距，不是实机公差或抬扇高度。 [B650 1-12][B22]、[Z790 1-5][Z17]、[Kingston 尺寸图][K32D]、[利民安装朝向][BA] |
| HDMI、BIOS 和提示程度 | 后置 I/O 的 DP 在 HDMI 上方。i5-14400F 无处理器显卡，使用主板 HDMI 不出画面。已装并供电独显时的提示和换口操作正确。i7-14700K 的 UHD 770 和两颗 Ryzen 的核显能提供主板显示。八组中，演练把独显设为主显示时主板口无信号，去掉独显后其余三种 CPU 可用主板口显示。BIOS 教学简图按组合显示正确主板名/CPU 名，温度留空，训练时长和 F1 错误画面注明示意。 [Intel F 说明][IF]、[i7][I7]、[AMD 9600X][A5]、[9800X3D][A7]、[Z790 后 I/O][Z55]、[BIOS 主显示][BI58]、[风扇监测][BI74] |

## 未能确认

- **SATA6G_1/_2 侧开口内部的短折边。** E21279 第 24 页给出 A/B 一组与 C/D 一组的端口图，同型号元件面照片可直接看清 _3/_4 的舌片，也能判定 _1/_2 的编号和开口朝向。该照片看不到 _1/_2 的完整内腔。IA-01 的 180° 修正仅适用于底边 _3/_4。 [华硕 1-12][Z24]、[元件面原照][ZPHOTO]

- **两颗 Ryzen 的最早可用 B650 BIOS。** 打开华硕该型号的 CPU 支持表和 BIOS 发布记录。9600X 的最低栏显示 `all`。9800X3D 两个同名条目分别显示 `all` 和 `2613`。2613 的更新说明提到下一代 Ryzen，3024 的记录明确提及 Ryzen 9000。现有证据足以保留演练的 3281，无法为两款 CPU 分别指定一个无歧义的最早 BIOS，也不宜把 `all` 解读为 2022 年首发固件即可使用。 [B650 支持表][BQ]、[发布记录][BBIOS]
- **实机风扇净空和紧固件尺寸。** 查过 Kingston 两份机械图和利民安装折页、型号页。未见这四种板/条组合搭配 BA120 SE 的厂商实测间隙、C 滑块行程、E 螺丝扭矩或压杆脱扣力。前表的毫米数仅来自已发布模型，折页上的配件轮廓和操作箭头也不能用来制定精确行程或圈数。 [32 GB 图纸][K32D]、[64 GB 图纸][K64D]、[利民折页][BA]、[利民规格][BAP]
- **特定 Z790 固件的逐字自检画面。** 核过 Intel 700 系列 BIOS 手册的 EZ Mode、主显示和 CPU 风扇低速阈值，以及型号手册的 Q-LED 定义。未取得与这两颗 Intel CPU 对应的特定 BIOS 实机截屏，无法确认 F1 报错逐字文本、单路 EPS 的固定灯态或无独显时固件停留阶段。CPU 型号、无核显和无视频信号本身有独立证据。 [BIOS 第 7 页][BI7]、[第 58 页][BI58]、[第 74 页][BI74]、[Q-LED 1-22][Z34]、[Intel F 款说明][IF]
- **批次相关的刻字与贴纸。** Intel 规格更新提供字段布局，Ryzen 两张实拍各只代表一颗样品，Kingston 文件给出料号与示意图。无法确认零售批次的完整 FPO、序号、二维编码或背面容量标签的具体排版。修正顶盖与马甲时可以省略这些字段。 [Intel 第 9–10 页][IMARK]、[9600X 实拍][AP5]、[9800X3D 实拍][AP7]、[Kingston 第 2 页][K64D]

[Z14]: https://dlcdnets.asus.com/pub/ASUS/mb/LGA1700/TUF_GAMING_Z790-PLUS_WIFI/E21279_TUF_GAMING_Z790-PLUS_WIFI_UM_WEB.pdf#page=14
[Z16]: https://dlcdnets.asus.com/pub/ASUS/mb/LGA1700/TUF_GAMING_Z790-PLUS_WIFI/E21279_TUF_GAMING_Z790-PLUS_WIFI_UM_WEB.pdf#page=16
[Z17]: https://dlcdnets.asus.com/pub/ASUS/mb/LGA1700/TUF_GAMING_Z790-PLUS_WIFI/E21279_TUF_GAMING_Z790-PLUS_WIFI_UM_WEB.pdf#page=17
[Z19]: https://dlcdnets.asus.com/pub/ASUS/mb/LGA1700/TUF_GAMING_Z790-PLUS_WIFI/E21279_TUF_GAMING_Z790-PLUS_WIFI_UM_WEB.pdf#page=19
[Z21]: https://dlcdnets.asus.com/pub/ASUS/mb/LGA1700/TUF_GAMING_Z790-PLUS_WIFI/E21279_TUF_GAMING_Z790-PLUS_WIFI_UM_WEB.pdf#page=21
[Z22]: https://dlcdnets.asus.com/pub/ASUS/mb/LGA1700/TUF_GAMING_Z790-PLUS_WIFI/E21279_TUF_GAMING_Z790-PLUS_WIFI_UM_WEB.pdf#page=22
[Z23]: https://dlcdnets.asus.com/pub/ASUS/mb/LGA1700/TUF_GAMING_Z790-PLUS_WIFI/E21279_TUF_GAMING_Z790-PLUS_WIFI_UM_WEB.pdf#page=23
[Z24]: https://dlcdnets.asus.com/pub/ASUS/mb/LGA1700/TUF_GAMING_Z790-PLUS_WIFI/E21279_TUF_GAMING_Z790-PLUS_WIFI_UM_WEB.pdf#page=24
[Z25]: https://dlcdnets.asus.com/pub/ASUS/mb/LGA1700/TUF_GAMING_Z790-PLUS_WIFI/E21279_TUF_GAMING_Z790-PLUS_WIFI_UM_WEB.pdf#page=25
[Z31]: https://dlcdnets.asus.com/pub/ASUS/mb/LGA1700/TUF_GAMING_Z790-PLUS_WIFI/E21279_TUF_GAMING_Z790-PLUS_WIFI_UM_WEB.pdf#page=31
[Z32]: https://dlcdnets.asus.com/pub/ASUS/mb/LGA1700/TUF_GAMING_Z790-PLUS_WIFI/E21279_TUF_GAMING_Z790-PLUS_WIFI_UM_WEB.pdf#page=32
[Z34]: https://dlcdnets.asus.com/pub/ASUS/mb/LGA1700/TUF_GAMING_Z790-PLUS_WIFI/E21279_TUF_GAMING_Z790-PLUS_WIFI_UM_WEB.pdf#page=34
[Z35]: https://dlcdnets.asus.com/pub/ASUS/mb/LGA1700/TUF_GAMING_Z790-PLUS_WIFI/E21279_TUF_GAMING_Z790-PLUS_WIFI_UM_WEB.pdf#page=35
[Z36]: https://dlcdnets.asus.com/pub/ASUS/mb/LGA1700/TUF_GAMING_Z790-PLUS_WIFI/E21279_TUF_GAMING_Z790-PLUS_WIFI_UM_WEB.pdf#page=36
[Z40]: https://dlcdnets.asus.com/pub/ASUS/mb/LGA1700/TUF_GAMING_Z790-PLUS_WIFI/E21279_TUF_GAMING_Z790-PLUS_WIFI_UM_WEB.pdf#page=40
[Z41]: https://dlcdnets.asus.com/pub/ASUS/mb/LGA1700/TUF_GAMING_Z790-PLUS_WIFI/E21279_TUF_GAMING_Z790-PLUS_WIFI_UM_WEB.pdf#page=41
[Z42]: https://dlcdnets.asus.com/pub/ASUS/mb/LGA1700/TUF_GAMING_Z790-PLUS_WIFI/E21279_TUF_GAMING_Z790-PLUS_WIFI_UM_WEB.pdf#page=42
[Z46]: https://dlcdnets.asus.com/pub/ASUS/mb/LGA1700/TUF_GAMING_Z790-PLUS_WIFI/E21279_TUF_GAMING_Z790-PLUS_WIFI_UM_WEB.pdf#page=46
[Z48]: https://dlcdnets.asus.com/pub/ASUS/mb/LGA1700/TUF_GAMING_Z790-PLUS_WIFI/E21279_TUF_GAMING_Z790-PLUS_WIFI_UM_WEB.pdf#page=48
[Z53]: https://dlcdnets.asus.com/pub/ASUS/mb/LGA1700/TUF_GAMING_Z790-PLUS_WIFI/E21279_TUF_GAMING_Z790-PLUS_WIFI_UM_WEB.pdf#page=53
[Z55]: https://dlcdnets.asus.com/pub/ASUS/mb/LGA1700/TUF_GAMING_Z790-PLUS_WIFI/E21279_TUF_GAMING_Z790-PLUS_WIFI_UM_WEB.pdf#page=55
[B12]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=12
[B22]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=22
[B23]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=23
[BI7]: https://dlcdnets.asus.com/pub/ASUS/mb/13MANUAL/PRIME_PROART_TUF_GAMING_INTEL_700_Series_BIOS_EM_WEB_EN.pdf#page=7
[BI58]: https://dlcdnets.asus.com/pub/ASUS/mb/13MANUAL/PRIME_PROART_TUF_GAMING_INTEL_700_Series_BIOS_EM_WEB_EN.pdf#page=58
[BI74]: https://dlcdnets.asus.com/pub/ASUS/mb/13MANUAL/PRIME_PROART_TUF_GAMING_INTEL_700_Series_BIOS_EM_WEB_EN.pdf#page=74
[ZPHOTO]: https://dlcdnwebimgs.asus.com/gain/391f8852-89ee-4429-bf08-48b3be125099/
[QR]: https://dlcdnwebimgs.asus.com/files/media/848c744e-84df-40b3-8f01-f9c66ed99227/V1/img/diy/Q-Release.jpg
[FAQ]: https://www.asus.com/support/faq/1047659/
[BSPEC]: https://www.asus.com/us/motherboards-components/motherboards/tuf-gaming/tuf-gaming-b650-plus-wifi/techspec/
[I7]: https://www.intel.com/content/www/us/en/products/sku/236783/intel-core-i7-processor-14700k-33m-cache-up-to-5-60-ghz/specifications.html
[I5]: https://www.intel.com/content/www/us/en/products/sku/236777/intel-core-i5-processor-14400f-20m-cache-up-to-4-70-ghz/specifications.html
[IF]: https://www.intel.com/content/www/us/en/support/articles/000027144/processors/intel-core-processors.html
[IMARK]: https://edc.intel.com/output/DownloadPdfDocument?id=6542#page=9
[IMARK10]: https://edc.intel.com/output/DownloadPdfDocument?id=6542#page=10
[TIM]: https://www.intel.com/content/www/us/en/support/articles/000005576/processors.html
[ZQ]: https://www.asus.com/uk/motherboards-components/motherboards/tuf-gaming/tuf-gaming-z790-plus-wifi/helpdesk_qvl_cpu/?model2Name=TUF-GAMING-Z790-PLUS-WIFI
[ZAPI]: https://www.asus.com/support/api/product.asmx/GetPDQVLCPU?website=uk&model=tuf-gaming-z790-plus-wifi&pdhashedid=veuhgnndynlvz7er&pdid=21165&PageSize=200&PageIndex=1&Processor=&CPUNo=&Frequency=&L3=&Wattage=&keyword=&siteID=www&sitelang=
[ZBIOS]: https://www.asus.com/motherboards-components/motherboards/tuf-gaming/tuf-gaming-z790-plus-wifi/helpdesk_bios?model2Name=TUF-GAMING-Z790-PLUS-WIFI
[A5]: https://www.amd.com/en/products/processors/desktops/ryzen/9000-series/amd-ryzen-5-9600x.html
[A7]: https://www.amd.com/en/products/processors/desktops/ryzen/9000-series/amd-ryzen-7-9800x3D.html
[AP5]: https://www.techspot.com/articles-info/2878/images/2024-08-08-image-7.jpg
[AP7]: https://www.techspot.com/articles-info/2915/images/ryzen-9800x3d-1.jpg
[BQ]: https://www.asus.com/us/supportonly/tuf%20gaming%20b650-plus%20wifi/helpdesk_cpu/
[BBIOS]: https://www.asus.com/motherboards-components/motherboards/tuf-gaming/tuf-gaming-b650-plus-wifi/helpdesk_bios?model2Name=TUF-GAMING-B650-PLUS-WIFI
[K32]: https://www.kingston.com/datasheets/KF560C30BBEK2-32.pdf#page=1
[K32D]: https://www.kingston.com/datasheets/KF560C30BBEK2-32.pdf#page=2
[K64]: https://www.kingston.com/datasheets/KF560C30BBEK2-64.pdf#page=1
[K64D]: https://www.kingston.com/datasheets/KF560C30BBEK2-64.pdf#page=2
[BA]: https://download.thermalright.com/manuals/BURSTASSASSIN120SE.pdf#page=1
[BAP]: https://www.thermalright.com/product/burst-assassin-120-se/
[RMX]: https://www.corsair.com/us/en/explorer/diy-builder/power-supply-units/corsair-rmx-series/
