# AM5 装机内容独立复核 C

2026-12-01，feat/plan1b-gestures 工作区快照。参照机为 TUF GAMING B650-PLUS WIFI、固件 3281、Ryzen 7 7700X、North 原版、RM850x（2024）及 DUAL-RTX5060TI-O16G。按元件面手册图、实物照片、接口电气定义和固件分别核对。仓库的研究笔记只用于定位待核说法。没有改应用、生成模型、运行构建或测试，也没有用真机制造故障。

**优先修正两只 USB 插座和七只风扇针座的防呆，再修首次通电与显示路径。** 当前模型的插头与模型自己的插座可以相配，照搬到真板会遇到不同方向的键。裸 CPU、已知错误的螺丝柱和未固定风扇应在合电前给出处理决定。独显无输出、主板无显示和整机 POST 失败需要分别判断。

问题表共 **34 项**，错误 13 项、过度断言 7 项、出处不符 3 项、缺漏 8 项、措辞 3 项。

## 计数与复核范围

按可以单独复判的对象核查 **87 项**：37 条 POST 规则、14 个步骤（五根前面板线、五步机箱风扇、四步外部开机）、11 个实体接口（PANEL、AAFP、两只前置 USB、七只风扇座）、4 条直接的装配提醒、9 项显示内容（六个 EZ Mode 区块、黑屏、无信号、F1 页）、12 组并发或边界状态。每条规则的条件、后果、确定度、引文和可见提示合算一项，针位、颜色、顺序、引用页及重复文案不再逐字累加。另外逐条检查了 sources.ts 的 **86 个 ID、70 个去片段后的请求地址**，逐行对照了设计 §6 的 **16 行**。问题数按下表编号计，链接表和覆盖表中重复出现的问题不再计数。

12 组状态为 AC 与 POWER SW 同缺、24 针与 POWER SW 同缺、EPS 与 CPU 同缺、CPU 与内存同缺、扣具未锁且未装塔、无塔且无内存、一根到位一根未到底、无内存且 CPU_FAN 空、独显有故障且 HDMI 接主板、无独显且 HDMI 接主板、下前扇单独得电、其余正常但主板下有多余铜柱。诊断排序通过手读条件、阶段比较、监视器和灯效的消费端追踪。

## 实际打开的一手依据

以下使用印刷页码，另标 PDF 序号处从封面算起。PDF 下载到新建临时目录，在本地渲染、放大针位和配合面原图。文中链接可直接打开相应的页面；完整来源索引在文末。

