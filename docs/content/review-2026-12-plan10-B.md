# 计划 10 装机内容独立审查 B · NAUTILUS RS 顶置水冷与 North XL

审查日期为 2026-12-03。分支为 `feat/plan11-content-review`，行号取自基准 `dbc62e4`，审查增量为 `b8001f2..dbc62e4`。

**最先要改的是水冷料号、背板动作和顶置试装。** 两代同名黑色无灯 360 RS 的预装支架、紧固件和泵接线均有区别。当前步骤使用第一代套件，却让用户调整一块固定孔距的背板。标准 North 顶置 240 的组合还需要在拧螺丝前检查内存、供电散热片和已扣合的 EPS 插头。[第一代配件与安装图][英特尔] · [同名另一款安装图][新版] · [North 顶置尺寸图][North33]

## 核查范围和方法

- 机箱为 North Charcoal Black TG Dark、North XL Chalk White TG Clear（FD-C-NOR1X-04）。水冷为黑色无灯 NAUTILUS 240 RS（CW-9060088-WW）、360 RS（CW-9060089-WW），均为单层 RS120 顶置排风。交叉核对 TUF GAMING B650-PLUS WIFI（AM5）和 TUF GAMING Z790-PLUS WIFI（LGA1700）两种板型。360 只在 XL 上装配。此外核查了 BA120 SE 选择 XL 后共用的机箱、风扇及返修内容。
- 从配置入口跟踪到步骤、插槽、线束、姿态、通电前拦截、POST、BIOS 提示和返修；逐项比对导出模型的 Blender 入口、共用生成器及安装坐标。检查计划 10 改过的原机文件，同时参照 `reference-products.md`、`models-convention.md` 定位断言。结论依据下表原件。
- 在独立临时目录下载 PDF，以隔离模式 Python 逐页渲染、放大检查图示；CORSAIR 的在线手册按章节打开，并检查原始零件图和装配图。另以实拍核对出线口和护盖。用临时脚本调用项目实际的 `buildContent`、`applyAction` 和返修条件，复核出厂 FAN1、压紧顺序、可用针座和关盖后的返修。未操作真机，未实测净距、扭矩、线长、转速或温度，也未运行全量测试。本文涉及的模型尺寸计算均注明为模型值。

**共核查 42 项，列出 32 处修改。** 每一项按可单独回答的实物或行为问题计，两个平台重复检查只计一次。修改按落点编号：错误 19、缺漏 9、过度断言 2、措辞 1、出处不符 1；高 8、中 19、低 5。

| 子类 | 数量 | 计数内容 |
| --- | ---: | --- |
| 冷头与平台固定件 | 8 | 料号、Intel 背板、Intel 立柱、AM5 原背板、AMD 滑入扣具、螺母啮合、交叉压紧、运输盖与预涂膏 |
| 冷排与软管 | 7 | 排体尺寸、风扇朝向、长螺丝、短螺丝与垫片、两部件拿放、两根封闭软管的移动路径、正常运行时冷排与泵的高低及接头方向 |
| 排扇与泵接线 | 7 | 泵出线面与标志、泵上板、串接头键位、延长线、两扇电流、三扇分路、整组拆卸时的断线边界 |
| 顶置兼容 | 5 | 两种机箱的顶置规格、配置器两种修正、内存净距、VRM 净距、EPS 插头及解锁空间 |
| XL 箱体 | 8 | 左右侧板、顶盖、前面板与滤网、托盘孔位、顶部导轨、后扇安装孔、前扇孔距、底部与背板硬盘位 |
| XL 风扇、前置接口与诊断 | 7 | 三前扇出厂状态、集线器针脚与接近方向、线长与走线、集线器负载和测速、前置 USB-C、POST/BIOS 信号、返修入口 |

## 实际打开的出处

Fractal 机箱**手册**下文一律报页脚印刷页，PDF 查看器通常会多一页。产品规格书的页码与查看器一致。CORSAIR QSG 为 HTML，引用章节、步骤或图号。

