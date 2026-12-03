# AM5 主板、CPU、内存与 M.2 固态的参照产品

本次参照华硕 **TUF GAMING B650-PLUS WIFI**。华硕中国列有这个具体型号，京东也有对应商品，官网可直接下载带装配图的用户手册。这块 ATX 主板有四个 DDR5 插槽和 CPU、DRAM、VGA、BOOT 四个 Q-LED 指示灯，能覆盖这次装配与排错演练。[华硕中国规格页][spec] · [京东型号页][retail] · [手册下载页][support]

## 装配依据

资料核对日期为 2026-11-24。以下华硕页码使用印刷页码。英文用户手册是 **E21902，Revised Edition V3，2023 年 4 月**。AMD 资料是 AMD 编写的盒装 AM5 处理器安装折页 **906-000736-C，© 2022**，链接为零售商托管的原版 PDF。折页第 1 页同时画有处理器和散热器，处理器部分的标题是 “Installation Instructions for AM5 CPUs”。[华硕手册版本页][edition] · [AMD 盒装安装折页][amd]

| 要核对的动作或现象 | 本型号上的做法 | 出处 |
| --- | --- | --- |
| 断电与拿取 | 关机，关闭电源并拔下电源线。拿零件前先做好防静电措施，例如佩戴正确接地的防静电腕带。握边缘，避开触点。 | [手册 1-1、1-10][before] · [华硕 CPU 安装说明，AMD 小节][cpu-faq] |
| 打开插槽 | 握住靠内存一侧的压杆末端，轻压并向插槽外侧脱钩，一直握住末端慢慢抬起。载板连同保护盖一起翻开，勿先抠盖。针脚此时已露出，避免触碰。 | [手册 1-10，页首红叉、图 1–2][cpu-open] · [华硕 AM5 步骤 1、2、5][cpu-faq] · [硬件茶谈 P2][tea-cpu] |
| 放入前的检查 | 只拿 CPU 边缘，不碰底面触点或插槽针脚。先目视检查有无歪针、异物，发现异常先停手。更换处理器前核对主板支持列表与最低 BIOS 版本，装好后 CPU 灯持续亮时也要核对兼容性。 | [华硕排障第 2 项](https://www.asus.com/support/faq/1042632/) · [手册 1-1][before] · [华硕 Q-LED 排错，A 节第 2、3 项][led-faq] · [华硕 ROG 指南，第 2 部分步骤 4][rog-handling] |
| 放入处理器 | 握住 CPU 边缘，三角对三角、两处豁口对准凸起，垂直轻放。目视确认四角平正，有一角翘起就垂直提起重对。勿在座内晃动或平推。 | [AMD 折页第 1 页，处理器图 3][amd] · [手册 1-11，图 3][cpu-lock] · [华硕 AM5 安装步骤 3][cpu-faq] · [硬件茶谈 P2][tea-cpu] |
| 合载板、扣压杆、收保护盖 | 确认 CPU 平正，轻合载板并检查前缘舌片对正。按下压杆，勾回挂钩再松手。首次装好后取走自动顶出的保护盖，留作日后寄修。返修时没有盖也按同样方法锁紧。 | [手册 1-11，图 4–5][cpu-lock] · [华硕 AM5 安装图 4–5、问答 3][cpu-faq] · [硬件茶谈 P2][tea-cpu] |
| 载板前缘与压杆阻力（提示） | 本板图示的前缘舌片在压杆靠转轴的弯起段下方，不是插到螺丝下面。扣杆时可能有阻力；卡住先检查 CPU 是否放平、载板舌片是否对正，不硬压。未给出该板的合格力度。 | [手册 1-11，图 3–5][cpu-lock] · [Tom’s Hardware 的 AM5 实装，锁紧小节][cpu-lever] |
| 内存型号和推荐槽位 | 从 CPU 向外依次为 DIMM_A1、DIMM_A2、DIMM_B1、DIMM_B2。单根 DDR5 内存推荐 A2，双根推荐 A2 和 B2。演练中的两根同款内存可以互换。返修按实际槽位找到未到位的那根，均匀压实两端。 | [手册 1-2 布局图][layout] · [手册 1-12，通道表及推荐组合图][ram-pair] |
| 拿取内存 | 拿两侧边缘，不要摸底边金手指。ROG 指南只引用拿取段落；卡扣数量按本板手册。 | [手册 1-1][before] · [华硕 ROG 指南，第 14 部分步骤 2][rog-handling] |
| 装入和取出内存 | 本板用台式 DDR5，缺口对不上就停手检查方向与代际，DDR4 不能装入。每槽只有靠板顶的一端有活动卡扣。向外打开卡扣，对准金手指缺口和槽内凸起，垂直放入。两手拇指同时按住内存两头，均匀地把整根内存压到底。活动卡扣自动合上后，立即检查这根内存的固定端和活动端都已到底、上沿平正。断电拔线后，向外拨开靠主板顶边的活动卡扣。握住内存两端边缘，沿垂直主板的方向直直取出。 | [手册 1-13，图 2A、2B 及拆卸图][ram-seat] · [硬件茶谈 P4 约 0:45–1:28][tea-ram] · [Q-LED 排错，B 节第 1 项正误对比][led-faq] · [华硕内存安装说明][ram-faq] |
| 缺 CPU 或内存 | 缺处理器的演示也缺塔体，通电前暂停并列出处理器缺项。空插座返修时按当前状态抬杆、开载板，再放 CPU。散热器装好但没有内存时，演练停在 DRAM 检查。华硕将 CPU 灯持续亮列为缺少 CPU 或 CPU 异常的排查入口，DRAM 灯同理。灯号提供排查方向，单靠灯号不能确诊。 | [手册 1-7，第 19 项][qled] · [华硕 Q-LED 排错，A、B 节][led-faq] |
| CPU 已放入但扣具未锁紧 | 扣具未锁的演示也未装塔体。模拟在通电前停下，提示断电、检查 CPU 是否平正、合好载板并扣紧压杆。手册确认锁紧步骤，未给出这种状态对应的固定灯号，真机开机后果标为提示。 | [手册 1-11，图 4–5][cpu-lock] · [华硕 AM5 安装图 3–5][cpu-faq] |
| 内存未按到底 | 演练在内存检查停下。真机有时仍可启动，只认到一根、显示容量变少是可能情形，不是诊断结论。能开机时在 BIOS 的 EZ Mode → DRAM Status 核对各槽；若少认，先断电再重插。 | [手册 1-13][ram-seat] · [华硕 Q-LED 排错，B 节第 1 项][led-faq] · [华硕内存安装说明，问答 1][ram-faq] |
| DDR5 首次开机或换条后（提示） | 训练期间可能较久没有画面，请先等待。演练只在 DRAM 阶段提示训练，黄灯和时长为示意。训练完成才记住，重新装机或更换内存配置后重新训练。持续没有进展再按本板手册排查。华硕 FAQ 说明换内存后训练可黑屏；华擎确认 AM5 首次 POST 较长且随配置变化；ROG 版主说明 DRAM 灯和不要中断。均非本型号的固定时限，灯亮也不等于一定在训练。 | [华硕 FAQ 1014276，内存训练情形][training-faq] · [华擎装机指南，AMD AM5 的 B 项][asrock-training] · [ROG 版主，What should you do?][rog-training] |
| 两根未占 A2、B2 | A1+A2 或 B1+B2 是同一通道。其余跨通道组合中，本板推荐 A2+B2。单根首选 A2。手册给出了通道分组和推荐插法，没有给其他每一组槽位规定启动结果或性能损失，演练以已确认的槽位组合给出装配提醒。 | [手册 1-12][ram-pair] |
| 真机通电 | AMD 要求完整安装散热器后再通电。本演练在没有塔体或两颗弹簧螺丝都没咬合时暂停通电。底膜未揭、没有硅脂、弹簧螺丝未压到底或没有塔扇时，仍可演练到 BIOS。真机不要这样通电，先关机断电，排除缺项。教学简图的 CPU 温度显示“—”。 | [AMD 折页第 1 页，警告第 3 项][amd] · [AMD 官网，Thermal Overstress][amd-handling] · [利民 BA120 SE 安装折页](https://download.thermalright.com/manuals/BURSTASSASSIN120SE.pdf#page=1) |

## 开机自检与显示器

接好并检查机内线后，可先试机再装侧板，也可先装侧板再从机外接显示线和市电。装回时让侧板下沿的凸耳对准机箱下缘的槽，再把玻璃侧板放平、推回并拧紧。把显示线接显卡（RTX PRO 6000 工作站版用 DP），未接市电而翘板在 I 时，先拨回 O，再接机尾电源线。墙插一端在演练里已接好。把翘板拨到 I，按机箱顶部的开机键，查看开机面板的自检结果。已开机再短按时，动作取决于系统设置。本演练断电请拨 O，装拆前拔下市电。[North 手册，第 11 页][case-panels] · [华硕主板安装指南 §1.16，第 86 页](https://dlcdnets.asus.com/pub/ASUS/mb/13MANUAL/E_MB_Installation_Guide_EM_WEB.pdf#page=86) · [ACPI 电源按钮](https://uefi.org/specs/ACPI/6.5/04_ACPI_Hardware_Specification.html#power-button)

本机以 RM850x 的原配 Type 4 主线、North 的 Power SW 和华硕 3281 固件为参照。按开机键前，主板 24 针、电源端 18 针与 10 针、PWRBTN# 与 GND 都要接好，交流电源线要接通，翘板要在 I。面板列出所有已知断点。[本代 Type 4 兼容说明][rm-type4] · [Type 4 针图][type4-map] · [Intel PS_ON#][ps-on] · [本板 PANEL 针图][panel-pins] · [Intel 主板 24 针信号表][atx-main-web]

主板已落平时，板下多余金属柱可能碰到引脚或焊点，造成短路。模拟在通电前停下，拔下电源线、取板移柱后再装回。[华硕多余螺丝柱排查](https://www.asus.com/support/faq/1056516/) · [Intel 错柱风险，第 46 页](https://cdrdv2-public.intel.com/840470/d36222004_s5000xvn_user_guide.pdf#page=64)

主机得电后，演练按 CPU、DRAM、VGA、BOOT 顺序展示正常自检。先检查 ATX_12V_1 的完整 8 针，旁边的 4 针可选。供电要求已确认，缺 EPS 时的停机表现仅作提示。风扇慢速动画只示意接线和转向。[本板 Q-LED 顺序](https://dlcdnets.asus.com.cn/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/C20730_TUF_GAMING_B650-PLUS_WIFI_UM_v2_12P_WEB.pdf#page=6) · [本板 Q-LED 颜色](https://www.asus.com/motherboards-components/motherboards/tuf-gaming/tuf-gaming-b650-plus-wifi/techspec/) · [华硕 CPU 供电说明](https://dlcdnets.asus.com.cn/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/C20730_TUF_GAMING_B650-PLUS_WIFI_UM_v2_12P_WEB.pdf#page=3)

| HDMI 接线与独显状态 | 演练画面 |
| --- | --- |
| 无独显，HDMI 接主板 | 其余正常时，7700X 核显输出 BIOS。 |
| 独显就绪 | 接显卡可见 BIOS。只接主板时无信号。本演练按 3281 固件默认优先独显，固件设置可以改变。 |
| 独显供电不全或未插实 | 接独显或主板时，本次均无信号。主板输出取决于固件探测，可能有画面。断电后复查显卡与 8 针供电。 |

3281 的 Setup 表中，Primary Video Device 默认 PCIE Video，Integrated Graphics 默认 Auto。模块及偏移见[审查 C 的固件解析记录](review-2026-12-C.md#实际打开的一手依据)。显示器自身的“无信号”提示因机型而异。接线解释在面板上。[7700X 核显规格](https://www.amd.com/en/products/processors/desktops/ryzen/7000-series/amd-ryzen-7-7700x.html) · [本板 3281 固件](https://dlcdnets.asus.com/pub/ASUS/mb/BIOS/TUF-GAMING-B650-PLUS-WIFI-ASUS-3281.zip) · [本板 BIOS 下载页][bios-list] · [华硕多显示器 FAQ Q5](https://www.asus.com/support/faq/1045574/) · [华硕显卡无画面排查](https://www.asus.com/support/faq/1016113/)

真机开机时按 Del 或 F2 进入，本演练自动进入 BIOS 教学简图。CPU_FAN 未检测到转速时，固件可能报错并等待 F1。组合画面为教学重绘（hint）。按屏幕提示按 F1 进入设置，在 Monitor 核对转速，无读数时可能显示 N/A。还没到这个阶段时，面板只指出 CPU_FAN 接线缺项。风扇接线按主板丝印列出，串接的两把前扇应分别目视检查。[首次开机 §1.16](https://dlcdnets.asus.com/pub/ASUS/mb/13MANUAL/E_MB_Installation_Guide_EM_WEB.pdf#page=86) · [系列 BIOS 手册，EZ Mode](https://dlcdnets.asus.com/pub/ASUS/mb/13MANUAL/PRIME_PROART_TUF_GAMING_AMD_AM5_Series_BIOS_EM_WEB_EN.pdf#page=6) · [风扇监测页](https://dlcdnets.asus.com/pub/ASUS/mb/13MANUAL/PRIME_PROART_TUF_GAMING_AMD_AM5_Series_BIOS_EM_WEB_EN.pdf#page=75) · [CPU 转速下限，PDF 77](https://dlcdnets.asus.com/pub/ASUS/mb/13MANUAL/PRIME_PROART_TUF_GAMING_AMD_AM5_Series_BIOS_EM_WEB_EN.pdf#page=77) · [F1 错误等待设置](https://dlcdnets.asus.com/pub/ASUS/mb/13MANUAL/PRIME_PROART_TUF_GAMING_AMD_AM5_Series_BIOS_EM_WEB_EN.pdf#page=86)

没有 SSD 时仍可进 BIOS，BOOT 黄绿灯可能常亮。盘在槽口先推到底，插到底后压平并锁住盘尾，锁好再装回散热片。Storage Information 列出识别到的盘，Boot Priority 另列可启动项。[华硕启动设备检查 D 节](https://www.asus.com.cn/support/faq/1042678/) · [M.2 安装图][m2-fit] · [EZ Mode 示例](https://dlcdnets.asus.com/pub/ASUS/mb/13MANUAL/PRIME_PROART_TUF_GAMING_AMD_AM5_Series_BIOS_EM_WEB_EN.pdf#page=6)

显卡落座后要拧紧挡板螺丝，电源入仓后要锁紧转接框。关机断电后固定好再搬动。后扇贴上后拧紧四角，塔扇两侧钢丝扣都要扣进凹槽。固定好再通电。[显卡安装 I.3][gpu-install] · [North 机尾转接框][case-panels] · [North 后扇固定图](https://assets.fractal-design.com/files/uxzbxy2o/production/6f9ccb3a36843c7b3e696a62dfa5e7370db78da7.pdf#page=28) · [利民风扇钢丝扣](https://download.thermalright.com/manuals/BURSTASSASSIN120SE.pdf#page=1)

## 社区教程采用了哪些提示

| 来源及定位 | 用在演练中的提示 | 核实依据 |
| --- | --- | --- |
| 硬件茶谈：[合集][tea]、[P2 AMD CPU][tea-cpu]、[P4 内存][tea-ram]。 | CPU 步骤直达 P2。下压、外拨、抬杆，勾起载板下沿、扶板压杆、锁紧时弹盖的连续动作见合集 07:51–08:38。内存步骤与未插实提示直达 P4。 | 合集示范用微星主板，逐段动作见[学习笔记 §1](../research/硬件茶谈装机教程-学习笔记.md)。本板的扣具、保护盖和内存卡扣分别按[手册 1-10][cpu-open]、[1-11][cpu-lock] 和 [1-13][ram-seat] 核对。 |
| 单端和双端 DIMM 卡扣 | 本板按手册操作靠板顶的一端。其他主板先确认活动端数，两端可动时先打开两端。 | [手册 1-13][ram-seat] · [华硕内存 FAQ][ram-faq] · [硬件茶谈 P4 约 0:48][tea-ram] |

硬件操作以参照主板手册和 AMD 安装资料优先。官方资料能确认的事实，或两份独立可靠社区资料一致且与官方资料相符的事实，可标为 `confirmed`。单一社区来源的经验只作 `hint`。同一作者的完整视频和分集计为一份来源。

## 给建模用的布局读数

面对主板元件面，后置 I/O 在左，内存槽纵向排列。以 PCB 左上角为原点，向右为横坐标，向下为纵坐标。板宽 244 mm、板高 305 mm 为厂商标注值。按 1-2 页图中 PCB 四边分别缩放至这两个尺寸，再读取插槽中心。下表取整至毫米，每个中心坐标均为**估算**，仅供场景定位。[手册 1-2，带外形尺寸的俯视图][layout] · [华硕中国规格页][spec]

| 中心点 | 距左边缘（mm，估算） | 距上边缘（mm，估算） |
| --- | ---: | ---: |
| CPU 插槽中心 | 128 | 91 |
| DIMM_A1 | 185 | 84 |
| DIMM_A2 | 194 | 84 |
| DIMM_B1 | 204 | 84 |
| DIMM_B2 | 213 | 84 |

打开活动卡扣，握住内存两端对准缺口，垂直放入。两端同时均匀下压，出现偏斜或异常阻力就停手重对。每根装好后立即检查卡扣回位、固定端插到底、上沿平正。拆卸时拨开活动端，松脱后握住两端垂直主板取出。[硬件茶谈 P4 约 1:01–1:27][tea-ram] · [手册 1-13][ram-seat]

塑料保护盖在锁好压杆时顶起，之后可以拿走。带盖和去盖时的倾角、压平行程及保护盖顶起距离均为动画表现值。[手册 1-11][cpu-lock] · [华硕 FAQ 1047659，AM5 步骤 5][cpu-faq]

## 模型尺寸与定位特征

| 部件 | 建模尺寸与读图方法 | 出处 |
| --- | --- | --- |
| 主板 | PCB 为 305 × 244 mm，本项目约定板厚 1.6 mm。后置 I/O、两组供电散热片、两片 M.2 散热片、PCIe 长槽和芯片组按布局图及元件面照片定位。扣具、连接器、散热片的高度和局部轮廓为估算。 | [手册 1-2][layout] · [华硕元件面产品图][board-photo] |
| AM5 CPU | 模型以 AM5 标称 40 × 40 mm 作外廓，未取得桌面版 7700X 封装公差图。按 AMD 折页标出的插槽顶边朝上时，CPU 和插槽的 Pin 1 均在左上角。顶盖边缘的八个开口及基板上下边缘靠左偏置的两个定位缺口参照实物正面图。厚度、缺口半径、顶盖台阶与电容位置为估算。 | [封装尺寸][package-size] · [AMD 安装图 3][amd] · [Ryzen 7 7700X 实物正面图][cpu-photo] |
| DDR5 UDIMM | 金士顿 KVR48U40BS8-16 的 PCB 宽 133.35 mm、高 31.25 mm。从八颗芯片面看，金手指朝下，缺口中心距左边 68.10 mm，槽宽 1.50 mm，最高处距接合面 3.85 mm。装入 B650 或 Z790 后，四个槽的隔键均向板底固定端偏移约 1.4 mm，长触点排靠板顶活动扣。两面的 288 个触点按正反视图分组，触点宽度与倒角、散热马甲和卡扣细部为估算。马甲是演练用通用低矮外形。 | [金士顿规格书，Rev. B，第 1–2 页][ddr5-drawing] · [B650 元件面原照](https://dlcdnwebimgs.asus.com/gain/d52e1dd0-6b0b-4c62-a625-01c5e41a8b07/) |
| FURY Beast | KF560C30BBEK2-32 和 -64 的马甲高 34.9 mm。正读品牌、金手指朝下时，缺口在中线左边。首启采用 JEDEC 4800 MT/s，6000 MT/s 对应 XMP/EXPO。装内存侧风扇时确认 A2、B2 已扣好，扇框与钢丝扣均未压住马甲。 | [32 GB 图纸](https://www.kingston.com/datasheets/KF560C30BBEK2-32.pdf#page=2) · [64 GB 规格](https://www.kingston.com/datasheets/KF560C30BBEK2-64.pdf) · [Z790 元件面原照](https://dlcdnwebimgs.asus.com/gain/391f8852-89ee-4429-bf08-48b3be125099/) |
| Core i5-14400F / i7-14700K | Pin 1 在左下。两短边的定位缺口上下同列，两列整体偏向右侧。轻放前目视检查插座和处理器接触面。歪针或有异物就停手。扶住抬起的杆，从侧面取下细长护套。保留首次锁紧时弹出的 PnP 盖，寄修空插座时装回。 | [Intel 740518 图 2-1](https://edc.intel.com/output/DownloadPdfDocument?id=6542#page=9) · [华硕安装图](https://dlcdnets.asus.com/pub/ASUS/mb/LGA1700/TUF_GAMING_Z790-PLUS_WIFI/E21279_TUF_GAMING_Z790-PLUS_WIFI_UM_WEB.pdf#page=36) · [寄修要求](https://dlcdnets.asus.com/pub/ASUS/mb/LGA1700/TUF_GAMING_Z790-PLUS_WIFI/E21279_TUF_GAMING_Z790-PLUS_WIFI_UM_WEB.pdf#page=16) |
| Z790 固件和显示 | i7-14700K 的 B-0 和 i5-14400F 的 B-0、C-0 均自 BIOS 1205 起验证。换装前再查后续正式版的稳定性更新。14400F 没有核显。缺独显时断电装卡、接好供电，再把显示线接到显卡。 | [CPU 支持清单](https://www.asus.com/uk/motherboards-components/motherboards/tuf-gaming/tuf-gaming-z790-plus-wifi/helpdesk_qvl_cpu/) · [固件更新](https://www.asus.com/motherboards-components/motherboards/tuf-gaming/tuf-gaming-z790-plus-wifi/helpdesk_bios/) · [Intel F 系列说明](https://www.intel.com/content/www/us/en/support/articles/000027144/processors/intel-core-processors.html) |
| Ryzen 5 9600X / Ryzen 7 9800X3D | 演练的 B650 使用 BIOS 3281。更换这两颗 Ryzen 9000 前，先核对实板完整型号、当前 BIOS 和对应 CPU 支持记录。顶盖显示完整型号，省略批次码。 | [CPU 支持清单](https://www.asus.com/us/supportonly/tuf%20gaming%20b650-plus%20wifi/helpdesk_cpu/) · [BIOS 更新记录](https://www.asus.com/motherboards-components/motherboards/tuf-gaming/tuf-gaming-b650-plus-wifi/helpdesk_bios/) |
| BA120 SE 的 LGA1700 扣具 | 保留插座加固件，把 C 背板四角滑块推到 1700 位置，对较大孔距。正面套蓝 M，D 的连通孔选靠外一瓣，螺柱朝上。真机从配件包取 E 螺丝。再次安装塔体前，先清除顶盖和底座的旧膏，待两面干燥后重涂。 | [利民折页](https://download.thermalright.com/manuals/BURSTASSASSIN120SE.pdf#page=1) · [Intel 导热材料说明](https://www.intel.com/content/www/us/en/support/articles/000005576/processors.html) |

[board-photo]: https://dlcdnwebimgs.asus.com/files/media/7f358aac-d2d6-4dd0-8fba-dea85469a22e/V1/img/spec-performance.png
[package-size]: https://en.wikipedia.org/wiki/Socket_AM5
[cpu-photo]: https://tpucdn.com/cpu-specs/images/chips/2848-front.jpg
[ddr5-drawing]: https://www.kingston.com/datasheets/KVR48U40BS8-16.pdf#page=2
[spec]: https://www.asus.com.cn/motherboards-components/motherboards/tuf-gaming/tuf-gaming-b650-plus-wifi/techspec/
[retail]: https://item.jd.com/product/sreCqLXzNMSxTsyy03hfhA.html
[support]: https://www.asus.com/motherboards-components/motherboards/tuf-gaming/tuf-gaming-b650-plus-wifi/helpdesk_manual/
[edition]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=2
[before]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=11
[layout]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=12
[qled]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=17
[cpu-open]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=20
[cpu-lock]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=21
[ram-pair]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=22
[ram-seat]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=23
[cpu-faq]: https://www.asus.com.cn/support/faq/1047659/
[led-faq]: https://www.asus.com.cn/support/faq/1042678/
[amd]: https://m.media-amazon.com/images/I/A1f5tpBqbmL.pdf#page=1
[amd-handling]: https://www.amd.com/en/resources/support-articles/faqs/CPU-100.html
[ram-faq]: https://www.asus.com.cn/support/faq/1047257/
[rog-handling]: https://rog-forum.asus.com/t5/faqs-gpu-psu/rog-edition-20-full-system-build-guide/ta-p/1154185
[cpu-lever]: https://www.tomshardware.com/how-to/install-a-cpu
[training-faq]: https://www.asus.com.cn/support/faq/1014276/
[asrock-training]: https://www.asrock.com/microsite/PCInstallationGuide/Memory.html
[rog-training]: https://rog-forum.asus.com/t5/amd-800-series/understanding-memory-training-on-amd-am5-motherboards-q-code-15/td-p/1099400
[tea]: https://www.bilibili.com/video/BV1BG4y137mG/?t=393
[tea-cpu]: https://www.bilibili.com/video/BV1hg411J7Zv/
[tea-ram]: https://www.bilibili.com/video/BV1fD4y1h7aK/

## M.2 固态

核对日期为 2026-11-26。下表的板上方位沿用 1-2 页布局图（元件面朝上，后置 I/O 在左）。1-14 页下半部是安装示意图，接口画在左边。把这张图在纸面内旋转 180°，就能对上本板 M.2_1 的接口与 2280 孔。[布局图 1-2][layout] · [安装图 1-14][m2-fit] · [拆去散热片的同型号实拍][m2-bare]

| 项目 | 依据与模型取值 |
| --- | --- |
| 槽位 | CPU 与第一根 PCIe 长槽之间的短散热片盖 M.2_1，板底的长片共盖 M.2_2、M.2_3。搭配 Ryzen 7000 或 9000 时，M.2_1 直连 CPU，支持 PCIe 5.0 ×4、Key M、2242/2260/2280。下方 PCIEX16_2 为物理 x16 长槽，经 B650 芯片组最高工作在 PCIe 4.0 ×4。装入 M.2_3 后整条 PCIEX16_2 停用，本例 SSD 位于 M.2_1。见[扩展槽表 vi][pcie-spec]、[布局图 1-2][layout]、[手册 1-4 第 6 项][m2-spec]、[手册 vii 存储规格][m2-summary]、[当前 Storage 规格](https://www.asus.com/us/motherboards-components/motherboards/tuf-gaming/tuf-gaming-b650-plus-wifi/techspec/)及[同板实拍][m2-covers]。 |
| 散热片与螺丝 | 短片两端各一颗十字螺丝。左端对着 2280 固定柱，右端位于接口外侧、略靠 CPU，旁边另有通向主板安装孔的开孔。用十字螺丝刀完全拧松两颗再提起。1-15 第 6 步要求用原螺丝装回。华硕本型号产品页列出可拆式防脱螺丝，模型按正常拆散热片时两颗随片移动。见[1-14 图 1、2][m2-fit]、[1-15 步骤 5、6][m2-cover]、[厂商防脱螺丝说明][m2-diy]及[短片正面实拍][m2-covers]。 |
| Q-Latch | 1-2 页的 2280 孔位于接口左侧。按 1-14 图 C，先让手柄指向远离接口的一侧（板左）。按图 D、E 插入、压住，再从元件面看顺时针转约四分之一圈，偏心压边搭到尾部半圆缺口旁的 PCB 上。方向取自手册，90° 为依图估算。见[布局图 1-2][layout]、[1-14 图 C–E][m2-fit]。 |
| 两层橡胶 | 1-14 图 B 的方形垫位在 2242 与 2260 两孔之间，两层在同一位置。默认橡胶已装，兼容双面固态。单面固态可选装随板小方垫，先揭掉其底部离型纸，再贴到原有橡胶正上方。回盖前另揭散热片导热垫上的膜。演练可跳过附加垫。双面固态禁止叠加。见[1-14 步骤 3B 及方框][m2-fit]、[1-15 备注][m2-cover]、[三个槽的裸板实拍][m2-bare]。 |
| 导热垫与膜 | 导热垫在散热片底面，覆有安装前应揭掉的塑料膜。模型厚度采用手册给出的替换垫建议值 1.25 mm。SSD 自身型号贴纸保留。见[1-15 步骤 4 及备注][m2-cover]、[硬件茶谈 P5][tea-ssd]。 |
| 参照 SSD | 雷克沙 NM790 1 TB，无独立金属散热片。2024-10 英文规格书第 1 页有型号贴纸与金手指照片，第 2 页列 M.2 2280、PCIe Gen4 ×4 及外形 80 × 22 × 2.45 mm。TechPorn 对 1 TB 样品的正反面实拍和说明显示，正面型号贴纸覆盖 NAND 与主控，背面贴有产品及认证标签，没有主要器件。规格书第 2 页将 1 TB 列为单面。见[雷克沙规格书 pp. 1–2][nm790]、[1 TB 实拍，Design, Build and Connectivity][nm790-faces]。 |
| 防呆及尾口 | 以元件面朝上、金手指朝下观察，M 缺口在板中心线左侧 6.125 mm，宽 1.20 mm，对应省去 59–66 位。尾端居中半圆缺口直径 3.50 mm。金手指舌宽 19.85 mm、触点节距 0.50 mm、名义 PCB 厚 0.80 mm。Lexar 规格书给外形，接口细部采用标准机械图。见[SATA-IO Rev. 3.5 图 114，p. 210][m2-key]、[Intelligent Memory 同制式 2280 图纸，pp. 15–16][m2-drawing]。 |

**估算**。将 1-2 页 PCB 缩放至 244 × 305 mm，结合 80 mm 卡长，金手指前缘中点取 (153, 161) mm，2280 固定柱取 (73, 161) mm，左右散热片螺丝取 (73, 161)、(173, 157) mm。橡胶中心在距金手指 51 mm 处。短片轮廓、开孔、表面方格与保护膜拉角按照片或为展示估算。SSD 底面距主板 PCB 上表面 2.8 mm，默认胶及附加胶外形、接口腔与安装余隙、卡扣与螺丝细部、芯片及贴纸的位置和分层高度均为估算。[布局图 1-2][layout] · [安装图 1-14][m2-fit] · [裸板实拍][m2-bare] · [散热片实拍][m2-covers] · [NM790 规格书][nm790]

硬件茶谈 P5 演示约 15–30° 斜插、持续压住盘尾再固定、检查盘与主板平行，以及区分导热垫保护膜和硬盘型号贴纸。模型采用 20°。散热片移开即可斜插固态。压平前须转开尾部卡扣。插槽口行程、拧松圈数与每圈位移均为动作表现的估算值。[硬件茶谈 P5《M.2 固态硬盘的安装方法》][tea-ssd] · [学习笔记 §4.1](../research/硬件茶谈装机教程-学习笔记.md)

[pcie-spec]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=6
[m2-summary]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=7
[m2-spec]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=14
[m2-fit]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=24
[m2-cover]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=25
[m2-diy]: https://www.asus.com/motherboards-components/motherboards/tuf-gaming/tuf-gaming-b650-plus-wifi/#:~:text=Removable%20Captive%20Screws
[m2-bare]: https://www.alktech.co/hubfs/ASUS%20TUF%20GAMING%20B650-PLUS%20WIFI%20v2/M.2%20Slots.jpg
[m2-covers]: https://www.alktech.co/hubfs/ASUS%20TUF%20GAMING%20B650-PLUS%20WIFI%20v2/M.2%20Heatsinks.jpg
[nm790]: https://resources.lexar.com/download/1048/documents/13165/lexar-productsheet-ssd-nm790-en-202410.pdf
[nm790-faces]: https://www.techporn.ph/lexar-nm790-nvme-ssd-review/#:~:text=The%20back%20of%20the%20NM790
[m2-key]: https://sata-io.org/system/files/specifications/SerialATA_Revision_3_5_Gold.pdf#page=210
[m2-drawing]: https://www.mouser.cn/pdfDocs/IntelligentMemory_DS_IM_PCIe_M2_2280_SSD_G2_Silver.pdf#page=15
[tea-ssd]: https://www.bilibili.com/video/BV1bP411K79i/

## 单塔风冷

以利民 Burst Assassin 120 SE 随盒的 TL-C12C、D/F/H/J/K 配件和华硕 TUF GAMING B650-PLUS WIFI 的 AM5 插座为参照。坐标以主板左上角为原点，单位为 mm，x 向右、行号向下。下表列出用于装配和净空的取值。其余未标注的局部圆角、倒角、文字、壁厚、弯曲轨迹、材料色泽和工艺间隙均为按对应图片所作的**估算**。[逐图出处及资料差异](../research/2026-11-26-单塔风冷参照调研.md)

| 零件 | 规格与建模尺寸 |
| --- | --- |
| BA120 SE | 原厂给出鳍片组宽 124、厚 52，从接触面到顶端高 148；六根 Ø6 热管。按俯视图布置两排交错封口，内存侧装扇。塔顶标志长方块朝后置 I/O，两枚小方块朝内存。**估算**鳍片中心向 I/O 偏 3，50 片、片厚 0.36、间距 2.30，最下面一片高 27；两条线扣槽按照片轮廓折入侧边。六条铜色直触带并列，底块约 38.8 × 38。[原厂规格及三视图](https://www.thermalright.com/product/burst-assassin-120-se/) · [裸塔侧视](https://www.thermalright.com/wp-content/uploads/2024/07/6-2.jpg) · [直触底面](https://www.thermalright.com/wp-content/uploads/2024/07/7-2.jpg) |
| 横压板、保护膜 | **估算**两弹簧件中心距 76，压板端开孔，空心螺套旋到中央螺柱；螺距 0.7、行程 4 圈为动画取值。底膜约 39 × 38、厚 0.035，带可抓的翘角。封面给出揭膜要求。[原厂折页，封面及 AMD 下中图](https://download.thermalright.com/manuals/BURSTASSASSIN120SE.pdf#page=1) · [底面实物](https://www.thermalright.com/wp-content/uploads/2024/07/7-2.jpg) |
| TL-C12C 与 K 线扣 | 原厂规格 120 × 120 × 25，4 针 PWM、0.20 A。K 线扣两端先挂入风扇同一侧的上下角孔，再把中段折弯拉进鳍片侧槽。演练已预挂两端。按实物构建九片弯叶、出风面的四条支撑筋、标签和线束。**估算**框中心高于塔底 86，角孔中心距 105、孔径 4.5，导风筒内径 115.4，线扣线径 1.24、开合 17°。风扇安装面与塔体有 0.02 的建模间隙。[TL-C12C 规格及正反面照片](https://www.thermalright.com/product/tl-c12c/) · [扣线实物侧面](https://www.thermalright.com/wp-content/uploads/2024/07/3-2.jpg) |
| 原装挂钩与背板安装点 | 按利民 AMD 上左、上中图，先松四颗原装螺丝，取下两条挂钩座并保留背板。[利民安装折页](https://download.thermalright.com/manuals/BURSTASSASSIN120SE.pdf#page=1) 外侧四孔中心距 54 × 90，背板螺纹 #6-32 UNC，对应螺距 25.4/32 = 0.79375。按实物，黑色挂钩座横跨上下两排，每排两颗十字螺丝。**估算**塑料件长 62、基体高 6.7，原装头径 6.6、杆长 8.22；内侧银框的六瓣螺钉保留。外侧螺丝 2 圈为表现值。[EK 对 AM5 的说明](https://www.ekwb.com/news/all-am5-compatible-cpu-cooling-products-by-ek-available-for-preorder/) · [华硕主板图](https://dlcdnwebimgs.asus.com/files/media/7f358aac-d2d6-4dd0-8fba-dea85469a22e/V1/img/spec-performance.png) |
| H 胶柱、D 支架与 F 螺丝 | 手册列 H ×4、D ×2、F ×4。两件 D 同形，端耳朝内，中央柱向上，两件镜像放置。用每端最外缘的开口对准红色 H 胶柱和背板孔，再穿入 F。四处不能自然对齐时停手复查。**估算**胶柱高 8.5、外径 8.9、内径 5.6，支架厚 1.5，中央柱偏离 AM5 螺丝轴线 11、直径 3.5、高 6.4；F 头径 6.9、杆长 10.8。F 同样用 #6-32 的螺距，2 圈为表现值。[原厂折页，配件 D/F/H、AMD 上右图](https://download.thermalright.com/manuals/BURSTASSASSIN120SE.pdf#page=1) · [原厂“力合”扣具图](https://thermalright.com.cn/upload/97f8c621356646b7bde91ff87c651cbd.jpg) |
| TF4、CPU 上的硅脂 | J 为注射管，宣传图标 TF4。**估算**筒径 9.6、筒长 39、全长 62，管口外径 2.5，持管仰角 48°。两道约 17 × 17 的对角笔画各高 0.16，旧膏约 26 × 26、厚 0.045。细 X 是教学手势提示，原厂折页要求涂膏。断电拆扇，交替松开两颗弹簧螺丝，确认都已脱离螺柱再提塔。若底座仍黏住，停手，按散热器厂商说明解除黏连（hint）。用异丙醇和无绒布分别擦净 CPU 顶盖与塔体底座，待两面干燥再涂。本演练的一次往返手势代表两面均已清洁。[AMD 清洁说明](https://www.amd.com/en/resources/support-articles/faqs/cpu-7.html) · [配件 J 与 AMD 下左图](https://download.thermalright.com/manuals/BURSTASSASSIN120SE.pdf#page=1) · [TF4 管实物](https://thermalright.com.cn/upload/97f8c621356646b7bde91ff87c651cbd.jpg) · [教程涂膏手法](https://www.bilibili.com/video/BV1BG4y137mG/?t=1321) |
| 四孔插头、CPU_FAN、CPU_OPT、AIO_PUMP | 按华硕板图估算三个针排中心分别为 (172,18)、(172,26)、(179,4)。**估算**单排针距 2.54，针身 0.64 方，插头主体 10.5 × 4.7 × 9.7；两条导轨夹住靠 GND 一端的定位舌。板顶三座的舌均在针排上边，向右偏半个针距。按板图为风扇口让位，顶边 VRM 散热片的估算中心为 (123,21.5)、长 84。模型测出的内存净空见模型约定。[华硕手册 1-2，第 4 项](https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=12) · [华硕针图 1-3][fan-pin-layout] · [利民风扇接线图](https://download.thermalright.com/manuals/BURSTASSASSIN120SE.pdf#page=1) |

## 机箱

参照 Fractal Design North Charcoal Black TG Dark 标准版（FD-C-NOR1C-02）。下表尺寸均为 mm，箱体深度从机尾向前量，行号从机顶向下量。侧放后玻璃朝上。逐图根据见[机箱调研 §2、§3、§9](../research/2026-11-26-机箱与电源参照调研.md)。

| 项目 | 参照值与建模取值 |
| --- | --- |
| 箱身与风扇 | 完整外廓深 × 宽 × 高 447 × 215 × 469，裸箱身 433.5 × 215 × 450。前置两把 140，后部预留 120 风扇位。模型的前面板采用素色冲孔钢板。两项标称外廓高度相差 19，模型把这 19 计入脚高，属估算。[North 规格 pp. 5–7][case-spec] |
| 限高 | TG 散热器限高 170，BA120 SE 高 148，名义余量 22。沿用现有板底至塔座 9.6754，将托盘上表面取高 26（**估算**）。假定玻璃外面与外廓齐平，模型取内面距对侧外廓约 212，属估算。[North 手册 p. 32][case-limit] · [塔体几何](#单塔风冷) |
| 托盘 | PCB 左上角距机尾约 20、距机顶约 45。两个走线胶孔外框各约 36 × 125，中心在板坐标 (280, 86)、(280, 228)；均为按图定标的**估算**。模型保留 CPU 背板窗、顶部 EPS 孔和电源罩走线孔。[North 手册 p. 13][case-board] · [North 手册 p. 31][case-profile] |
| 机尾与一体式挡板 | ATX 窗口 158.75 × 44.45，近边高于 PCB 元件面 3.81（ATX 图示板厚 1.57，本模型 1.6）。本板配预装挡板。**估算**挡板片厚 1，四周各缩进 0.85，窗中心距板顶 80。接口上排壳组距板顶 18.5，板顶 VRM 中心距板顶 21.5，以给 F、J 的螺丝头留出空间。[ATX 2.2 图 4][case-io] · [华硕型号手册 ix][case-asus] |
| 侧板 | 原厂标深色钢化玻璃厚 3，持有者量得裸片约 333 × 420（**提示级**）。后缘上、下两枚防脱件，拆时后滑、上沿倾出、下耳离槽。**估算**玻璃后缘距后板 1.5，粘接钢轨宽 9、下伸 9，手拧头 Ø8 × 6、螺距表现值 0.8。[North 规格][case-spec] · [手册 p. 11][case-panels] · [裸片尺量][case-glass] |
| 柱与孔位 | North 图示八颗固定螺丝和中央留位。中央 H 的凸头取自一台实物报道（hint），本演练将其建模为无内牙。自备 5 mm 或 3/16 英寸六角扳手或套筒。另有一根随附件备用柱。**估算**柱肩高 6.35、底牙 Ø3.5 × 3、普通内孔约 Ø3.6、H 凸头 Ø3.2 × 2。八根普通柱均复用同一 GLB。[North 手册 p. 9][case-kit] · [p. 13][case-board] · [North 定位柱实装][case-pin] |
| 钻孔基准 | ATX 标称上排 F/J/M 的 x 为 33.02/165.10/237.49，y 为 6.35；中、下排 x 为 10.16/165.10/237.49，y 为 163.83、288.29。通孔标称 Ø3.96。为贴合现有华硕 PCB 模型，实际钻孔沿用其建模**估算**：上排 x 为 32.5/165.1/237.5，y 为 6；中、下排 x 为 9.6/165.1/237.5，y 为 164、288。模拟孔径 Ø4.10。中排 C/H/L，下排 A/G/K。[ATX 2.2 图 3][case-atx] · [华硕安装孔图 1-2][case-layout] |
| 其他板型孔位 | 手册左图的三个 M 位对应 microATX 的 B (10.16, 209.55)、R (165.10, 229.87)、S (165.10, 209.55)，均为距 PCB 左上角的标称坐标。三孔均在华硕 ATX 板下，出厂留空。Mini-ITX 共用 C、F、H、J。模型中孔口与托盘齐平，背面凸台外径 5、从安装面算起深 2.4，均为**估算**。[North 手册 p. 13][case-board] · [microATX 1.2 图 3](https://xdevs.com/doc/_PC_HW/Form_factors/matxspe1.2.pdf#page=12) · [孔位推导与 Mini-ITX 对照](../research/2026-11-26-机箱与电源参照调研.md#31-托盘上的其他板型孔位) |
| 主板螺丝 | 8 颗 #6-32 UNC 圆头十字，PH2。大径约 3.505，螺距 25.4/32 = 0.79375。**估算**头径 6.4、头高 2.2、头下长 5。本演示采用两圈，固定后八颗头部贴近各自镀圈。[North 手册 p. 9][case-kit] · [North 手册 p. 13][case-board] · [UNC 螺纹表][case-unc] |
| 下仓、A 位与转接框 | 单托架 A 位的机尾至托架距离 281，允许电源深 255；所选 RM850x 本体深 × 宽 × 高 160 × 150 × 86。机尾框有两个防脱件。正视交流端，风扇朝上、IEC 在右时，四固定孔横纵坐标为 (6, 6)、(144, 6)、(6, 70)、(120, 80)。**估算**罩顶距机顶 355、框中心距机顶 400 且距右侧板 109；托架长 143、高 24、宽 108。[North 手册 p. 26][case-bay] · [RM850x 尺寸][case-psu] · [Intel 图 13-1][case-psu-holes] |

侧板后滑 8 mm、倾出 15°。入箱动画先将主板抬高 12 mm、向机头偏移 6 mm、倾斜 8°，再对准 I/O 窗口放平。这些均为演示值。钢板折边、孔槽阵列、框脚、风扇叶型、螺丝十字槽和细部配合采用**估算**；毫米尺寸及其归类集中在[机箱建模数据](../../blender/lib/case_dimensions.py)。[计划 3a-1 全局约束](../superpowers/plans/2026-11-26-plan3a1-机箱与主板入箱.md#global-constraints)

落板前应移走没有对应板孔的金属柱，避免柱顶接触引脚或焊点而短路。缺少普通柱时，该孔的螺丝会空转，应补柱后再固定。本演练参照 Igor’sLAB 的样机，将凸头柱放在中央 H 孔（hint）。H 空着时复核柱位，装普通柱时有支撑但少了定位凸头。柱松动时在空托盘上拧紧。凸头柱无内牙是模型设定，移错位置应复位。实物报道没有给出内牙或跨批次结论。[单台样机实装，第 4 页][case-pin] · [ATX 图 3，孔名][case-atx] · [华硕装板 FAQ 步骤 2](https://www.asus.com/support/faq/1056516/) · [North 手册第 13 页][case-board] · [Intel S5000XVN 指南第 46 页](https://cdrdv2-public.intel.com/840470/d36222004_s5000xvn_user_guide.pdf#page=64)

[case-spec]: https://assets.fractal-design.com/files/uxzbxy2o/production/23a01a08f4b1cecd7b3efda20f85d8dcee09d891.pdf#page=6
[case-limit]: https://assets.fractal-design.com/files/uxzbxy2o/production/6f9ccb3a36843c7b3e696a62dfa5e7370db78da7.pdf#page=33
[case-board]: https://assets.fractal-design.com/files/uxzbxy2o/production/6f9ccb3a36843c7b3e696a62dfa5e7370db78da7.pdf#page=14
[case-profile]: https://assets.fractal-design.com/files/uxzbxy2o/production/6f9ccb3a36843c7b3e696a62dfa5e7370db78da7.pdf#page=32
[case-io]: https://staffdroid.ru/wp-content/uploads/2025/05/atx2_2.pdf#page=14
[case-asus]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=9
[case-panels]: https://assets.fractal-design.com/files/uxzbxy2o/production/6f9ccb3a36843c7b3e696a62dfa5e7370db78da7.pdf#page=12
[case-glass]: https://www.reddit.com/r/FractalDesign/comments/1pa391x/north_case_glass_panel_dimensions/
[case-kit]: https://assets.fractal-design.com/files/uxzbxy2o/production/6f9ccb3a36843c7b3e696a62dfa5e7370db78da7.pdf#page=10
[case-pin]: https://www.igorslab.de/en/fractal-design-north-in-test-edler-midi-tower-with-wood-applications-let-whisky-lounge-feeling-arise/4/
[case-atx]: https://staffdroid.ru/wp-content/uploads/2025/05/atx2_2.pdf#page=12
[case-layout]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=12
[case-unc]: https://www.instockfasteners.com/resources/screw-thread-tables
[case-bay]: https://assets.fractal-design.com/files/uxzbxy2o/production/6f9ccb3a36843c7b3e696a62dfa5e7370db78da7.pdf#page=27
[case-psu]: https://www.corsair.com/uk/en/explorer/diy-builder/power-supply-units/corsair-rmx-series/
[case-psu-holes]: https://edc.intel.com/content/www/us/en/design/ipla/software-development-platforms/client/platforms/alder-lake-desktop/atx-version-3-0-multi-rail-desktop-platform-power-supply-design-guide/2.1a/atx12v-specific-guidelines-3-1/

## 电源

参照 2024 款 CORSAIR RM850x，国行料号 CP-9020270-CN，铭牌 RPS0197。以下尺寸单位为 mm。两端分别从外侧正视，(u, v) 自各自左上角向右、向下计量。[国行产品规格](https://www.corsair.com/cn/zh/p/psu/cp-9020270-cn/rmx-series-rm850x-fully-modular-power-supply-cn-cp-9020270-cn) · [参照调研 §5、§9](../research/2026-11-26-机箱与电源参照调研.md)

| 项目 | 依据与建模值 |
| --- | --- |
| 壳体与进排风 | 厂商标称深 × 宽 × 高 160 × 150 × 86，风扇直径 140。风扇面正对 North 底部滤网，AC 端为排气格栅、市电插座、开关和风扇调速旋钮。风扇轴取面板中心，格栅冲孔、叶型、IEC 口、开关与旋钮的位置和凸起量均按照片**估算（hint）**。[RMx 安装指南][case-psu] · [AC 面实物图](https://static.tweaktown.com/content/1/1/11120_10_corsair-rm850x-2024-atx-3-1-cybenetics-gold-psu-review.jpg) |
| AC 面与转接框 | 按 Intel 图 13-1，从机尾看，风扇朝上、IEC 在右时，四个 #6-32 孔为 (6,6)、(144,6)、(6,70)、(120,80)。翻至风扇朝下、IEC 在左时，从左上逐行读为 (30,6)、(144,16)、(6,80)、(144,80)。North 使用四孔固定电源，两侧各一枚防脱件固定框。**估算**框厚 1，宽 166、高 92，通孔 Ø3.8，手拧件轴距 162、头 Ø8 × 6、杆长 2.5。手拧螺距表现值 0.8，两圈为装配动画行程。[Intel ATX 图 13-1][case-psu-holes] · [RM850x 交流端正视图][rm-ac-face] · [North 手册 p. 11][case-panels] |
| 电源随附螺丝 ×4（#6-32） | 规格采用 #6-32 UNC，牙距 25.4/32 = 0.79375。按 RMx 要求使用电源随附的固定件。六角法兰头十字槽借用 North 配件图。随附件的头下长未标，模型取杆长 5，法兰 Ø7.4、头高 2.5，均为**估算（hint）**。[CORSAIR 安全须知第 10 条](https://www3.corsair.com/software/ZENDESK/assets/Corsair/Safety_Leaflets/49_001611_AP_WW_PSU_Safety_and_Compliance_Information_Leaflet_Web.pdf#page=3) · [North 配件图 p. 9][case-kit] |
| 模组面上排 | 主板 18 针与 10 针中心 (27,23)、(59,23)，座框 40 × 10、23 × 10。12V-2x6 中心 (81,22)，座框 20 × 10，印字正读时扣窗朝上，四个小信号孔位于两排动力孔下方。位置和座框尺寸按端面宽 150 定标，属**估算（hint）**。[RM850x 厂商正视图](https://d1q3zw97enxzq2.cloudfront.net/images/RM850x_RENDERS_10.width-540.format-webp.webp) |
| 模组面右区、左下区 | CPU / PCIe 五座 8 针竖排，中心 (99,22)、(116,22)、(135,22)、(116,43)、(135,43)，座框 11 × 19。SATA / PATA 三座 6 针横排，中心 (13,41)、(27,41)、(42,41)，座框 14 × 10，三只扣窗均朝下。五只竖排座的扣窗均朝右。坐标、孔深、触点和字样大小按照片**估算（hint）**。[RM850x 厂商正视图](https://d1q3zw97enxzq2.cloudfront.net/images/RM850x_RENDERS_10.width-540.format-webp.webp) |

电源仓沿用靠机头的单托架 A 位，机尾至托架 281，厂商允许电源长 255。入仓前 AC 面距机尾 180（160 加 20），为演示取值。[North 手册 pp. 25–26][case-bay]

### EPS 插头与走线孔

RM850x（2024）原配两根 CPU EPS 线，每根标称 750 ±10 mm。此装机用一根，一体 8 针端可接五个 CPU / PCIe 共用座中的任一个，4+4 端并齐接主板上丝印 ATX_12V_1。两只四针半壳各有弹扣。板图 1-2 中，8 针座与左邻可选 4 针座的卡扣凸缘均朝 PCB 顶边。[国行随盒线长](https://www.corsair.com/cn/zh/p/psu/cp-9020270-cn/rmx-series-rm850x-fully-modular-power-supply-cn-cp-9020270-cn) · [华硕板图 1-2][case-layout] · [原厂 EPS 插头近照](https://assets.corsair.com/image/upload/products/Accessories-Parts/diy/psu/gallery/CP-8920354_01.png)

| 部位 | 模型取值（mm）与依据 |
| --- | --- |
| 两端配合面 | 2×4 位、间距 4.20，壳体宽 18.0、厚 9.6，采用 Mini-Fit Jr. 同系列外壳作**类比估算（hint）**。按 CORSAIR 近照区分方形与削角键柱，设备端沿第二、三列分开。Intel 图 4-1 给出四针端的键形及扣侧，表 4-7 给出八针 CPU 供电定义。[Molex 5557 尺寸图](https://www.molex.com/content/dam/molex/molex-dot-com/products/automated/en-us/salesdrawingpdf/555/5557/039012040_sd.pdf) · [Intel 图 4-1](https://www.intel.com.tw/content/dam/www/public/us/en/documents/design-guides/resellers-power-supply-design-guide-changes.pdf#page=33) · [Intel 表 4-7](https://www.intel.com.tw/content/dam/www/public/us/en/documents/design-guides/resellers-power-supply-design-guide-changes.pdf#page=36) |
| 插合与出线 | **估算（hint）** 键柱长 9.18、握持壳轴长 10、短引线收束段长 9、整束直径约 6。分体壳留 0.2 的中缝，滑轨并合，扣齿位于板座凸缘下。电源侧模组孔深取 9.4，五个扣窗均向面板正视图右侧让位。端子、滑轨和弹扣尺寸均为外观估算。[RM850x 模组面正视图](https://d1q3zw97enxzq2.cloudfront.net/images/RM850x_RENDERS_10.width-540.format-webp.webp) · [线端建模调研 §9](../research/2026-11-27-显卡线缆跳线风扇调研.md#9-建模所需数据) |
| 背线路径 | North 第 13 页可见托盘开口，路线与折弯点为本演练的**估算（hint）**。由下仓通过电源罩中部走线口，沿托盘背面走到 PCB 顶边外的 EPS 孔。模型顶孔约 94 × 18，中心距机尾 79、距机顶 23。罩顶中部开口向右钢侧板方向延伸，留 4 的钢边。两处开口、折弯位置及具体路径均为估算。[North 正视托盘，第 13 页][case-board] |

### ATX 24 针插头与右缘护孔

**已确认（confirmed）** RM850x（2024）原配 ATX 主板线标称 610 ±10 mm。电源端的 2×9 和 2×5 两头插入 MOTHERBOARD 区。另一端为 2×12，接主板右边的 ATX_PWR。华硕 E21902 V3 图 1-2 第 5 项画出 ATX_PWR 的凸缘在朝 PCB 右边缘的长边，左上 ATX_12V_1 的凸缘朝 PCB 顶边。[CORSAIR 国行线材表](https://www.corsair.com/cn/zh/p/psu/cp-9020270-cn/rmx-series-rm850x-fully-modular-power-supply-cn-cp-9020270-cn) · [华硕板图 1-2][case-layout]

**扣窗朝向（hint）** 根据海盗船的模组面正视渲染图判断，印字转正时，18 针座和 10 针座的扣窗均在上方。[RM850x 模组面](https://d1q3zw97enxzq2.cloudfront.net/images/RM850x_RENDERS_10.width-540.format-webp.webp)

**18 针未用位。** CORSAIR Type 4 中栏的 18 针图扣朝下，右上白格标为未用。对应线头出线面朝眼、扣朝下时的右上格。模型保留壳孔，省去该格引线，共画 17 根。实物是否装有空压接端子尚待核实。[CORSAIR 针图][type4-map] · [PC Mods 出线面方向图][type4-view] · [本代 RMx 的 Type 4 兼容说明][rm-type4]

**模型估算（hint）** 采用 Molex 5557 系列参考尺寸。18、10、24 针壳的宽度分别取 39.0、22.2、51.6 mm，配合面厚 9.6 mm，孔距 4.20 mm。设备端方形与削角键位对照华硕板图，按 Intel 图 4-1 留空第 20 位端子。电源端的键形、端子深度、弹扣尺寸及出线收束形状依照片和同系零件估算。主线直径取 8 mm。18 针头壳外的绝缘引线段取 20 mm，给主线绕过相邻 10 针头留出间隙。两只电源头插好后，模型出线点间距约 30 mm。分叉长度与直径均缺少厂商标注，动画暂取 100 mm 与 4 mm，给拾取和并排插合留出余量。[Molex SD-5557-003](https://www.molex.com/content/dam/molex/molex-dot-com/products/automated/en-us/salesdrawingpdf/555/5557/039012040_sd.pdf) · [Intel 图 4-1](https://www.intel.com.tw/content/dam/www/public/us/en/documents/design-guides/resellers-power-supply-design-guide-changes.pdf#page=33) · [华硕板图 1-2][case-layout] · [原装线缆调研 §9](../research/2026-11-27-显卡线缆跳线风扇调研.md#9-建模所需数据)

**背线走向（hint）** 主线从下仓经电源罩中部开口，沿托盘背面到板外右缘的上橡胶护孔，再转向 ATX_PWR。护孔中心取板坐标 (280, 86) mm，来自托盘图定标。[North 手册第 13 页][case-board] · [托盘坐标与机箱尺寸估算](../research/2026-11-26-机箱与电源参照调研.md#9-建模所需数据)

### PCIe 6+2 插头与显卡走线孔

**已确认（confirmed）** 国行 RM850x（2024）的显卡 PCIe 线标称 650 ±10 mm。一体 8 针端接电源的 CPU / PCIe 共用座。设备端将 6 针和 2 针壳对齐，一起压入 DUAL 顶边的 8 针座。按显卡顶边原图，弹扣朝风扇侧。[国行随盒线长][rm-sku] · [五个共用座][rm-modular] · [海盗船 6+2 接法][rm-cables] · [华硕顶边原图][gpu-top]

**线材识别（confirmed）** 装机台的错插提示“键位不对：CPU 供电用 EPS 4+4，显卡用 PCIe 6+2”用于识别拿错的线。拿对线但方向不合时，应转到弹扣对准插座凸缘，再核对方孔和削角孔。区分线种的依据是海盗船装机指南对两类设备端线头的区分，对应应用内来源 `corsair.cableTypes`。[CORSAIR 线材识别指南](https://www.corsair.com/us/en/explorer/diy-builder/power-supply-units/which-psu-cables-go-where/)

**配合面（hint）** 模型中的 PCIe 键形参照 PCI-SIG CEM 3.0 的非官方转载副本。图 8-9 从插头针尖看、扣朝上，扣侧为 5–8 号位，第 7、8 位是方键。对面一排为 1–4 号位，仅第 1 位是方键。图 8-10 给出相对的插座视图。Intel 表 5-8 列出设备端的电气定义，第 4 位为 SENSE1。EPS 4+4 的逐孔键形根据 CORSAIR 插头近照和华硕手册 1-2 页的 ATX_12V_1 座孔图推定。按同一观察方向，模型左半扣侧第二格、对侧第一格取方键，右半四格取削角。[PCI-SIG CEM 3.0，图 8-9、8-10](https://cdck-file-uploads-global.s3.dualstack.us-west-2.amazonaws.com/nvidia/original/3X/2/0/20a75bdbb6bc42db8b2cb0b7c77f3e492a274508.pdf#page=124) · [Intel 表 5-8](https://cdrdv2-public.intel.com/613768/613768_2.11.pdf#page=59) · [CORSAIR EPS 实物参照](https://assets.corsair.com/image/upload/products/Accessories-Parts/diy/psu/gallery/CP-8920354_01.png) · [华硕板图 1-2][case-layout]

**模型估算（hint）** 壳宽 18、厚 9.6 mm，针距取 4.2 mm。六针壳带主弹扣，旧 v4 链接中右侧两针壳高出 10 mm，表示只插入六针。正常放置时两壳并齐。线束直径取 8 mm，经 North 电源罩中部走线口靠显卡的一侧到卡顶。壳体细部、行程、线径及折弯位置为教学取值。[PCI-SIG CEM 3.0，图 8-6](https://cdck-file-uploads-global.s3.dualstack.us-west-2.amazonaws.com/nvidia/original/3X/2/0/20a75bdbb6bc42db8b2cb0b7c77f3e492a274508.pdf#page=121) · [North 手册第 13 页][case-board] · [建模数据与类比尺寸](../research/2026-11-27-显卡线缆跳线风扇调研.md#9-建模所需数据)

## 电源安装

保持市电线拔下。扶住 North 机尾的电源转接框，逆时针拧松两侧的防脱手拧螺丝，向机尾水平拉出框，放到桌上。将框贴在 RM850x 带市电插座和开关的一端，手拧螺丝头朝外，四个固定孔对齐。用 PH2 将四颗电源随附的 #6-32 螺丝穿过框，顺时针旋入电源本体。勿用较长的同牙螺丝代替。[North 手册，第 11 页右图][case-panels] · [RMx 安装指南，Step 2][case-psu] · [CORSAIR 安全须知，第 10 条](https://www3.corsair.com/software/ZENDESK/assets/Corsair/Safety_Leaflets/49_001611_AP_WW_PSU_Safety_and_Compliance_Information_Leaflet_Web.pdf#page=3) · [Intel ATX 安装孔图][case-psu-holes]

North 底板的进风口配有抽拉滤网。给底部留出进风空间。本演练在电源推到底、准备锁框时才提醒检查风扇朝向。风扇面朝向机箱底板，从滤网吸气，热风由机尾排出。托住电源，让模组接口端先进，从机尾水平推入底仓。转接框贴平后，顺时针拧紧两枚防脱手拧螺丝，把框固定到机箱。演示中转接框拉出 10 mm，每枚螺丝的完整行程用两圈表示。[CORSAIR 电源风扇朝向指南](https://www.corsair.com/us/en/explorer/diy-builder/power-supply-units/psu-fan-up-or-down-how-to-mount-your-psu/) · [North 手册，第 36 页滤网图](https://assets.fractal-design.com/files/uxzbxy2o/production/6f9ccb3a36843c7b3e696a62dfa5e7370db78da7.pdf#page=37) · [North 手册，第 11 页][case-panels]

## 主板入箱

参照 Fractal Design North TG（FD-C-NOR1C-02）与华硕 TUF GAMING B650-PLUS WIFI。断电，把机箱稳放，让托盘朝上。托住玻璃侧板，逆时针拧松机尾的两枚防脱手拧螺丝，向机尾滑出侧板，再抬起靠机顶的上沿，下耳离槽后仍用双手承托上下缘，平放到清洁、平稳且铺软垫的桌面。避免边角碰到石材或瓷砖，装回时对齐后用手拧到固定即可。[钢化玻璃搬放说明](https://www.corsair.com/us/en/explorer/diy-builder/cases/why-did-my-tempered-glass-side-panel-break/) · [North 用户手册，印刷 11 页][case-panels]

双手托住 PCB 边缘，不要提散热器。让主板预装的 I/O 挡板对准机尾窗口，放低另一边，对准中央留位，其余八孔各自对准普通螺丝柱。硬件茶谈示范先略微倾斜主板再放平，这一角度属于**社区提示（hint）**，动画倾角是表现值。[华硕型号手册 ix，预装挡板][case-asus] · [华硕安装指南 §1.7，PDF 51](https://dlcdnets.asus.com/pub/ASUS/mb/13MANUAL/C_MB_Installation_Guide_EM_WEB.pdf#page=51) · [North，印刷 13 页][case-board] · [硬件茶谈合集，27:18 进入章节，约 30:50 装板](https://www.bilibili.com/video/BV1BG4y137mG/?t=1850)

取八颗 #6-32 圆头主板螺丝，各自先带上牙，中央定位孔留空。全部对正后，用 PH2 十字螺丝刀按对角交替逐颗拧紧。拧到固定就停，过度拧紧可能使 PCB 龟裂。[North 配件，第 9 页][case-kit] · [PH2 安装图，第 13 页][case-board] · [华硕安装指南，1-35 页步骤 5](https://dlcdnets.asus.com/pub/ASUS/server/WS660_SFF/Manual/SChinese_MB_installation_guide_V8.pdf#page=41) · [华硕通用手册，52 页步骤 3](https://dlcdnets.asus.com/pub/ASUS/mb/13MANUAL/C_MB_Installation_Guide_EM_WEB.pdf#page=52)

## 模组线（EPS）

保持市电线拔下。更换电源时先换下旧模组线，用本机随附线，另购线须由厂家确认兼容。遇阻先核对标签和扣位。[海盗船安全须知第 8 条](https://www3.corsair.com/software/ZENDESK/assets/Corsair/Safety_Leaflets/49_001611_AP_WW_PSU_Safety_and_Compliance_Information_Leaflet_Web.pdf#page=3) · [本代 Type 4 兼容说明][rm-type4]

取 RM850x 原配 CPU EPS 线，一体 8 针端接电源 CPU / PCIe 区五个座中的任一个。夹扣朝座边凸缘，沿座的轴线压到底并检查扣合。建议在桌上装好转接框后预接，若已入仓，先断电拔线，按扣握壳拔下已接的板端和显卡端。托住电源，松框抽回仓口补接。锁框后接回刚才拔下的线。预接顺序为追风者给出的通用提示（hint）。[RMx Step 2.3][case-psu] · [AMP GH 安装指南 Step 01](https://www.phanteks.com/manuals/AMP_GH_Installation_Guide_v1.1.pdf#page=2) · [North 第 11 页][case-panels]

背线走向为提示级（hint）。本例将 750 ±10 mm 的线束从下仓经电源罩开口送到托盘背面，再从板顶靠机尾的 EPS 孔穿回主板一侧。线束直径约 6 mm，为建模估算。主板落平后，把标有 CPU / EPS 的 4+4 两半并齐，对准板上丝印 ATX_12V_1 的键位和卡扣，握壳压到底。只接 8 针即为完整状态。相邻的 ATX_12V_2 四针座可选。拆卸时先按住主板端卡扣，沿插座轴线拔出，再移动主板或抽回电源。[国行线材表][rm-sku] · [North 第 13 页][case-board] · [华硕主板手册 1-3 页第 5 项](https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=13)

## 模组线（主板 24 针）

断电拔线后，桌上的电源可直接接模组线。本演练先插 18 针那一头。真机两头先后都行。把原配 ATX 主板线的 18 针头压入 MOTHERBOARD 区长座，再把同一根线上的 10 针头压入相邻短座。两头均应扣合。桌面预接是追风者的通用建议（hint）。桌面只接了 18 针时，接着插同一根线的 10 针头。若电源已入仓，断电拔线，按扣拔下已接的板端和显卡端。托住电源，松框抽回仓口补接。锁框后接回刚才拔下的线。[RMx 安装指南][case-psu] · [两端接线调研 §4](../research/2026-11-27-显卡线缆跳线风扇调研.md#4-rm850x-两端接线背线与误接后果) · [AMP GH 安装指南 Step 01](https://www.phanteks.com/manuals/AMP_GH_Installation_Guide_v1.1.pdf#page=2)

电源推到底、主板落平后，从靠近 ATX_PWR 的护孔旁拿起余下的 24 针头。对准 ATX_PWR，让夹扣朝 PCB 右边缘，握住插头外壳沿插座轴线压到底，确认扣合。[华硕板图 1-2，第 5 项][case-layout] · [RMx 安装指南][case-psu]

## 模组线（PCIe 显卡 6+2）

保持市电线拔下。桌上接好 EPS 和主板 24 针线后，把原配 PCIe 线的一体 8 针端接到 CPU / PCIe 区任一空座。入仓后漏接时，先断电拔线。只解除已经扣合、会被拉紧的板端和显卡端。托住电源，松框抽回仓口补接，再锁框并接回刚才拔下的线。桌面预接顺序与罩孔走线均为提示级。[RM850x 模组面][rm-modular] · [RMx 安装手册][case-psu] · [AMP GH 安装指南 Step 01](https://www.phanteks.com/manuals/AMP_GH_Installation_Guide_v1.1.pdf#page=2) · [North 第 11 页][case-panels]

在华硕 DUAL 上，锁好显卡挡板后，从电源罩开口拿起 6+2 头，让 2 针半壳与 6 针壳贴紧齐平，弹扣朝风扇侧，对准卡顶 8 针座一起压到底。旧链接若只插了六针，断电拔线，按扣握壳拔出整头，两半并齐后整头插回。拔卡或抽出电源前先释放插头卡扣，握住外壳拔出。[海盗船 CPU / PCIe 线识别](https://www.corsair.com/us/en/explorer/diy-builder/power-supply-units/which-psu-cables-go-where/) · [华硕 I.1–3 机械安装、II 辅助供电、Q1 拆卸][gpu-install] · [显卡顶边照片][gpu-top]

## 显卡

| 部位 | 已核实的规格或外形 | 模型估算与表现值 |
| --- | --- | --- |
| 华硕 DUAL-RTX5060TI-O16G 原版 | 229 × 120 × 50 mm，散热器占 2.5 槽。双风扇、背板、1 个 HDMI 和 3 个 DisplayPort，顶边有一个 PCIe 8 针座。双槽金属挡板有两个固定点和下舌。[规格][gpu-dual] · [正面][gpu-front] · [顶边][gpu-top] · [输出面][gpu-io] | 8 针座中心距 I/O 挡板约 163 mm，座口低于外壳顶边 2 mm。开口、孔深、风扇叶形、鳍片间距、金手指和定位钩的局部尺寸均按原厂照片估算（hint）。 |
| 主板 PCIEX16_1 | M.2_1 下方的第一条银色加固长槽，尾端有按压式 Q-Slot 卡扣。[板图 1-2][layout] · [元件面照片][board-photo] · [华硕拆卡说明](https://www.asus.com/us/support/faq/1047391/) | 槽中心在 PCB 左上角向右 87、向下 182 mm 处，金手指落座面高于板底 4.8 mm，均为估算（hint）。入槽前抬高 10 mm，压柄打开 19°，为动画表现值。 |
| North 挡片与共用螺丝 | 七个水平槽位。装卡时拆下两片开孔挡片，保留两颗 PH2 滚花头螺丝，复用在显卡挡板上。ATX 相邻槽距 20.32 mm。[North 安装图，第 15 页][gpu-north] · [ATX 图 3](https://staffdroid.ru/wp-content/uploads/2025/05/atx2_2.pdf#page=12) | 按本模型对位，从机顶数使用第 2、3 片。单片 120 × 18.4 mm 类比 Keystone 9200，厚 1 mm、折耳深 12 mm、下舌宽 7.6 mm、冲孔形状和机尾定位缝均为估算（hint）。#6-32、0.79375 mm 螺距类比同厂 Flex 2。两圈和完全松脱后的原轴抬起停放为演练简化。[Keystone 图纸](https://www.keystone-europe.com/wp-content/uploads/2025/08/multi-purpose-hardware.pdf) · [Flex 2 配件表](https://www.fractal-design.cn/app/uploads/2023/05/Flex-2-Vertical-Bracket-Manual.pdf#page=1) |

[gpu-dual]: https://www.asus.com.cn/motherboards-components/graphics-cards/dual/dual-rtx5060ti-o16g/techspec/
[gpu-front]: https://dlcdnwebimgs.asus.com/gain/a3a8e427-4556-4ca9-807b-69b6e5ff21ec/w1000
[gpu-top]: https://dlcdnwebimgs.asus.com/gain/463f9cfb-e6cf-4d4f-845e-ed888769ad92/w1000
[gpu-io]: https://dlcdnwebimgs.asus.com/gain/fc9ba9fe-8a3a-402b-b7ed-a008a2dc72bc/w1000
[gpu-north]: https://assets.fractal-design.com/files/uxzbxy2o/production/6f9ccb3a36843c7b3e696a62dfa5e7370db78da7.pdf#page=16

### PCIEX16_2 下槽试装

**本演练只开放 PCIEX16_1。** DUAL-RTX5060TI-O16G 对准模型下槽时，挡板下舌和金手指缺口无法同时就位。实板的黑色下槽有独立卡扣，由 B650 芯片组提供，物理长度为 x16，最高支持 PCIe 4.0 ×4。装入 M.2_3 后下槽停用。本例 NM790 装在 M.2_1。[华硕主板正视图](https://dlcdnwebimgs.asus.com/gain/d52e1dd0-6b0b-4c62-a625-01c5e41a8b07/w1000) · [扩展槽表 vi][pcie-spec] · [存储脚注 vii][m2-summary]

用 Blender 4.5.15 检查 `effcbf7` 的发布 GLB。North 托盘朝上，主板落平，RM850x 风扇朝下。保留第 2、3 片挡片，移除第 5、6 片及其螺丝。下槽中心距 PCB 左边 87 mm、上边 244 mm。这个位置是按板图估算的装饰件。ATX 规范的槽距是 20.32 mm，真板各长槽的隔键也对齐，所以下面的 1.04 mm 和 1.30 mm 是本模型的估算误差，不说明真板装不下。沿用上槽距板底 4.80 mm 的落座高度。将卡沿板法线从距落座 210 mm 处垂直降下。先每 2 mm 检查一次三角面交叉，最后 10 mm 每 0.50 mm 检查一次，并在接触处加测。以下均为模型值。

| 检查部位 | 实测结果 |
| --- | --- |
| 两片挡板下舌 | 两条长槽中心距 62.00 mm。从第 2、3 位到第 5、6 位只有 3 × 20.32 = 60.96 mm。宽 7.60 mm 的下舌进入宽 8.00 mm 的定位缝时，两处都偏 1.04 mm，各越过缝边 0.84 mm。离落座还差 6.00 mm 时开始接触。上槽对照的单边净空为 0.20 mm。 |
| 双折耳和螺丝 | 两个孔心各偏 1.04 mm。折耳孔径 4.20 mm，螺杆直径约 3.51 mm，靠偏移侧各干涉约 0.69 mm。将整卡向机顶平移 1.04 mm 后，两颗螺杆均能穿孔。 |
| 金手指隔键 | 从机尾向前量，下槽隔键占 73.30–75.10 mm，显卡缺口占 74.60–77.00 mm。距落座 4.79 mm 时已检出交叉。即使两片下舌已经对中，卡仍须向机尾移至少 1.30 mm 才能避开隔键。定位缝在这个方向只余 0.20 mm。 |
| 卡身周围 | 假定卡已落到底，散热器距电源罩 19.50 mm，距电源外壳 21.50 mm。距两把前扇最近 177.50 mm，距后扇 112.50 mm。 |
| 板上接口和已接线束 | 卡身距 SATA 座最近 27.04 mm，距 U32G1_89 和 U32_C10 座分别为 106.71、91.59 mm。距已插好的 HD Audio、PLED、POWER SW 头分别为 7.45、14.93、18.55 mm。距 24 针线束 27.05 mm，距 EPS 线束 17.57 mm。 |
| HDMI 和 8 针插头 | HDMI 头沿接口轴线插入，插好后距机尾开口 2.86 mm。6+2 头插好后距玻璃 28.12 mm。单测插头时，刚性模型的弹扣在距插到底 1.0–2.5 mm 的采样点与座侧扣齿相交。 |
| 显卡供电线 | 接电源第 2 个共用座，经罩顶走线孔至卡顶，模型可见线段的中心线长 223.2 mm，原线标称 650 ±10 mm。按现有走线，直径 8 mm 的线束穿过电源罩孔边和显卡风扇。6+2 头停放在罩口时，显卡下压至距底 4.1 mm，散热罩已碰到插头。[原线长度][rm-sku] |

取下玻璃，在 1440×800 和 390×844 窗口按现有机内镜头检查视线，方位角均为 180°。两种尺寸下，空的下槽均可见，供电特写的射线均能命中 8 针座口。第 5、6 位螺丝在主板全景中可见，在现有挡板螺丝特写中均已出画。显卡放到假定落座位置后，槽尾压柄与卡的 PCB 相交。按 0.5 mm 网格采样压柄表面，装卡镜头里露出的区域桌面约 21 × 8 px，手机约 9 × 3 px。发布模型将下槽压柄、第 5、6 位挡片及螺丝分别并入主板和机箱的静态网格。

## 显卡安装

以下步骤以 B650 和华硕 DUAL 双槽挡板为例。关闭电源，拔下市电线，让机箱主板托盘朝上。本演练在主板落平、EPS 和 24 针主板线接好后安装显卡。找到丝印 PCIEX16_1 的第一条银色长槽，把显卡的双槽金属挡板比到机尾，确认双槽挡板、2.5 槽散热罩、线束与电源罩均有空间，再拆对应挡片。[华硕主板图 1-2][layout] · [Intel 装机指南，步骤 7–8](https://www.intel.com/content/www/us/en/gaming/resources/how-to-build-a-gaming-pc.html) · [华硕显卡安装说明][gpu-install]

1. **先拆下对应的两片 PCI 挡片。** 用 PH2 十字螺丝刀逆时针卸下每片的滚花头螺丝，让挡片下舌脱出定位缝，取走挡片，留好两颗原螺丝。按本模型对位，从机顶数是第 2、3 片（hint）。散热器厚 2.5 槽，相邻空间也要给散热罩留空。[North 手册，第 15 页][gpu-north] · [显卡规格][gpu-dual] · [双槽挡板照片][gpu-io]
2. **对准并落座。** 先打开槽尾卡扣。托稳卡身，让金属挡板下舌进入机尾与主板间的定位缝，同时将金手指缺口对准槽内隔键。若折耳翘起、挡板顶住 PCB 或两端对不齐，先提起重对。沿垂直主板的方向均匀压到底，确认槽尾卡扣已自动闭合。若误开压柄，断电拔线。托住卡身，检查两端平齐，再压到底让卡扣自动闭合。[华硕安装步骤 1–3、Q6][gpu-install] · [本板卡扣照片](https://dlcdnwebimgs.asus.com/gain/d52e1dd0-6b0b-4c62-a625-01c5e41a8b07/w1000)

   演练中，卡扣闭合时会阻止下压（hint）。固定挡板前，可查看两个折耳是否贴平机箱螺丝座，这是根据安装图判断挡板对位的提示（hint）。[North 安装图，第 15 页][gpu-north]
3. **固定挡板。** 将两颗原螺丝分别穿过折耳，用 PH2 顺时针拧紧，再接好卡顶的 PCIe 8 针供电。[华硕安装步骤 3 与供电说明][gpu-install] · [显卡顶边照片][gpu-top] · [North 手册，第 15 页][gpu-north]

本演练在主板入箱落平后装显卡并连接机箱引线和显示线。桌上的主板不用拆玻璃或挡片。塔扇练习在塔体装到主板后开放装扇。

**拆卡。** 关机，电源拨 O，拔下市电与卡上的显示线。按住卡顶供电插头弹扣，握壳拔出。托住卡身，卸下两颗挡板螺丝。演练中可将视角转到卡尾，斜向下看槽尾压柄。托稳卡身，按下压柄，再沿垂直主板的方向提起显卡。需要封回槽口时，将挡片下舌插回定位缝，用原螺丝固定。[华硕拆卸 Q1][gpu-install] · [North 安装图][gpu-north]

**演练简化。** 每颗螺丝用两圈表示完整行程，完全松开后沿原轴抬高停放，方便装卡后复用。横装螺丝的 #6-32 牙型按同厂 Flex 2 配件估算（hint）。North 安装图画出了已取下的两颗螺丝与 PH2 工具（confirmed）。[North 安装图][gpu-north] · [Flex 2 手册，配件 4](https://www.fractal-design.cn/app/uploads/2023/05/Flex-2-Vertical-Bracket-Manual.pdf#page=1)

[gpu-install]: https://www.asus.com/us/support/faq/1047391/

## 前面板跳线与顶部 I/O

North 手册第 14 页给出五根板端线。开机键和电源灯各占一个两孔插头，两个前置 USB-A 口共用一根 19 针线，USB-C 单独走一根 Key-A 线，两个 3.5 mm 音频口共用一根 HD Audio 线。主板布局图右下为 PANEL、左下为 AAFP，右缘 ATX_PWR 下方依次为 U32G1_89、U32_C10。[North 接线图，第 14 页](https://assets.fractal-design.com/files/uxzbxy2o/production/6f9ccb3a36843c7b3e696a62dfa5e7370db78da7.pdf#page=15) · [华硕板图 1-2][case-layout]

| 部位 | 参考数据和模型取值 |
| --- | --- |
| PANEL、AAFP | 本板 PANEL 有 20 位，缺 10、13、17。AAFP 有 10 位，缺 8。两孔端参考 Harwin M20-1060200 的 2.54 mm 针距和 5.28 × 2.50 × 14.00 mm 外壳，模型壳宽取 5.00 mm，让开机键和灯线能在相距 5.08 mm 的两对针上并排插到底。音频端壳体取 12.70 × 5.10 × 14.00 mm，封住第 8 位。壳体尺寸、针高与插头丝印均属类比估算（hint）。[华硕针位 1-6](https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=16) · [Harwin 两孔端](https://www.harwin.com/products/M20-1060200) · [Harwin 双排端](https://www.harwin.com/products/M20-1070500) |
| USB 3.0、USB-C | 19 针座采用 Intel 图 3-2 的 2.00 mm 针距和 22.65 mm 座宽。Key-A 插头采用 USB-IF 图 2-5 的 11.00 mm 配合宽度、0.80 mm 触点节距、13.00 × 6.60 mm 握持部和单角倒角。从元件面看，后置 I/O 在左。U32G1_89 左上缺针，右上是 pin 1，右侧长壁开槽。U32_C10 的配合面在左下角削角。插头按相同方向垂直板面插入。板上位置、壳深、出线护套和标字为教学估算（hint）。[华硕接口图 1-4](https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=14) · [Intel 图 3-2](https://www.intel.cn/content/dam/doc/technical-specification/usb3-internal-connector-cable-specification.pdf#page=19) · [USB-IF 图 2-5](https://www.usb.org/sites/default/files/USB3p1_Front_Panel_CabCon_Implment_Doc_Rev1p1.pdf#page=10) |
| 机箱侧路径 | 模型从顶部 I/O 小板靠右钢板的一端引出五根线。USB 线从板坐标约 (280, 228) mm 的下护孔折回，按钮、灯和音频线从靠板底的罩顶开口引出。开口折点、护套位置与停放地点均为估算（hint）。[North 托盘，第 13 页][case-board] |

将主板元件面朝上、PIN 1 放在左下角。上排从左往右是 PLED+（2）、PLED−（4）、PWRBTN#（6）、GND（8）。North 的开机键线在 6、8 针上两个方向都有效，插错位置可能按键无反应。电源灯线的正端接 2、负端接 4，接反会在该亮时不亮。PLED 接到其他针位时，演练不指定灯态。接到 HDD_LED 时灯可能随存储活动变化。断电后按 2 正、4 负接回。下排 5、7 针供重启键，1、3 针供硬盘灯，本机这两对留空。针位与极性为手册确认（confirmed）。[华硕 PANEL 图，1-6](https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=16) · [Fractal 开机排查，主板灯亮栏第 2 项](https://support.fractal-design.com/support/solutions/articles/143523-trouble-shooting-computer-does-not-start) · [Antec One，§3.3 开关和 LED 极性](https://images10.newegg.com/UploadFilesForNewegg/itemintelligence/Antec/One_Manual_EN1401390318728.pdf#page=17)

五根线在教具中各按 850 mm 估算。开机键、电源灯各用 2.2 mm 线束，USB 3.0、USB-C 和音频分别取 5.8、4.5 和 3.6 mm。走线与装配顺序均为提示（hint）。本板的 PANEL 和 AAFP 在卡身投影之外、靠板底边，教具允许装卡后补接。也可以按 North 手册第 14、15 页的顺序，在装卡前接好五根线。[North 装配顺序，第 14–15 页](https://assets.fractal-design.com/files/uxzbxy2o/production/6f9ccb3a36843c7b3e696a62dfa5e7370db78da7.pdf#page=15) · [调研 §7 装配顺序与可达性](../research/2026-11-27-显卡线缆跳线风扇调研.md#7-装配顺序与显卡安装后的可达性)

## 前置风扇与 CHA_FAN 插座

按 TUF GAMING B650-PLUS WIFI 手册 E21902 V3 的 1-2 板图（PDF 第 12 页），以 PCB 标称宽 244 mm、高 305 mm 换算四针排中心。原点在元件面左上角，x 向内存一侧，y 向板底，取最近的整毫米。中心、舌宽及偏移量为估算（hint）。舌靠 GND 端，覆盖相邻三针。下表给出舌所在边和沿针排的偏向。[华硕板图 1-2][layout] · [华硕针图 1-3][fan-pin-layout]

| 丝印 | 中心 (x, y)，mm | 板图位置 | 模型卡舌位置与偏向 |
| --- | --- | --- | --- |
| CHA_FAN1 | (50, 165) | M.2_1 靠后 I/O 一端，针排沿板高 | 针排右边，偏下 |
| CHA_FAN2 | (236, 174) | 主板右缘，靠近 PCIEX16_1 | 针排上边，偏右 |
| CHA_FAN3 | (112, 299) | 主板底边，CLRTC 和 RGB_HEADER 之间 | 针排下边，偏左 |
| CHA_FAN4 | (209, 299) | 主板底边，USB_1617 与 PANEL 之间 | 针排下边，偏左 |

North 手册第 19 页图 1、2 示范先将两把前扇串接，再把剩余的四孔插头接到主板。模型将上扇插头接进下扇引线的串接座，建议下扇接右缘的 CHA_FAN2（hint）。也可分接两个空闲 CHA_FAN。串接时下扇上板线给两扇供电，分开上板时各看自己的插头。真机可互换串接顺序，本演练只画了下扇的串接座。两根原配引线均按 Aspect 14 PWM 零售规格估算为 500 mm，线束直径估算为 2 mm。实物从扇框引出一根长线，四孔插头旁的短分支通往串接座。模型的槽属于机箱，分支固定在下扇插头停放处附近；拖动下扇插头时，分支留在原处。分支弯线长约 80 mm，分叉点离停放插头的出线端约 31 mm，两者均为布线估算（hint）。[Aspect PWM 线端原图][aspect-lead] · [North 手册第 19 页](https://assets.fractal-design.com/files/uxzbxy2o/production/6f9ccb3a36843c7b3e696a62dfa5e7370db78da7.pdf#page=20) · [Aspect 14 PWM 规格](https://www.fractal-design.cn/products/fans/aspect/aspect-14-pwm/black/)

两把原配前扇每把 0.24 A，合计 0.48 A，可以共用本板一个 1 A / 12 W 风扇座。再加风扇时按各扇铭牌合计，勿超过该座限值。[North 手册第 37 页](https://assets.fractal-design.com/files/uxzbxy2o/production/6f9ccb3a36843c7b3e696a62dfa5e7370db78da7.pdf#page=38) · [本板风扇座表 1-3][fan-pin-layout]

装配时，沿下扇长线找到四孔插头，短支线在插头一端分出。接板底插座时，引线绕过显卡前端。串接和上板两个步骤也可以在装卡前完成。CHA_FAN1 的定位舌片与右邻小针座在模型中相距约 2.2 mm。布线路径、停放位置及这个间隙均为教学估算。

板上七个四针插座均可插入单个风扇插头。装机台在散热器风扇线接到 CPU_FAN 以外的插座时提醒核对丝印。机箱风扇线接到 CPU_FAN、CPU_OPT 或 AIO_PUMP 时，相应的机箱风扇接线步骤继续等待 CHA_FAN1–4 中任一个。若机箱扇占用 CPU_FAN，断电后先把它移到空闲的 CHA_FAN，再把散热器主扇接回 CPU_FAN。搬动主板前须拔下接到板上的机箱风扇线。[华硕手册 1-2 至 1-3](https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=12)

### 选装后置风扇 Aspect 12 PWM

Fractal Aspect 12 PWM Black（FD-F-AS1-1203）标称 120 × 120 × 25 mm，四孔中心距 105 × 105 mm，有七片扇叶。四针 PWM 引线长 500 mm，最大输入电流 0.37 A，包装内有四枚风扇螺丝。[Fractal 产品规格与附件](https://www.fractal-design.cn/products/fans/aspect/aspect-12-pwm/black/)

North 手册第 27 页左图将风扇放在机尾格栅内侧，四枚螺丝从钢板外侧穿进扇框。[North 手册第 27 页左图](https://assets.fractal-design.com/files/uxzbxy2o/production/6f9ccb3a36843c7b3e696a62dfa5e7370db78da7.pdf#page=28)

本演练用 Aspect 12 PWM 作后置排风扇，电机支撑筋一面朝向机尾。有风向箭头时，用箭头核对。装反后，获电转动时会向箱内送风（hint）。[Aspect 12 PWM 背面实拍](https://www.fractal-design.cn/app/uploads/2021/05/Aspect-12-PWM-Black-Rear-1200x1200.jpg)

机箱风道采用前扇进风、后扇排风的布局。[Noctua 机箱风道指南](https://www.noctua.at/en/support/faqs/airflow-guide-setup-ideas)

以下为建模**估算（hint）**。以扇框中心为原点，支撑筋面朝局部 −Z，出线口放在框角 (−47, 60, −7.8) mm，浮雕气流箭头放在 +X 侧的一根框角连接筋上。叶片曲面、支撑筋厚度、护套和引线折弯位置按产品外观近似。螺丝采用 PH2 十字槽，头径 7.6 mm、头高 2.1 mm、头下长 8 mm、螺纹大径 3.8 mm。动画沿用电源螺丝的两圈行程和 25.4/32 mm 螺距，均为估算。[Aspect 12 PWM 外观与包装清单](https://www.fractal-design.cn/products/fans/aspect/aspect-12-pwm/black/)

标准 North 后扇练习建议将 500 mm 引线接到 CHA_FAN1。B650 的座在 M.2_1 靠后置 I/O 的一端。Z790 的座在 CPU 插座左下、M.2_1 散热片上方。四个 CHA_FAN 都能完成接线。引线从扇框的护套直出约 5 mm 后弯向主板。接板底两个插座时，从显卡长边上方绕过，再落到插座。经过点和靠机尾的插头停放位置为估算（hint）。后置风扇选装。原配后位可留空，一次跳过安装、固定和接线。后扇已经贴上时，应固定四角或将它拆下。装反时的风向提醒为 hint。[华硕 B650 板图 1-2][layout] · [华硕 Z790 板图，PDF 第 14 页](https://dlcdnets.asus.com/pub/ASUS/mb/LGA1700/TUF_GAMING_Z790-PLUS_WIFI/E21279_TUF_GAMING_Z790-PLUS_WIFI_UM_WEB.pdf#page=14) · [调研 §6 机箱风扇](../research/2026-11-27-显卡线缆跳线风扇调研.md)

## 可选显卡、原生电源线与 SATA 盘

- **显卡固定与拆卸。** B650 顶部长槽丝印为 PCIEX16_1，Z790 为 PCIEX16(G5)。两款 PULSE 的 6+2 插头弹扣均朝背板缺口。9060 XT 用一只 8 针。9070 XT 用两根独立线接满两座，其机尾挡板从定位舌到折耳依次为 HDMI、HDMI、DP、DP。锁好所有挡板螺丝后才转动机箱。拆卡前断电、拔线、托稳卡身，卸下挡板螺丝和随卡支架。B650 压开槽尾扣，Z790 按 Q-Release，确认解锁再垂直取卡。[蓝宝石 9070 XT 产品图册](https://www.sapphiretech.com/en/consumer/pulse-radeon-rx-9070-xt-16g-gddr6) · [9060 XT 顶边实拍](https://www.nikktech.com/main/images/pics/reviews/sapphire/pulse_rx_9060_xt_16gb/sapphire_pulse_radeon_rx_9060_xt_16gb_review_11.jpg) · [华硕 Q-Release 拆卡说明](https://www.asus.com/support/faq/1047530/)
- **FE 原生供电。** 2024 非 SHIFT 款 RM850x 和 RM1000x 均随附一根 650 mm 的 600 W 原生线。握壳沿座轴压实，两端卡扣扣牢后，从插壳出线处留约 30 mm 再缓弯。SENSE0/SENSE1 报告可用功率，即使能点亮也要断电检查两端插壳有无缝隙。[CORSAIR 随箱清单](https://www.corsair.com/us/en/explorer/diy-builder/power-supply-units/rmx-atx-31-psus-cable-compatibility/) · [RM1000x FAQ](https://www.corsair.com/us/en/p/psu/cp-9020271-na/rmx-series-rm1000x-fully-modular-power-supply-cp-9020271-na) · [RM850x 送测原线清单，第 3 页](https://www.cybenetics.com/evaluations/psus/2399/en/pdf/#page=3)
- **装盘和拆线。** 扶住钢侧板，后移解锁、上沿外倾，再提离下缘。复装先挂下沿，再合拢、前推并锁好螺丝。2.5 英寸托架先挂定位耳再锁机尾侧。3.5 英寸盘用四只胶垫和带肩螺钉固定，回仓先挂箱底钩，再锁水平底脚。盘架锁好后再合板或转箱。断电后握壳拔线，7 针数据头先按金属扣，模组 6 针头先按塑料扣，盘端 15 针直头握壳平拔。[North 机箱手册](https://assets.fractal-design.com/files/uxzbxy2o/production/6f9ccb3a36843c7b3e696a62dfa5e7370db78da7.pdf#page=17) · [SATA-IO 可释放锁扣](https://sata-io.org/system/files/specifications/SerialATA_Revision_3_5_Gold.pdf#page=108)
- **SATA 接线与识别。** 本演练在电源入仓、机箱立起且钢板打开后接 SATA 模组线。真机可在断电时先预接，视仓口空间而定。未安装的盘不会出现在 BIOS 存储列表。接妥的新空盘会列出型号，安装可引导系统后才可从它启动。混合配置中的 M.2 与 SATA 各自枚举。[华硕磁盘识别](https://www.asus.com/global/support/faq/1044083/) · [华硕 BIOS 启动项](https://www.asus.com/support/faq/1042868/)

## NAUTILUS RS 顶置水冷与 North XL

先读包装料号。本演练采用 CW-9060088-WW（240）或 CW-9060089-WW（360）。LGA1700 使用固定四孔 B 背板与矮肩交叉滚花的 C 立柱。AM5 保留主板背板，使用高肩直纹的 E 立柱。两种平台都用带弹簧和套筒的 F 螺母。让四角全部起牙，再对角交替压紧。CW-9061060-WW 的扣具和接线按单独手册核对。[第一代合订手册](https://www.corsair.com/us/en/explorer/diy-builder/cpu-coolers/nautilus-240-360-rs/) · [CW-9061060-WW 手册](https://www.corsair.com/us/en/explorer/diy-builder/cpu-coolers/nautilus-360-rs/)

断电试托带扇冷排，总厚约 52 mm。标准 North 顶部支持 240 mm，排宽上限为 122 mm，相关板上元件限高 35 mm。本例 FURY 高 34.9 mm。North XL 顶置 360 mm 的排宽上限为 137 mm。检查内存、VRM 和 EPS 锁扣与出线弯位，确认扇叶能转再锁螺丝。冷排接头可以朝前或朝后。正常立放时，冷排最高处须高于泵。[North 兼容说明](https://support.fractal-design.com/support/solutions/articles/4000189453-north-radiator-compatibility) · [North XL 手册第 39 页](https://assets.fractal-design.com/files/uxzbxy2o/production/b9da6c6ccec21bb0859a91f1f2f5c424048391d1.pdf#page=40) · [FURY 尺寸图第 2 页](https://www.kingston.com/datasheets/KF560C30BBEK2-32.pdf#page=2)

泵线接 CPU_FAN。第二扇的四孔母头沿键槽推入第一扇线上四位三针的串接端。两扇共 0.8 A，第一扇接 CPU_OPT。360 的第三扇单接 CHA_FAN1。先试走两路，随附一根 K 延长线。移出整组冷排前先拔掉上板插头，排扇间的短串线可以保留。本演练对泵线和排扇接线路径分别按 300、350 mm 估算。[配件 K、准备及接线图](https://www.corsair.com/us/en/explorer/diy-builder/cpu-coolers/nautilus-240-360-rs/)

North XL 的三把原配前扇已接在托盘背面 FAN1–3，只有 FAN1 回报转速。检查分口要先打开背线侧钢板。三前扇最高共 0.72 A，从 1 A 主板针座取电，还剩 0.28 A。选装的后扇最高 0.37 A，单独接主板。集线器总线长度按 450 mm 估算。[Fractal 集线器照片与接法](https://support.fractal-design.com/support/solutions/articles/4000203868-north-xl-fan-compatibility-and-fan-hub)

## 开机外部接口

- **RM850x（2024）。** 原厂风扇朝上照片中 C14 在翘板右侧，旋钮在翘板下方。North 风扇朝下安装后，从机尾看 C14 在左、旋钮在上，左端直线 I 接通、右端圆圈 O 断开。布局与标记为 confirmed，以下尺寸为估算（hint）。翘板两端各偏转 8°，帽面为 18.6 × 12.2 mm。C14 法兰为 23 × 35 mm，插口约 15.6 × 27.4 mm。C13 鼻部插入 13 mm，握持外壳为 21 × 31 × 27 mm。[原厂交流面正视图](https://d1q3zw97enxzq2.cloudfront.net/images/RMx_Fan_Speed_Knob.width-2160.png) · [调研 §1](../research/2026-11-28-开机自检调研.md)
- **视频输出。** TUF GAMING B650-PLUS WIFI 后视图最左列上层是单削角 DP（1），下层是双削角 HDMI（8）。DUAL-RTX5060TI-O16G 的挡板有一只 HDMI 和三只 DP。接口种类和数量为 confirmed，模型口沿为 14.4 × 4.94 mm，舌片厚约 0.7 mm。HDMI 插头鼻部长 6.3 mm，握持外壳为 17 × 8.2 × 18 mm。这些尺寸为估算（hint）。[华硕主板手册 1-8](https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=18) · [本卡规格][gpu-dual] · [显卡挡板原图][gpu-io]
- **开机键与指示灯。** 机箱立正、木条面朝人，从玻璃侧到右钢板依次是圆形开机键、耳机、麦克风、两个 USB-A、USB-C、电源灯条。模型圆键直径 14.2 mm、行程 1.1 mm。USB-C 外端的灯条为 1.2 × 32 mm，中心距圆键 121 mm，暖白亮色为 `#ffddaa`。这些尺寸和色值均为估算（hint）。主板四个 Q-LED 的顺序与指示色为 confirmed，透镜外形和灯亮时的具体色值为估算。[North 顶视原图][north-io-top] · [黑色机型音频标记][north-io-detail] · [通电实拍][north-io-lit] · [North 手册印刷页 14](https://assets.fractal-design.com/files/uxzbxy2o/production/6f9ccb3a36843c7b3e696a62dfa5e7370db78da7.pdf#page=15) · [调研 §2](../research/2026-11-28-开机自检调研.md)
- **轻载风扇。** 华硕 DUAL-RTX5060TI-O16G 的 0dB 功能在 GPU 低于 50 °C 且功耗低时停扇（confirmed）。装机演练在整机自检成功或仅无显示信号、且显卡正确供电时，让所选显卡的叶轮慢转，便于观察。真卡轻载可停扇，判断供电还要检查两端插头。RM850x 在零转速模式下可以停扇（confirmed）。[华硕产品页 0dB Technology](https://www.asus.com/motherboards-components/graphics-cards/dual/dual-rtx5060ti-o16g/) · [RMx 手册 Fan Speed Knob](https://www.corsair.com/uk/en/explorer/diy-builder/power-supply-units/corsair-rmx-series/)
- **桌面附件。** 以下数值均为桌面布局估算（hint）。插座为 80 × 80 × 20 mm，世界坐标定位点为 (−0.940, 0.0198, −0.480) m。显示器外壳宽 488、高 283、厚 27 mm，屏面为 480 × 270 mm，屏面中心位于 (0.290, 0.2998, −0.380) m，绕竖轴旋转 −112°。交流线长 1.8 m、外径 8 mm。HDMI 线长 3.0 m、外径 6 mm，线从显示器背面绕过机箱外缘后接到机尾。

[fan-pin-layout]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=13
[rm-ac-face]: https://d1q3zw97enxzq2.cloudfront.net/images/RMx_Fan_Speed_Knob.width-2160.png
[type4-map]: https://help.corsair.com/hc/en-us/article_attachments/27919596764045
[type4-view]: https://pc-mods.com/blogs/psu-pinout-repository/corsair-psu-type-4-cables-pinout
[rm-type4]: https://www.corsair.com/uk/en/explorer/diy-builder/power-supply-units/rmx-atx-31-psus-cable-compatibility/
[aspect-lead]: https://www.fractal-design.cn/app/uploads/2021/05/Aspect-4-pin-PWM-1-1200x1200.jpg
[north-io-top]: https://assets.fractal-design.com/images/uxzbxy2o/production/c853c063ef970818a72858edfa9fb8ef0485f080-2560x1810.jpg
[north-io-detail]: https://www.fractal-design.cn/app/uploads/2023/02/North_Charcoal_TGD_20-Special-IO-1200x1200.jpg
[north-io-lit]: https://www.club386.com/fractal-design-north-case-review-how-to-fashion-a-pc-without-rgb/

[ps-on]: https://edc.intel.com/content/www/us/en/design/ipla/software-development-platforms/client/platforms/alder-lake-desktop/atx-version-3-0-multi-rail-desktop-platform-power-supply-design-guide/2.1/ps-on-required/
[panel-pins]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=16
[bios-list]: https://www.asus.com/us/supportonly/tuf%20gaming%20b650-plus%20wifi/helpdesk_bios/
[rm-sku]: https://www.corsair.com/cn/zh/p/psu/cp-9020270-cn/rmx-series-rm850x-fully-modular-power-supply-cn-cp-9020270-cn
[rm-modular]: https://d1q3zw97enxzq2.cloudfront.net/images/RM850x_RENDERS_10.width-540.format-webp.webp
[rm-cables]: https://www.corsair.com/us/en/explorer/diy-builder/power-supply-units/which-psu-cables-go-where/

[atx-main-web]: https://edc.intel.com/content/www/us/en/design/ipla/software-development-platforms/client/platforms/alder-lake-desktop/atx-version-3-0-multi-rail-desktop-platform-power-supply-design-guide/2.1/main-power-connector-required/

## NVIDIA RTX PRO 6000 Blackwell Workstation Edition

本卡为 96 GB GDDR7 ECC 的双槽工作站版，双贯流主动散热，600 W 总板功耗。机尾从定位舌到固定耳的四个接口均为 DP 2.1b。把 DP 插头的单削角对准任一口，压实，选择显示器 DP 输入。移线时按住释放键并握壳拔出。[NVIDIA 数据表第 3 页](https://www.nvidia.com/content/dam/en-zz/Solutions/data-center/rtx-pro-6000-blackwell-workstation-edition/workstation-blackwell-rtx-pro-6000-workstation-edition-nvidia-us-3519208-web.pdf#page=3) · [安装指南第 13 页左图](https://images.nvidia.com/aem-dam/en-zz/Solutions/design-visualization/quadro-product-literature/nvidia-rtx-pro-blackwell-online-qsg.pdf#page=13)

本演练为这张卡配 RM1000x 和随附的 600 W 原生线，GPU 端只有一只位于卡顶的 PCIe CEM5 16 针座。两端对齐键位、压实插头并检查弹扣，合板前检查玻璃与线束的间距。NVIDIA 的安装图另示随卡转接器接法，需要四条独立 PCIe 8 针电源线。[安装指南第 10 页步骤 8](https://images.nvidia.com/aem-dam/en-zz/Solutions/design-visualization/quadro-product-literature/nvidia-rtx-pro-blackwell-online-qsg.pdf#page=10)

NVIDIA 要求系统内存至少等于显存，建议达到两倍，对应 96 GB 和 192 GB。本演练使用选中的 32 或 64 GB 套装，止于 BIOS，容量提醒显示在选配页。引导和返修均使用 DP。i5-14400F 缺少核显，错接主板 DP 时无信号，独显就绪后把线移到显卡挡板。其他处理器沿用各自的固件显示优先级。[NVIDIA 安装指南第 4 页](https://images.nvidia.com/aem-dam/en-zz/Solutions/design-visualization/quadro-product-literature/nvidia-rtx-pro-blackwell-online-qsg.pdf#page=4)
