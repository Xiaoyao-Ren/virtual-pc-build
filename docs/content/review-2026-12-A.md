# AM5 虚拟装机台第二人复核 A

2026-12-01，分支 feat/plan1b-gestures，核对起点 1a7284dc47e6。参照组合是华硕 TUF GAMING B650-PLUS WIFI、Ryzen 7 7700X、两根 DDR5 UDIMM、无自带散热片的 NM790 1 TB、利民 BA120 SE 和随附的 TL-C12C。逐项读了委托列出的 13 个内容文件、出处表和参照文档。交互结论来自静态追踪条件、动作和修复入口。没有构建、运行测试或操作真机。

**核查 142 项。** CPU 与插座 31 项，DDR5 30 项，M.2 与散热片 35 项，塔式散热器、风扇接口及相关开机行为 46 项。按可独立判断的装配动作、几何关系、出处所支持的结论或状态条件计数。同一事实在步骤、错误卡和参照文档反复出现只计一次。表中一行是一处可独立落实的修改，和核查项数口径不同。下文页码为印刷页，链接已定位到 PDF 对应页。

## 四处容易看反的实物位置

- **AM5 压杆在内存侧。** 面对元件面、后置 I/O 在左时，压杆在插座右侧，供手握的弯头在靠板顶一端，转轴在靠 PCIe 一端，金属载板铰链在另一端。操作时向内存侧横拨脱钩。镜头转过以后，仍可据内存辨认。[本板原厂正视图][front]、[板图 1-2][layout]、[开扣图 1-10][cpu-open]
- **四条 DIMM 的活动端都靠主板顶边。** 原厂正视图可分辨顶端带拨片、靠 PCIe 端是固定导槽。由 CPU 向外 A1、A2、B1、B2 依次排列，A2、B2 为浅灰，A1、B1 为黑。用丝印选槽。CPU_FAN 也比相邻的 CPU_OPT 更靠板顶，AIO_PUMP 是另一个插座。[正视图][front]、[板图 1-2][layout]、[通道与组合 1-12][ram-pair]、[单端拆装图 1-13][ram-seat]
- **短散热片左螺丝与 2280 Q-Latch 共用同轴金属柱。** 对照同一型号拆盖和装盖的照片，裸板左端扣柄围着带中心孔的金属柱，该处旁边没有第二个散热片螺柱。装盖照的左螺丝正对该中心。另一螺柱在接口外、略靠 CPU，旁边另有主板安装大孔。SSD 由偏心扣边压住，装盖时左螺丝旋入柱心。照片不能证明螺丝穿过塑料扣材料或 SSD 板材，也看不出螺纹深度。手册 1-14 下半图相对板图转了 180°，开扣柄朝板左、合扣从元件面看顺时针，约四分之一圈是读图估算。[裸板原照][m2-bare]、[装盖原照][m2-covers]、[安装图 3C–E][m2-fit]
- **塔体向后置 I/O 一侧让开内存，风扇在内存侧。** 利民中文长图「裂空」用内存作参照并要求认塔顶方块。原厂俯视图的长条标志远离风扇，两枚小方块靠风扇。按本例前进后出风道，TL-C12C 的敞开扇叶面朝内存，带四条支撑筋的一面朝鳍片，风穿过塔体去机尾。厂家确认偏移方向，未在该图标注偏移 3 mm 或给出所有内存马甲的净空。[利民安装方向图][thermalright.ba120se.detail]、[三视图][trblue]、[风扇正反图][thermalright.tlc12c]、[装好钢扣的侧面][coolside]

## 实际打开的出处