| 原件及定位 | 核到的内容 |
| --- | --- |
| CORSAIR 第一代 [240 产品页][旧240]、[360 产品页][旧360]、[尺寸表 Radiator Dimensions / Tubing Length][尺寸] | 两个黑色无灯料号。排体分别为 276 × 120 × 27、396 × 120 × 27 mm，软管分别为 400、450 mm。 |
| CORSAIR 第一代合订 QSG，[Included Hardware][配件]、[Prepare，第 1 组图][准备]、[Intel 步骤 1–4][英特尔]、[AMD 步骤 1–5][AMD] | A 至 K 对照、预装 Intel 架、独立配件、两种平台的固定、F 弹簧手拧螺母、风扇与钢架的两种螺丝。 |
| 同册 [最后一组 Prepare 与延长线 K][接线]、[FAQ 气流、安装方向图 1、2][水冷FAQ]、[Power Rating][电流] | 泵接 CPU_FAN，串接组可经 K 接主板。RS120 每把 12 V / 0.4 A，泵 12 V / 0.3 A。侧面风向箭头、冷排最高处与泵的关系。 |
| CORSAIR [另一份单型号 NAUTILUS 360 RS QSG][新版]，Getting to Know 的料号说明、AMD / Intel Installation、Connect 步骤 1–3 | CW-9061060-WW 预装 AMD 架。Intel 背板有自粘面；泵接 AIO_PUMP，扇组延长线接 CPU_FAN。 |
| Basic Tutorials [亲手装配评测，Design & workmanship、Assembly][实拍]，[风扇线][照片11]、[泵弯头][照片19]、[冷板][照片22]、[延长线][照片27]、[AMD 紧固件][照片28] | 同款第一代 360 RS 的可辨外形；评测样品上的非 ARGB 标志盖不能单独旋转。照片只用于可见结构，未用图片推算原厂公差。 |
| Fractal North [印刷页 33][North33]、[顶部水冷 FAQ][标准FAQ]；North XL [印刷页 7][XL7]、[39][XL39]、[官方水冷 FAQ][XLFAQ] | 标准版顶置 120/240、排宽上限 122 mm、相关主板元件 35 mm。XL 顶置支持 240/360，360 宽度上限 137 mm。XL 手册页 7 为 TG 顶置 360 的示例。 |
| Fractal North XL [页 6 爆炸图][XL6]、[13 侧板][XL13]、[15 普通 TG 主板托盘][XL15]、[17 前 I/O][XL17]、[19 硬盘托盘][XL19]、[25 前脸][XL25]、[26 顶盖][XL26]、[28 集线器换位][XL28]、[30 底部托盘 A–E][XL30] | 拆卸方向、壳体与可拆件、托盘孔型、橡胶过线孔、盘架与集线器所在面。未把 RC 反向接口版的图套到 TG。 |
| 同册 [页 31 后风扇][XL31]、[33 顶部导轨][XL33]、[45 Aspect 14 尺寸及铭牌][XL45]；XL 产品规格书 [页 5][规格5]、[页 6][规格6] | 前后及顶置扇位、三把原配扇、3 mm 左玻璃和右钢板、防脱螺丝、29 mm 走线空间和两类硬盘位数量。 |
| Fractal [North XL 风扇与集线器 FAQ 及实物正面图][集线器]、[总线供电说明][总线供电]；[Aspect 14 PWM][A14] 和 [Aspect 12 PWM][A12] 的规格栏 | FAN1–3 出厂已接，只有 FAN1 测速，总线从主板取电。零售扇线长 500 mm，两款扇的最大电流分别为 0.24、0.37 A。 |
| ASUS B650 [布局 1-2][B板]、[风扇表 1-3][B电]、[前置 USB-C 1-4][B口]；Z790 [布局 1-2][Z板]、[风扇表 1-9][Z电]、[前置 USB-C 1-13][Z口] | 有关 CPU_FAN、CPU_OPT、CHA_FAN、AIO_PUMP 各自的 1 A / 12 W 上限、CPU 两口的共用控制，以及板端前置 Type-C 的位置、丝印和速率。 |
| Kingston FURY Beast [KF560C30BBEK2-32 页 2][K32]、[KF560C30BBEK2-64 页 2][K64]；USB-IF [Front-Panel Internal Cable and Connector Rev. 1.1，页 10 图 2-5][KeyA] | 两款带散热片模组标称高 34.9 mm，图纸给出一般尺寸公差。Key-A 内接插头的单角倒角和配合面。 |

## 容易看反的实物方位

- **顶置水冷。** 以机箱正常立放为准，从下往上依次是 RS120、冷排、顶架、顶盖。扇框风向箭头指向机顶；长螺丝从扇框一侧入排，短螺丝及垫片从钢架外侧入排。两根管都在同一端箱。Fractal 的 TG 示意把接头放机头，CORSAIR 顶置图也给出接头靠机尾的走法。竖起机箱后冷排最高处应高于泵；选择能让两根管自然弯曲、避开扇叶和侧板的位置。[准备图][准备] · [Intel 步骤 3][英特尔] · [FAQ 顶置图][水冷FAQ] · [XL 页 7][XL7]
- **冷头。** 面对主板元件面、后置 I/O 在左时，第一代 360 实拍样品的帆船标志正向对应两弯头朝右，泵 PWM 从两弯头之间引出。标志供辨认外观；以扣具咬合、接触面贴平、软管不受力判断安装。Intel 的 B 在 PCB 背面，C 从元件面拧入。AM5 的 D 在泵上，两条原塑料座拆除，E 接在主板原背板上，插座本体的固定螺钉保持原位。[配件图][配件] · [AMD 步骤 1–3][AMD] · [实装说明][实拍] · [泵出口照片][照片19]
- **集线器和面板。** 从理线侧看集线器，先定位固定总线和 FAN1 丝印，紧邻总线的是 FAN1。FAQ 照片摆正时它在四口最右，针脚沿 PCB 平面伸出。机箱可侧卧、集线器还可移位，画面左右会变。面对机头，顶部 I/O 留在壳上，木条前脸由下缘向外开，滤网另取；机尾顶盖拉片须先向后拉。[集线器实拍][集线器] · [XL 页 6][XL6]、[25][XL25]、[26][XL26]、[28][XL28]
- **前置 USB-C。** 顶部外侧的 USB-C 插座和主板上的内接 Key-A 形状不同。由顶部 I/O 后方沿理线侧到板右缘，给厚线留缓弯，捏硬壳使单倒角对齐后直入。B650 的丝印为 U32_C10，Z790 为 U32G2_C9。穿哪个橡胶孔应随实际插头位置和可用余量选。[XL 页 7][XL7]、[17][XL17] · [B650 1-4][B口] · [Z790 1-13][Z口] · [USB-IF 图 2-5][KeyA]

## 需要修改的内容

文件栏省略的目录按文件名归属：`nautilus.ts`、`north-xl.ts`、`cooling.ts` 位于 `src/content/liquid/`；`fans.ts`、`post.ts` 位于 `src/content/am5/`；`catalog.ts` 位于 `src/content/`；`liquid-hose.ts` 位于 `src/scene/`；`case_north.py` 和两块 `motherboard_*_atx.py` 位于 `blender/parts/`，其他列出的 Python 文件位于 `blender/lib/`。高表示照做可能损坏零件或装不上；中表示会教错动作、接法或诊断；低表示辨识、说明或溯源问题。

