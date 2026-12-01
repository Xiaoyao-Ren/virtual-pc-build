# 虚拟装机台硬件二审 B

2026-12-01，`feat/plan1b-gestures`，审阅基准 `1a7284dc`。交付前核到 `dba9ba9`，期间新增提交只涉及场景光照，受审文件与基准一致。参照标准 North TG、国行 RM850x（2024，CP-9020270-CN）、TUF GAMING B650-PLUS WIFI、Ryzen 7 7700X 和 DUAL-RTX5060TI-O16G。实物复刻前应先改显卡供电的正常手势、错柱通电流程、电源固定孔与下方插槽规则。

本审阅静态读取了委托所列十个内容文件、来源注册表、参照文档，以及关联的放置、供电、自检和模型定义。引用的 PDF 下载到新临时目录，按页渲染并放大了连接器、孔位、机箱和板图。屏幕方向由默认相机和模型变换推得。未启动应用、构建、运行测试或测量实物。下文的 North 页码是印刷页，链接已计入封面偏移。表内省略的路径前缀分别是 `src/content/am5/` 和 `docs/content/`。

## 已打开的一手资料及读图结果

| 资料 | 页、图与实际所见 |
| --- | --- |
| [Fractal North 手册 V1.2][north]、[North 规格书][sheet] | 手册 9 页配件图列出八颗 6-32 安装螺丝、一根备用柱、四颗 PSU 螺丝及另列的 M3 件。11 页左图是侧板松螺丝、向后滑、上缘向外倾，右图是后框及四处电源固定。12 页是独立 I/O 挡板示例。13 页是机箱托盘孔、八颗十字螺丝及 PH2，中央点画法不同。15 页是显卡、两个固定点和 PH2。25–26 页是硬盘架布置及电源限长，31–32 页是风扇位和 TG 散热器限高，36 页画有底部滤网。规格书 5–7 页分别核到机箱外廓、七个扩展位、左右侧板材料、3 mm 玻璃和侧板／电源框防脱件。 |
| [ATX 2.2][atxform]、[microATX 1.2][matx]、[华硕型号手册][board] | ATX 图 2–4 核孔名字母、孔中心、20.32 mm 槽距与 I/O 窗口。microATX 图 2、3 核 B/R/S 的身份与坐标。华硕 ix 页列预装挡板，1-2 页九个圈标出安装孔，图左为后置 I/O。扩展槽、电源座、卡扣见下表。 |
| [华硕主板安装 FAQ][postfaq]、[华硕装板图][boardscrew]、[华硕通用安装手册][pcb]、[Intel 工作站手册][short]、[Intel 装机指南][build] | 华硕 FAQ 第二部分步骤 2 要求检查多余支撑，装板图 1-35 页分两遍带牙、对角固定，通用手册 PDF 52 页提示过紧可能损坏 PCB。Intel 印刷 46 页列出错柱及短路风险。装机指南步骤 5 演示箱外试机，步骤 7 给出一般的 I/O 对正方法和中心螺丝示例。 |
| [North 实物开箱][northpin]、[持有者对裸玻璃的尺量][glassmeasure]、[硬件茶谈原视频][tea] | 开箱第 4 页描述中央支撑有小定位凸头。裸玻璃约 333 × 420 mm 仅是一人测量。B 站原视频页面及[平台原始分镜][teaframes]可开，27:18 附近是进入固定主板章节，约 28:25–28:30 可见一体挡板，30:50–30:55 可见装板。均为其他机箱的示范。 |
| [RM850x 国行产品页][sku]、[RMx 安装指南][rmx]、[原厂 Type 4 兼容说明][compat]、[Type 4 针图][type4] | 核对型号、电源尺寸、风扇和随盒线表。24 针一根 610 ±10 mm，EPS 两根各 750 ±10 mm，PCIe 6+2 三根各 650 ±10 mm。RMx 步骤 2 有断电、固定、连接主板及显卡、检查插合、最后接市电和开关的顺序。兼容说明把本代 RMx 归入 Type 4，针图中栏分别画 18 针和 10 针，其中 18 针有未使用位置。 |
| [RM850x 原厂模组面][mod]、[产品图库大图][modbig]、[原厂交流端照片][ac]、[RM850x 实物交流端照片][acreal]、[原厂 EPS 线头近照][eps] | 把模组面转至面板丝印正读后，逐口检查扣窗和信号触点。交流面用风扇朝上的照片确定开关、C14 和旋钮相对位置。EPS 照片可见两个半壳、两枚弹扣和键柱。附件照片用于辨形，不能当作随盒每批线材的端子图纸。 |
| [Intel 电源设计指南 336521-002][intel18]、[Intel 613768 v2.11][intel211]、[Intel ATX 3.1 图 13-1][fig13]、[Intel PS_ON#][pson] | 2018 版第 33–36 页核线端针序、NC、CPU 与 PCIe 的电气定义。2.11 版第 59–60 页核显卡感测针及受电能力分类。机械图 13-1 正视交流端，可见 C14 所在侧、四个非对称孔的尺寸基准和 #6-32 UNC-2B 内牙。PS_ON# 页面区分待机与启动控制。 |
| [PCI-SIG CEM 3.0 原规范转载件][cem]、[CORSAIR 线材识别指南][cables]、[安全须知][safety]、[风扇朝向指南][fan]、[Phanteks 安装页][ph] | CEM 印刷 124 页图 8-9 和 8-10 分别画同一 2×4 接头的线端与板座端。CORSAIR 给出 6+2 两半导向和合插方法。安全须知英文第 1 页第 8、10 条分别限制模组线和电源固定件。朝向指南讨论向机箱通风口进风。Phanteks 第 2 页 Step 01 把预接线写为操作建议。 |
| [华硕显卡安装 FAQ][gpuinstall]、[DUAL 型号规格][gpu]、[正面][gfront]、[顶边][gtop]、[挡板][gio]、[显卡产品页][gpu0]、[华硕主板照片][boardpic]、[卡扣近照][latchpic] | FAQ I.1–3 为机械安装，II 为供电，Q1 为拆卸，Q6 为挡板和 PCB 的间隙。型号页给出 229 × 120 × 50 mm、2.5 槽、一个 8 针、一 HDMI 三 DP。三张原图分别可见双扇、卡顶供电口和双槽挡板。型号页另有 0dB 条件。主板原图可见上方银槽及右端压柄。 |
| [华硕供电中文版][epscn]、[显卡无画面排查][display]、[华硕最小系统排查][minimal]、[华硕多显示器 FAQ][multi]、[AMD 7700X][amd]、[华硕 3281 固件包][bios] | 中文第 3 页区分必接 8 针与选接额外 4 针。排查页区分主板和独显输出，AMD 列有内置 Radeon。静态读取 3281 固件的设置表，Primary Video Device 的标准默认值为 2，对应 PCIE Video，值 1 为 IGFX Video。未执行该固件，设置默认值不能预测每种故障的首屏。 |
| [同厂 Flex 2 配件图][flex]、[Keystone 9200 图纸][keystone] | 两份图纸是类比件。Flex 2 配件表有 6-32，Keystone 的尺寸属于其自身挡片，两者都不能把标准 North 横装螺丝牙型或挡片尺寸提升为已确认。 |

另核对了 [Molex 壳体原图][molex]、[钢化玻璃搬放注意事项][glasssafe]、[CORSAIR 无法启动排查][nopower]及[华硕本板规格][boardspec]。型号手册 1-2 页为板图，1-3 页为装配说明；二者的证据各自适用。

## 连接器和方向裁定

下表的“线端”一律让待插入的针柱尖端朝眼睛，弹扣放在上方；“座端”是从对面正视开口、扣边仍在上方。两者左右互为镜像。方＝方键，削＝两个角削去的键柱，空电位仍可有完整塑壳。机箱的前后左右以机箱立正为准。

| 部位 | 原图给出的结论与脚本对照 |
| --- | --- |
| ATX 24 针 | Intel 图 4-1 原姿态弹扣在右，左列从上到下 1–12，右列 13–24，20 是右列自上第八格。把图逆时针转到扣朝上，近扣排自左向右 13–24，远扣排 1–12。20 在线端上排左八、右五，在正对的板座扣朝上时为上排左五。按华硕主板元件面、I/O 在左、ATX 扣边在右观察，对应座的右列自上第五格。Intel 图的 24 针格子是针号示意，逐格键形另核华硕板座。线端近扣排为「削方方削」重复三次，另一排为「方削削方」重复三次。削角在每格远离弹扣的一端。模型 `blender/lib/eps_connector.py:33,102–110` 的 `row=0,col=7` 保留塑壳、略去该端子和引线，位置相符。[Intel 图 4-1][i33]、[表 4-1][i34]、[华硕图 1-2][b12] |
| CPU EPS 4+4 与主板座 | EPS 线端两枚扣在上、从左向右，左半近扣排「削方」、远排「方削」，右半两排均取「削削」。这是对 CORSAIR 照片的外形判读，保留 hint。华硕 8 针板座扣朝上，近扣排「削方方削」，另一排「方削削方」。线端削角柱可以进入相应方座孔，不能从板座反推每个线端一定是方柱。设备端从中间二、三列之间分开。`eps_connector.py:23–25,56–79` 与此相符。Intel 2018 版是**表** 4-6 和 4-7，分别给四针、八针 CPU 电气定义。图 4-1 左下另有四针键形，图注明未画八针 CPU 或 PCIe；不能把表号写成八针外形图号。[线端照片][eps]、[主板图][b12]、[Intel 33 页][i33]、[36 页][i36] |
| PCIe 6+2 与显卡座 | PCI-SIG 图 8-9 线端扣朝上，近扣排从左向右 5、6、7、8＝削削方方，远排 1、2、3、4＝方削削削。两针半壳在**右边**，含 8 与 4。图 8-10 座端扣仍朝上，近排 8、7、6、5＝方方削削，远排 4、3、2、1＝削削削方。Intel 表 5-8 的针 4 为 SENSE1，针 6 为 SENSE0，可以解释六针与全八针的区别，不能由此推定这张卡的专属灯态。DUAL 装卡后插座在卡顶，扣向**风扇面**，背板在另一侧。`eps_connector.py:28–30,58–60` 与 `blender/parts/gpu_dual5060ti.py:149–161` 的线端键形、座端镜像及卡扣侧相符。[CEM 图 8-9/10][cem]、[Intel 表 5-8][i59]、[DUAL 顶边][gtop] |
| RM850x 模组端 | 面板文字正读，MOTHERBOARD 长 18 在左、短 10 在右，两扣窗向**上**。右区五个竖向的 CPU / PCIe 共用座扣窗向**右**。左下 SATA / PATA 三个扣窗向**下**。上排原生 12V-2x6 扣窗向上，四个小信号位在两排大触点**下方**。模型 `psu_rm850x.py:119–135` 的七个教学用座方向吻合，其余座的差异见 B03。没有把 CPU 与 PCIe 线的设备端当作可互换。[原厂端面][mod]、[原厂大图][modbig] |
| RM850x 交流端与四孔 | 从机尾外侧看，风扇面朝上时 IEC 在右、翘板在其左，旋钮在翘板下，开关左 O、右 I。整机绕这条视线转半圈且风扇向 North 底板，IEC 到左边，旋钮在上、左 I 右 O。照片上的 I 符号随开关安装而横置，辨识请以实物刻印为准。以对应视图左上为原点，x 向右、y 向下，单位 mm。Intel 的 IEC 在右视图四孔为 (6,6)、(144,6)、(6,70)、(120,80)。IEC 在左时变为 (30,6)、(144,16)、(6,80)、(144,80)。Intel 图提供孔，不提供本款的翘板和旋钮位置。`psu_rm850x.py:37–51,85–89` 的交流部件和风扇可作方向基准，固定孔有 B02 的错位。[Intel 图 13-1][fig13]、[CORSAIR 交流面][ac] |
| 主板与屏幕 | 华硕图 1-2 元件朝眼、后置 I/O 在左，ATX_PWR 在 PCB 右缘，扣凸缘向右。靠左上的 ATX_12V_1 是 8 针，扣凸缘朝板顶，选接的 ATX_12V_2 四针在它左侧。真机可用第二条兼容 EPS 线的匹配半头补接，现有演练仅提供一条 EPS 线，接满主 8 针即可。PCIEX16_1 的压柄在槽的右端，远离 I/O。板模型 `motherboard_am5_atx.py:407–422,812–819` 把本地扣侧 −Y 转到对应的板右或板顶。按 `shots.ts:10` 及默认相机方位投影，板上左上角显示在默认箱内视角右下，板右护孔在画面左。旋转视角后，应依丝印和 PCB 边缘定位。[板图 1-2][b12]、[原厂元件面][boardpic]、[卡扣][latchpic] |

## 应改项目

表中引号及代码是当前文本的连续摘录，缺项引用最接近的已有条件。每行计一种主要严重性。“错误”包含会教错动作或给出相反结果的规则。已写明为模型估算的尺寸没有作为实测错误列入。

| ID | 文件:行 | 当前原文或规则 | 问题 | 证据（短引或图中标注、页、原网址） | 严重性 | 可直接替换的文本或规则 |
| --- | --- | --- | --- | --- | --- | --- |
| B01 | `gpu.ts:66,79,114`，`mistakes.ts:141`，`steps.ts:352–354`，`reference-products.md:256` | “把 2 针半壳也压下去，和 6 针齐平。”；`[put('pcieGpu', 'gpu.pcie8'), doAction('pcie.two.press')]` | 正文教合插，正常解却必经六针已入、两针高出 10 mm，再单推两针。玩家照样补压，可能被导向搭边挡住。 | CORSAIR 6+2 段写两针的小导向需先 “held in place next to the 6-pin portion”。[线材指南][cables]；[华硕 FAQ II][gpuinstall] | 错误 | 正常放置改为“两壳并齐，握住整头，一起压到底并确认扣合”，一次完成八针。六针状态仅由明确错装或旧存档进入。修复提示改为“断电并拔下市电线，按扣、握壳拔出整个插头；让两针沿导向与六针齐平，再整头插回。” |
| B02 | `blender/lib/case_dimensions.py:14,155`，`blender/parts/psu_rm850x.py:37`、`psu_bracket.py:26`、`psu_screws.py:18`，`psu.ts:50`，`reference-products.md:159,189` | `return (PSU_WIDTH/2 - u, v - PSU_HEIGHT/2)`；“沿用 Intel ATX 原图的基准” | IEC 与开关位置已按风扇朝上的实物建模，四个固定孔却相对它们转了 180°。框、螺丝、吸附点跟着同错，所以模型内部仍能装上。 | Intel 图标 “No. 6-32 UNC-2B THREADED HOLE (4X)”，IEC 在右，两个上孔同高。[图 13-1][fig13]；[RM850x 实拍][acreal] | 错误 | 按上节两个视图统一固定孔。风扇朝上、模型 AC 面朝 +Z 时，从 Intel 的 (u,v) 到 Blender XY 用 (u−75,43−v)。同步四孔、框孔、螺丝枢轴和 glTF 拾取偏移；单独复核框上避让口与通风孔，勿将已正确的 IEC、开关、旋钮一起旋转。 |
| B03 | `blender/parts/psu_rm850x.py:136,152–155`，`reference-products.md:191–192` | `four sideband contacts above the power rows`；`y+3.65` | 原生 12V-2x6 的四个信号位与原厂图上下相反。模型也省略了该座和三个 SATA / PATA 座的扣窗，容易被误当成区分线材的实物图。 | 原厂图可读到 “12V-2x6” 与 “SATA / PATA”，放大可见各扣窗。[正视图][mod]、[大图][modbig] | 错误 | 模组面丝印正读，把四个信号位移至大孔下侧，12V-2x6 扣窗画在上侧，三个 SATA 扣窗画在下侧。保留两只 MOTHERBOARD 向上、五个 CPU / PCIe 向右。 |
| B04 | `mistakes.ts:77,146–147`，`post.ts:355–357`，`steps.ts:307` | “这根螺丝柱没有对应的主板孔，会顶到主板背面。”；`severity: 'warning', outcome: 'ok', certainty: 'confirmed'` | 主板还悬在托盘上就断言发生接触。真正落板后，明知 PCB 下有错柱仍可通电、显示 BIOS。设计 §6 又写成必然无法开机。三种说法均混淆危险和实际结果。 | Intel 印刷 46 页写 “Misplaced standoffs can contact the pins”；华硕 FAQ 第二部分步骤 2 要求移除多余柱。[Intel 指南][short]、[华硕 FAQ][postfaq] | 错误 | 把核对前移到拿板前。“逐孔比对，仅在 PCB 安装孔正下方留柱。多出的金属柱可能碰到板背引脚或焊点，请先移走。”悬空时提示可纠正，已落板时提示断电取板。开机前遇已知错柱，暂停演练并指向移柱；别播放已成功点亮、确定短路或某枚故障灯。 |
| B05 | `gpu.ts:37,44,113`，`flags.ts:74,78`，`slots.ts:50`，`reference-products.md:104` | `gpuSlot = 'mb.pcie16_1'`；“M.2_3 与 PCIEX16_2 共享带宽。” | 设计 §6 的下方槽案例不可进入。原文省略占用 M.2_3 会使整条下槽停用，不能把两设备写成同时可用、各分一点带宽。 | 华硕 vi 页给下槽的 x4 上限，vii 页给停用条件；中文第 3 页写“PCIEX16_2 插槽无法使用”。[中文版第 3 页][epscn]，1-2 给出两条槽的位置。[vi][bvi]、[vii][bvii]、[1-2][b12] | 缺漏 | 采用下节的两条条件规则，按实际槽位绑定挡片、压柄、供电、显示与返修。规格表补“下方物理 x16 的 PCIEX16_2 经 B650 最高工作在 x4；装入 M.2_3 后该槽停用。” |
| B06 | `post.ts:34–39,261,266,297`，`src/engine/post.ts:10` | `signal: all(isSet('display.gpu'), gpuReady)`；“7700X 的核显可驱动主板输出。取决于固件探测，可能有画面。” | 显示器接主板时条件恒假，即使完全没装独显也只显示无信号。独显缺辅助供电或没插实又全局强制无画面。文字承认有替代输出，逻辑把它排除。 | AMD 型号规格 “AMD Radeon™ Graphics”；华硕最小系统 §4.1 分开检查两类输出。3281 设置的首选项为 “PCIE Video”。[AMD][amd]、[华硕排查][minimal]、[多显示器 Q5][multi]、[固件][bios] | 错误 | 按显示线所接输出计算信号。无独显、其余自检通过、核显启用时，允许板载 HDMI 显示 BIOS。独显故障时提示“接在这张卡上的显示器可能无信号”；有独显时按所选固件情景判主板输出，若固定展示一种情景，在屏幕结果中写明。 |
| B07 | `gpu.ts:74–76,128`，`post.ts:271–274` | “显卡已经落座时，如果误按压柄打开了卡扣，再点一次即可扣回。” | 点击让卡扣转回，就清掉故障，完全没有复查落座。厂商安装动作是显卡压到底时扣具闭合；误压释放柄之后，卡可能已移动。 | 华硕安装 I.2 图注 “will automatically lock”，Q1.3 演示按柄释放。[华硕 FAQ][gpuinstall]、[本板压柄][latchpic] | 错误 | “误按压柄后先断电。托住卡身检查两端，必要时解除挡板固定、重新对准并垂直插到底，确认槽尾自动扣住，再固定挡板。”已装卡时取消单击闭锁即修复，复查落座动作才更新状态。 |
| B08 | `gpu.ts:39–41,48`，`cables.ts:32–41`，`steps.ts:269,277,286`，`case-access.ts:12` | “先拆下对应的两片 PCI 挡片”；“先把电源推进底仓、主板落平在螺丝柱上”；“先把电源从底仓抽到入仓前位置或桌上” | 托盘外的主板插卡先被机箱挡片拒绝；桌外电源接模组线也可能被已装入机箱的主板玻璃访问条件挡住。电源推进底仓、所有线一律抽回补接是本模拟的访问限制。 | Intel 步骤 5 标题 “Do a Test Run Outside the Case”，正文接 GPU、主板和 CPU 供电；Phanteks 把预接线称为 “Pro Tip”。[Intel 步骤 5][build]、[Phanteks 第 2 页][ph] | 错误 | 挡片只在显卡确实要穿过机箱后壁时检查，玻璃只挡住所在侧的箱内操作。允许可接近的箱外插接。若保留单一教学路线，先显示“本演练在主板入箱后装显卡”或“本演练把电源抽出后操作模组端”；电源在桌上时直接让玩家接线。 |
| B09 | `cables.ts:62–69`，`steps.ts:278–281`，`post.ts:202–208`，`reference-products.md:248` | `tether: { host: 'atx24Psu'`；“反过来，只有 10 针会缺 PS_ON# 信号。” | 10 针的可操作性依赖 18 针已放置，程序能讲只有 10 针，却不能先插 10 针，也不能演练这种故障。电气上要求两头就位，没有先长后短的要求。 | Type 4 中栏标出 “Power On”“+5VSB”“PG”，RMx 安装步骤 2.3 没有规定两个分头之间的顺序。[针图][type4]、[兼容说明][compat]、[安装指南][rmx]、[控制信号][pson] | 错误 | 将两头挂到同一线束实体，任一分头可先插、可独立拔出。启动检查按 18 和 10 状态分别提示缺的分头；明确“拔下市电，认准同一根线，两个分头均插紧”。两者齐全即可完成步骤。 |
| B10 | `mistakes.ts:137–139`，`steps.ts:27,288`，`post.ts:203`，`reference-products.md:242,248,254` | “先拔下主板端，把电源抽回入仓前位置，再插 10 针。” | 正常桌面预接第一头时就触发，主板端可能尚未连接，电源也从未入仓。返修文案有时只叫拔 EPS 和 24 针，有时要求拆三根，可能带着已扣合的 GPU 线抽电源。 | 厂商步骤 2.1 要求断开电源，2.4 检查所有线；North 11 页是可拆框，Phanteks 第 2 页为预接建议。[RMx][rmx]、[North 11][n11]、[Phanteks][ph] | 错误 | 桌面刚插第一头只显示“把同一根线的另一头插进旁边空座”。离开此步或尝试开机才报告漏接。确需抽电源时共用一套按状态生成的指引：“关机，拨 O 并拔市电。先解除会被拉紧的已接线头，按扣握壳拔出。托住电源、松框、抽出补接，然后锁框并接回刚才拔下的线。” |
| B11 | `case.ts:57–67,222–234`，`mistakes.ts:148–149`，`steps.ts:327` | `standoffTight('H')`；“中央定位柱不在，主板没有定位”；“这个孔下面没有螺丝柱。” | 任一柱在 H 拧紧都被当作原中央定位柱；八颗螺丝拧好即可通过，即使 H 空着。通用谓词又把“未拧紧”和“没有柱”合并。普通柱可以支撑，不能冒充定位凸头。 | North 13 页区分八个十字螺丝和中心点。原机开箱描述 “a small spike as a centering device”。[North 13][n13]、[实装第 4 页][northpin] | 错误 | 分别检查空孔、普通柱、定位柱、松动和错位。H 缺件提示“本机中心定位凸头缺失，请在托盘空着时复核默认柱位”；H 装普通柱提示“此处有支撑，缺少原机的定位凸头”。默认配置练习单独检查 H，勿宣称没有凸头就无法对齐或必然不能开机。 |
| B12 | `case.ts:69,233–234`，`steps.ts:313,320`，`reference-products.md:155,236,238` | “第 12–13 页，I/O 挡板、定位柱和八颗主板螺丝”；“顶端是凸头，没有内牙” | North 图可支持八颗螺丝和中心留位，没有标出字母 H 或剖开柱体。Intel 步骤 7 示例却先上中心螺丝。单一开箱可支持有凸头，不能证明所有批次无内牙。另型号手册 1-1 至 1-2 所引页不列挡板配置。 | Intel 原文 “the center screw”；华硕型号手册 ix 页 “Pre-mounted I/O shield”；North 13 页中心无十字螺丝。[Intel][build]、[华硕 ix][bix]、[North 13][n13]、[实物][northpin] | 出处不符 | “本板自带 I/O 挡板，对准机尾开口。按 North 图对准中心定位点，在其余八处装配件盒的 6-32 螺丝。”中心字母引 ATX 孔位图，凸头引实物，模型无内牙保留 hint。Intel 仅挂在 I/O 对齐句；预装挡板引 ix 页，另装挡板的步骤不套用本板。 |
| B13 | `gpu.ts:133`，`reference-products.md:282` | “拆卡时先卸下这两颗螺丝，再托住卡身、按下槽尾卡扣，垂直提起显卡。” | 可独立看到的步骤从拆螺丝开始，省去关机、拔市电、松开卡顶供电和外部显示线。动作检查其实会拦住带线拔卡。 | 华硕 Q1 的第一幅拆卸图先释放供电，第二幅移除固定，第三幅压柄；主板 1-2 要求装拆前拔电。[显卡 FAQ][gpuinstall]、[主板 1-2][b12] | 缺漏 | “拆卡前先关机，电源拨 O、拔市电和卡上的显示线。按下卡顶供电插头的弹扣，握壳拔出。托住卡身，卸下两个固定螺丝，压开槽尾卡扣，沿垂直主板的方向提起显卡。” |
| B14 | `gpu.ts:127`，`reference-products.md:277` | “让挡板下舌对准机尾定位缝，金手指对准插槽。” | 少了可见的对齐基准和发生硬阻力时的停手条件。初学者可能把挡板下舌压在 PCB 表面。参考文档已写出隔键，应用步骤没带入。 | 华硕 Q6 的错误图让挡板撞板，正确图留在 “gap between the chassis and the motherboard”。[华硕 FAQ Q6][gpuinstall] | 缺漏 | “让金手指缺口对准槽内隔键，挡板下舌进入机尾与主板之间的缝隙。若折耳翘起、挡板顶住 PCB 或两端无法对齐，先提起重对，再垂直均匀压到底。” |
| B15 | `steps.ts:263–264,270,278,287`，`src/content/sources.ts:150` | “取 RM850x 随附的 CPU EPS 线”；“取「电源随附螺丝 ×4（#6-32）」” | 两句挑对了物料，但没有提示升级旧电源时最危险的误用：插壳能配合，并不能证明其电源端针序兼容；同牙的过长螺丝也可能伤及电源内部。 | CORSAIR 安全须知英文第 1 页第 8、10 条，其中第 10 条指定 “screws included with the power supply”。[安全须知][safety]、[RMx Type 4 兼容说明][compat] | 缺漏 | 在第一次拿模组线时加“更换电源时先换下旧模组线。使用本机随附线，另购线须有厂家对本型号的兼容确认。遇阻先核对标签和扣位。”在电源螺丝步加“用随电源附的这四颗，勿用较长的同牙螺丝代替。” |
| B16 | `steps.ts:243,360`，`reference-products.md:234` | “重新抓住玻璃，拖到桌面的侧板落点平放。” | 将鼠标重新拾取写成换手动作，未说明玻璃出槽后一直承托，也未区分适宜放置面或手拧力度。 | North 11 页 ①–③ 标示脱离过程。CORSAIR 钢化玻璃指南提醒 “Avoid granite, tile, and ceramic surfaces.” [North 11][n11]、[玻璃处理说明][glasssafe] | 缺漏 | “滑向机尾后托住侧板上、下缘。上沿向外倾，下耳离槽后双手移到清洁、平稳、铺软垫的桌面。避免边角碰到瓷砖或石材。装回时对齐再合，用手拧到固定即可。” |
| B17 | `post.ts:231–234` | `stage: 'CPU', severity: 'fatal', outcome: 'no-post', certainty: 'confirmed'`；“主机可能无法正常启动。” | 华硕确认装配要求，中文症状保留可能性；规则却把停在 CPU 自检阶段当成已证实的故障结果。 | 华硕中文第 3 页“可能无法顺利启动”，英文 1-3 第 5 项允许主 8 针单接或 8+4。[中文版][epscn]、[英文 1-3][b13] | 过度断言 | “本板必须接 ATX_12V_1 的完整 8 针，旁边 4 针可选。此处演练暂停，断电接回 4+4 后再试。”装配要求可 confirmed，模拟停机阶段单列 hint，不指定某灯必亮。 |
| B18 | `gpu.ts:17,132–134`，`steps.ts:299–303`，`post.ts:271` | `const gpuPowerReady = all(psuInserted, cardSeated)`；“用原来的两颗螺丝锁住显卡挡板” | 自检会提示槽扣松开，却不会提示已落座的卡没有固定，或入仓的电源框仍松。能电气点亮，容易误以为可搬动已经装好的整机。 | 华硕 I.3 的操作为 “Secure the graphics card”；North 11、15 页分别画后框防脱件和显卡两个固定点。[华硕 I.3][gpuinstall]、[North 11][n11]、[North 15][n15] | 缺漏 | 在箱内完成检查中，显卡已落座而对应折耳未固定、电源已入仓而框未锁时分别提示“断电后托住部件，拧好对应固定件再搬动机箱”。不把任一项当成电气故障，不因缺螺丝单独判无显示。 |
| B19 | `cables.ts:15,18–19`，`src/content/sources.ts:131–139`，`reference-products.md:218,256,336` | “安装 I.4，接好显卡需要的辅助供电线”；“华硕安装 I.4、拆卸 II”；“DUAL-RTX5060TI-O16G 顶边单个 8 针供电座” | I 节只有三步，II 是装辅助供电，拆卡在 Q1。规格表只说明数量，卡顶和扣向需看顶边图。应用给五个共用座的注记指向仓库“调研4 §4”；参照文档用内部调研支撑线长、用主板后视图支撑显卡输出。 | FAQ 标题 “II. Connection Method”；DUAL 规格列 1×8，原图可定位卡顶及输出面，原厂电源表给线长。[FAQ][gpuinstall]、[显卡规格][gpu]、[顶边][gtop]、[挡板][gio]、[线表][sku]、[PSU 端面][mod] | 出处不符 | 注册显卡顶边和挡板原图。注记换成“华硕 FAQ I.1–3 机械安装、II 辅助供电、Q1 拆卸”。型号规格只挂数量，顶边／扣向挂顶图，五座共用挂 CORSAIR 端面，650 ±10 mm 挂国行线表，显卡 HDMI／DP 挂本卡规格和挡板图。 |
| B20 | `steps.ts:338,346`，`reference-products.md:204,244` | “North 背部走线，第 25 页”；“第 13、25 页，托盘开口与背线空间” | 印刷 25 页的图目的是硬盘托架安装和调整，既没有 EPS／24 针走线顺序，也不能证实中部开口是必经之处。 | North 13 页可见托盘与开口，25–26 页是托架和电源间距，26 页有 “255 mm”。[托盘][n13]、[托架][n25]、[限长][n26] | 出处不符 | “North 第 13 页可见托盘开口。本演练建议从背面走线，经相应护孔接回板端；路线与折弯点均为估算。”25–26 页只用于硬盘架和空间。 |
| B21 | `steps.ts:316`，`src/content/sources.ts:162`，`reference-products.md:236` | “27:18 起，斜放手法” | 链接是这一大章的开头。原视频分镜中，27:15 仍在讲风冷高度，27:20 转到机箱，尚看不到斜放主板。 | 硬件茶谈原视频分镜约 28:25 有一体挡板示意，30:50–30:55 才可见主板进入机箱。章节标示“固定主板”。[原视频][tea]、[原始分镜][teaframes] | 出处不符 | 来源写“27:18 进入主板固定章节，约 30:50 看装板示范”，动作句链接到 30:50。原视频角度仅作 hint，模型 8° 是演示值。 |
| B22 | `reference-products.md:150–151` | “脚向机底突出 19，由两项高度之差得出。”；“闭合玻璃内面高 212，由箱宽减玻璃厚度得到。” | 规格书同时扣除脚、突出物及螺丝。外廓差确为 19，但不能据此确认每个脚的独立尺寸。箱宽减 3 mm 也没有计入玻璃安装退距和公差。 | 规格书 6 页尺寸项 “w/o feet/protrusions/screws”，5–6 页给板材和外形，手册 32 页给 TG 散热器限高。[规格书][sheet]、[限高图][n32] | 过度断言 | “两项标称外廓高度相差 19 mm；模型把这 19 mm 计入脚高。模型假定玻璃外面与外廓齐平，内面距对侧外廓约 212 mm。两者均为估算。TG 的标称散热器限高为 170 mm。” |
| B23 | `reference-products.md:161` | “托架预抬 12、前移 6、倾角 8°” | 本段对应 `case.board` 的活动对象是拿起的主板。相邻内容还有硬盘托架和电源转接框，读者会移动错件。 | North 印刷 13 页为 “Install the Motherboard Assembly”；11 页另画后框。[13 页][n13]、[11 页][n11] | 措辞 | “主板入箱动画先将主板抬高 12 mm、向机头偏移 6 mm，并倾斜 8°，再对准 I/O 窗口放平。三项都是演示值。” |
| B24 | `reference-products.md:338` | `https://www.corsair.com/uk/en/explorer/diy-builder/power-supply-units/rmx-series/` | 链接实际为 “Page not found”。实物功能可以核实，读者点到的是失效地址。 | 正确 RMx 手册目录有 “FAN SPEED KNOB”，文内解释零转速。[正确手册][rmx]、[当前链接][rmxdead] | 出处不符 | 保留“RM850x 在零转速模式下可以停扇”。链接换成应用来源 `corsair.rmx` 的 `…/power-supply-units/corsair-rmx-series/`。 |
| B25 | `steps.ts:361–363`，`case-access.ts:12` | “盖着侧板也能接线开机。” | “接线”容易被理解成接 EPS、24 针或卡顶线，但这些箱内步骤在同一应用会要求打开玻璃。 | RMx 步骤 2.3、2.4 是内部 DC 接线，步骤 2.5 接外部 AC；North 11 页画拆侧板。[RMx][rmx]、[North 11][n11] | 措辞 | “接好并检查箱内线束后，可先试机再装回侧板，也可先装侧板，再从机外接显示线和市电开机。” |
| B26 | `blender/lib/eps_connector.py:102–116`，`reference-products.md:212`，`post.ts:207` | `if columns == 12 and (row, col) == (0, 7):`；“电源端的键形、端子深度、弹扣尺寸及出线收束形状依照片和同系零件估算。” | 模型只跳过设备端 20 号，18 针分头的 18 格全画有出线。CORSAIR 自己的 Type 4 图明确有一格未使用。不应让这个模型充当 18 个位置全有电线的示意。 | 针图中栏 18-pin motherboard 有一白格，图例为 “Not used”。本代兼容说明确认 Type 4。[官方针图][type4]、[本代兼容说明][compat] | 过度断言 | “Type 4 的 18 针壳含未用位置；本图只说明接口配对。”按针图扣边和视面定位后移除该位示意引线；是否实装空压接端子没有产品剖面证据，保留未核。在 24 针线端仍保留第 20 位塑壳并省略该处电气连接。 |
| B27 | `case.ts:52`，`steps.ts:308` | “5 mm 套筒（自备，机箱不附）” | 5 mm 合适，North 图画的是扳手并列两种尺寸。写成指定自备套筒，漏了可用的工具和英制标注。 | North 印刷 13 页工具图标注 5 mm 与 3/16 英寸，第 9 页另列备用螺丝柱。[工具图][n13]、[配件][n9] | 措辞 | “用合适的 5 mm 或 3/16 英寸六角扳手或套筒，正对柱顶，逆时针松、顺时针紧。工具需自备。” |
| B28 | `post.ts:264`，`src/content/sources.ts:46` | “表列 16 针机型，本卡的灯态没有出处” | 限定语正确，但 16 针显卡的侦测灯 FAQ 仍列为本 8 针卡条件的证据，且该条件根本没用到这种灯。 | 华硕侦测灯 FAQ 列 16 针供电机型；本型号规格列 “1 x 8-pin”。[侦测灯适用表][led]、[DUAL 规格][gpu]、[显卡无输出排查][display] | 出处不符 | 从本规则的用户来源中删掉 16 针 FAQ。保留 DUAL 规格、FAQ II 接满供电及无显示排查，症状保留“独显可能无输出”。 |
| B29 | `case-access.ts:3`，`psu.ts:9`，`steps.ts:238,249` | “第 11 页，玻璃侧板 ①–③”；“两枚螺丝松到底后仍留在框上。” | 11 页给拆装方向，防脱属性在规格书另有直接文字。当前应用来源对侧板、后框均只指示意图，而 PCI 挡板螺丝实际上可完全取下。 | 规格书 6 页 “Captive thumbscrews” 栏同时列 “Side Panels” 与 “PSU Bracket”；North 15 页是另一组锁卡固定件。[规格 6 页][s6]、[North 11][n11]、[15 页][n15] | 出处不符 | 在 panelRefs 与 psuRefs 保留 11 页动作图，补“North 规格书 6 页，侧板和 PSU 框的手拧螺丝防脱”。显卡步骤继续要求保存取下的两颗挡板螺丝。 |
| B30 | `reference-products.md:31,33` | “按开机键前，主板 24 针、电源端 18 针与 10 针、PWRBTN# 与 GND 都要接好”；“首屏取决于固件选择的主显示设备。” | 两条硬件结论当前只链接仓库内调研。装机读者无法从该段直接分辨 Type 4 针图、电源接口信号及固件默认显示选择的证据。 | Type 4 中栏标 “Power On” 和 “+5VSB”；3281 设置项 “Primary Video Device”。[针图][type4]、[Intel 控制信号][pson]、[主板说明][board]、[3281 固件][bios] | 出处不符 | 在 31 行的电源分头后引 Type 4 兼容说明、针图与 Intel PS_ON#，开机键另引本板 PANEL 针图。在 33 行主显示设备句后引 3281 固件和华硕多显示器 FAQ，研究笔记可保留作补充。 |
| B31 | `gpu.ts:118–119`，`reference-products.md:263–264,276` | “找到机尾对应的两片挡片。”；“散热器厚 2.5 槽，相邻空间也要给散热罩留空。” | 参考文档区分了两片金属挡板和 2.5 槽厚散热器，应用只在来源注记中提到厚度。下方槽案例尤其需要真实的空间检查，不能因两个螺孔对准就判断一定装得下。 | DUAL 型号页 “2.5 Slot”；输出面图可见双槽金属挡板。[规格][gpu]、[挡板照片][gio]、[North 15][n15] | 缺漏 | 在拆挡片前补“本卡的金属挡板占两个槽口，散热器厚 2.5 槽。先比对实际槽位，确认相邻区域、线束和电源罩留有空间，再拆对应的两片挡片。” |
| B32 | `cables.ts:21,80`，`gpu.ts:46`，`src/engine/apply.ts:112–120` | “键位不对：CPU 供电用 EPS 4+4，显卡用 PCIe 6+2”；`rotationReason: keyingReason` | 对拿错线的提示正确，同一个理由也用于正确插头的非法转角。若走到这个分支，只说更换线种，不能指导把扣转向正确一侧。当前自动对齐通常掩盖此差异。 | CORSAIR 线材指南 EPS 段要求核对 “latch”；PCIe 与 EPS 的近扣排键形见上节。[线材指南][cables]、[华硕板图][b12]、[PCI-SIG 图][cem] | 措辞 | 将拿错线和转角不合分配不同原因。前者保留现有线种提示；后者用“这是正确的线。转到弹扣对准插座凸缘，再核对方孔和削角孔。若对不上，先停手。” |
| B33 | `mistakes.ts:143–145`，`steps.ts:293–296` | “这台机箱底部有进风口，电源风扇应朝下。”；`rotation: 0` | 对标准摆放的 North，这是有来源的安装建议。“错装”在电源刚移到仓口就触发，并且只有一种转角能过步骤；文案没有交代判断依据还包括底部进风不被堵住。 | CORSAIR 的底部通风口指南以进风条件为前提；North 36 页画出可抽取的底部滤网。[朝向指南][fan]、[North 36][n36] | 措辞 | “这台 North 的底部有滤网进风口。让底部留出进风空间，按本演练把风扇面对机箱底板后推入。”厂商推荐方向可 confirmed；装反反馈在完成插入或用户准备锁框时触发，只提示检查进风，不据此判不能通电。 |

## 下方 PCIe 长槽可以怎样教

华硕型号手册的扩展槽表、存储脚注和布局图给出了两种情况的判据。vi 页把下方长槽列在 **AMD B650 Chipset** 项下，注明 “supports x4 mode”。vii 页存储规格脚注明确写 “PCIEX16_2 will be suspended once M.2_3 is populated.”。1-2 图标出 PCIEX16_1 和 PCIEX16_2 的物理位置，1-3 的 §3 写有 “two PCIe x16 graphics cards”。上方靠近 CPU 的银色长槽适合作为本演练首选。[规格 vi][bvi]、[存储脚注 vii][bvii]、[布局 1-2][b12]、[扩展槽 1-3][b13]

| 条件 | 可以直接显示的句子 | 精确规则 |
| --- | --- | --- |
| 卡已装在 PCIEX16_2，M.2_3 空 | “显卡装在下方的 PCIEX16_2。这条槽由 B650 芯片组提供，物理长度为 x16，最高按 x4 工作。建议将独显安装在靠近 CPU 的 PCIEX16_1。” | 允许在净空足够、已拆对应挡片时插入和固定。金手指落座、辅助供电和其他启动条件满足时可正常模拟点亮。消息为提示，不触发 fatal。可确认通道上限，不给固定帧率损失或实际协商速率。 |
| 卡在 PCIEX16_2，M.2_3 已装设备 | “M.2_3 已占用，这块主板会停用 PCIEX16_2。插在这里的显卡不能经这条槽被识别或提供独显画面。断电后将显卡移到 PCIEX16_1。” | 允许机械插入；禁用该槽链路，显示线接这张卡时无独显信号。另有可用核显输出的情况按 B06 处理，不能推出整机不通电。 |
| 当前仅实现 M.2_1 | “本次练习的 SSD 装在 M.2_1，不会因此停用 PCIEX16_2。” | 实现第一行即可覆盖现有硬件状态。第二行应由将来真实的 M.2_3 占用条件触发。两个插槽各自记录落座、压柄及对应挡板，卸卡、松螺丝、移显示线和修复步骤均跟随实际槽位。 |

`blender/parts/motherboard_am5_atx.py:513,819` 已在板上画了黑色下槽，只有银色上槽有可用插槽锚点。`flags.ts:74,78` 和 `gpu.ts:15–21` 将卡、上槽压柄和第 2、3 片挡板绑在一起。两个模型槽中心距约 62 mm，约三格扩展位；模型下槽的候选挡片因而为第 5、6 片。这是建模推算，须在开放该落点前检查本卡的 50 mm 外壳、两个折耳、下舌和电源罩，不能将第 5、6 片宣传成 Fractal 手册标号。[板图][b12]、[机箱安装图][n15]、[显卡尺寸][gpu]

## 无法进一步核实的事项

- 未取得 North 量产中央定位柱的工程图、剖面或两个独立样本。能确认八个固定点的安装图，单一实物报道支持中心尖头；H 的精确凸头尺寸、内牙有无及跨批次通用性保留 hint。[North 13][n13]、[实物报道][northpin]
- 标准 North 横装 PCI 螺丝的厂家牙规、旋紧扭矩、实物须转几圈、挡片料厚，未在 North 手册中找到。Flex 2 的 6-32 和 Keystone 9200 的外形只支持类比。两枚侧板螺丝和电源框螺丝的 0.8 mm 螺距同属动画值。“顺时针紧、逆时针松”均从工具面对螺丝头观察。[North 9][n9]、[North 15][n15]、[Flex 2][flex]、[Keystone][keystone]
- 原厂没有公开本套线材所有孔的端子剖面、导轨尺寸、分叉长度或每个量产批次的照片。Molex 原站可读，但本机直连下载失败，改用 RS 托管的同号 SD-5557-003 Rev K1，已下载并渲染两页。第 1 页给 4.20 mm 针距、9.6 mm 厚和不同位数壳宽，第 2 页是回路编号。它只证明该系列的尺寸，不能把参照零件的标注换成本机原装线的公差。[Molex 原图][molex]、[同图完整副本][molexrs]
- Intel 2018 PDF 美国站直连受限，改从 Intel 台湾站取得同文件号 336521-002 并渲染所引页。PCI-SIG 会员下载未取得独立副本，CEM 核对的是标有 PCI-SIG 的 3.0 原规范、在 NVIDIA 开发者论坛托管的 PDF；电气定义另查 Intel 2.11。18/10 针图列出的旧款 RMx 型号表本身不能涵盖 2024 款，另用 CORSAIR 的本代 Type 4 兼容声明补齐。[Intel 原版][intel18]、[CEM 原文转载][cem]、[Intel 2.11][intel211]、[本代兼容性][compat]
- 英制螺纹原链接 InStock 在本机返回访问校验，改用美国空军技术手册 TO 34-1-10 的 UNC 表核 #6 的 0.138 英寸与每英寸 32 牙，对应约 3.505 mm 和 0.79375 mm。Igor’sLAB 的直接下载也受限，改用网页阅读器打开同一原文第 4 页。Flex 2 的中国站首次返回不完整 PDF，另取厂商完整两页版本。失效的 RMx 零转速链接见 B24。[螺纹表原入口][uncold]、[替代表 PDF 第 136 页][threads]、[开箱原文][northpin]、[Flex 2 官方 PDF][flex]
- 未用实物测试该卡只接六针、金手指半插、误压槽扣后的弹起量、或 3281 在这些组合下的首屏和灯态。也未测某款游戏的性能差。手册可以确认插满、锁好和槽位共享，不足以给出这些故障的唯一结果。玻璃裸片尺寸仅一位持有者测量，机壳的图上定标值、线束走法和卡尾视线同样保留 hint。[显卡安装][gpuinstall]、[主板规格][board]、[玻璃尺量][glassmeasure]

## 核查数量与口径

共核查 **132 项**可独立回查的主张或规则，合并相同硬件事实在步骤、错误提示和参考文档中的重复。同一视图的一组针位或孔位按一项计，程序额外施加的条件另计。下表按首次归属计数。出处、强度和可达条件是每项的核对维度，不再另外加数。

| 范围 | 项数 |
| --- | ---: |
| 机箱、侧板和托盘 | 18 |
| 支撑柱和主板安装 | 23 |
| 电源本体与后框 | 21 |
| 三条模组线与插头 | 36 |
| 显卡、槽位和自检 | 34 |

发现 33 项需改，错误 10、过度断言 3、出处不符 8、缺漏 7、措辞 5。每个编号只计一次。同一处动作错误涉及正文、规则和模型时，相关改动合并在同一行。

[north]: https://assets.fractal-design.com/files/uxzbxy2o/production/6f9ccb3a36843c7b3e696a62dfa5e7370db78da7.pdf
[sheet]: https://assets.fractal-design.com/files/uxzbxy2o/production/23a01a08f4b1cecd7b3efda20f85d8dcee09d891.pdf
[atxform]: https://staffdroid.ru/wp-content/uploads/2025/05/atx2_2.pdf
[matx]: https://xdevs.com/doc/_PC_HW/Form_factors/matxspe1.2.pdf
[board]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf
[postfaq]: https://servers.asus.com.cn/support/faq/detail/1056516
[build]: https://www.intel.com/content/www/us/en/gaming/resources/how-to-build-a-gaming-pc.html
[northpin]: https://www.igorslab.de/en/fractal-design-north-in-test-edler-midi-tower-with-wood-applications-let-whisky-lounge-feeling-arise/4/
[glassmeasure]: https://www.reddit.com/r/FractalDesign/comments/1pa391x/north_case_glass_panel_dimensions/
[tea]: https://www.bilibili.com/video/BV1BG4y137mG/?t=1638
[sku]: https://www.corsair.com/cn/zh/p/psu/cp-9020270-cn/rmx-series-rm850x-fully-modular-power-supply-cn-cp-9020270-cn
[rmx]: https://www.corsair.com/uk/en/explorer/diy-builder/power-supply-units/corsair-rmx-series/
[compat]: https://www.corsair.com/uk/en/explorer/diy-builder/power-supply-units/rmx-atx-31-psus-cable-compatibility/
[type4]: https://help.corsair.com/hc/article_attachments/27919596764045
[mod]: https://d1q3zw97enxzq2.cloudfront.net/images/RM850x_RENDERS_10.width-540.format-webp.webp
[ac]: https://d1q3zw97enxzq2.cloudfront.net/images/RMx_Fan_Speed_Knob.width-2160.png
[acreal]: https://static.tweaktown.com/content/1/1/11120_10_corsair-rm850x-2024-atx-3-1-cybenetics-gold-psu-review.jpg
[eps]: https://assets.corsair.com/image/upload/products/Accessories-Parts/diy/psu/gallery/CP-8920354_01.png
[intel211]: https://cdrdv2-public.intel.com/613768/613768_2.11.pdf
[fig13]: https://edc.intel.com/content/www/us/en/design/ipla/software-development-platforms/client/platforms/alder-lake-desktop/atx-version-3-0-multi-rail-desktop-platform-power-supply-design-guide/2.1a/atx12v-specific-guidelines-3-1/
[pson]: https://edc.intel.com/content/www/us/en/design/ipla/software-development-platforms/client/platforms/alder-lake-desktop/atx-version-3-0-multi-rail-desktop-platform-power-supply-design-guide/2.1/ps-on-required/
[cables]: https://www.corsair.com/us/en/explorer/diy-builder/power-supply-units/which-psu-cables-go-where/
[fan]: https://www.corsair.com/us/en/explorer/diy-builder/power-supply-units/psu-fan-up-or-down-how-to-mount-your-psu/
[gpuinstall]: https://www.asus.com/us/support/faq/1047391/
[gpu]: https://www.asus.com.cn/motherboards-components/graphics-cards/dual/dual-rtx5060ti-o16g/techspec/
[gfront]: https://dlcdnwebimgs.asus.com/gain/a3a8e427-4556-4ca9-807b-69b6e5ff21ec/w1000
[gtop]: https://dlcdnwebimgs.asus.com/gain/463f9cfb-e6cf-4d4f-845e-ed888769ad92/w1000
[gio]: https://dlcdnwebimgs.asus.com/gain/fc9ba9fe-8a3a-402b-b7ed-a008a2dc72bc/w1000
[gpu0]: https://www.asus.com/motherboards-components/graphics-cards/dual/dual-rtx5060ti-o16g/
[boardpic]: https://dlcdnwebimgs.asus.com/files/media/7f358aac-d2d6-4dd0-8fba-dea85469a22e/V1/img/spec-performance.png
[latchpic]: https://dlcdnwebimgs.asus.com/gain/d52e1dd0-6b0b-4c62-a625-01c5e41a8b07/w1000
[display]: https://www.asus.com/support/faq/1016113/
[minimal]: https://www.asus.com/support/faq/1042632/
[multi]: https://www.asus.com/support/faq/1045574/
[amd]: https://www.amd.com/en/products/processors/desktops/ryzen/7000-series/amd-ryzen-7-7700x.html
[rmxdead]: https://www.corsair.com/uk/en/explorer/diy-builder/power-supply-units/rmx-series/
[led]: https://www.asus.com.cn/support/faq/1049767/
[uncold]: https://www.instockfasteners.com/resources/screw-thread-tables
[molex]: https://www.molex.com/content/dam/molex/molex-dot-com/products/automated/en-us/salesdrawingpdf/555/5557/039012040_sd.pdf
[boardspec]: https://www.asus.com/motherboards-components/motherboards/tuf-gaming/tuf-gaming-b650-plus-wifi/techspec/
[nopower]: https://www.corsair.com/us/en/explorer/diy-builder/blogs/pc-wont-turn-on-what-you-need-to-try/
[boardscrew]: https://dlcdnets.asus.com/pub/ASUS/server/WS660_SFF/Manual/SChinese_MB_installation_guide_V8.pdf#page=41
[pcb]: https://dlcdnets.asus.com/pub/ASUS/mb/13MANUAL/C_MB_Installation_Guide_EM_WEB.pdf#page=52
[short]: https://cdrdv2-public.intel.com/840470/d36222004_s5000xvn_user_guide.pdf#page=64
[cem]: https://cdck-file-uploads-global.s3.dualstack.us-west-2.amazonaws.com/nvidia/original/3X/2/0/20a75bdbb6bc42db8b2cb0b7c77f3e492a274508.pdf#page=124
[keystone]: https://www.keystone-europe.com/wp-content/uploads/2025/08/multi-purpose-hardware.pdf#page=6
[safety]: https://www3.corsair.com/software/ZENDESK/assets/Corsair/Safety_Leaflets/49_001611_AP_WW_PSU_Safety_and_Compliance_Information_Leaflet_Web.pdf#page=3
[ph]: https://www.phanteks.com/manuals/AMP_GH_Installation_Guide_v1.1.pdf#page=2
[epscn]: https://dlcdnets.asus.com.cn/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/C20730_TUF_GAMING_B650-PLUS_WIFI_UM_v2_12P_WEB.pdf#page=3
[s6]: https://assets.fractal-design.com/files/uxzbxy2o/production/23a01a08f4b1cecd7b3efda20f85d8dcee09d891.pdf#page=6
[n9]: https://assets.fractal-design.com/files/uxzbxy2o/production/6f9ccb3a36843c7b3e696a62dfa5e7370db78da7.pdf#page=10
[n11]: https://assets.fractal-design.com/files/uxzbxy2o/production/6f9ccb3a36843c7b3e696a62dfa5e7370db78da7.pdf#page=12
[n13]: https://assets.fractal-design.com/files/uxzbxy2o/production/6f9ccb3a36843c7b3e696a62dfa5e7370db78da7.pdf#page=14
[n15]: https://assets.fractal-design.com/files/uxzbxy2o/production/6f9ccb3a36843c7b3e696a62dfa5e7370db78da7.pdf#page=16
[n25]: https://assets.fractal-design.com/files/uxzbxy2o/production/6f9ccb3a36843c7b3e696a62dfa5e7370db78da7.pdf#page=26
[n26]: https://assets.fractal-design.com/files/uxzbxy2o/production/6f9ccb3a36843c7b3e696a62dfa5e7370db78da7.pdf#page=27
[n32]: https://assets.fractal-design.com/files/uxzbxy2o/production/6f9ccb3a36843c7b3e696a62dfa5e7370db78da7.pdf#page=33
[n36]: https://assets.fractal-design.com/files/uxzbxy2o/production/6f9ccb3a36843c7b3e696a62dfa5e7370db78da7.pdf#page=37
[bvi]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=6
[bvii]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=7
[bix]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=9
[b12]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=12
[b13]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=13
[intel18]: https://www.intel.com.tw/content/dam/www/public/us/en/documents/design-guides/resellers-power-supply-design-guide-changes.pdf?download=1
[i33]: https://www.intel.com.tw/content/dam/www/public/us/en/documents/design-guides/resellers-power-supply-design-guide-changes.pdf?download=1#page=33
[i34]: https://www.intel.com.tw/content/dam/www/public/us/en/documents/design-guides/resellers-power-supply-design-guide-changes.pdf?download=1#page=34
[i36]: https://www.intel.com.tw/content/dam/www/public/us/en/documents/design-guides/resellers-power-supply-design-guide-changes.pdf?download=1#page=36
[i59]: https://cdrdv2-public.intel.com/613768/613768_2.11.pdf#page=59
[flex]: https://assets.fractal-design.com/files/uxzbxy2o/production/31295b53063920fa63e0d35c9de98ad219130b69.pdf#page=1
[glasssafe]: https://www.corsair.com/us/en/explorer/diy-builder/cases/why-did-my-tempered-glass-side-panel-break/
[modbig]: https://assets.corsair.com/image/upload/products/Power-Supply-Units/base-rmx-2024-config/gallery/black/850/RM850x_2024_04.png
[bios]: https://dlcdnets.asus.com/pub/ASUS/mb/BIOS/TUF-GAMING-B650-PLUS-WIFI-ASUS-3281.zip
[teaframes]: https://bimp.hdslb.com/videoshotpvhdboss/918273402_34c85b-0004.jpg
[molexrs]: https://docs.rs-online.com/c270/A700000013016673.pdf?download=1
[threads]: https://www.robins.af.mil/Portals/59/30%20Sept_TO_34-1-10.pdf#page=136