| 原件及定位 | 核到的内容 |
| --- | --- |
| 华硕 E21902 V3，版本页、vii、1-1 至 1-4、1-7、1-10 至 1-15。[版本页][edition]、[存储规格][m2-summary]、[安全须知][before]、[板图][layout]、[风扇接口表][headers]、[M.2 规格][m2-spec]、[Q-LED][qled]、[CPU 开][cpu-open]、[CPU 锁][cpu-lock]、[DIMM 配置][ram-pair]、[DIMM 拆装][ram-seat]、[M.2 装盘][m2-fit]、[M.2 回盖][m2-cover] | 下载后渲染原页，放大核对手指、方向箭头、单端退扣、Q-Latch 的偏心边、橡胶垫、两根散热片螺丝。另看了[本板官方规格][spec]、[高清元件面原照][front]和[防脱件说明][m2-diy]。 |
| 华硕 FAQ [1047659][cpu-faq] AM5 步骤 1–5、问答 3，[1047257][ram-faq] 安装、步骤 5 和问答 1，[1042678][led-faq] A/B/D，[ROG 装机指南][rog-handling] 第 2、14 部分。 | 查了开杆手法、保护盖、金手指方向、拆条原图、DRAM Status、CPU/DRAM/BOOT 常亮的含义。ROG 示例用于拿取和垂直放入。 |
| AMD 原版折页 906-000736-C [第 1 页][amd]、[第 2 页][amd.tim]；AMD [CPU-100][amd-handling]、[CPU-7][amd.paste]、[处理器温度排查][amd.cpuTemperature]、[7700X 规格][amd.7700x]。 | 渲染折页看了 CPU 图 1–5、Pin 01、SR4 挂钩步骤和警告 3。CPU-7 有清除旧膏和解除黏附的方法，照片示例为 AM4。型号页给出核显和温度规格。 |
| 华硕 [FAQ 1014276][training-faq]、华擎[装机指南 B 项][asrock-training]、[ROG 版主关于训练的原帖][rog-training]、金士顿[内存技术支持][kingston.ddr5Training]、[KVR48U40BS8-16 尺寸图第 2 页][ddr5-drawing]。 | 训练可能拉长首次 POST。ROG 讨论涉及 DRAM 灯，不能给本板确定秒数。渲染金士顿图纸核对 133.35 × 31.25 mm 的板形、68.10 mm 缺口中心和 1.50 mm 槽宽。 |
| [Lexar NM790 规格书第 1–2 页][nm790]、[TechPorn 的 1 TB 实拍][nm790-faces]、[ALKtech 裸板][m2-bare]与[装盖][m2-covers]、[SATA-IO 3.5 第 210 页图 114][m2-key]、[Intelligent Memory 第 15–16 页][im]。 | 雷克沙明确按容量区分器件面数。两套尺寸图分别核对 M 键、触点编号和同制式板形。IM 给出的整盘高度不作 NM790 实测。另读了 [Crucial 安装指南第 4 页][t700]的快扣文字与[金士顿散热说明的安装压力一节][kingpressure]。 |
| 利民 [BA120 SE 折页全页][thermal]、[型号规格][thermalright.ba120se.size]、[中文详情原图][thermalright.ba120se.detail]、[三视图][trblue]、[底面][coolerphoto]、[侧面][coolelev]、[钢扣][coolside]、[TL-C12C][thermalright.tlc12c]。另查 [Intel 涂膏说明][intel.paste]、[Intel 过热排查][intel.film]、[Noctua 机箱风向指南][noctua.airflow]、[EK 的 AM5 背板说明][ek.am5]、[North 手册第 32 页][case-limit]。 | 渲染整张折页后分别放大 AMD 上、下各三图及小孔放大框。长图核对红胶柱、TF4 和方向说明。EK 给出 54 × 90 mm 与 UNC 6-32。North 图给出 170 mm 限高。 |
| 华硕 [最小配置排查 §4.1、§6][asus.minimalBoot]、[双显示 FAQ][asus.multiDisplay]、[CPU Fan Error FAQ][asus.fanError]、[AM5 BIOS 手册第 75 页][asus.fanMonitor]、[第 78 页][asus.chaFanLimit]与[第 86 页][asus.waitF1]、[本板中文手册 Q-LED][asus.qledOrder]、[3281 原版固件包][asus.bios3281]。 | 对照风扇测速、错误等待和主显示设置。解包查看固件字符串与设置默认值，包含 CPU Fan speed detection error!、F1 设置提示，主显示设置的标准默认选项是 PCIE Video，另有 IGFX 选项。固件字符串不能代替某次上电的实际画面。 |
| 硬件茶谈原分集 [P2][tea-cpu] 约 1:47–1:51、[P4][tea-ram] 约 0:45–1:28、[P5][tea-ssd] 约 1:12、1:36–1:55、[P6][tea-cool] 约 2:20–4:45；[Tom’s Hardware 的 AM5 安装实拍][cpu-lever]。 | 视频逐帧看了晃 CPU、开内存卡扣、拇指压条、SSD 贴纸及风冷固定与风向。P2 用微星板，P6 展示的风冷并非 BA120 SE。合集与分集是同一作者。 |

## 需要修改的内容

共 34 项，其中错误 13 项，缺漏 11 项，过度断言 4 项，措辞 3 项，出处不符 3 项。其中 A01–A03 涉及用户可能照做的实物操作，A04 涉及可正常工作的核显最小配置。下表省略公共目录 src/content/am5/，「参照」为 docs/content/reference-products.md。现文逐字摘录最能定位问题的连续片段。