| 编号 | 类别 | 严重度 | 文件:行号 | 现文逐字摘录 | 问题 | 建议替换文案或改法 | 出处及定位 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| LB01 | 缺漏 | 高 | `catalog.ts:25`、`catalog.ts:26`、`nautilus.ts:631` | `CORSAIR NAUTILUS 360 RS`；“按这款无灯版的接线图” | 同名无灯 360 的另一料号预装 AMD 支架并换了紧固件，泵与扇组的指定接口也不同。仅看显示名会照错整套步骤。 | 在选择器、第一步和接线来源写明“本演练采用 CW-9060088-WW（240）或 CW-9060089-WW（360）。先核对包装料号。”指明 CW-9061060-WW 使用其单独手册。 | [240 料号][旧240] · [360 料号][旧360] · [初代 Intel 步骤 4][英特尔] · [另一款 AMD、Intel、Connect][新版] |
| LB02 | 错误 | 高 | `nautilus.ts:405`、`nautilus.py:79` | “将水冷背板四个滑动螺座调至 LGA1700 孔距”；`holes=[rounded(rect(0,0,44,48),4)]` | 原套件 B 为固定四孔，手册只要求从背面对准。模型的四点同样固定，中央却画成通孔框，与 B 的中部横桥不同。用户可能尝试掰动固定件。 | “保留插座原有金属加固件。一手托起配套 B 背板，对准四个散热器孔并贴住 PCB 背面，再从正面手拧 C 立柱。”按 B 图补横桥与两处垫面。 | [配件 B][配件] · [Intel 步骤 1、2][英特尔] |
| LB03 | 错误 | 高 | `nautilus.py:84`、`nautilus.py:86` | `hx,hy = (27,45) if amd else (39,39)`；`mat=alloy,parent=root,sides=6` | 两套立柱只换孔距，柱体完全一样。C、E 的肩部高度、滚花和外形可辨，模型使学习者容易从袋里拿错。 | C、E 分别按原图建模，在桌边给出并列辨认图及料件字母；保留“用手拧入，遇明显阻力先核对平台”。 | [配件 C、E][配件] · [AMD 步骤 3][AMD] · [实物套件][照片28] |
| LB04 | 错误 | 高 | `nautilus.py:42`、`nautilus.py:58`、`nautilus.py:60`、`nautilus.py:87` | `(u*hx,v*hy,10.4),root,knurl=True`；`cylinder('Upper stud',1.75,6,(u*hx,v*hy,10.7)` | 模型的“紧固”没有发生啮合。柱端在 PCB 基准上方 15.38 mm；架底 Intel 16.60、AM5 17.68 mm。柱端尚差约 1.22 / 2.30 mm 才到架底。F 只画成一颗悬着的扁头，缺少向下配合的部分和弹簧。这些数字只描述模型。 | 按 F 件和实装图补螺母套筒、弹簧和正确接合段；桌边显示独立的 F 件，装后应能从侧面看到四处从咬合到均匀压紧。验收同时看轴线、轴向重叠和冷板接触。安装基准见 `motherboard_z790_atx.py:72`、`motherboard_am5_atx.py:217`。 | [配件 F][配件] · [Intel 步骤 4][英特尔] · [AMD 步骤 5][AMD] · [实装特写][照片30] |
| LB05 | 错误 | 高 | `nautilus.ts:318`、`nautilus.ts:619` | `screws(nuts, nuts, 'cooler', towerSeated, 2, [boardGlassBlock])`；“先使四颗螺母全部咬合” | 引导文字和逐对角的演示正确；自由操作可让一角从 0 连续拧到最终档，其余三角保持 0，实际状态已复现。照此压一侧会使冷头偏斜。 | 四角全部起牙后才开放最终紧固；过早到底时提示“先停，去对角让其余螺母咬合，再交替少量拧紧”。动画档数只作演示。 | [Intel 步骤 4][英特尔] · [AMD 步骤 5][AMD] |
| LB06 | 错误 | 高 | `liquid-hose.ts:82`、`nautilus.ts:226`、`nautilus.ts:229` | `passage through its front fan aperture to the supported radiator.`；“先打开顶盖给软管留出通道” | 自由模式先装冷头时，曲线从机外经顶架封闭扇孔进入。下一步要求从箱内装冷排，连着的排体与扇组都过不了这个孔。只采样前后两个姿态会漏掉中间必须穿过钢条的瞬间。 | 保留两头分别拿放和密闭软管。优先走手册的先排后头；若保留先头后排，两管从已打开的主侧大开口经过，端箱越过侧板开口再托入顶架，沿整个动作查碰撞。禁止让用户拆管或硬拉。 | [Intel 步骤 3–4][英特尔] · [AMD 步骤 4–5][AMD] · [XL 顶架页 33][XL33] |
| LB07 | 缺漏 | 高 | `catalog.ts:129`、`nautilus.ts:575` | “标准 North 的顶部支持 240 mm 冷排。”；“确认 CPU 供电已接好。” | 解决了 360 的长度冲突，却没有在 240 上架前让人试排宽和 52 mm 叠厚。标准 North 的 122 / 35 mm 限制与本项目 34.9 mm 高的 FURY 极接近。模型测试检查了两块板、FURY 和 EPS，却不能代替实物公差与线头弯曲。 | 加入断电试装：“将带扇冷排托到计划孔位，检查内存上缘、顶部 VRM 散热片、EPS 锁扣和出线弯位，确认风扇可转、线无夹压再上螺丝。顶架或元件顶住就退回调整。”配置器保留两种修正，两机箱分别标上限。 | [North 页 33][North33] · [North FAQ][标准FAQ] · [XL 页 39][XL39] · [尺寸表][尺寸] · [FURY 32 GB 页 2][K32]、[64 GB 页 2][K64] |
| LB08 | 过度断言 | 中 | `nautilus.ts:575` | “让管接头朝机头” | 把本场景的选位写成固定方向，遗漏运行时的高低关系。反过来装也可能有足够净距，两管并不需要学员自行区分进出水再接。 | “本演练将冷排接头放在机头一侧。实机也可朝机尾，先检查软管余量、弯折和碰扇。按正常使用方向立起机箱，确认冷排最高处高于冷头泵。”搬动时一手托住各部件或把另一端放稳。 | [CORSAIR FAQ 顶置图][水冷FAQ] · [XL 页 7][XL7] |
| LB09 | 错误 | 中 | `nautilus.py:66`、`nautilus.py:69` | `(35,y,24)`；`(-33.75,19,17)` | 两管在局部 +X 面，泵 PWM 从对面 −X 出壳。原件的线在两个弯头之间，当前画面会把人引向错误一侧。 | 把出线护套、线端和第一导向点一起移到两弯头之间，重查两平台到 CPU_FAN 的路线；同时以帆船标志和管端同框帮助认向。 | [实物泵线出口][照片19] · [实装说明与标志方向][实拍] |
| LB10 | 错误 | 中 | `nautilus.ts:642`、`nautilus.py:126`、`nautilus.py:127` | “第一扇的四针串接头”；`box('Daisy receptacle',(11.8,7,7)` | 实物是四位 PWM 键形、支路三根针的串接端。模型只有封闭方块，无法判断凹槽、缺针和插入面。容易把分支误认为普通三针直流风扇线。 | “把第二把风扇的四孔 PWM 母头，沿导向插入第一把线上四位外壳、三根针的串接端。”建出敞口、键槽、三针与能移动的支线端，保留主线的测速触点。 | [准备页串接图及原文][准备] · [双头引线实拍][照片11] |
| LB11 | 缺漏 | 中 | `nautilus.ts:266`、`nautilus.ts:643` | `n === 2 ? ['rsPWM'] : ['fanPlug'], 350`；“第三扇单独接 CHA_FAN1” | 三根线由扇框各长出 350 mm，配件 K 未出现。原套件示意为短扇线加一根 PWM 延长线。按额定电流拆成两路是对的，但不能由此保证两条实线都够长。 | 把 K 作为可识别的随附件。安装风扇时先决定出线边，2+1 两路分别试走，最远一路可用 K，另一支须实际够到额定足够的空闲口。需要额外延长线时明确它另备；未获原厂数据的线长标教学估算。 | [配件 K][配件] · [延长线接法][接线] · [扇线实拍][照片11]、[K 实拍][照片27] |
| LB12 | 错误 | 中 | `nautilus.ts:211` | `...fanLeads.map(unplugged)` | 搬离冷排时连 FAN2 接 FAN1 的同组件短线也强制拔掉。两扇和两端插头都固定在同一排上，内部短线不会把排牵在主板上。 | 只拦截跨过“冷排组件—机箱/主板”边界的引线。提醒先托好另端的冷头、留出软管余量，再将保留内串的冷排整组取下。 | [准备阶段先把扇装到排上并串接][准备] · [整组延长线接法][接线] |
| LB13 | 错误 | 中 | `north-xl.ts:215`、`north-xl.ts:226`、`fans.ts:162` | `kind: owner ? 'fanPlug' : 'sparePWM'`；“也可以把两把前扇分别接到空闲的 CHA_FAN。” | 对标准 North + 240 也启用专属针座表。实际内容里 CHA_FAN1/4 均拒收前扇，CHA_FAN3 专属后扇，指导文字的分接方法走不通。 | 保留演示推荐走法；对其它空闲、够线、满足 1 A 限值的 CHA_FAN 按实际连线判断完成与诊断。若暂只支持一种走法，交代“本演练使用……”，移除不能执行的指引。 | [North 前扇连线页 19][North19] · [B650 1-3][B电] · [Z790 1-9][Z电] |
| LB14 | 错误 | 中 | `cooling.ts:36`、`cooling.ts:42` | “其余两把前扇已在集线器上。” | 同一 XL 换成风冷，初始状态就人为拔掉 FAN1，步骤还继承标准 North 的“下扇的串接座”备注。水冷版初态已正确。 | 所有 XL 正常装机都预接 FAN1–3，普通步骤只接集线器总线；将拔掉 FAN1 的情况移至返修，清除旧的串线说明。 | [Fractal FAQ，Fan hub 出厂状态][集线器] |
| LB15 | 错误 | 中 | `cooling.ts:56`、`post.ts:297` | “串接共用一个测速接口，请分别目视两把前扇。” | XL 风冷的故障示例实际输出以上原机文案。三把前扇接在集线器上，排查两把会漏掉中扇，还会引导用户查找下扇旁的串接口。 | 风冷 XL 与水冷 XL 共用机箱风扇诊断。总线正常、仅 FAN1 掉线时先查 FAN1；总线掉线查上板端。逐把目视三把前扇，另查自选后扇；不能把单路转速读数当三路。 | [Fractal FAQ，Fan hub 测速和分配][集线器] |
| LB16 | 错误 | 中 | `north-xl.ts:240`、`cooling.ts:25`、`fans.ts:107` | `blockers: [glassBlock], removeBlockers: [glassBlock]` | 集线器在主板托盘背面，却沿用主舱玻璃板的操作条件。开左玻璃、右钢板仍盖住时就允许插拔 FAN1；无 SATA 配置甚至没有独立可拆的右板。 | 接回 FAN1 时先开放对应的理线侧，镜头从该面接近。普通出厂已接时不必为这个步骤拆钢板。把“接主板端总线”和“接集线器分口”分别绑定到可接近的面。 | [XL 页 7][XL7]、[13][XL13]、[28][XL28] · [集线器实拍][集线器] |
| LB17 | 错误 | 高 | `north_xl_roof.py:25`、`north_xl_roof.py:27`、`north_xl_roof.py:29` | `cylinder('PWM header pin', .37, 5, (cx+(j-1.5)*2.54, 0, 4.5)` | 模型把四排针垂直立在 PCB 上；原件为直角排针，插头的压入方向与 PCB 平行。照动画垂直按会碰撞针排或压弯针脚。 | 据原图旋转针、塑料导向舌、FAN1 槽与 FAN2/3 固定插头；重算 FAN1 接近向量和落线。印上 FAN1–4，以总线旁一口校验。 | [Fractal FAQ 的集线器原件照片][集线器] · [XL 页 28][XL28] |
| LB18 | 缺漏 | 中 | `north-xl.ts:136`、`cooling.ts:50` | “每把 0.24 A，合计 0.72 A。” | 数值正确，却没解释第四个空口为何不能随手再接本演练的 Aspect 12。集线器没有独立 SATA 电源，单个分口标称 2 A 容易被误当作总电流预算。 | “总线从本板一个 1 A 针座取电。三前扇共 0.72 A，剩 0.28 A。加本款后扇最高 0.37 A 会到 1.09 A，请把后扇单独上板。”用铭牌最大电流，避免用典型功率相加。 | [集线器分口规格][集线器] · [总线供电][总线供电] · [Aspect 12][A12] · [B650 1-3][B电]、[Z790 1-9][Z电] |
| LB19 | 过度断言 | 低 | `north-xl.ts:198`、`north_xl_roof.py:44` | `lengthMm: 450`；`leaving the rest of the 450 mm lead at the header.` | 未找到 XL 随箱集线器总线的 450 mm 原厂规格。零售 Aspect 的 500 mm 是风扇自身线长，不能为集线器线作证。 | 注明“本演练按 450 mm 估算集线器线长，理线点仅示例”。若要以这条长度否决某个接法，先给出对应机箱料号及实测端点。 | [XL 页 28][XL28] · [Fractal 集线器与总线实拍][集线器] · [Aspect 14 线长][A14] |
| LB20 | 错误 | 中 | `north_xl_roof.py:19` | `7, 4.7), 1.8)` | XL 顶架只有三组固定在 120 mm 风扇四角的极短孔。实物是多排沿机身纵向延伸的安装槽，可调前后位置；这个余量会影响 EPS 和端箱试装。 | 按 XL TG 页 33 建出分段长孔和对应横向孔排；让 240/360 在实际可用行程内试位，最后再对正螺丝。 | [XL 页 33 图示][XL33] · [页 39 冷排规格][XL39] |
| LB21 | 缺漏 | 中 | `case_north.py:136`、`case_dimensions.py:109`、`north_xl_dimensions.py:15` | `d.REAR_MOUNT_HOLES`；`REAR_MOUNT_PITCH, REAR_GRILLE_PITCH = 105, 9` | XL 改了后扇中心位置，后板仍只画标准版的 120 mm 安装孔。该 XL TG 后位还支持 140 mm。 | 给 XL 后钢板补 140 mm 对应孔槽，原有可选 120 mm 后扇继续落在内侧孔位。 | [XL 页 31][XL31] · [TG 规格页 5 Rear fan][规格5] |
| LB22 | 错误 | 中 | `case_north.py:324`、`case_north.py:328` | `x*(radius-d.FAN_RIM), y*(radius-d.FAN_RIM)` | 模型 140 mm 前扇孔距为 2 × (70 − 3 − 3) = 128 mm。XL 原配 Aspect 14 PWM 规格图给出 125 mm。 | 将 XL 这三把的孔中心设为框中心两侧各 62.5 mm；核对钢架对应孔，而非从通风口半径反推螺孔。 | [XL 页 45 尺寸图][XL45] · [Aspect 14 规格][A14] |
| LB23 | 缺漏 | 中 | `north_xl_dimensions.py:5`、`case_north.py:104`、`case_north.py:105` | `from case_dimensions import *`；`for x, row in d.GROMMETS:` | XL 实物在板右侧有内外两列、每列上下两口的过线孔，上方另有两处横向过线口。模型沿用标准版的一列两口及一个 EPS 窗，限制了前置 USB-C、24 针和 EPS 可辨的走线。 | 独立定义 XL 托盘冲孔与橡胶圈，按 TG 页 7 布置；依据实际开放的孔重新检查 USB-C 等线的进出点，选一条有余量、无夹线的路线作示例。 | [XL 页 7 正反面][XL7]、[15 托盘][XL15]、[17 前 I/O][XL17] |
| LB24 | 缺漏 | 低 | `north_xl_dimensions.py:5`、`case_north.py:115` | `for letter, (x, row) in d.EXTRA_HOLES.items():` | XL 继承了标准机箱的三处 mATX 额外孔，缺少靠机头的一列三个 E 孔，用户无法按 XL 托盘丝印认孔。 | 补 XL 特有的三个 E 空孔和相应丝印；本项目两块 ATX 板只对照自身安装孔使用对应支柱，不必增加可选 E-ATX 主板。 | [XL 页 15 左图 A / E / M][XL15] |
| LB25 | 错误 | 中 | `case_north.py:83`、`case_north.py:275`、`case_dimensions.py:12` | `rear_a = 315 if xl else 281`；`d.case_point(d.BAY_A,d.BODY_HEIGHT-d.SKIN-d.BAY_HEIGHT/2,d.PSU_Y)` | 可操作的 XL 底部 A 位以 315 mm 定位，固定展示用托盘却仍以标准 North 的 281 mm 定位。仅 NVMe 或选 2.5 英寸盘时仍会看到错位的固定托盘。 | 为同一机箱的固定展示和可操作托盘共用 A 位基准。XL A 图的 315 mm 是后壁至托盘的距离，同图给的允许电源长为 290 mm，两者勿混。 | [XL 页 30 底部 A 位][XL30] · [XL 规格页 6][规格6] |
| LB26 | 缺漏 | 中 | `case_north.py:440`、`case_north.py:443` | `fascia = cross_plane('Front intake', front-slat_depth, 0, 0)`；`slab('Perforated metal face'` | 木条前脸和背后滤网在演练中是一块固定结构，无法辨认两件或演示从底部开前脸。用户要检查原配前扇时容易从顶 I/O 撬。 | 分出前脸与独立滤网。查看前扇时示意从木条前脸下缘向外拉，解开固定后取脸，再取滤网；顶部 I/O 留在机箱上。顶置装排不用强制拆前脸。 | [XL 页 6 爆炸图件 5–7][XL6] · [页 25][XL25] |
| LB27 | 错误 | 中 | `nautilus.ts:549`、`nautilus.ts:552`、`nautilus.ts:657` | “向后滑出再提起”；`[put('topPanel', 'case.topDesk')]` | 文案正确，动作却从锁定顶盖直接搬到桌上，回装也直接吸附；没有先滑开卡舌的阶段。真机直接向上提仍卡住。 | 为顶盖增加沿机尾方向滑至解锁、再抬起的两段动作；回装先落入槽，再朝机头推到齐平。 | [XL 页 26 箭头 1、2][XL26] |
| LB28 | 错误 | 中 | `north-xl.ts:364`、`nautilus.ts:51`、`nautilus.ts:551` | `any(topOpen, rad)`；“先抓住拉片取下顶盖。” | 松开一颗短螺丝、再关顶盖，能到达“转紧被顶盖阻挡，取顶盖步骤却已完成”的状态。实测返修只推荐 `s.aioRadiatorScrews`，需要的开盖动作没有出现在当前返修步骤。 | 给返修加“若盖仍在机上，先滑开并取下”的独立条件，开盖后再转入短螺丝步骤。保留正常装好冷排后原安装步骤的完成状态。 | [XL 页 26][XL26] · [Intel 步骤 3 外侧短螺丝][英特尔] |
| LB29 | 错误 | 低 | `nautilus.py:48`、`nautilus.py:73` | `rounded(rect(0,0,39,39),5)`；`-1.7,1.3,black,cap` | 保护盖画成贴底黑片，预涂膏画成整块灰方。第一代样品是包到固定架周围的透明硬罩，冷板能在工厂膏纹间露铜。拆盖和辨认新品是否已涂膏时，两个状态容易看错。 | 按实拍画透明护罩和工厂膏纹。保留“首次不另涂，勿触碰；卸下已压合的冷头后清洁两接触面再涂新膏”。不把特定花纹定为所有批次的验收条件。 | [包装照片][照片7] · [冷板照片][照片22] · [原手册 FAQ 导热膏][水冷FAQ] |
| LB30 | 缺漏 | 低 | `nautilus.py:115`、`nautilus.ts:562` | `for i in range(7):`；“把 RS120 支撑筋侧朝向冷排” | 支撑筋判向适用于本装法，但模型没有原厂要求辨认的扇框侧面风向箭头，七片转子也和第一代实拍九片不同。 | 按图修正叶片，并在扇框侧面补气流箭头。步骤可写“先看扇框风向箭头，箭头指向冷排、机箱顶外侧”，让学员在实物上找到同一参照。 | [手册 FAQ 风向][水冷FAQ] · [RS120 正面实拍][照片8] |
| LB31 | 出处不符 | 低 | `nautilus.ts:49`、`nautilus.ts:51`、`nautilus.ts:179` | `({ when, reason, sources: manual })`；`sources: manual,` | “先抓住拉片取下顶盖”和专用主板立置托架的依据都落到 CORSAIR 扣具手册。该手册没有 Fractal 顶盖解锁图，也没有要求使用演练的托架。 | 顶盖阻挡引用相应机箱的拆盖页；立置步骤标示“本演练用板托使背面可见。真机托盘开孔若能露出四个孔，可在箱内托住背板安装”，套件手册只证实背板从 PCB 背面装。 | [XL 页 26][XL26] · [CORSAIR Intel 步骤 1、2][英特尔] |
| LB32 | 措辞 | 中 | `north-xl.ts:380` | “断电后检查第二把风扇的串接头” | 360 的接法是第二扇的四孔线接入**第一扇**的串接端。第二扇自身也有空的串接支路，返修指错了该检查的端口。 | “断电。沿第二把排扇的四孔 PWM 插头，确认它插在第一把排扇的串接端。再检查第一扇到 CPU_OPT、第三扇到 CHA_FAN1 的两路插头。” | [第一代准备页串接图][准备] · [主板端接法][接线] |