| 原件 | 页或部位 | 实际看到或读到的内容 |
|---|---|---|
| [ASUS E21902 V3，2023-04][asus.fanHeaders]、[原厂元件面大图][pcb] | 1-2、1-3、1-4、1-6、1-7、1-8，对应 PDF 12、13、14、16、17、18 | 板角、丝印、定位舌片、长边开口、Key-A 单倒角、PANEL 与 AAFP 缺针和音频信号。1-3 给出风扇每座 1 A / 12 W；CPU_FAN、CPU_OPT 同属 A 控制组，AIO_PUMP 默认全速。后置图 1 为 DP、8 为 HDMI。 |
| [ASUS E21902，内存][asus.ramSlots]、[M.2][asus.m2]、[存储规格][asus.m2Spec] | vi–vii、1-10 至 1-15 | 插槽方向、载板压杆、单边内存卡扣、通道和推荐组合、M.2 卡扣和散热片。芯片组下方长槽可工作在 PCIe 4.0 ×4；M.2_3 使用时下方槽禁用。 |
| [ASUS C20730 V2][asus.qledOrder]、[本板规格][asus.boardSpec]、[Q-LED 排错][asus.ledFAQ] | PDF 3、6 项19；规格 Special Features；FAQ A–D | 检查顺序为 CPU → DRAM → VGA → BOOT。对应红、黄、白、黄绿。持续亮灯指向排查对象；瞬时经过不能确诊。中文手册第 3 页写 EPS 缺接可能无法启动。 |
| [North 手册 V1.2][fractal.north]、[North 规格书][fractal.northSpec]、[Aspect 14 线端照片][chainPic]、[Aspect 12 背面照片][rearPic] | 印刷 14、15、19、27、37，对应 PDF 15、16、20、28、38；规格书 5–7 | 顶部开关、灯线、音频与两种 USB 分线；两个前扇的串接和四孔上板头；后位从机外上四颗螺丝；出厂两把 140 mm 前扇，140 mm 图标 0.24 A。零售 120 mm 照片能辨认支撑筋和出线。 |
| [Intel USB3 内部接口规范，官方中文域 PDF][usbIntelCN]、[USB-IF Rev.1.1][usbif.keyA] | Intel 图 3-1、3-2，页 17–19；USB-IF 图 2-5，PDF 10 | 宽头机械轮廓、两排位置、塞孔与外侧键；Key-A 插合面非对称。规范给出配合面，装在哪一角落还须看 ASUS 板图。 |
| [RMx 手册][corsair.rmx]、[交流面照片][rockerPic]、[Type 4 实际针图][corsair.type4Pinout]、[Intel 信号表][atxIntelCN] | RMx 风速旋钮及 Zero RPM 段；针图中栏；Intel 表 4-1 PDF 34 | 风扇朝上的产品图，C14 在翘板右、旋钮在下。按本例翻装后从机尾看 I 在左、O 在右、C14 在左、旋钮在上。10 针分头带 +5VSB / PG；18 针分头带 PS_ON#。PS_ON# 控主输出。 |
| [ASUS E27635 V9][asus.firstBoot]、[AMD AM5 原版折页][amd.am5]、[AMD 散热警示][amd.handling]、[利民折页][thermalright.ba120se] | 首次开机 §1.16 PDF 86；AMD PDF 1 警告 3、PDF 2 步骤 3–5；利民单页 AMD 栏 | 外部开关初始置关，先接主机端，再接市电、开启显示器和系统；Del 进入设置。AMD 要求散热系统装好再加电，利民图示揭膜、上膏、固定弹簧件及安装风扇。 |
| [AMD 7700X][amd.7700x]、[ASUS AM5 双显示 Q5][asus.multiDisplay]、[显卡规格][asus.dualSpec]、[显卡排障][asus.gpuNoDisplay] | Graphics Capabilities；Q5；I/O、Power Connectors；供电和重新安装段 | CPU 有 Radeon 核显，板上有视频口；AM5 支持核显与独显，独显默认优先不等于核显永久禁用。独显板卡有 1 HDMI、3 DP 和一只 8 针供电。 |
| [3281 官方包][asus.bios3281]、[本板 BIOS 下载页][biosList]、[AMD 600 系列 BIOS 手册][asus.fanMonitor]、[ASUS 风扇 FAQ][asus.fanError] | 系列手册 PDF 6、75、77、78、86；FAQ 原文；固件 Setup 表 | 手册有 EZ Mode 示意、N/A、转速下限和 F1 选项；PDF 6 图中是 ProArt X670E-CREATOR WIFI，[ASUS 产品页 EZ Mode 宣传图](https://dlcdnwebimgs.asus.com/files/media/7f358aac-d2d6-4dd0-8fba-dea85469a22e/V1/img/control/EZ-mode.png)显示 TUF GAMING X670E-PLUS WIFI、Ver. 0321，不是本板 3281 实拍。固件核验细节见下。 |
| [金士顿 DDR5 问答][kingston.ddr5Training]、[华硕换内存说明][asus.trainingFAQ]、[内存规格书][ramSheet]、[Lexar NM790][lexar.nm790] | DDR5 初次启动问答；训练段；两份规格书第 1 页 | 首次/更换配置后可能有训练等待。KVR48U40BS8-16 是 16 GB DDR5-4800，NM790 有 1 TB 型号。标称速率、内存插槽容量和温度、转速的示例读数应分别理解。 |
| [螺丝柱 FAQ][asus.standoffFAQ]、[Intel 工作站原版手册][intel.misplacedStandoff]、[ASUS 最小配置][asus.minimalBoot] | FAQ 第二部分步骤 2；印刷 46 / PDF 64；FAQ 第 6 项 | 移掉不对应主板孔的柱；错位可能短路。存储、机箱附属装置不在基本显示排查的最小配置中。 |
| [North 原厂顶部整机照片][northTop]、[黑色版顶部按钮近照][northBlack]、[Club386 原机实拍][northLED] | 原厂同系列整机图；[实拍图片 “Fractal Design North - Power LED”](https://www.club386.com/wp-content/uploads/2022/12/North-13-1200x771.jpg) | 灯带在 USB-C 往外的一端。按钮近照旁看到音频孔，未见模型所画的独立小灯窗。手册 14 的蓝线表示接线归属。 |

3281 ZIP 的 SHA-256 为 de21b21a4f6031e0dd1b68aa0583711e45cb9d2c4fb343a963f1230c6de33127。只解压、解析 CAP 中的 HII/IFR，不运行固件。Setup 模块 899407D7-99FE-43D8-9A21-79EC328CAC21 的 PE 内偏移 0x52e8b 处，Primary Video Device 的默认选项 2 对应 PCIE Video，1 对应 IGFX Video；0x52eba 的 Integrated Graphics 默认 FF 对应 Auto；0x5e15e 的 Wait For [F1] If Error 默认 1 对应 Enabled。模块 40B086C3-95B5-444F-A895-CBF484A19A0F 含 UTF-16 字符串 “CPU Fan speed detection error!”。这些能证实默认项与该句存在；不能证实两张卡同时点亮首屏、每次报错的整屏文案或实测转速。

## 原板图与 Blender 坐标

以下均为**元件面正视、后置 I/O 在左、DIMM 在右、PANEL 在右下**。中心为脚本毫米坐标，原点在板左上，向右、向下为正。逐点对照 1-2 整板及 1-3、1-4、1-6 放大图；原图没有工程尺寸，只确认其位置关系。脚本给出的毫米数仍应标 hint。[整板及风扇][asus.fanHeaders] · [USB][asus.frontUsb] · [PANEL/AAFP][asus.panel] · [实物顶视][pcb]

| 接口 | 脚本中心 (x,y) | 读图结果及与脚本的差别 |
|---|---|---|
| PANEL | 231,300 | 右下；20 位，缺 10、13、17，9 为有针 NC。左上起 2/4 是 PLED+/−，6/8 是 PWRBTN#/GND。左下起 1/3 是 HDD+/−、5/7 是 GND/复位，另有跨空位的 11/15 PLED 供另一种插壳。North 连续两孔 LED 用 2/4。脚本针位相符。 |
| AAFP | 46,300 | 左下；左下 pin 1 对应 PORT1 L，上排从左数第 4 位缺 pin 8。标 NC 的针与防呆空位不同。脚本相符。 |
| U32G1_89 | 236.5,127 | 在 24 针下面，右上是 pin 1，左上缺 20；护框右长边中部开槽。模型缺针角正确，键槽画在左侧。 |
| U32_C10 | 236.5,147.5 | 紧邻 19 针座下方，长轴纵向；开口左下角削角。模型削角在右上。 |
| CPU_FAN | 172,18 | DIMM 靠 CPU 的一侧上端，两座中靠板顶的一只；舌在上边，沿针排向右偏。 |
| CPU_OPT | 172,26 | CPU_FAN 下方；舌在上边，沿针排向右偏。 |
| AIO_PUMP | 179,4 | 更靠板顶且稍右；舌在上边，沿针排向右偏。 |
| CHA_FAN1 | 50,165 | M.2_1 靠后置接口的一端，排针纵向；舌在右边，沿针排向下偏。 |
| CHA_FAN2 | 236,174 | 主板右缘、两只前置 USB 下方；舌在上边，沿针排向右偏。 |
| CHA_FAN3 | 112,299 | 板底中部偏左；舌在下边，沿针排向左偏。 |
| CHA_FAN4 | 209,299 | 板底 USB_1617 与 PANEL 之间；舌在下边，沿针排向左偏。 |

后七座的中心、长轴和舌所在的一侧均与板图对应。差别在舌片沿四针排偏向哪三针，详见 C03。镜头也有独立坐标：shots.ts:10 与 bench-camera.ts 的预设在 PANEL 特写把板图旋转半圈，板图右下投到此镜头左上，偶数上排投到此镜头下排。frontpanel.ts:75、77 已限定默认视角或特写，两句没有把真实排号颠倒。允许绕看时，丝印、缺针、极性比屏幕左右更可靠。

## 需要修改的发现

文件前缀：am5/ 指 src/content/am5/，ui/ 指 src/ui/，scene/ 指 src/scene/，engine/ 指 src/engine/，reference-products.md 指 docs/content/reference-products.md。第三栏逐字摘取现有句子或决定用户所见结果的代码。每项取一个主要类别。

| ID | 文件:行 | 现有原文或条件 | 问题 | 证据（短引、页、原件） | 严重性 | 建议替换文字或规则 |
|---|---|---|---|---|---|---|
| C01 | blender/lib/front_panel.py:16、55、103；am5/frontpanel.ts:79 | “让插头凸键朝向 U32G1_89 护框的槽口，封孔对准缺针” | 文字原则正确，练习把长边键教到了另一面，真机两项无法同时对上。 | 图中“PIN 1”在右上，右长壁中断，左上缺针。[华硕 1-4][asus.frontUsb]、[Intel 图 3-2][usbIntelCN] | 错误 | 保留现在的缺针和封孔；将 usb3_profile 的键从局部 −Y 改到 +Y，公母轮廓一起改。提示改为“封孔与缺针、凸键与护框开槽须同时对上。对不齐就停手，重新定向。” |
| C02 | blender/lib/front_panel.py:23、64、87；am5/frontpanel.ts:81 | “把插头倒角对准插座倒角，垂直插入。” | 本板 Key-A 实际左下倒角，模型右上。将面向观察者的规范插头图直接套到板上会混淆朝向。 | 图中 U32_C10 内框左下斜切；规范图题含“Key-A”。[华硕 1-4][asus.frontUsb]、[USB-IF 图 2-5][usbif.keyA] | 错误 | 将当前 U32_C10 的插合坐标系掉转半圈（−90° 改 +90°），让插合后的壳、舌、触点和手持头一并对齐，丝印单独定位。“机内 Key-A 认单倒角，只能按匹配方向插入。不要照外部 USB-C 的用法翻面硬插。” |
| C03 | blender/parts/motherboard_am5_atx.py:254、268；blender/parts/fan_plug_4pin.py:14；reference-products.md:142 | “四个通孔和两条导轨对正针排与偏置舌片。” | 七座舌片所在边正确，但沿针排均偏向相反一端。模型插头和模型座相配会掩盖此错。 | 1-3 针图的上舌覆盖靠 GND 的三位，PWM 在另一端；1-2 布局与实物相符。[接口图][asus.fanHeaders]、[顶视照片][pcb] | 错误 | 当座舌位于顶边时，舌中心应沿排针向右偏。将共用座局部 x 的 −1.27 改 +1.27，再配套镜像插头导轨的横向偏置，复核串接头。各座世界方向见前表。 |
| C04 | reference-products.md:313；blender/parts/case_north.py:226、285；am5/fans.ts:149 | “模型中下扇护套有两个出线位置” | 短串接分支在风扇引线末端四孔头附近。现模型从扇框分两处出线，会让初学者沿错地方找头。 | North 19 图 1、2 的扇端到线尾连接；原厂照片可辨同一线尾的两头。[North PDF 20][north19]、[Aspect PWM 实物线端][chainPic] | 错误 | “沿扇框出来的长线找到四孔头；旁边短分支末端是给下一把风扇用的串接座。”将两头接到同一可移动线端附近，长度仍可标估算。 |
| C05 | am5/fans.ts:40、56、151；am5/post.ts:24、281 | “把上前扇接到下前扇的串接口”；“上板线断开时两把前扇都不转。” | 模型只容许上串下。两扇均有上板头和串接头，也能各占一个 CHA_FAN；断一根的后果取决于接法。 | 原厂 “Chainable” 和 North 19 的两头互接图；1-3 四路 CHA 均支持风扇。[Aspect 14][fractal.aspect14]、[North][north19]、[风扇表][asus.fanHeaders] | 错误 | “示范上扇串到下扇，再由下扇上板。也可交换两扇，或各接一个空闲 CHA_FAN。”按实际接线从每把扇向供电端追踪，按失电的具体风扇给提示。 |
| C06 | am5/fans.ts:148、154；reference-products.md:317 | “四个 CHA_FAN 插座任选其一都可以。” | 此句对本例两扇成立，串接教学遗漏每座负载限制。继续往链上加扇可能超出主板额定值。 | “Max. Current / Max. Power”，本板各座 1 A、12 W；North 原配扇铭牌参数 0.24 A/把。[华硕 1-3][asus.cpuPower]、[North 37][north37] | 缺漏 | “两把原配前扇按每把 0.24 A，合计 0.48 A，可共用本板一个 1 A / 12 W 风扇座。再加扇须按各扇铭牌合计，不超出该座限值。” |
| C07 | am5/fans.ts:146、156、167、172；am5/steps.ts:359；engine/guide.ts:17 | “选装；原配后位留空也有效。” | 后扇三步均有必做完成条件，装玻璃还依赖 s.rearFanPlug。正常引导不能以原配留空结束。 | North 配置的两扇在前，后位为另装 120 mm 的位置。[North 规格页 5–7][fractal.northSpec]、[North 27][north27] | 错误 | 增加“保留原配，不装后扇”；选中即跳过后扇、后扇螺丝和接线，允许装侧板和首启。若用户已把后扇放入，要求固定或彻底拆出。 |
| C08 | am5/fans.ts:43、105；scene/PostEffects.tsx:86 | “all: [rearMounted, rearLeadConnected]” | 后扇仅贴在安装位、未上一颗螺丝也会被当作可安全旋转。塔扇钢丝扣不全同样值得在通电前处理。 | North 27 左图从外侧以四颗螺丝固定；BA120 SE 折页末图给出两侧钢丝扣。[North][north27]、[利民折页][thermalright.ba120se] | 缺漏 | “先拔市电，固定后扇四角、扣好塔扇两侧钢丝扣，并将线移出叶轮扫过的范围，再通电。”对已安装但松脱的风扇给通电前安全提示，保留完全省略后扇的路径。 |
| C09 | am5/fans.ts:35、157；am5/mistakes.ts:154；reference-products.md:325 | “第 37 页原装扇背面线图（PDF 第 38 页），支撑筋一面为出风侧（提示）”；“通电后会往机箱里吹” | 37 页画的是 140 mm，未标气流箭头，无法当作选装 120 mm 箭头的型号证据。装反但没接线时也不吹风。 | “Aspect 14 PWM”在 37 页；120 型号原厂背面可见电机支撑筋。[North][north37]、[Aspect 12 背面][rearPic]、[风道指南][noctua.airflow] | 出处不符 | “本例将后扇作为排风扇，让 Aspect 12 PWM 有电机支撑筋的一面朝机尾。如果扇框有风向箭头，以箭头核对。装反后，在风扇获电转动时会向箱内送风。”出处分别标型号图和一般风道；增加开机后提示即可。 |
| C10 | am5/frontpanel.ts:44；am5/fans.ts:78；am5/power.ts:87 | “机箱风扇线只能接在已入箱落平的主板上”；“先将主板装进机箱并落平，再接显示线” | 把教具线长、定位或搬板的限制说成真机必要条件，拦住机外排查，特别是主板 HDMI。 | Intel 装机步骤 5 “Do a Test Run (Outside the Case)”；华硕最小配置的显示器接视频口。[Intel 装机][intel.build]、[华硕 FAQ 第 6 项][asus.minimalBoot] | 过度断言 | 允许稳定放置、线长够的桌面主板接 HDMI 和相应线头；搬板前再解除牵连。若仅支持机内动画，明确“本演练只绘制了主板入箱后的这条走线路径”。 |
| C11 | am5/frontpanel.ts:93；am5/post.ts:29、275；scene/PostEffects.tsx:129 | “电源灯线未接或正负接反，机箱电源灯不亮。” | 这两种情况成立；接到其他一对针时却没有相应 POST 诊断，灯又永远画灭。接到 HDD_LED 的表现可能是随存储活动闪烁。 | “HDD_LED”和“PLED”是不同功能输出，两线 LED 有正负。[华硕 1-6][asus.panel]、[Antec §3.3][antec.panelPolarity] | 缺漏 | 加入“PLED 接在了其他针位。若接到 HDD_LED，灯可能随存储活动变化。先拔电源线，再按 2 正、4 负接回；不要在其他针脚上试短接。”错误针位不设统一灯态。 |
| C12 | blender/parts/case_north.py:317；reference-products.md:337；am5/power.ts:105 | “1.8 × 4.4 mm 灯窗中心距按钮中心 11.8 mm” | 真实电源灯在顶部接口列 USB-C 外侧的细长条，模型画在圆按钮旁。把位置称作估算仍会看错灯。 | 原机照片说明 “status LED embedded at the end of the I/O ports”。[原厂顶视][northTop]、[实机通电图][northLED]、[North 14 接线图][north14] | 错误 | 将灯窗移到 USB-C 外端，做成长条；“按顶部圆键，观察同排 USB-C 外侧的电源指示条。”长度、色温和亮度继续标示意。 |
| C13 | am5/post.ts:36、300；am5/power.ts:93；engine/post.ts:13 | “把 HDMI 线接到显卡，不接主板”；“signal: all(isSet('display.gpu'), gpuReady)” | 文字承认核显可用，程序却让只接主板一律无信号，连卸下独显也一样。 | “AMD Radeon™ Graphics”；本板后置 HDMI、3281 的 PCIE Video 与 Integrated Graphics Auto；ASUS FAQ Q5。[AMD][amd.7700x]、[板规格][asus.boardSpec]、[固件][asus.bios3281]、[Q5][asus.multiDisplay] | 错误 | 标题“本次用独显首启，把 HDMI 接到显卡挡板”。无独显且核显可用时允许主板 HDMI 显示；有独显时按选择的初始化设备决定模拟首屏，并写明固件设置可改变结果。 |
| C14 | am5/post.ts:261、267；ui/PostPanel.tsx:11；engine/post.ts:13 | “独显输出可能没有画面。”；“自检停在显卡” | 独显 8 针未接或卡未坐平只支持独显可能无输出。统一 fatal 会让整机被判停在 VGA，甚至冲掉核显路径；不应据黑屏确诊。 | ASUS FAQ 1016113 要检查卡、辅助供电及显示连接；1042678 有条件地解释持续的 VGA 灯。[排障][asus.gpuNoDisplay]、[Q-LED C 节][asus.ledFAQ]、[本板 3281][asus.bios3281] | 过度断言 | 分开存“独显状态、整机 POST、当前信号源”。缺证据时显示“独显未就绪，接独显可能无信号；先断电复查安装和 8 针供电”。仅给已选定演练情景显示 VGA 停点并标“模拟”。 |
| C15 | am5/power.ts:76、79；engine/apply.ts:96 | “{ when: { all: [bootChain, isSet('power.on')] }, set: off }” | 已开机再短按，固定等于立即关机。PANEL 连的是瞬时开关，短按后的处理取决于系统状态和设置。 | E21902 1-6 系统面板段列电源开关与软关机；ACPI 电源按钮的处理见官方规范 §4.8.2.2。[华硕 PANEL][asus.panel]、[ACPI 电源按钮][acpi] | 过度断言 | 本练习只用短按发起首启。已开机短按提示“短按动作取决于系统设置”。模拟关机或维修断电给独立动作，内部装拆前仍要求关机、拨 O、拔市电。 |
| C16 | am5/power.ts:97、99；am5/first-boot.test.ts:51；reference-products.md:29 | “先确认电源开关在 O，再插上电源线”；“skips the rocker if already at I” | 指导要求确认 O；实际引导把先拨 I 再接已带电的线当作同样完成，而且用户不会看到纠正。 | ASUS E27635 V9 §1.16 首步要求检查关位，后接主机、再接市电；Fractal 排障说明要启动时拨 I。[首次开机 PDF 86][asus.firstBoot]、[开机排查][fractal.powerSwitch] | 缺漏 | 教学中若尚未接 AC 且翘板已在 I，先给出“请先拨回 O，再插牢机尾电源线，随后拨 I”。允许表示现实中已接电的状态，别把顺序错误解释为必定不启动。相应修改引导期望。 |
| C17 | am5/post.ts:256；am5/power.ts:79；ui/PostPanel.tsx:10；reference-products.md:25 | “模拟在此停下：AMD 要求散热器完整装好再通电。”；“自检停在 CPU” | 实际先置 power.on，再给予 confirmed 的 CPU 阶段停止，甚至亮机箱电源灯。AMD 证实的是安全前提；无塔也可能被其他 CPU 错误遮住。 | AMD 盒装折页警告 3 “Do not apply voltage until the thermal solution is fully installed.” [AMD 步骤与警告][amd.am5]、[官方 Thermal Overstress][amd.handling] | 错误 | 移到通电前检查，命中不置 power.on，显示“暂停通电：散热器未装好。请装好并固定散热器后再试。”AMD 安全规则 confirmed；不显示实际 CPU 停点、风扇或灯态。 |
| C18 | am5/post.ts:121、140、355；scene/monitor-screen.ts:65 | “在 BIOS 查看 CPU 温度，断电后拆塔揭膜”；“outcome: 'ok'” | 已知贴膜/无膏/压紧失效时仍教先开机看示例温度；已知多余柱仍给正常通电结局。风险提示本身正确，确定启动、42°C 或等 BIOS 才修没有依据。 | AMD 警告 3、利民图示去膜/上膏；ASUS FAQ II.2 要移掉多余柱，Intel 印刷 46 给出短路可能。[AMD][amd.am5]、[利民][thermalright.ba120se]、[华硕][asus.standoffFAQ]、[Intel][intel.misplacedStandoff] | 过度断言 | “先关机拔电，排除已知的贴膜、无导热材料、未压紧或多余柱，再通电。”在这些预设中先显示风险及纠正路线；若做故障讲解，仅说明可能后果，隐藏 42°C 示例。无需改成真机必定不开机。 |
| C19 | am5/post.ts:215、231；engine/post.ts:29；ui/PostPanel.tsx:10 | “ATX_12V_1 的 8 针 EPS 未接，主机可能无法正常启动。”；“自检停在 CPU” | 文字有条件，confirmed 的阶段输出却固定。无 EPS 又无 CPU 时先命中 noCpu，还会显示确定的红灯；同级规则的排列无法证明真机现象先后。 | 中文手册第 3 页“可能无法顺利启动”；Q-LED FAQ A 的适用前提是主机确已进入检查且 CPU 灯持续亮。[中文手册][asus.cpuPowerCN]、[FAQ][asus.ledFAQ] | 过度断言 | CPU 供电缺失时优先标“先检查 ATX_12V_1 的完整 8 针；本次无法判定灯态”。区分确认的供电要求与未确认的现场反应；不要决定风扇是否转。 |
| C20 | engine/post.ts:19、28；am5/post.ts:151、157；ui/PostPanel.tsx:43 | “if (rule.severity === 'warning') warnings.push(rule)”；“默认设置下，按「Press F1 to Run SETUP」的提示进入设置” | 无内存且 CPU_FAN 空时已停在 DRAM，仍同步显示后级 F1/BIOS 诊断。AC 和开关线都断时只给首条；这只能表示排查次序，不能排除另一个断点。 | 中文手册第 6 页给硬件检查顺序；F1 是错误等待设置，依赖到达该阶段。[Q-LED 项19][asus.qledOrder]、[BIOS PDF 86][asus.waitF1] | 错误 | 分出“现在可见的现象”和“另有待纠正的接线”。未到风扇报错界面时只提示“CPU_FAN 也未接”，不输出已见 F1/N/A。断电链有多处不通时显示首查项并列出其他已知断点。 |
| C21 | am5/post.ts:347；engine/post.ts:34；scene/post-timeline.ts:34 | “没有安装固态硬盘。”；“led: fatal?.led” | 无盘可以进入设置，但 BOOT 指示与 fatal 绑定，因而永远不可能持续黄绿。盘已在槽口尚未到位也被说成没有安装。检测到 SSD 又不等于有可启动系统。 | ASUS 故障排查 D 段“无开机设备或开机设备错误”；BIOS 的 Storage 和 Boot Priority 分区独立。[排查 D][asus.ledFAQ]、[系列 BIOS PDF 6][ezManual] | 缺漏 | 分出“未放盘、未插到位、已识别、存在可启动项”。无可启动设备仍可进入设置，提示“检查 BOOT 黄绿灯与 Boot Priority”。允许启动设备异常而停灯，不对所有空白盘预设同一灯态。 |
| C22 | src/app/store.ts:115、119、141；scene/post-timeline.ts:16；ui/PostPanel.tsx:51 | “首次开机正在训练内存，可能黑屏几分钟（演练已加速）。” | 训练文字从按键起到进入 BIOS 后都在；一按就记作已训练，重置整个装机或更换 DIMM 也不清除。较后发生的 VGA 故障会反过来阻止早先的首次训练演示。 | 金士顿 DDR5 初启问答、华硕更换内存后首次开机训练段；本板没有规定每次等待固定分钟数。[金士顿][kingston.ddr5Training]、[华硕][asus.trainingFAQ]、[华擎 B 项][asrock.am5Training] | 错误 | 只在模拟 DRAM 训练阶段显示“首次或更换内存配置后可能较久无画面，请先等待”。完成这次训练再记住配置；更换配置或开始新装机时重算。训练黄灯和动画时间保留“示意”。 |
| C23 | scene/monitor-screen.ts:9、41；ui/PostPanel.tsx:56；engine/post.ts:12 | “无信号”；“转述：请将散热器主风扇接到 CPU_FAN。” | 无 HDMI 信号的物理显示器竟能解释 7700X 和固件探测。F1 屏也混入中文课程说明。线拔掉固定黑屏、接上线无输出固定无信号的差异取决于显示器和输入源。 | ASUS 排障要求核对显示输入源；固件里能独立确认风扇错误句；官方其他机型示例有 F1 英文提示。[视频排障][asus.gpuNoDisplay]、[本板固件][asus.bios3281]、[ASUS F1 原屏示例][f1Example] | 错误 | 教具提供独立的“排查提示”。无视频信号时显示器只演示黑屏或自身“无信号”OSD，并注明因机型而异。中文转述移到屏外；固件英文画面注明重绘。 |
| C24 | engine/post.ts:14；ui/GuidePanel.tsx:29；scene/monitor-screen.ts:60；reference-products.md:33 | “已进入 BIOS”；“UEFI BIOS Utility — EZ Mode” | 正常 POST 默认直达设置，缺少正常按键入口和教学标识。换有系统盘、不同启动配置时用户不能照此操作。 | E27635 §1.16 首次开机写 Del；系列 BIOS 手册开头给 Del/F2、EZ Mode 示例。[首次开机][asus.firstBoot]、[BIOS PDF 5–6][ezManual] | 缺漏 | “开机时按 Del 或 F2 进入 UEFI 设置。本演练查看 EZ Mode 教学简图。”提供键盘或相同的操作按钮；保留实际错误等待时的独立 F1 路径。 |
| C25 | scene/monitor-screen.ts:74、77；am5/post.ts:281 | “FAN Profile”；“slot.slice('mb.fan.'.length).replaceAll('_', ' ')” | 把板上丝印自动生成为 BIOS 标签，得到 CPU OPT、CHA FAN1 等；读者按其找 BIOS 项时未必能找到。串接共用座也只代表该座回报的测速，不能据 900 RPM 判两扇都在转。 | ASUS 系列 EZ 示图可读 CPU OPT FAN、CHA1 FAN；Monitor 列的是 CPU Optional Fan Speed、Chassis Fan Speed。[系列手册 PDF 6][ezManual]、[PDF 75][asus.fanMonitor]、[四针 FAN IN][asus.fanHeaders] | 措辞 | 明确分栏“板上丝印 / BIOS 风扇项目”，例如“CHA_FAN1 / CHA1 FAN（家族示例）”。“900 RPM 为此座示例测速；请分别目视两把前扇。”无测得的转速再显示 N/A，不由插头占用证明实测数。 |
| C26 | am5/post.ts:155；ui/PostPanel.tsx:31；src/content/sources.ts:48 | “CPU_FAN 为空，固件可提示「CPU Fan speed detection error!」。”；“按「Press F1 to Run SETUP」的提示进入设置” | 条件用语可保留。整页被标为已确认，ZIP 只证明默认项和字符串，不能给用户看出本型号的完整报错页、同屏顺序或本次转速。 | 3281 模块字符串及 F1 默认值；系列页 75、77、86；可读原屏出自另一型号的过温示例。[3281][asus.bios3281]、[FAQ 1006064][asus.fanError]、[F1 设置][asus.waitF1]、[异机示例][f1Example] | 过度断言 | “CPU_FAN 未检测到转速时，默认设置下固件可能报错并等待 F1。按 F1 进入设置，在风扇监测页核对转速。”固件设置和错误字符串标 confirmed，组合画面/版式标 hint；另附 CPU 转速下限 PDF 77。 |
| C27 | am5/post.ts:305；reference-products.md:24；am5/steps.ts:22 | “这两根内存没有装在推荐的槽位。”；“多数主板的内存槽两端都有活动卡扣” | 程序没有区别同通道和跨通道非推荐，漏教 §6 要求中可查实的通道差异。“多数”也没有总体证据。 | 华硕 1-12 的 Channel A = A1/A2，Channel B = B1/B2；1-13 显示本板的单端活动扣。[通道表][asus.ramSlots]、[卡扣图][asus.ramSeat] | 缺漏 | “A1+A2 或 B1+B2：两条都在同一通道。若各占 A、B 一个但不是 A2+B2：通道跨开了，但未用本板推荐双条组合。”不承诺启动或性能百分比。卡扣改“有单端和双端活动卡扣，本板只打开活动端”。 |
| C28 | am5/post.ts:217；am5/steps.ts:23 | “断电后用力下压压杆，向外拨出挂钩并抬起”；“不要先压一头再压另一头，内存会被别弯。” | 缺 CPU 的演示预设已经打开载板，通用处方却仍要求下压；内存单端受力写成必然弯曲。装偏时继续发力有实际损伤风险。 | ASUS 1-10/1-11 按插槽初态分图，约束 CPU 必须平落、方向对齐；1-13 画双端均匀压入。[开扣][asus.cpuOpen]、[闭扣][asus.cpuLock]、[DIMM][asus.ramSeat] | 措辞 | “断电后先看扣具状态。若仍锁住，按图解除挂钩并抬起载板；已打开则跳过。确认 CPU 平落再锁，卡住先查对位。”内存改为“两端均匀下压；偏斜或阻力异常就停手复查，避免损伤插槽或内存”。 |
| C29 | ui/PostPanel.tsx:48；scene/PostEffects.tsx:86 | “本机这一步的指示灯和风扇表现没有出处，这里不演示” | 未接 AC 或翘板 O 的分支也使用“没有出处”；反之，仅独显无输出时所有已接的风扇也都停止动画，看似显示真实停转。 | Intel “PS_ON#”定义主输出；华硕 GPU 排查没有把机箱扇停转列为独显无信号的必然结果。[Intel ATX][intel.psOn]、[显卡 FAQ][asus.gpuNoDisplay] | 措辞 | 未接市电/O 时写“主机没有获得启动所需的电源”。对有电而故障表现未核实的组合，在现场风扇旁明确“风扇转态未模拟”，或独立于显示输出表示供电，不把停动图当诊断证据。 |
| C30 | docs/2026-11-24-虚拟装机台-design.md:132；am5/gpu.ts:37；am5/post.ts:266 | “显卡插在下方 PCIe 插槽”；“能用，提示带宽降低”（设计原文） | 用户无法选择真实存在的下方长槽，缺少教学。设计本身也漏了 M.2_3 的共享条件，不能整句照抄。 | “PCIEX16_2 will be suspended once M.2_3 is populated.” 本机给定 NM790 装 M.2_1。[本板规格 vii][asus.m2Spec]、[板图 1-2][asus.fanHeaders] | 缺漏 | 增加 PCIEX16_2，按实际空间、挡板、供电和共享状态判定。“该长槽经芯片组最高 PCIe 4.0 ×4；M.2_3 占用时禁用。单独装这张卡推荐首条长槽。”不给固定掉帧或启动保证。 |
| C31 | reference-products.md:31、33、338；src/content/sources.ts:28；ui/PostPanel.tsx:46 | “开机故障的确定度、持续亮灯的依据和排查方法见调研对照表。”；“RMx 手册 Fan Speed Knob” | 正常成功页缺少本次灯序、颜色、示意 BIOS 的直接依据；文档转引仓库笔记。另有一条与 sources.ts 不同的 RMx 手册链接实际 404。 | C20730 第 6 页明确灯序，本板规格的 Q-LED 括号给四色；正确 RMx 手册含 “Zero RPM Mode”。[灯序][asus.qledOrder]、[灯色][asus.boardSpec]、[BIOS PDF 6][ezManual]、[正确 RMx][corsair.rmx] | 出处不符 | 正常结果增加“本板 Q-LED 顺序与颜色、EZ Mode 示例”的可点出处；文档 31、33 直接链接对应原件；338 行手册地址换成 sources.ts 中的 corsair.rmx。 |
| C32 | src/content/sources.ts:15、32、126、162；am5/power.ts:61 | “TechPorn · 雷克沙 NM790 1 TB 样品正反面实拍”；“Intel 装机指南，步骤 7 安装主板” | §6 要求社区标题有前缀；后一出处在 HDMI 动作里显示的是“安装主板”。Intel 旧域两个 PDF 在本地 403。标题、定位、实际用途应随引用点匹配。 | TechPorn 是署名原样本评测；Intel 的机外视频验证在第 5 步，主板安装为第 7 步。两份 PDF 有可用官方域。[评测][community.nm790Faces]、[Intel 装机][intel.build]、[USB 原件][usbIntelCN]、[电源表][atxIntelCN] | 出处不符 | 加“「社区教程」”；Intel 装机源改为通用标题，在 HDMI 处标第 5 步，或改用显卡/板卡正式规格。将两个 PDF 更新到实读成功的官方地址，保留页码。 |
| C33 | am5/steps.ts:278；am5/cables.ts:65；engine/apply.ts:110；am5/post.ts:206 | “把 18 针头插进 MOTHERBOARD 区的长座，再抓住分叉上的 10 针头” | 作为示范顺序可行；10 针绑在已放置的 18 针物件上，先接 10 针被拒。连接器资料支持两头都要插牢，没有断电装配须先插 18 的电气要求。 | RMx 原配线、模组面及 Type 4 引脚分工；Intel 表 4-1 的待机和开机信号。[RMx][corsair.rmx]、[模组面][corsair.rmxPanel]、[针图][corsair.type4Pinout]、[Intel][atxIntelCN] | 过度断言 | “拔市电后，把同一根原配主板线的 18 针和 10 针各接到配套插座，两头均须扣牢。”若支持先插 10 针，也须补对应的不完整通电链诊断。 |
| C34 | am5/post.ts:164、245；am5/steps.ts:32、166 | “{ when: not({ occupied: dimmSlot('A2') }), step: 's.ram' }” | A1 或 B1 未到位时，修复按“哪个推荐槽空”选择步骤；步骤的默认操作又指定 ram1/ram2。例：ram1 在 B2 已到位，ram2 在 A1 未压实，会引向 s.ram 的 ram1→A2，而未先处理故障条。 | 华硕 DRAM 排查 B.1 指向未完全插入的条；1-12 是槽序推荐，1-13 是就位检查。[Q-LED][asus.ledFAQ]、[1-12][asus.ramSlots]、[1-13][asus.ramSeat] | 错误 | 根据实际未到位的槽和占用该槽的物件生成排错动作。先拔电并松开对应卡扣，移该条到推荐空位，均匀压实；两条互换身份也应得到相同指导。 |

## 设计 §6 的 16 项覆盖

| 序号 | 原表错误 | 现有实现 | 原始证据对缺失或降级的判断 |
|---|---|---|---|
| 1 | CPU 方向不对 | cpuSlot 的 validRotation 拒绝放入并提示豁口、金三角 | 已覆盖。E21902 1-10/11 与 AMD 折页确认对准标记、无力落座。[板图][asus.cpuLock]、[AMD][amd.am5] |
| 2 | 散热器底膜没撕 | coolerFilmOn，warning/hint，模拟仍 ok | 去膜要求明确；“温度迅速升高、降频/保护”的幅度和顺序不能当定律。降为热风险合理，已知贴膜时先纠正，见 C18。[利民][thermalright.ba120se]、[温度排查][amd.cpuTemperature] |
| 3 | 没有导热硅脂 | coolerNoPaste，warning/hint | 已覆盖。“接触传热可能变差”有据；本配置、接触压力和负载没有确定温升/时间。见 C18。[AMD 折页第 2 页][amd.tim]、[利民][thermalright.ba120se] |
| 4 | 内存没按到底 | unseatedRam，教学停 DRAM；不给固定灯号 | 降级有据。FAQ 要重插、可在 DRAM Status 查看识别数量；有另一根正常条时不能承诺绝对不启动。修复选错条见 C34。[安装 FAQ 问答 1][asus.ramFAQ]、[排查 B.1][asus.ledFAQ] |
| 5 | 两根同通道或非推荐槽 | otherPair 只有一个提醒 | 不量化性能合理；同通道和非推荐跨通道可由表判明，缺失不合理，见 C27。[E21902 1-12][asus.ramSlots] |
| 6 | 多装/错位螺丝柱 | extraStandoff 为 warning/confirmed | 确认可短路；将“必定无法开机”降为风险有据。应将提示移到上电前，不能用 ok 保证安全，见 C18。[ASUS II.2][asus.standoffFAQ]、[Intel 印刷 46][intel.misplacedStandoff] |
| 7 | 没接主板 24 针 | no24；另有 only18 的 Type 4 分头练习 | 就本演练按机箱键的方式，“无反应”成立。24 针里有待机和开机控制；不外推到其他启动方法。[表 4-1][atxIntelCN]、[PS_ON#][intel.psOn]、[Type 4][corsair.type4Pinout] |
| 8 | 没接 CPU 8 针 | noEps 停在 CPU，不指定风扇和灯 | 不承诺“扇转、CPU 红灯”有据。界面仍过度确定自检阶段；供电和并发先后见 C19。[中文手册 PDF 3][asus.cpuPowerCN] |
| 9 | 没接显卡供电 | gpuNoPower，fatal/no-display、无固定灯 | 8 针必须完整；独显端可能无显示。去掉必亮 VGA 灯合理，整机状态仍判重，见 C14。[显卡规格][asus.dualSpec]、[排障][asus.gpuNoDisplay] |
| 10 | 显卡没插到底/槽扣没扣 | gpuUnseated 与 gpuLatchOpen 分开 | 拆开是对的。接触不全与已就位但卡扣未合，不必具有同一电气后果。故障标题见 C14。[安装 I.2][asus.gpuInstall]、[排障][asus.gpuNoDisplay] |
| 11 | 显卡插下方 PCIe | 无放置槽或规则 | 缺失不由资料不足造成。最高 ×4 与 M.2_3 禁用条件均可核实，机箱/挡板净空需另查，见 C30。[E21902 vi–vii][asus.m2Spec] |
| 12 | 前面板开关没接/接错 | fp.pwrWrongPins、powerSwitch；插头可掉头 | 正确范围是“用这个机箱键无反应”。POWER SW 无极性，与 PLED 分开；North 无须接 RESET/HDD 线。[PANEL 1-6][asus.panel]、[North 14][north14]、[Fractal FAQ][fractal.powerSwitch] |
| 13 | 散热器风扇未接 CPU_FAN | coolerFanHeader 提示接线；cpuFanEmpty 可出 F1 | 两条有必要：机箱扇占用 CPU_FAN 可能有测速，但不能证明塔扇已接好。确切屏幕与监测阈值见 C20、C26。[ASUS 风扇 FAQ][asus.fanError]、[BIOS PDF 75][asus.fanMonitor] |
| 14 | 机箱风扇方向装反 | rearFanReversed 仅装配时提醒；无 POST 提示 | 不承诺温升合理；既然可从安装方向说明反向送风，原设计的开机后提醒仍缺。增加“这把后扇转动时向箱内送风”，见 C09。[实物背面][rearPic]、[风道][noctua.airflow] |
| 15 | 显示线接主板而非独显 | displayOnBoard 是 hint，渲染却固定无信号 | 提示语气有据，强制结果与配置不合。无独显也是本处理器的有效视频路径，见 C13、C14。[CPU][amd.7700x]、[3281][asus.bios3281]、[Q5][asus.multiDisplay] |
| 16 | M.2 导热垫保护膜没撕 | m2FilmOn 为 warning/hint | 已覆盖。手册示意揭膜，持续负载且温度过高有降速可能。金士顿原文还明确写有均匀贴合与拧紧螺丝，无须否定 m2ScrewsLoose 的引文。[E21902 1-15][asus.m2]、[金士顿“安装压力”][kingston.ssdCooling] |

37 条 POST 规则以最终 ID 计，以下省略共同前缀 post.。已逐条检查条件、确定度、结果与引用。

| 范围 | 核查的规则 |
|---|---|
| 主电与开关（4） | noAc、no24、only18、powerSwitch |
| CPU、内存和最低配置（7） | noCpu、cpuNotLocked、noEps、noRam、unseatedRam、noCooler、otherPair |
| 显卡与显示线（4） | gpuNoPower、gpuUnseated、gpuLatchOpen、displayOnBoard |
| 散热器（11） | coolerFilmOn、coolerNoPaste、coolerThinPaste、coolerOldPaste、coolerTowerReversed、coolerFanReversed、coolerSprings、coolerFanAbsent、coolerClips、coolerFanHeader、cpuFanEmpty |
| 前置 I/O、灯和机箱扇（5） | pledOff、chaFanEmpty、frontUsbA、frontUsbC、frontAudio |
| 存储与主板固定（6） | m2FilmOn、m2ScrewsLoose、m2HeatsinkOff、m2NotLocked、m2Absent、extraStandoff |

## 链接核验中的问题

对源表 86 项展开常量、保留各 PDF/文字片段，70 个实际地址逐个 GET 并跟随重定向。该轮结果为 58 个 HTTP 200、11 个 403、1 个 429；一个 200 返回防机器人页面。还用另一取阅途径打开被拦网页、用 Intel 官方同文件复核 PDF。原始源表 URL 在本轮没有记录到 HTTP 3xx 跳转。以下列访问异常、标题/页码范围易误解、与所附文字不匹配或缺少稳定落地页的条目。表内将确实失效的链接与区域拦截分列。

| 来源或行 | 实查结果 | 可用来源或处理 |
|---|---|---|
| reference-products.md:338 [现有 RMx 手册 URL][rmx404] | 404，路径缺 corsair-；这是引用文档的额外链接。 | 替换为 [RMx 系列手册及 Fan Speed Knob][corsair.rmx]。 |
| [intel.frontUsb3]、[intel.atxMain] | 新加坡 USB PDF 和美国 ATX PDF 直接 GET 均 403。 | 相同原厂文档可直接读取，USB 机械轮廓见 [Intel 中国 PDF 19][usbIntelCN]，24 针见 [Intel 中国 PDF 34][atxIntelCN]。另有可读的 [新版 ATX 24 针网页][atxLive]。 |
| [intel.build]、[intel.paste]、[intel.film] | 本地均 403；第二途径打开的原网页标题分别是装机、涂膏、盒装处理器过热排查。 | 保留官方域。装机文按用途分别标 5/7；保护层/涂膏若用于本例优先另附[利民安装折页][thermalright.ba120se]和[AMD 折页][amd.tim]。 |
| [kingston.ddr5Training]、[kingston.ssdCooling] | 本地均 403，另一路可读两份原文；英国支持页本地也遇拦截。 | 前者须指向特定 DDR5 问答，另附[华硕训练 FAQ][asus.trainingFAQ]。后者在“采用被动散热”下明确有“安装压力”条。 |
| [asrock.am5Training] | 本地 HTTP 200 仅返回 Incapsula 页面；另一路原页能读 AMD AM5 的说明。 | 核对站内 AMD/B 段，不把它当华硕本型号黄灯或时限证据。[华硕训练 FAQ][asus.trainingFAQ] |
| [community.rogTraining]、[asus.rogHandling]、[ek.am5]、[noctua.airflow] | 前三项本地 403；Noctua 429。第二途径能读原题和文章。ROG 版主所述的 Q-Code/灯为社区补充，EK 文为其自家兼容性说明。 | 继续给资料名称及段落；电源/针位/安装按本板手册。Noctua 文章支持风道，不足以认定 Aspect 12 浮雕箭头的位置。 |
| [community.tualatin] | 本地 403/百度安全验证，第二途径也 403。未读到标题所称 A620MP-E PRO 开箱的正文和第 3 节。 | 不给这条资料证据权重；本板单端卡扣用 [E21902 1-13][asus.ramSeat] 与[华硕 FAQ][asus.ramFAQ]。 |
| [community.hardwareTea.board]、[community.hardwareTea.m2] 等 B 站项 | 原视频页本地 200、标题对应。外部取阅器遇 412；合集参数 t= 是起播位置，页面 canonical 不带时码。单集时间轴不能直接当合集时间轴。 | 保留原视频号和时间基准。27:18 最近的预览帧未显示主板落位或拧紧，附近仍能看到选机箱内容，不宜当精确操作图。原作者有[单集 P7 主板安装](https://www.bilibili.com/video/BV1cD4y1a7Qy/)，板安装另附[华硕安装图][asus.mbInstallSequence]、M.2 用 [E21902][asus.m2]。具体画面核验程度见下。 |
| [atx22]、[asus.mbInstall] | ATX 2.2 为第三方托管的原规范，PDF 10 是图 2，精确尺寸图 3 在 **PDF 12**。中文 ASUS V9 的 #page=52 是 §1.7 后段，起点在 51。 | 标“ATX 2.2 §3.2 图 2（10）、图 3（12）”；入箱定位引用 PDF 51，需要紧固示意再引用 52。没有核实到 Intel 自托管的同版 ATX 2.2。 |
| [asus.bios3281]、[corsair.rmxPanel]、[corsair.type4Pinout] | ZIP、直接图、附件均能打开，题名需靠解包/看图识别。ZIP 本身没有可点击的设置说明，模组面照片也不是交流面。 | 固件并列[本板 BIOS 下载页][biosList]、上文解析位置及 [F1 手册][asus.waitF1]；模组图另配[RMx 手册][corsair.rmx]。交流翘板用[交流面照片][rockerPic]。 |
| [asus.gpuPowerLed]、[asus.chaFanLimit] | 链接和标题可读，但前者表列 16 针卡，后者 PDF 78 是机箱风扇下限，不是 8 针本卡灯态或 CPU 转速下限的证据。 | 8 针卡引用[本卡规格][asus.dualSpec]与[无显示排障][asus.gpuNoDisplay]；CPU 下限用[系列手册 PDF 77][cpuLimit]。16 针资料可留作范围说明。 |
| [fractal.powerSwitch]、[fractal.aspect12]、[fractal.aspect14] | 排障有两处“第 2 项”：主板灯亮一栏检查机箱按键接线，主板灯不亮一栏检查翘板。两风扇中文 URL 可读，页面 canonical 去 /black/；相同旧路径换到全球域会转入风扇分类。 | 写明排障分栏。保留能看到对应型号的中文产品页，避免机械替换成全球域。 |
| [asus.standoffFAQ]、[Antec 原版 PDF][antec.panelPolarity]、[amd.am5]、[amd.tim] | ASUS 服务器子站显示通用页标题，正文和步骤对应；Antec 原手册由 Newegg 托管；AMD 两条是同一份 AMD 折页在 Amazon 的不同页。 | ASUS 可换[全球同编号 FAQ][standoffGlobal]；其余保留版号/页码及“镜像托管”，未核得比现址更稳的同版厂家 PDF。 |
| [community.nm790Faces] | 原页实为署名评测，图片对应 1 TB 样品，标题漏了设计要求的社区前缀。 | 改“「社区教程」TechPorn · 雷克沙 NM790 1 TB 样品正反面实拍”。 |

## 未能核实及证据边界

- 未取得这块 B650-PLUS WIFI 配 7700X、该独显、该内存和 3281 的实机采集。裸 CPU、未锁扣、无 EPS、贴膜、随意少接线等条件下的温度曲线、逐灯时序、风扇转态、多个故障谁先被固件报告，均不能由维修 FAQ 推成确定结果。尤其不宜为核验去带故障加电。
- 已验证风扇报错字符串和设置默认项；未取得本板 3281 在对应故障下的完整同屏照片。其它 ASUS 系列原图可支持教学布局，不能充作本机像素复刻。900 RPM、42°C、300 ms 的逐灯时长和训练的加速时间均为动画选择。GPU 低于 50°C 且低功耗时的 0dB 与 RMx Zero RPM 有原厂依据，但两项条件在首启瞬间未实测。[独显 0dB 原件][dualZero]、[电源手册][corsair.rmx]
- 机箱线束 850 mm、前扇 500 mm 借用零售规格而非机箱拆测、走线弯长、插头握壳厚度、PLED 色温、后扇浮雕箭头的位置及仿真螺距/圈数没有本件工程图。Harwin 的两孔、双排壳只是外形参照。官方照片确证线尾分支，尚不足以逐一指认 North 每批公头的金属触点和测速线；模型四位壳内画四根触针不能作为验货标准，不要教用户补针或并接测速线。[Harwin 两孔][harwin2]、[双排][harwin10]、[原厂线端][chainPic]
- North 手册所指的旧版顶部 Type-C 为 USB 3.1 Gen 2；本次主板的 U32_C10 是 Gen 1，上限 5 Gb/s，旁边 U32G1_89 也是 Gen 1。新修订机箱、其它主板及不同线缆的速度不应套用到此例。机箱的音频、USB-A、USB-C 三组连接各自独立，未接其中一组只影响该组顶部接口。[North 印刷 14][north14]、[本板 1-4][asus.frontUsb]
- 图吧原帖正文和图片始终受阻；双端卡扣的总体市场占比无证据。本板单端活动卡扣有直接图示。硬件茶谈的原视频页和代表画面能打开。P5 原帧可辨 M.2 实物和槽位，合集 21:23 附近可见风冷支架和胶柱。单帧只用来核对可辨认的实操对象，未将未经核对的完整旁白作为已确认硬件现象的第二份证据。
- 复核只读当前 TypeScript、Blender 脚本和静态出处，未把脚本位置当作已加载 GLB 的屏幕实测。新生成的渲染或真机对照仍可用来验收键槽和实际灯窗位置。

## 源表逐项索引

下表收录 86 个源 ID 的原始 URL。相同 PDF 上不同条目保留各自页锚。相邻条目只在指向同一实物或相近章节时合列。原件中的事实、跨产品类比和未能取得的内容按上文界定。

| 来源组 | 原始条目与 URL | 查阅范围 |
|---|---|---|
| 华硕主板手册 E21902 V3 | [asus.precautions]、[asus.cpuOpen]、[asus.cpuLock]、[asus.ramSlots]、[asus.ramSeat]、[asus.m2]、[asus.m2Spec] | 1-1 安全准备、1-10/11 CPU、1-12/13 内存、1-14/15 M.2、vii 存储资源共享。 |
| 同手册板上接口 | [asus.atxPwr]、[asus.cpuPower]、[asus.fanHeaders]、[asus.frontUsb]、[asus.panel]、[asus.qled] | 1-2 至 1-7 图表；针位、定位键、每座额定值及故障灯。 |
| 华硕中文短版、装机指南及 FAQ | [asus.qledOrder]、[asus.cpuPowerCN]、[asus.firstBoot]、[asus.mbInstall]、[asus.mbInstallSequence]、[asus.standoffFAQ] | C20730 PDF 6/3；V9 首启 86、中文 V9 51–52；中文 V8 印刷 1-35 步骤 5；FAQ II.2。 |
| 华硕元件、槽位、排错 | [asus.am5]、[asus.ramFAQ]、[asus.ledFAQ]、[asus.minimalBoot]、[asus.trainingFAQ]、[asus.rogHandling] | AM5 图、安装与重新就位、Q-LED A–D、最小配置、内存变化后的等待、ROG 拿取图。 |
| 华硕显示与固件 | [asus.boardSpec]、[asus.multiDisplay]、[asus.gpuNoDisplay]、[asus.dualSpec]、[asus.gpuInstall]、[asus.gpuPowerLed]、[asus.bios3281] | 板上与卡上端口、双显示 Q5、重新安装/接好供电、16 针灯表的适用范围、固件字符串/默认项。 |
| BIOS 与存储机械结构 | [asus.fanMonitor]、[asus.waitF1]、[asus.chaFanLimit]、[asus.fanError]、[asus.m2Captive] | 系列 BIOS 75/86/78 页分别为监测、等待和机箱扇下限；CPU Fan Error FAQ；产品页 Removable Captive Screws 结构。 |
| Fractal、Antec | [fractal.north]、[fractal.northSpec]、[fractal.aspect14]、[fractal.aspect12]、[fractal.powerSwitch]、[antec.panelPolarity] | 机箱安装顺序、原配扇、两规格风扇的产品图和参数、开关排查；Antec 印刷 17 的开关/二极管极性是跨机箱的原理旁证。 |
| USB 与电源标准 | [intel.frontUsb3]、[usbif.keyA]、[intel.atxMain]、[intel.psOn]、[atx22] | USB 两种机械接口；电源信号；ATX 2.2 图 2/3 及孔位。Intel 受限 PDF 的实际可读同版已在上表注明。 |
| CORSAIR 电源 | [corsair.rmx]、[corsair.rmxPanel]、[corsair.orientation]、[corsair.safety]、[corsair.cableTypes]、[corsair.noPower]、[corsair.rmxType4]、[corsair.type4Pinout] | RMx 说明和模组面实照、风扇朝向、随附螺丝、电源/显卡线分辨、无电排查、2024 Type 4 兼容及针图。 |
| 其它装机与散热原件 | [intel.build]、[intel.misplacedStandoff]、[intel.film]、[intel.paste]、[phanteks.ampgh]、[noctua.airflow]、[ek.am5] | Intel 装机/工作站手册/散热排查；AMP GH PDF 2 的 Step 01 PRO TIP；Noctua 机箱风道；EK 的 AM5 兼容性。 |
| AMD | [amd.7700x]、[amd.am5]、[amd.tim]、[amd.handling]、[amd.paste]、[amd.cpuTemperature] | 7700X 规格；AMD 906-000736-C 两页；处理器拿取/热应力、换膏（AM4 示例）、温度排查。 |
| 利民原件 | [thermalright.ba120se]、[thermalright.ba120se.size]、[thermalright.ba120se.detail]、[thermalright.tlc12c] | 单页 AMD 栏、规格三视、中文原厂长图的内存避让和安装件、塔扇两面及 4 针 PWM。 |
| 内存与固态厂商 | [kingston.ddr5Training]、[asrock.am5Training]、[kingston.ssdCooling]、[lexar.nm790] | 金士顿 DDR5 初启问答、华擎 AM5 段、SSD 被动散热/安装压力；Lexar 2024-10 规格书第 1 页。 |
| 社区原作 | [community.nm790Faces]、[community.cpuLever]、[community.rogTraining]、[community.tualatin] | TechPorn 实拍 NM790 1 TB；Tom’s Hardware 安装实拍；ROG 版主训练说明；图吧原帖受阻。 |
| 硬件茶谈原视频 | [community.hardwareTea.cpu]、[community.hardwareTea.ram]、[community.hardwareTea.m2]、[community.hardwareTea.board]、[community.hardwareTea.cooler] | P2 CPU、P4 内存、P5 M.2，以及合集 27:18、21:23 两个时间锚。时间锚所属视频已区分。 |

[asus.m2]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=24
[asus.m2Spec]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=7
[asus.m2Captive]: https://www.asus.com/motherboards-components/motherboards/tuf-gaming/tuf-gaming-b650-plus-wifi/#:~:text=Removable%20Captive%20Screws
[lexar.nm790]: https://resources.lexar.com/download/1048/documents/13165/lexar-productsheet-ssd-nm790-en-202410.pdf
[kingston.ssdCooling]: https://www.kingston.com/cn/blog/pc-performance/ssd-cooling-m2-nvme-heatsink
[community.nm790Faces]: https://www.techporn.ph/lexar-nm790-nvme-ssd-review/
[community.hardwareTea.m2]: https://www.bilibili.com/video/BV1bP411K79i/
[asus.qledOrder]: https://dlcdnets.asus.com.cn/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/C20730_TUF_GAMING_B650-PLUS_WIFI_UM_v2_12P_WEB.pdf#page=6
[kingston.ddr5Training]: https://www.kingston.com/en/support/technical/products/desktop-notebook-memory
[intel.atxMain]: https://www.intel.com/content/dam/www/public/us/en/documents/design-guides/resellers-power-supply-design-guide-changes.pdf#page=34
[intel.psOn]: https://edc.intel.com/content/www/us/en/design/ipla/software-development-platforms/client/platforms/alder-lake-desktop/atx-version-3-0-multi-rail-desktop-platform-power-supply-design-guide/2.1/ps-on-required/
[corsair.noPower]: https://www.corsair.com/us/en/explorer/diy-builder/blogs/pc-wont-turn-on-what-you-need-to-try/
[corsair.rmxType4]: https://www.corsair.com/uk/en/explorer/diy-builder/power-supply-units/rmx-atx-31-psus-cable-compatibility/
[corsair.type4Pinout]: https://help.corsair.com/hc/article_attachments/27919596764045
[asus.cpuPowerCN]: https://dlcdnets.asus.com.cn/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/C20730_TUF_GAMING_B650-PLUS_WIFI_UM_v2_12P_WEB.pdf#page=3
[asus.gpuNoDisplay]: https://www.asus.com/support/faq/1016113/
[asus.gpuPowerLed]: https://www.asus.com.cn/support/faq/1049767/
[asus.bios3281]: https://dlcdnets.asus.com/pub/ASUS/mb/BIOS/TUF-GAMING-B650-PLUS-WIFI-ASUS-3281.zip
[asus.fanMonitor]: https://dlcdnets.asus.com/pub/ASUS/mb/13MANUAL/PRIME_PROART_TUF_GAMING_AMD_AM5_Series_BIOS_EM_WEB_EN.pdf#page=75
[asus.waitF1]: https://dlcdnets.asus.com/pub/ASUS/mb/13MANUAL/PRIME_PROART_TUF_GAMING_AMD_AM5_Series_BIOS_EM_WEB_EN.pdf#page=86
[asus.chaFanLimit]: https://dlcdnets.asus.com/pub/ASUS/mb/13MANUAL/PRIME_PROART_TUF_GAMING_AMD_AM5_Series_BIOS_EM_WEB_EN.pdf#page=78
[asus.minimalBoot]: https://www.asus.com/support/faq/1042632/
[asus.boardSpec]: https://www.asus.com/motherboards-components/motherboards/tuf-gaming/tuf-gaming-b650-plus-wifi/techspec/
[amd.7700x]: https://www.amd.com/en/products/processors/desktops/ryzen/7000-series/amd-ryzen-7-7700x.html
[asus.multiDisplay]: https://www.asus.com/support/faq/1045574/
[amd.cpuTemperature]: https://www.amd.com/en/resources/support-articles/faqs/PIBRMATS3.html
[asus.firstBoot]: https://dlcdnets.asus.com/pub/ASUS/mb/13MANUAL/E_MB_Installation_Guide_EM_WEB.pdf#page=86
[asus.precautions]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=11
[asus.cpuOpen]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=20
[asus.cpuLock]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=21
[asus.ramSlots]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=22
[asus.ramSeat]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=23
[asus.ramFAQ]: https://www.asus.com.cn/support/faq/1047257/
[asus.trainingFAQ]: https://www.asus.com.cn/support/faq/1014276/
[asrock.am5Training]: https://www.asrock.com/microsite/PCInstallationGuide/Memory.html
[asus.qled]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=17
[asus.am5]: https://www.asus.com.cn/support/faq/1047659/
[asus.ledFAQ]: https://www.asus.com.cn/support/faq/1042678/
[amd.am5]: https://m.media-amazon.com/images/I/A1f5tpBqbmL.pdf#page=1
[amd.handling]: https://www.amd.com/en/resources/support-articles/faqs/CPU-100.html
[asus.rogHandling]: https://rog-forum.asus.com/t5/faqs-gpu-psu/rog-edition-20-full-system-build-guide/ta-p/1154185
[community.hardwareTea.cpu]: https://www.bilibili.com/video/BV1hg411J7Zv/
[community.hardwareTea.ram]: https://www.bilibili.com/video/BV1fD4y1h7aK/
[community.cpuLever]: https://www.tomshardware.com/how-to/install-a-cpu
[community.rogTraining]: https://rog-forum.asus.com/t5/amd-800-series/understanding-memory-training-on-amd-am5-motherboards-q-code-15/td-p/1099400
[community.tualatin]: https://tieba.baidu.com/p/8565784721
[fractal.aspect12]: https://www.fractal-design.cn/products/fans/aspect/aspect-12-pwm/black/
[asus.panel]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=16
[asus.frontUsb]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=14
[fractal.aspect14]: https://www.fractal-design.cn/products/fans/aspect/aspect-14-pwm/black/
[fractal.powerSwitch]: https://support.fractal-design.com/support/solutions/articles/143523-trouble-shooting-computer-does-not-start
[antec.panelPolarity]: https://images10.newegg.com/UploadFilesForNewegg/itemintelligence/Antec/One_Manual_EN1401390318728.pdf#page=17
[intel.frontUsb3]: https://www.intel.sg/content/dam/doc/technical-specification/usb3-internal-connector-cable-specification.pdf
[usbif.keyA]: https://www.usb.org/sites/default/files/USB3p1_Front_Panel_CabCon_Implment_Doc_Rev1p1.pdf#page=10
[corsair.cableTypes]: https://www.corsair.com/us/en/explorer/diy-builder/power-supply-units/which-psu-cables-go-where/
[asus.gpuInstall]: https://www.asus.com/us/support/faq/1047391/
[asus.dualSpec]: https://www.asus.com.cn/motherboards-components/graphics-cards/dual/dual-rtx5060ti-o16g/techspec/
[asus.atxPwr]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=12
[corsair.rmxPanel]: https://d1q3zw97enxzq2.cloudfront.net/images/RM850x_RENDERS_10.width-540.format-webp.webp
[asus.cpuPower]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=13
[phanteks.ampgh]: https://www.phanteks.com/manuals/AMP_GH_Installation_Guide_v1.1.pdf#page=2
[fractal.north]: https://assets.fractal-design.com/files/uxzbxy2o/production/6f9ccb3a36843c7b3e696a62dfa5e7370db78da7.pdf
[corsair.rmx]: https://www.corsair.com/uk/en/explorer/diy-builder/power-supply-units/corsair-rmx-series/
[corsair.orientation]: https://www.corsair.com/us/en/explorer/diy-builder/power-supply-units/psu-fan-up-or-down-how-to-mount-your-psu/
[corsair.safety]: https://www3.corsair.com/software/ZENDESK/assets/Corsair/Safety_Leaflets/49_001611_AP_WW_PSU_Safety_and_Compliance_Information_Leaflet_Web.pdf#page=3
[fractal.northSpec]: https://assets.fractal-design.com/files/uxzbxy2o/production/23a01a08f4b1cecd7b3efda20f85d8dcee09d891.pdf#page=5
[asus.mbInstall]: https://dlcdnets.asus.com/pub/ASUS/mb/13MANUAL/C_MB_Installation_Guide_EM_WEB.pdf#page=52
[asus.standoffFAQ]: https://servers.asus.com.cn/support/faq/detail/1056516
[intel.misplacedStandoff]: https://cdrdv2-public.intel.com/840470/d36222004_s5000xvn_user_guide.pdf#page=64
[asus.mbInstallSequence]: https://dlcdnets.asus.com/pub/ASUS/server/WS660_SFF/Manual/SChinese_MB_installation_guide_V8.pdf#page=41
[community.hardwareTea.board]: https://www.bilibili.com/video/BV1BG4y137mG/?t=1638
[intel.build]: https://www.intel.com/content/www/us/en/gaming/resources/how-to-build-a-gaming-pc.html
[atx22]: https://staffdroid.ru/wp-content/uploads/2025/05/atx2_2.pdf#page=10
[thermalright.ba120se]: https://download.thermalright.com/manuals/BURSTASSASSIN120SE.pdf#page=1
[thermalright.ba120se.size]: https://www.thermalright.com/product/burst-assassin-120-se/
[thermalright.ba120se.detail]: https://thermalright.com.cn/upload/97f8c621356646b7bde91ff87c651cbd.jpg
[thermalright.tlc12c]: https://www.thermalright.com/product/tl-c12c/
[amd.paste]: https://www.amd.com/en/resources/support-articles/faqs/cpu-7.html
[amd.tim]: https://m.media-amazon.com/images/I/A1f5tpBqbmL.pdf#page=2
[ek.am5]: https://www.ekwb.com/news/all-am5-compatible-cpu-cooling-products-by-ek-available-for-preorder/
[asus.fanHeaders]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=12
[asus.fanError]: https://www.asus.com.cn/support/faq/1006064/
[intel.paste]: https://www.intel.com/content/www/us/en/gaming/resources/how-to-apply-thermal-paste.html
[intel.film]: https://www.intel.com/content/www/us/en/support/topics/wizard-overheating-processors.html
[noctua.airflow]: https://www.noctua.at/en/support/faqs/airflow-guide-setup-ideas
[community.hardwareTea.cooler]: https://www.bilibili.com/video/BV1BG4y137mG/?t=1283
[pcb]: https://dlcdnwebimgs.asus.com/gain/d52e1dd0-6b0b-4c62-a625-01c5e41a8b07/
[chainPic]: https://www.fractal-design.cn/app/uploads/2021/05/Aspect-4-pin-PWM-1-1200x1200.jpg
[rearPic]: https://www.fractal-design.cn/app/uploads/2021/05/Aspect-12-PWM-Black-Rear-1200x1200.jpg
[usbIntelCN]: https://www.intel.cn/content/dam/doc/technical-specification/usb3-internal-connector-cable-specification.pdf#page=19
[rockerPic]: https://d1q3zw97enxzq2.cloudfront.net/images/RMx_Fan_Speed_Knob.width-2160.png
[atxIntelCN]: https://www.intel.cn/content/dam/www/public/us/en/documents/design-guides/resellers-power-supply-design-guide-changes.pdf#page=34
[biosList]: https://www.asus.com/us/supportonly/tuf%20gaming%20b650-plus%20wifi/helpdesk_bios/
[ramSheet]: https://www.kingston.com/datasheets/KVR48U40BS8-16.pdf#page=1
[northTop]: https://assets.fractal-design.com/images/uxzbxy2o/production/c853c063ef970818a72858edfa9fb8ef0485f080-2560x1810.jpg
[northBlack]: https://www.fractal-design.cn/app/uploads/2023/02/North_Charcoal_TGD_20-Special-IO-1200x1200.jpg
[northLED]: https://www.club386.com/fractal-design-north-case-review-how-to-fashion-a-pc-without-rgb/
[north19]: https://assets.fractal-design.com/files/uxzbxy2o/production/6f9ccb3a36843c7b3e696a62dfa5e7370db78da7.pdf#page=20
[north27]: https://assets.fractal-design.com/files/uxzbxy2o/production/6f9ccb3a36843c7b3e696a62dfa5e7370db78da7.pdf#page=28
[north37]: https://assets.fractal-design.com/files/uxzbxy2o/production/6f9ccb3a36843c7b3e696a62dfa5e7370db78da7.pdf#page=38
[north14]: https://assets.fractal-design.com/files/uxzbxy2o/production/6f9ccb3a36843c7b3e696a62dfa5e7370db78da7.pdf#page=15
[acpi]: https://uefi.org/specs/ACPI/6.5/04_ACPI_Hardware_Specification.html#power-button
[ezManual]: https://dlcdnets.asus.com/pub/ASUS/mb/13MANUAL/PRIME_PROART_TUF_GAMING_AMD_AM5_Series_BIOS_EM_WEB_EN.pdf#page=6
[f1Example]: https://www.asus.com/uk/support/faq/1043819/
[rmx404]: https://www.corsair.com/uk/en/explorer/diy-builder/power-supply-units/rmx-series/
[atxLive]: https://edc.intel.com/content/www/us/en/design/ipla/software-development-platforms/client/platforms/alder-lake-desktop/atx-version-3-0-multi-rail-desktop-platform-power-supply-design-guide/2.1/main-power-connector-required/
[cpuLimit]: https://dlcdnets.asus.com/pub/ASUS/mb/13MANUAL/PRIME_PROART_TUF_GAMING_AMD_AM5_Series_BIOS_EM_WEB_EN.pdf#page=77
[standoffGlobal]: https://www.asus.com/support/faq/1056516/
[dualZero]: https://www.asus.com/motherboards-components/graphics-cards/dual/dual-rtx5060ti-o16g/
[harwin2]: https://www.harwin.com/products/M20-1060200
[harwin10]: https://www.harwin.com/products/M20-1070500