| id | 文件:行 | 现文或规则（摘录） | 问题 | 证据、原文或图中标注、页码和链接 | 严重度 | 替换文案或规则变更 |
| --- | --- | --- | --- | --- | --- | --- |
| A01 | steps.ts:22；参照:19 | `先提起这一头，再从固定端斜着抽出。` | 教用户将内存当杠杆绕固定端撬出。与本板手册和华硕中文拆卸图直接冲突。 | [FAQ 1047257 拆卸步骤 5B][ram-faq]写「垂直向上移除内存」。[本板 1-13 拆卸图 A、B][ram-seat]先向外解锁，再沿垂直主板方向取条。 | 错误 | 改为「断电拔线后，向外拨开靠主板顶边的活动卡扣。内存松脱后握住两端边缘，沿垂直主板的方向直直取出。」同步改参照文档。 |
| A02 | steps.ts:132；参照:14、38 | `轻轻晃一下边缘，CPU 保持平稳就已到位。` | 把单一视频里移动已落座 CPU 的手法列为到位检验。晃动也不能证明定位正确。 | [ROG 指南第 2 部分步骤 3][rog-handling]写「Do not slide or tilt it.」[本板 1-11 图 3][cpu-lock]画垂直下落。[硬件茶谈 P2 约 1:48][tea-cpu]确有晃动动作。 | 错误 | 改为「对准后从正上方轻放，目视确认四角平正、两处豁口都对准。若有一角翘起，握边垂直提起重新对准。不要在插座里晃动、平推或压 CPU。」 |
| A03 | post.ts:119、121、137、144、256；参照:25 | `when: not(towerSeated)` | 只挡住完全没有塔体。只把塔体放上去、两颗弹簧螺丝都没咬合，也能越过此关。已知底膜未揭还引导先在 BIOS 看温度。 | [AMD 折页第 1 页警告 3][amd]写「Do not apply voltage until the thermal solution is fully installed.」[利民封面、AMD 栏下排][thermal]要求揭膜、涂膏、固定塔体再装扇。 | 错误 | 把教学停机移到通电前。塔未固定、底膜仍在、完全无导热膏或本款风扇未固定时，指出具体缺项并引导断电修复。按第一个未装好的扣具或散热部件选择返修入口，避免在原挂钩座仍在时直接要求落塔。删除已知留膜时先开机测温的建议。教具停止不推断真机必定无 POST、固定灯号或烧毁。主扇接别的有电接口需另判。 |
| A04 | post.ts:35、36、38、297；参照:33 | `signal: all(isSet('display.gpu'), gpuReady)` | 文字承认核显可能有输出，判定却把所有主板输出永久设为无信号，连移除独显、其余最小配置完整的 7700X 也一样。 | [7700X 规格 Graphics Capabilities][amd.7700x]列「AMD Radeon™ Graphics」。[华硕排错 §4.1][asus.minimalBoot]给出 CPU 核显通过主板接口输出的路径。[本板规格 Graphics][spec]列 HDMI 与 DP。 | 错误 | 加入主板输出路径。无独显、核显启用、其余自检通过且线接主板时可显示 BIOS。有独显时按已建模的固件主显示选择判首屏，保留依配置而异的提示。 |
| A05 | steps.ts:118、121；gestures.ts:49；参照:12 | `压杆会弹起一点，顺势向后上方慢慢抬起。` | 脱钩的瞬间最需要握住末端，当前在下一条手势才再次提醒握持。「右侧」只在特定板视图成立。 | [FAQ 1047659 的 AM5 步骤 1][cpu-faq]写「在释放杠杆时抓住杠杆」。[原厂板照][front]显示杆在内存侧。 | 缺漏 | 改为「握住靠内存一侧的压杆末端，向主板轻压到能脱钩，保持下压向插槽外侧拨出。脱钩时一直握住末端，控制弹力，慢慢抬起。」步骤来源加入该 FAQ。 |
| A06 | steps.ts:125；actions.ts:54 | `塑料保护盖随载板一起翻起，留在载板上，保护插槽针脚。` | 载板已翻起时，针床已暴露。禁抠保护盖只在尝试错误操作后的反馈里出现。 | [本板 1-10 页首红叉、图 2B][cpu-open]画出禁抠及带盖载板翻开后的裸露针床。[AM5 步骤 5][cpu-faq]说明首次锁紧后自动顶盖。 | 错误 | 改为「让塑料保护盖留在金属载板上一起翻开，不要先用手抠。此时插槽针脚已露出，勿触碰。首次装好 CPU 并锁紧压杆时，保护盖会自动顶出。」 |
| A07 | steps.ts:21、142、151；gestures.ts:74、100；poses.ts:13；actions.ts:42；参照:15 | `返修时保护盖已经取下，载板会直接贴平在 CPU 上，压杆照样压到底并勾回挂钩。` | 正文还规定「最后一段行程」才压平。引用图只给安装动作和终点，没有提供去盖后静止夹角或压平发生的行程区段。返修设定是 0°，松手标签却仍说「载板前缘抬起」。 | [华硕 1-11 图 4A、4B、5][cpu-lock]画合板、压杆、取盖。[AMD 折页第 1 页 CPU 图 4][amd]也没有裸载板的角度或运动曲线。 | 过度断言 | 改为「确认 CPU 平正后轻合载板，检查前缘舌片对正，再把压杆按下并勾回挂钩。返修时没有塑料盖，仍按相同方法锁紧。」倾角和最后一段压平只留作动画表现。 |
| A08 | steps.ts:118、167、177；参照:11 | `先断电。` | M.2 可作为独立起点，首条内存步骤也可单独进入。两处未像 CPU 起点那样明确拔电源线。先接触处理器、内存或 SSD 之前也缺少静电防护提示。 | [本板 1-1 Before you proceed][before]给出拔电源线和「grounded wrist strap」，并要求拿零件边缘。[AMD 第 1 页警告 1][amd]要求采取静电防护。 | 缺漏 | 在每个可独立进入的装拆起点复用「关机，关闭电源并拔下电源线。拿零件前先做好防静电措施，例如佩戴正确接地的防静电腕带。握零件边缘操作。」 |
| A09 | post.ts:217；steps.ts:131 | `缺少 CPU，自检无法完成。` | 缺 CPU 的结论正确；CPU 已装且 CPU 灯长亮时，教学缺少旧评审暂缓的型号与 BIOS 兼容性排查。 | [AMD 折页第 1 页页首][amd]要求核对主板是否支持处理器。[华硕无显示排错 §2][asus.minimalBoot]要求查 CPU 支持清单和建议 BIOS 版本。 | 缺漏 | 在 CPU 步骤变体补「更换处理器前，核对主板的 CPU 支持列表和最低 BIOS 版本。若安装正确但 CPU 灯持续亮，也要检查兼容性。」不要对本例 7700X 无条件提示刷 BIOS。 |
| A10 | steps.ts:22；参照:39 | `多数主板的内存槽两端都有活动卡扣` | 所列个案证明存在两种设计，未统计哪种占多数。参照文档本身也只说另一款板是双端。 | [本板 1-13][ram-seat]仅画单活动端。[硬件茶谈 P4 约 0:48][tea-ram]介绍不同槽的活动端数。 | 过度断言 | 改为「有的主板两端都有活动卡扣，要先打开两端。本板只拨开靠主板顶边的一端，另一端是固定导槽。」 |
| A11 | steps.ts:23、167、171；参照:56 | `直到听见咔嚓、卡扣自己合上。` | A2 完成时没有要求立即检查固定端。只有 B2 后才统一检查两根。单条装 A2 或单条返修会漏检。 | [华硕 1-13 图 2A、2B][ram-seat]同时画出按两头及活动端回位。[FAQ 1042678 B1 的正误图][led-faq]要求确认内存完全插入。 | 缺漏 | 把「卡扣自动合上后，立即检查这根内存的活动端和固定端都已插到底，上沿平正，没有一端翘起。」加在共享 ramTechnique。咔哒声只作辅助。 |
| A12 | steps.ts:23；参照:56 | `不要先压一头再压另一头，内存会被别弯。` | 把倾斜受力可能造成的后果写成了必然。 | [本板 1-13 图 2A][ram-seat]示范双手按两端。[P4 约 1:01–1:27][tea-ram]用画面解释偏压风险，不能证明任何先后差都会使实物弯曲。 | 过度断言 | 改为「两端同时均匀下压。若有一端明显翘起或遇到异常阻力，停手，重新对准，避免硬压使内存受弯。」 |
| A13 | dimm-interactions.ts:17；mistakes.ts:60、63、65 | `卡扣顶在内存边缘，先往外掰开卡扣，再把内存压到底。` | 条件只知道未到位且卡扣被合上，不能确定接触点。出处注释还把会动的扣称作「固定卡扣」。 | [本板 1-13 图 2A、2B][ram-seat]及[FAQ 安装步骤 4][ram-faq]说明自动锁紧，均没有画此种强行合扣的卡死点。 | 过度断言 | 统一改为「内存还没到位。向外打开活动卡扣，重新对准缺口，两端均匀压到底，再检查固定端。」该诊断改 hint；注释改为「活动卡扣自动扣合」。 |
| A14 | steps.ts:32、38、166、170；post.ts:164、244；参照:17 | `{ type: 'place', part, slot, rotation: 0 }` | 完成条件允许两根互换，修复动作却为 A2 写死 ram1、B2 写死 ram2。若 ram2 在 A2 被顶起、ram1 已锁在 B2，修 A2 会要求移动正常的 ram1。A1/B1 未插实也没有对应的就地修复。 | [本板 1-12 推荐组合][ram-pair]指定槽号，不区分这两根同款条的身份。[1-13 图 2A][ram-seat]对已经对准的那根下压。静态对照 done、solution 和 pairRepair 可见冲突。 | 错误 | 按实际占用槽查询内存。目标槽已有条时检查卡扣、按实该条、检查两端。目标槽空时才取空闲条。A1/B1 未插实先修实际所在槽，或明确引导解锁后把这根移到空的推荐槽。 |
| A15 | post.ts:309；mistakes.ts:31；参照:24 | `这两根内存没有装在推荐的槽位。` | 把 A1+A2／B1+B2 与 A1+B2 等不同通道组合合并，漏掉可由通道表确定的区别。单条插错推荐位也没有相应提示。 | [华硕 1-12 通道表及推荐组合图][ram-pair]将 A1/A2 列在 Channel A，B1/B2 列在 Channel B，并分别给出一条、两条的推荐位置。 | 缺漏 | 同通道时加「这两根都在主板标示的 A（或 B）通道，另一通道为空。两根推荐 A2+B2。」跨通道但非推荐组合保留原提示。只有一根且不在 A2 时提示首选 A2。都不据此判黑屏或给定性能损失。 |
| A16 | steps.ts:24、167 | `将金手指的缺口对准槽内凸起，垂直放入。` | 缺口若对不上，初学者还需要区分拿反和拿错 DDR 代际。旧评审把这一点留到后续。 | [本板 1-12 System memory][ram-pair]明确禁止将 DDR、DDR2、DDR3 或 DDR4 模组装入 DDR5 插槽。 | 缺漏 | 在共享内存步骤加「缺口对不上就停手，检查方向，并确认拿的是台式 DDR5 内存。DDR4 不能装入这个槽。」 |
| A17 | mistakes.ts:131；steps.ts:187、190、195 | `id: 'm2.noPad'` | 单面盘不垫附加橡胶也符合本板手册，当前却列作错例；引导中的下一步还依赖垫片步骤。 | [本板 1-14 图 3B][m2-fit]明确标「optional」，[1-15 备注][m2-cover]区分默认橡胶与双面禁加。[雷克沙规格书第 2 页][nm790]明确 1–4 TB 是单面。 | 错误 | 从 mistakes 移出 noPad。引导提供「加装」和「跳过」两个可继续的分支。单面不加不判错，双面不叠加。步骤和出处卡补上雷克沙第 2 页。 |
| A18 | m2.ts:23、24、147、150 | `先拿下短散热片，再转开 2280 孔位上的卡扣。` | 把尾端卡扣已打开设成把盘带到接口口部的硬前提。手册推荐先开扣，但该扣在远端，仅在压平时必须让开。代码甚至允许在槽口重新合扣再斜插。 | [本板 1-14 图 3C–E][m2-fit]与[裸板实拍][m2-bare]给出两端相对位置。[Crucial 快扣说明第 4 页][t700]在压平动作中写「rotate the latching mechanism out of the way」。 | 错误 | 引导继续按手册先开扣。自由操作时，散热片移开即可到槽口并斜插。保留压平前的 open 条件和阻挡反馈。 |
| A19 | steps.ts:209；参照:106 | `让 Q-Latch 顺时针压住尾端的半圆缺口。` | 缺口本身没有可压的板材。参照文档对扣边落点写得更准确。 | [华硕 1-14 图 3E][m2-fit]与[2280 柱近照][m2-bare]可见偏心压边与柱心的区别。 | 措辞 | 改为「保持盘尾压平，从元件面看顺时针拨动 Q-Latch，让偏心扣边搭住半圆缺口旁的电路板边缘，再松手。」 |
| A20 | post.ts:335、342、349、350；m2.ts:20、130 | `没有安装固态硬盘。` | 盘仅放到槽口时 mouth 和 hasSsd 同时成立，故「没有安装」「未锁尾」「散热片在桌面」三条判定都匹配。后两项给的直接锁尾、装盖动作又都被物理交互挡住。 | [本板 1-14 图 3D、3E][m2-fit]及[1-15 步骤 5、6][m2-cover]依次为插入、压尾锁扣、回盖。现有手势自己已有「固态还在槽口」。 | 错误 | 分别处理空槽、只在槽口、已插到底、已压平、已锁好。槽口显示「固态已放到槽口，先沿盘面推到底。」已插后才提示压平锁扣，锁住后才提示装盖和拧螺丝。 |
| A21 | post.ts:349、350；参照:20 | `其余硬件自检通过时能进 BIOS，但没有可启动的硬盘。` | 可以进 BIOS 的说明有据。引用了华硕 D 节，却略去启动设备指示灯。当前自检结果只从 fatal 规则取灯号，不能同时表达「可进 BIOS」与「BOOT 可能亮」。无 SSD、没有引导项与整机无 POST 也需分别解释。 | [华硕 FAQ 1042678 D 节][led-faq]把启动设备常亮列为无启动设备或设备异常的排查方向。[本板规格 Special Features][spec]列「Boot Device [yellow green]」。 | 缺漏 | 补「本例没有其他启动设备。仍可进入 BIOS；BOOT 黄绿色指示灯可能常亮，提示检查启动设备。」有盘但尚未安装系统时，另外说明 BIOS 识别硬盘和能否启动系统是两个检查。 |
| A22 | cooler.ts:11；steps.ts:55、57 | `{ id: 'amd.am5', note: 'SR4 图 1a、1b' }` | SR4 的这两图教人把原厂夹扣式散热器挂在挂钩座上。这里用作拆掉塑料挂钩座的出处，动作和散热器类型都不同。 | [AMD SR4 第 1 页图 1a、1b][amd]写「Attach retention hooks.」。[利民折页 AMD 上排左、中][thermal]画拆四颗螺丝、取下两座，下方说明保留背板。 | 出处不符 | 从拆座步骤删去 SR4 的引用。利民注释改「AMD 上左图拆四颗原装螺丝，上中图取下两座并保留背板」。EK 仅作背板结构的旁证。 |
| A23 | steps.ts:60、64；参照:140 | `两端弯耳朝向 CPU 并对准胶柱。` | D 支架每端有多个孔，现文没指出 F 穿哪一个。安装页专门放大标出了 AM5 开口。 | [利民折页第 1 页 AMD 上右图放大框][thermal]箭头标「AM4/AM5安装孔」，指向弯耳最外缘的开口，旁边另有封闭孔。 | 缺漏 | 加「用配件 D 每端最外缘的开口，对准红色 H 胶柱和背板孔，再穿入 F。若四处不能自然对齐，先核对孔位和支架方向，不要靠拧螺丝硬拉到位。」 |
| A24 | steps.ts:73；mistakes.ts:93；参照:136 | `看塔顶标志与偏移方向，给内存一侧留出空间。` | 说要看标志，却未告诉操作者把长方块朝哪边。当前步骤允许 R 转半圈，初学者面对两个方向无法据此判断。 | [利民原图「裂空」][thermalright.ba120se.detail]要求看「LOGO方块方向」。[原厂俯视及正面图][trblue]结合内存侧实拍可认出长条在风扇对侧。 | 措辞 | 改为「让塔顶标志的长方块朝后置 I/O，两枚小方块朝内存。鳍片向后置 I/O 偏移，内存侧留给风扇。两颗弹簧螺丝对准对应螺柱，再落下底座。」 |
| A25 | steps.ts:81；参照:138 | `风扇贴好后，握住一侧钢丝扣中间的折弯，拉进鳍片侧面的凹槽。` | 从风扇已挂好钢丝开始讲，漏掉散装 K 扣的两端分别挂入风扇角孔。只将中段卡进塔侧不能固定风扇。 | [利民折页 AMD 下右图 B、K][thermal]给出装好位置。[原厂钢扣侧照][coolside]可见扣端进风扇角孔，中段落在鳍片侧槽。 | 缺漏 | 加「先把每根 K 钢丝扣的两端挂进风扇同一侧的上、下角孔。把风扇贴到塔侧，再拉中段折弯卡进鳍片侧槽。两侧都扣好后确认风扇固定。」若动画预挂，明确「演练已挂好两端」。 |
| A26 | steps.ts:68；cooler.ts:233、235；post.ts:126 | `按住露出的旧膏来回擦一次，再拿硅脂管。` | 真机部分说要清洁两面，手势却只作用在 CPU 上，并立即清除整个旧膏状态。「擦一次」还可能被照搬为手指擦完就能上新膏。 | [AMD CPU-7，重装段][amd.paste]指定「isopropyl alcohol and a lint free cloth」，[AMD AM5 折页第 2 页第 5a 项][amd.tim]要求移除旧导热材料。 | 错误 | 改为「断电拆下塔体，用异丙醇和无绒布把 CPU 顶盖与底座上的旧膏分别擦净，待两面干燥再涂新膏。本演练的一次往返手势代表两面均已完成清洁。」或分别记录两面清洁后才允许重涂。 |
| A27 | steps.ts:68；post.ts:113；cooler.ts:102 | `交替拧松弹簧螺丝后提起塔体。` | 涂过膏的底座可能仍黏着。指令在螺丝松开后直接要求提起，没有告诉新手遇到黏连时停手。 | [AMD CPU-7 的 Removing the CPU Cooler 段][amd.paste]单列解除导热材料黏附，再移走散热器。该页拆卸示例为 AM4。 | 缺漏 | 改为「确认两颗弹簧螺丝都已脱离螺柱，再稳稳提起塔体。若底座仍黏住，停手，不要猛拔；依散热器厂商的拆卸说明解除黏连。」作为 hint，不把 AM4 的扭转幅度移植到本板。 |
| A28 | steps.ts:86；post.ts:148、151 | `solution: [put('coolerFanPlug', headerSlot('CPU_FAN'))]` | 自带演示把机箱扇接进 CPU_FAN、主扇接 CPU_OPT。修复却只给插主扇动作，目标正被占用，按这一步无法完成。 | [本板 1-2、1-3 的接口表][headers]区分 CPU_FAN、CPU_OPT 和 CHA_FAN。[华硕 FAQ 1006064][asus.fanError]要求检查 CPU 风扇是否接 CPU_FAN。 | 错误 | 按占用情况修复。先断电，若 CPU_FAN 被机箱扇占用，拔下该插头并移到可达的空闲 CHA_FAN；再将散热器主扇插头从原接口移到 CPU_FAN，启动后核对转速。 |
| A29 | post.ts:123、124 | `{ id: 'amd.7700x' }` | 7700X 产品规格没有讲漏涂膏、转速能否反映接触，或如何处理。基础 pasteRefs 有有效的安装来源，此处新增型号页不能举证该句。 | [AMD 产品页 Graphics、Tjmax][amd.7700x]给出型号参数。[AMD 温度排查 CPU cooler][amd.cpuTemperature]谈安装及传热，[华硕 BIOS 手册第 75 页][asus.fanMonitor]列 CPU Fan Speed 读数。 | 出处不符 | 删去该条的 amd.7700x，保留原有利民和 AMD 安装来源。若保留 RPM 说明，引用华硕第 75 页并写「CPU FAN 的转速读数只能用来检查风扇转动情况，硅脂须在装配时确认。」 |
| A30 | 参照:58 | `[手册 1-13][ram-seat]` | 给 CPU 保护盖弹出这段附了内存安装和拆卸页。 | [本板 1-13][ram-seat]在「Installing a DIMM」下面专画内存拆装，CPU 取盖实际在[1-11 图 5][cpu-lock]及[华硕 AM5 安装步骤 5][cpu-faq]。 | 出处不符 | 把该段末尾的内存页换成「华硕 FAQ 1047659，AM5 步骤 5」。角度和顶起距离继续标明是动画估算。 |
| A31 | steps.ts:188；参照:107 | `叠在已有的橡胶上。` | 选装时漏掉随附小橡胶垫自身的离型纸。装盘后这块纸会藏在盘下，容易与随后才撕的散热片导热垫膜混淆。 | [华硕 1-14 图 3B 的 OPTIONAL 放大框][m2-fit]左图画剥去小方垫底衬，右图才把小垫贴到原垫。[1-15 步骤 4][m2-cover]画的是散热片另一张膜。 | 缺漏 | 改为「若选用附加垫，先揭掉小方垫底部的离型纸，再将它贴在 2242 与 2260 两孔之间原有橡胶的正上方。散热片底面导热垫上的膜在回盖前另行揭除。」 |
| A32 | post.ts:216；slots.ts:40；actions.ts:30 | `repairStep: boardRepair('s.placeCpu')` | 空插座可以处于载板合上、压杆锁住的状态。返修直接跳到放 CPU，示范的唯一动作会被 socketOpen 拒绝；当前演示只覆盖已开盖的空座。 | [华硕 1-10 图 1、2][cpu-open]要求先释放压杆并翻开载板，[1-11 图 3][cpu-lock]才放 CPU。当前槽位的 blockedReason 也要求这两步。 | 错误 | 按实际状态选首个可做的修复步骤。杆未抬起先到 s.openLever，载板未开先到 s.openPlate，两者已开才到 s.placeCpu。 |
| A33 | cooler.ts:108 | `先把塔体放到 CPU 上，再装风扇。` | 这是利民推荐的装机顺序，但代码把它设成给离板塔体挂风扇的机械前提。线扣只连接风扇与鳍片，在桌上也能试装。真正受到遮挡的是风扇侧弹簧螺丝。 | [利民 AMD 栏下中、下右图][thermal]先紧塔再装扇；[独立于主板的产品侧照][coolside]可见钢扣的两端连接风扇和塔。cooler.ts:46 已有风扇遮挡一侧螺丝的规则。 | 错误 | 引导仍先紧塔再装扇。自由操作允许将风扇扣到可操作的离板塔体；需要拧风扇侧螺丝时提示先拆扇。若只实现一种模型状态，将拒绝说明改为「本演练在塔体装到主板后开放装扇」。 |
| A34 | post.ts:155；src/content/sources.ts:48、52 | `按「Press F1 to Run SETUP」的提示进入设置` | 对 3281 固件而言，能验证错误等待与进入设置用 F1，不能由引用资料把这行大小写和措辞认定为本板逐字屏显。上一句「转述」与引号并用也容易被当作抄屏。 | [3281 固件][asus.bios3281]能读到「press [F1] to enter BIOS setup」这段文字。[BIOS 手册第 86 页][asus.waitF1]给出 Wait For 'F1' If Error，[FAQ 1006064][asus.fanError]说明风扇测速告警。 | 措辞 | 改为「若固件因风扇转速告警暂停，按屏幕提示按 F1 进入设置，在 Monitor 核对 CPU FAN 的转速。未检测到转速时可能显示 N/A。」 |