## 已核对无误

| 范围 | 可以保留的结论及边界 |
| --- | --- |
| 配置选择器 | 标准 North 顶部选择 360 时，两条修正各只改一个部件，分别保留机箱换 240、保留 360 换 XL。`buildContent` 在实例化前检查；`withCooling` 也阻止标准 North 顶置 360。标准 North **前部**另可容纳 360，勿将“顶部不支持”扩为整箱不支持。[North 页 33][North33] · [XL 页 39][XL39] |
| 原套件 AM5 | 移除主板两条塑料挂钩座、保留主板背板及插座固定件，把泵上的预装 Intel 架换成 D，用 E 固定。现文沿侧槽抽出、推入到底的方向正确。[AMD 步骤 1–5][AMD] |
| 冷头接触 | 新品有预涂膏，首次接触前取保护罩；重新安装时先清除旧膏、干燥再涂新膏。冷板平落，四角先起牙再对角均匀锁紧。无需给出通用扭矩和实物圈数。[原手册安装与 FAQ][水冷FAQ] · [实装冷板][照片22] |
| 组装冷排 | 两端是可以分别握住的两个刚体，两根密封管始终相连。可在台面先装风扇，拿端箱托排；另端有支撑。每扇用四颗 G 长螺丝穿扇框；钢架外用 H 短螺丝及 I 垫片。240 用 8 个、360 用 12 个安装点。包装内 G 的总数分别为 16、24，单侧装扇只用其中 8、12。[配件 G/H/I][配件] · [准备图][准备] · [Intel 步骤 3][英特尔] |
| 水冷电气 | 对本文第一代，泵接 CPU_FAN 合手册。排扇组接 CPU_OPT 或可用机箱扇针座的前提是接口支持 PWM 且留足电流。两把 0.8 A；第三把单独 0.4 A；三把合并是 1.2 A，超过本项目两块主板单口 1 A。CPU_FAN 与 CPU_OPT 的调速控制有关联，各接口仍按各自上限核算。[原套件安装][英特尔] · [铭牌][电流] · [B650 1-3][B电]、[Z790 1-9][Z电] |
| 箱体与边界 | XL 独立外形 503 × 240 × 509 mm，左 3 mm 透明玻璃、右钢板。玻璃的两颗防脱螺丝松开后，向后滑、扶住上缘外倾、脱出下缘支点。底部有两只 3.5/2.5 组合盘架，托盘背面有两个专用 2.5 位。只核位置。[XL 规格页 5][规格5]、[6][规格6] · [XL 页 13][XL13]、[19][XL19]、[30][XL30] |
| 风扇与 USB-C | 水冷 XL 初始三扇已挂 FAN1–3，总线接 CHA_FAN，后扇单独上板。前置 USB-C 线由机箱顶部 I/O 引出，内接头按单倒角识别，Z790 步骤会换成其 U32G2_C9 丝印。主板接口能力分别为 B650 5 Gb/s、Z790 10 Gb/s。[集线器 FAQ][集线器] · [XL 页 17][XL17] · [B650 1-4][B口]、[Z790 1-13][Z口] · [USB-IF 图 2-5][KeyA] |
| 开机和 BIOS | 冷头未压好、排体未固定、泵未接等在水冷路径作为演练通电前检查。固件不能据此报告“哪颗短螺丝松了”；界面已经区分演练拦截与 BIOS 简图。风扇慢转标为示意。泵接 CPU_FAN 时该口提供的是泵测速，XL 集线器对应的板口只读 FAN1，不能据此分别验证全部扇叶。[原套件泵线图][英特尔] · [B650 1-3][B电]、[Z790 1-9][Z电] · [集线器测速][集线器] |

## 未能确认

- **特定组合的实物净距。** Fractal 提供支持范围，Kingston 提供模组尺寸，ASUS 提供布局。查过两套机箱图、两块板图、FURY 两份尺寸图和模型碰撞测试，没有找到这组板、内存、冷排、EPS 插头和线材在两机箱中的全套实测数据。不能将 35 − 34.9 = 0.1 mm 当作实物余量，也不能据此断言装不上。[North 页 33][North33] · [XL 页 39][XL39] · [FURY 图纸][K32]
- **线长、弯曲和弯头的极限。** 原厂给出两款水管长度和零售 Aspect 线长，第一代手册列出一根 PWM 延长线。查过套件清单、尺寸表、XL 手册、集线器 FAQ 和实拍，未取得原配每条 RS120 短线、泵线、XL 集线器总线、XL 前置 USB-C 的完整原厂长度表，也没有软管最小弯曲半径或转接头极限角。项目中的 350、300、450、850 mm、理线扣坐标与余量不可直接当作实机规格。[配件和线材][配件] · [水管尺寸表][尺寸] · [XL 集线器原图][集线器] · [实拍延长线][照片27]
- **XL 前置 USB-C 机箱端标称版本。** 同厂 XL 手册页 17 将外口标为 20 Gbps，独立规格书页 5 写 USB 3.1 Gen 2 Type-C。未取得可将差别对应到某个生产批次的资料。识别走线可依手册图；本项目两板端的 5 / 10 Gb/s 上限有各自手册依据。[XL 页 17][XL17] · [规格页 5][规格5] · [B650 1-4][B口]、[Z790 1-13][Z口]
- **绝对量和批次差异。** 已看紧固件原图、说明书压紧顺序和实装照片，未取得可用于仿真的 C/E/F 全尺寸工程图、指定扭矩或固定圈数。护盖、膏纹、标志不可转的判断来自上述第一代样品，未能核实所有批次的外观。也没有依据承诺某一固定泵转速、风扇转速、温度或开机等待时间。[原件图][配件] · [两平台安装图][原手册] · [实物评测][实拍]