## 第一版独立评审的回查

按旧报告末尾的 01–16 回查了现行代码。01 的固定端复查推迟到了 B2 之后，02 的脱钩握持提醒不完整，03 的禁抠提示留在错误反馈里，分别见 A11、A05、A06。05 的舌片位置应沿用本板凸轮图，旧建议中的「前方螺丝下面」不适用于本板；扣杆阻力可作提示，固定角度和时序见 A07。04、07、08、09、10、11 仍能在放 CPU、拿内存、收盖及 POST 的对应文字找到。06 的训练等待已写入 B2，12 的 P2/P4 分集直链和 13 的 AMD 折页托管说明仍在。14、15 见 A09、A15。16 中，塔体避让已有原厂出处，静电和代际防呆见 A08、A16。四条配置在本板手册 1-12 有图，本演练只提供两根。旧报告仅用于追踪处置，证据均重新取自原件。[第一版评审](./review-2026-plan1.md)、[华硕安装图][cpu-lock]、[华硕内存配置图][ram-pair]

## 未能确认的事项

- 没有本板带盖与去盖载板的实测曲线，也没有合格手力、弹起角、松开后抬高毫米数的工程图。利民图没有给弹簧螺丝力矩、每次应转两圈、总圈数、线扣角度、风扇线长 300 mm 或鳍片偏移 3 mm。这些可作模型参数；实物指导只写方向、对位、均匀受力和锁定状态。[华硕扣杆图][cpu-lock]、[利民折页][thermal]、[风扇规格][thermalright.tlc12c]
- 照片无法量出 Q-Latch 柱内螺纹有效长度，或判定某批次螺丝是否贯穿整个柱。裸塔图也不能保证所有马甲和风扇高度都可避开。没有在实板上测试 DDR5 训练时间、未插实内存能识别几根、无盘时每次的灯态、双显卡启用时首屏在哪个端口、散热器异常时的温度/RPM/关机时间或 3281 的完整逐字屏显。[裸板照片][m2-bare]、[华硕 Q-LED][led-faq]、[AMD 温度排查][amd.cpuTemperature]
- 图拉丁吧原帖受访问校验限制，未能检视所说的映泰照片。单双活动端的教学用硬件茶谈原视频核对，本参照板的活动端由华硕实物和说明书确认。不能据此推出哪种设计占多数。[原帖][tualatin]、[P4][tea-ram]、[华硕原厂板照][front]
- 北航商城的 NM790 国内销售链接返回 CAS 登录页，未据此确认国内销售记录。产品本体用 Lexar 英文规格书及 TechPorn 原拍。Mouser 美国下载端未取到原 PDF，改由其中国站打开同一份 Intelligent Memory 图纸并渲染第 15、16 页。Crucial 英文 PDF 的本地直连与截图请求被拒，能读取厂商 PDF 第 4 页的可检索文字；本板扣位和方位另按华硕渲染图与 ALKtech 照片核验。[商城链接][nm790-cn]、[Lexar][nm790]、[Mouser 原链接][m2-drawing]、[可读的同名 PDF][im]、[Crucial 原文第 4 页][t700]
- 处理器俯视照可以确认顶盖轮廓与偏置缺口，不能单凭照片证明桌面版 7700X 封装外廓的毫米公差。参照文档的 40 × 40 mm 链到维基条目；AMD 的 AM5 嵌入式 7000 资料也列该名义尺寸，但不是桌面 7700X 的机械图。显示器内的左右方位只核对了板坐标和内容条件，未运行场景来验证每个可转动镜头的实际屏幕投影。[7700X 正面实拍][cpu-photo]、[现引规格条目][package-size]、[AMD 嵌入式 AM5 封装规格][am5size]