[原手册]: https://www.corsair.com/us/en/explorer/diy-builder/cpu-coolers/nautilus-240-360-rs/
[配件]: https://www.corsair.com/us/en/explorer/diy-builder/cpu-coolers/nautilus-240-360-rs/#p-data-block-keyacd6oincluded-hardwarep
[准备]: https://www.corsair.com/us/en/explorer/diy-builder/cpu-coolers/nautilus-240-360-rs/#p-data-block-keyu91ozprepare-your-nautilus-rs-for-installationp
[英特尔]: https://www.corsair.com/us/en/explorer/diy-builder/cpu-coolers/nautilus-240-360-rs/#p-data-block-keyfaqfdintel-installationp
[AMD]: https://www.corsair.com/us/en/explorer/diy-builder/cpu-coolers/nautilus-240-360-rs/#p-data-block-keyhe5bxamd-installationp
[接线]: https://www.corsair.com/us/en/explorer/diy-builder/cpu-coolers/nautilus-240-360-rs/#p-data-block-keyhlpl4prepare-your-nautilus-rs-for-installationpp-data-block-keycrmhnp
[电流]: https://www.corsair.com/us/en/explorer/diy-builder/cpu-coolers/nautilus-240-360-rs/#p-data-block-keycqef1power-ratingp
[水冷FAQ]: https://www.corsair.com/us/en/explorer/diy-builder/cpu-coolers/nautilus-240-360-rs/#p-data-block-key5jqdlfaqp
[新版]: https://www.corsair.com/us/en/explorer/diy-builder/cpu-coolers/nautilus-360-rs/
[尺寸]: https://www.corsair.com/us/en/explorer/diy-builder/cpu-coolers/corsair-nautilus-rs-and-rs-argb-aios-everything-you-need-to-know/
[旧240]: https://www.corsair.com/us/en/p/cpu-coolers/cw-9060088-ww/nautilus-240-rs-liquid-cpu-cooler-cw-9060088-ww
[旧360]: https://www.corsair.com/us/en/p/cpu-coolers/cw-9060089-ww/nautilus-360-rs-liquid-cpu-cooler-cw-9060089-ww
[实拍]: https://basic-tutorials.com/reviews/hardware-reviews/corsair-nautilus-360-rs/
[标准FAQ]: https://support.fractal-design.com/support/solutions/articles/4000189453-north-radiator-compatibility
[XLFAQ]: https://support.fractal-design.com/support/solutions/articles/4000203863-north-xl-water-cooling-radiator-compatibility
[集线器]: https://support.fractal-design.com/support/solutions/articles/4000203868-north-xl-fan-compatibility-and-fan-hub
[总线供电]: https://support.fractal-design.com/support/solutions/articles/4000203875-north-xl
[A12]: https://www.fractal-design.cn/products/fans/aspect/aspect-12-pwm/black/
[A14]: https://www.fractal-design.cn/products/fans/aspect/aspect-14-pwm/black/
[K32]: https://www.kingston.com/datasheets/KF560C30BBEK2-32.pdf#page=2
[K64]: https://www.kingston.com/datasheets/KF560C30BBEK2-64.pdf#page=2
[KeyA]: https://www.usb.org/sites/default/files/USB3p1_Front_Panel_CabCon_Implment_Doc_Rev1p1.pdf#page=10
[XL6]: https://assets.fractal-design.com/files/uxzbxy2o/production/b9da6c6ccec21bb0859a91f1f2f5c424048391d1.pdf#page=7
[XL7]: https://assets.fractal-design.com/files/uxzbxy2o/production/b9da6c6ccec21bb0859a91f1f2f5c424048391d1.pdf#page=8
[XL13]: https://assets.fractal-design.com/files/uxzbxy2o/production/b9da6c6ccec21bb0859a91f1f2f5c424048391d1.pdf#page=14
[XL15]: https://assets.fractal-design.com/files/uxzbxy2o/production/b9da6c6ccec21bb0859a91f1f2f5c424048391d1.pdf#page=16
[XL17]: https://assets.fractal-design.com/files/uxzbxy2o/production/b9da6c6ccec21bb0859a91f1f2f5c424048391d1.pdf#page=18
[XL19]: https://assets.fractal-design.com/files/uxzbxy2o/production/b9da6c6ccec21bb0859a91f1f2f5c424048391d1.pdf#page=20
[XL25]: https://assets.fractal-design.com/files/uxzbxy2o/production/b9da6c6ccec21bb0859a91f1f2f5c424048391d1.pdf#page=26
[XL26]: https://assets.fractal-design.com/files/uxzbxy2o/production/b9da6c6ccec21bb0859a91f1f2f5c424048391d1.pdf#page=27
[XL28]: https://assets.fractal-design.com/files/uxzbxy2o/production/b9da6c6ccec21bb0859a91f1f2f5c424048391d1.pdf#page=29
[XL30]: https://assets.fractal-design.com/files/uxzbxy2o/production/b9da6c6ccec21bb0859a91f1f2f5c424048391d1.pdf#page=31
[XL31]: https://assets.fractal-design.com/files/uxzbxy2o/production/b9da6c6ccec21bb0859a91f1f2f5c424048391d1.pdf#page=32
[XL33]: https://assets.fractal-design.com/files/uxzbxy2o/production/b9da6c6ccec21bb0859a91f1f2f5c424048391d1.pdf#page=34
[XL39]: https://assets.fractal-design.com/files/uxzbxy2o/production/b9da6c6ccec21bb0859a91f1f2f5c424048391d1.pdf#page=40
[XL45]: https://assets.fractal-design.com/files/uxzbxy2o/production/b9da6c6ccec21bb0859a91f1f2f5c424048391d1.pdf#page=46
[North19]: https://assets.fractal-design.com/files/uxzbxy2o/production/6f9ccb3a36843c7b3e696a62dfa5e7370db78da7.pdf#page=20
[North33]: https://assets.fractal-design.com/files/uxzbxy2o/production/6f9ccb3a36843c7b3e696a62dfa5e7370db78da7.pdf#page=34
[规格5]: https://assets.fractal-design.com/files/uxzbxy2o/production/b37905543999e978d5829a0baf766a6e086de742.pdf#page=5
[规格6]: https://assets.fractal-design.com/files/uxzbxy2o/production/b37905543999e978d5829a0baf766a6e086de742.pdf#page=6
[B板]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=12
[B电]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=13
[B口]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=14
[Z板]: https://dlcdnets.asus.com/pub/ASUS/mb/LGA1700/TUF_GAMING_Z790-PLUS_WIFI/E21279_TUF_GAMING_Z790-PLUS_WIFI_UM_WEB.pdf#page=14
[Z电]: https://dlcdnets.asus.com/pub/ASUS/mb/LGA1700/TUF_GAMING_Z790-PLUS_WIFI/E21279_TUF_GAMING_Z790-PLUS_WIFI_UM_WEB.pdf#page=21
[Z口]: https://dlcdnets.asus.com/pub/ASUS/mb/LGA1700/TUF_GAMING_Z790-PLUS_WIFI/E21279_TUF_GAMING_Z790-PLUS_WIFI_UM_WEB.pdf#page=25
[照片7]: https://basic-tutorials.com/wp-content/uploads/2025/06/Corsair_Nautilus_360_RS-7-scaled.jpg
[照片8]: https://basic-tutorials.com/wp-content/uploads/2025/06/Corsair_Nautilus_360_RS-8-scaled.jpg
[照片11]: https://basic-tutorials.com/wp-content/uploads/2025/06/Corsair_Nautilus_360_RS-11-scaled.jpg
[照片19]: https://basic-tutorials.com/wp-content/uploads/2025/06/Corsair_Nautilus_360_RS-19-scaled.jpg
[照片22]: https://basic-tutorials.com/wp-content/uploads/2025/06/Corsair_Nautilus_360_RS-22-scaled.jpg
[照片27]: https://basic-tutorials.com/wp-content/uploads/2025/06/Corsair_Nautilus_360_RS-27-scaled.jpg
[照片28]: https://basic-tutorials.com/wp-content/uploads/2025/06/Corsair_Nautilus_360_RS-28-scaled.jpg
[照片30]: https://basic-tutorials.com/wp-content/uploads/2025/06/Corsair_Nautilus_360_RS-30-scaled.jpg