[am5size]: https://www.amd.com/zh-tw/newsroom/press-releases/2023-11-14-amd-expands-ryzen-embedded-processor-family-for-h.html
[amd]: https://m.media-amazon.com/images/I/A1f5tpBqbmL.pdf#page=1
[amd-handling]: https://www.amd.com/en/resources/support-articles/faqs/CPU-100.html
[amd.7700x]: https://www.amd.com/en/products/processors/desktops/ryzen/7000-series/amd-ryzen-7-7700x.html
[amd.cpuTemperature]: https://www.amd.com/en/resources/support-articles/faqs/PIBRMATS3.html
[amd.paste]: https://www.amd.com/en/resources/support-articles/faqs/cpu-7.html
[amd.tim]: https://m.media-amazon.com/images/I/A1f5tpBqbmL.pdf#page=2
[asrock-training]: https://www.asrock.com/microsite/PCInstallationGuide/Memory.html
[asus.bios3281]: https://dlcdnets.asus.com/pub/ASUS/mb/BIOS/TUF-GAMING-B650-PLUS-WIFI-ASUS-3281.zip
[asus.fanError]: https://www.asus.com.cn/support/faq/1006064/
[asus.fanMonitor]: https://dlcdnets.asus.com/pub/ASUS/mb/13MANUAL/PRIME_PROART_TUF_GAMING_AMD_AM5_Series_BIOS_EM_WEB_EN.pdf#page=75
[asus.minimalBoot]: https://www.asus.com/support/faq/1042632/
[asus.multiDisplay]: https://www.asus.com/support/faq/1045574/
[asus.qledOrder]: https://dlcdnets.asus.com.cn/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/C20730_TUF_GAMING_B650-PLUS_WIFI_UM_v2_12P_WEB.pdf#page=6
[asus.waitF1]: https://dlcdnets.asus.com/pub/ASUS/mb/13MANUAL/PRIME_PROART_TUF_GAMING_AMD_AM5_Series_BIOS_EM_WEB_EN.pdf#page=86
[before]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=11
[case-limit]: https://assets.fractal-design.com/files/uxzbxy2o/production/6f9ccb3a36843c7b3e696a62dfa5e7370db78da7.pdf#page=33
[coolelev]: https://www.thermalright.com/wp-content/uploads/2024/07/6-2.jpg
[coolerphoto]: https://www.thermalright.com/wp-content/uploads/2024/07/7-2.jpg
[coolside]: https://www.thermalright.com/wp-content/uploads/2024/07/3-2.jpg
[cpu-faq]: https://www.asus.com.cn/support/faq/1047659/
[cpu-lever]: https://www.tomshardware.com/how-to/install-a-cpu
[cpu-lock]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=21
[cpu-open]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=20
[cpu-photo]: https://tpucdn.com/cpu-specs/images/chips/2848-front.jpg
[ddr5-drawing]: https://www.kingston.com/datasheets/KVR48U40BS8-16.pdf#page=2
[edition]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=2
[ek.am5]: https://www.ekwb.com/news/all-am5-compatible-cpu-cooling-products-by-ek-available-for-preorder/
[front]: https://dlcdnwebimgs.asus.com/gain/d52e1dd0-6b0b-4c62-a625-01c5e41a8b07/w2000
[headers]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=13
[im]: https://www.mouser.cn/pdfDocs/IntelligentMemory_DS_IM_PCIe_M2_2280_SSD_G2_Silver.pdf#page=15
[kingpressure]: https://www.kingston.com/unitedkingdom/cn/blog/pc-performance/ssd-cooling-m2-nvme-heatsink?speed=2666mt%2Fs
[kingston.ddr5Training]: https://www.kingston.com/en/support/technical/products/desktop-notebook-memory
[layout]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=12
[led-faq]: https://www.asus.com.cn/support/faq/1042678/
[m2-bare]: https://www.alktech.co/hubfs/ASUS%20TUF%20GAMING%20B650-PLUS%20WIFI%20v2/M.2%20Slots.jpg
[m2-cover]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=25
[m2-covers]: https://www.alktech.co/hubfs/ASUS%20TUF%20GAMING%20B650-PLUS%20WIFI%20v2/M.2%20Heatsinks.jpg
[m2-diy]: https://www.asus.com/motherboards-components/motherboards/tuf-gaming/tuf-gaming-b650-plus-wifi/#:~:text=Removable%20Captive%20Screws
[m2-drawing]: https://www.mouser.com/pdfDocs/IntelligentMemory_DS_IM_PCIe_M2_2280_SSD_G2_Silver.pdf#page=15
[m2-fit]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=24
[m2-key]: https://sata-io.org/system/files/specifications/SerialATA_Revision_3_5_Gold.pdf#page=210
[m2-spec]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=14
[m2-summary]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=7
[nm790]: https://resources.lexar.com/download/1048/documents/13165/lexar-productsheet-ssd-nm790-en-202410.pdf
[nm790-cn]: https://mall.icw.buaa.edu.cn/SzhtShop/detail/jd/100368809276
[nm790-faces]: https://www.techporn.ph/lexar-nm790-nvme-ssd-review/#:~:text=The%20back%20of%20the%20NM790
[package-size]: https://en.wikipedia.org/wiki/Socket_AM5
[qled]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=17
[ram-faq]: https://www.asus.com.cn/support/faq/1047257/
[ram-pair]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=22
[ram-seat]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=23
[rog-handling]: https://rog-forum.asus.com/t5/faqs-gpu-psu/rog-edition-20-full-system-build-guide/ta-p/1154185
[rog-training]: https://rog-forum.asus.com/t5/amd-800-series/understanding-memory-training-on-amd-am5-motherboards-q-code-15/td-p/1099400
[spec]: https://www.asus.com.cn/motherboards-components/motherboards/tuf-gaming/tuf-gaming-b650-plus-wifi/techspec/
[t700]: https://www.crucial.com/content/dam/crucial/ssd-products/t700/install-guide/crucial-t700-pcie-gen5-nvme-m2-ssd-install-guide.pdf#page=4
[tea-cool]: https://www.bilibili.com/video/BV12W4y1g7Ak/
[tea-cpu]: https://www.bilibili.com/video/BV1hg411J7Zv/
[tea-ram]: https://www.bilibili.com/video/BV1fD4y1h7aK/
[tea-ssd]: https://www.bilibili.com/video/BV1bP411K79i/
[thermal]: https://download.thermalright.com/manuals/BURSTASSASSIN120SE.pdf
[thermalright.ba120se.detail]: https://thermalright.com.cn/upload/97f8c621356646b7bde91ff87c651cbd.jpg
[thermalright.ba120se.size]: https://www.thermalright.com/product/burst-assassin-120-se/
[thermalright.tlc12c]: https://www.thermalright.com/product/tl-c12c/
[training-faq]: https://www.asus.com.cn/support/faq/1014276/
[trblue]: https://www.thermalright.com/wp-content/uploads/2024/07/BA120-SE-%E4%B8%89%E8%A6%96%E5%9C%96.jpg
[tualatin]: https://tieba.baidu.com/p/8565784721
[asus.chaFanLimit]: https://dlcdnets.asus.com/pub/ASUS/mb/13MANUAL/PRIME_PROART_TUF_GAMING_AMD_AM5_Series_BIOS_EM_WEB_EN.pdf#page=78
[intel.paste]: https://www.intel.com/content/www/us/en/gaming/resources/how-to-apply-thermal-paste.html
[intel.film]: https://www.intel.com/content/www/us/en/support/topics/wizard-overheating-processors.html
[noctua.airflow]: https://www.noctua.at/en/support/faqs/airflow-guide-setup-ideas
