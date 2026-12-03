# 虚拟装机台计划 10 独立审查 C · 新显卡、电源与 SATA 存储

2026-12-03。分支 `feat/plan11-content-review`，核查基准 `dbc62e4`，改动区间 `b8001f2..dbc62e4`。行号指向基准提交。优先修正 PULSE 的插头扣位、SATA 防呆键和移动未固定硬件的动作。这些问题会把用户的手引向错误位置，或让尚未固定的零件随机箱翻转。

对照对象为 NVIDIA RTX 5090 FE、RTX 5070 FE，SAPPHIRE PULSE RX 9060 XT OC 16 GB（11350-03-20G）、PULSE RX 9070 XT 16 GB（11348-03-20G），CORSAIR RM850x / RM1000x **2024 非 SHIFT 款**，Samsung 870 EVO 1 TB、Seagate ST1000LM048 1 TB、ST2000DM008 2 TB。机箱为 Fractal North TG、North XL TG，主板为 ASUS TUF GAMING B650-PLUS WIFI、TUF GAMING Z790-PLUS WIFI（DDR5）。混装用 Lexar NM790 的 M.2_1 位置作独立设备对照。

**方法与边界。** 逐项核对配置选择、步骤生成顺序、插拔限制、返修和 BIOS 判定，追踪 Blender 局部轴、父变换、螺钉与盘体的接合。原件下载到独立临时目录，以隔离 Python 渲染 PDF 相关页，放大插座、挡板、钢板下沿、托架及安装孔。另用项目自己的 `buildContent → stateForStep / demoState → applyAction / evaluatePost` 复现动作。供复核的四组为 B650／9070／RM850x／NM790+DM008，B650／5070／RM850x／LM048，Z790／5090／RM1000x／North XL／NM790+870，以及 Z790／9060／RM1000x／870。没有操作真机、量取实物、通电制造故障或运行整套浏览器与模型回归测试。作者笔记仅用于定位。原版机未改动的内容不重新计数。

## 核查项与计数口径

| 子类 | 项数 | 单位 |
| --- | ---: | --- |
| 四张显卡的规格和机械接口 | 24 | 每卡各核六组属性：卡长与前扇余量、散热厚度与拆片数、显示接口、供电接口、风扇与气流、整机功率建议 |
| 显卡供电、装拆与返修 | 10 | FE 两端到位（2）、两端出线（2）、感测含义（1）、未到位预设（1）、PULSE 双线互换（1）、缺任一线（1）、支架（1）、拆卡解锁（1） |
| 两台 RMx | 8 | 每台各核 CPU/PCIe 共用口、SATA/PATA 口、原配原生线与规格、ATX 版本四项 |
| 硬盘与接头 | 9 | 每盘各核尺寸与容量、盘体安装孔、数据与供电接口三项 |
| 机箱与托架 | 8 | 钢板拆、装，背板托架拆、装，底仓托架锁止、防振固定，机箱立起、放平 |
| 主板端口与 BIOS | 8 | 每板各核编号及出口、M.2 共享两项，另核仅接电、仅接数据、两盘独立枚举、未装系统 |
| **合计** | **67** | 按可独立对照的对象或操作统计。同一错误在多个衍生配置重现只开一行 |

## 实际打开的出处

以下页码除注明 PDF 页外，使用原件印刷页或图号。表内引文均链接到厂商、标准组织或实物照片的原作者。

| 原件及定位 | 核到的内容 |
| --- | --- |
| [NVIDIA 5090 FE 规格][s5090]、[5090 R2 指南，PDF 2–3、5、7–9][nv5090p2]；[5070 FE 规格][s5070]、[5070 R2 指南，同页][nv5070p2] | 卡体与安装空间两套尺寸、推荐额外风扇空间、拆两片、显示口、供电额定、沿座向插实。5090 商品页的 36 mm 用于线缆净空。5070 商品页底部复用了提到 5090 的文案，其供电与装机空间以 5070 R2 为据。 |
| [SAPPHIRE 9060 XT 规格][s9060]、[9060 尺寸图][dim9060]、[9070 XT 规格][s9070]、[9070 尺寸图][dim9070]、[9070 挡板原图 C02][rear9070]、[随卡支架安装图][bracket] | 两卡 SKU、两种高度基准、板卡功率、建议电源、单双 8 针、输出孔序、三点固定及软垫托点。 |
| [NikKTech 9060 顶边近照][latch9060]、[LanOC 9070 双座近照][latch9070]、[LanOC 5070 FE 实拍，Card Layout and Photos，图 14、16、27–31][f5070] | 两张 PULSE 的弹扣均朝 PCB／背板缺口。5070 挡板侧与卡尾的散热结构不同，实卡两把风扇各七叶。 |
| [Intel ATX12VO 设计指南 Rev.2.11，PCIe 辅助供电章节，§3.3.1、表 3-6][intelp27]、[p.63，12V-2x6 机械修改][intelp63]、[CORSAIR 弯线说明，Can I Bend… 一节][bend] | SENSE0/SENSE1 向卡报告可用功率。座端小针后接触。原配线从插壳出口留约 30 mm 再柔和弯折，电源端和显卡端均应避免侧拉。 |
| [CORSAIR RMx 2024 随箱线表，两款独立清单][cables]、[RM850x 模组面][rm850]、[RM1000x 模组面][rm1000]、[RM1000x 产品页][cp]、[同代 ATX 3.1 说明][press]、[Cybenetics 实测 CP-9020270，第 3 页线材表][cyberp3] | 专用口、CPU/PCIe 与 SATA/PATA 座数、扣窗位置、原生线和传统 PCIe 线根数。两台都是 ATX 3.1。RM1000x 商品 FAQ 与 RM850x 送测原线表分别核实 600 W。 |
| [Fractal North，印刷 pp.11、15–18、26、35][northp12]、[North XL，印刷 pp.13、19、21–22、30，TG & Mesh 栏][xlp14] | 钢板先后移再外倾，背板托架的耳与手拧头、盘底 M3、底仓胶垫和专用螺钉、A 位及显卡长度边界。 |
| [Samsung 870 EVO Rev.1.1，p.3][evop3]、[Seagate 100807728 Rev.H，§2.4、§3.3–3.4、图 3、6、§6.2][lm048p11]、[DS1900，PDF 3 的 ST2000DM008 列][dm008p3]、[100817550 Rev.N，p.17 图 2][dmmanualp18] | 三盘外形、容量，2.5 英寸底面孔距，3.5 英寸侧面 6-32 UNC 和攻丝位置，SATA 线的两部分。 |
| [SATA-IO Serial ATA Rev.3.5，图 27–28][satap99]、[图 32][satap104]、[图 34、§6.2.4 及可释放锁扣][satap107] | 盘端两个接口的横向基准、互为反向的 L 短边、7 与 15 接点、带扣数据线的拆法。 |
| [ASUS B650 E21902 V3，p.vii、1-2][b650p7]、[Z790 E21279，p.1-2][z790p14]、[p.1-11 至 1-12][z790p23]、[Z790 元件面照片][boardpic] | M.2 模式与共享脚注、四路 SATA6G、端口出线方向与顶部长槽丝印。 |
| [ASUS 显卡安装 FAQ，I–II、Q1][asusgpu]、[ASUS Q-Release FAQ，Remove Graphics Card][q]、[ASUS 磁盘识别 FAQ，SATA 与 M.2 排查][detect]、[ASUS BIOS 启动项与已装系统][boot]、[AMD Adrenalin，Fan Tuning][fan] | 先固定挡板再移动、解除锁扣后取卡，BIOS 盘信息与系统启动条件有别，支持零转速的显卡可轻载停扇。 |

## 容易看反的方位

- 看显卡挡板时，以**螺丝折耳 → 插入机尾的定位舌**为读数方向。两张 FE 均为 DP、DP、DP、HDMI。9060 是 DP、HDMI、HDMI。9070 是 DP、DP、HDMI、HDMI，最靠定位舌的是 HDMI。PULSE 顶边 8 针弹扣朝 PCB／背板开口。两只并排时，近挡板和近卡尾可用作不会随视角变化的定位词。[NVIDIA R2 接口图][nv5090p5]、[SAPPHIRE 9060 图册][s9060]、[9070 C02][rear9070]、[双座近照][latch9070]
- RMx 模组面文字正读时，18+10 在左上，原生 16 针在其右，CPU/PCIe 竖座扣窗向右，左下 SATA/PATA 横座扣窗向下。对着原生座、卡扣在上时，四个小触点位于两排动力孔下方。沿斜口轴线压壳，两侧贴合再检查卡扣，切勿经由导线用力。[RM1000x 正视图][rm1000]、[NVIDIA R2，PDF 5、8][nv5090p8]
- 硬盘盖／标签朝上，正对盘尾的插线端看，**宽 15 针在左，窄 7 针在右**，两片舌的 L 短边均朝向中间的分隔缝。观察者改看线端对插面时会得到镜像。判断两种键形应看短边相对分隔缝的位置。[SATA-IO 图 27、32、34][satap104]、[希捷盘体图 2][dmmanualp18]
- 打开机箱背线侧，以机尾扩展槽定位。背板双盘架的手拧头靠机尾，定位耳在另一侧。底仓 A 位置靠前风扇。HDD 侧螺钉横向穿胶垫，托架锁紧头则位于近侧底脚，上方落下，轴线垂直箱底。这是两组不同的螺钉。[North 图 pp.16–18][northp17]、[North XL 图 pp.19、22][xlp23]
- 看主板元件面，后置 I/O 在左。B650 四个 SATA 座均从右缘出线。Z790 的 SATA6G_1、_2 在右缘侧插，_3、_4 在底边从板面上方插。按端口、机箱经过点及其坐标核对，**Z790 实际编号与走线相符**。源码注释先讲底边、再讲侧插，分支排列次序相反，但注释没有为两组指定错误编号。[ASUS 两板布局][b650p12]、[Z790 实物图][boardpic]

## 需要修改的内容

**30 处**。错误 13、缺漏 9、过度断言 1、措辞 2、出处不符 5。高 13、中 10、低 7。高指照做可能损坏真机或不能按图完成装配，中指步骤、识别或诊断会误导，低指表述或证据定位需要修正。现文栏逐字摘录相关文字或代码片段。

| 编号 | 类别 | 严重度 | 文件:行号 | 现文逐字摘录 | 问题 | 建议替换文案或改法 | 出处及定位 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GC01 | 错误 | 高 | `blender/lib/graphics_card.py:87` | `box('Plug catch', (6.2, 1.3, 1.5), (x, y-5.25, lip-3), .2, black, card)` | 9060、9070 共用此座。负 Y 指向风扇／鳍片，实物的卡钩在相反的 PCB／背板缺口侧。用户照着模型拿 6+2 头，会把键位和卡扣一起拿反。 | 对这两款卡，将整组座孔、卡钩、插头落座坐标绕插拔轴一起转 180°。验收以背板缺口侧能压到弹扣、四方孔与削角孔逐格配合为准。 | [9060 实拍 11][latch9060]、[9070 实拍 21][latch9070] |
| GC02 | 错误 | 高 | `blender/parts/gpu_pulse9070xt.py:35` | `[('dp',20),('dp',43),('hdmi',66),('hdmi2',89)]` | 高度从定位舌向折耳增大。模型把两个 HDMI 放到靠折耳处，实物这两孔靠定位舌，界面会把 HDMI 拖入实卡的 DP 孔。 | 由低到高布置 HDMI、HDMI、DP、DP。同步移动两个 HDMI 吸附点和镜头；从机尾逐孔比对 C02 图。 | [SAPPHIRE 9070 厂图 C02][rear9070] |
| GC03 | 错误 | 中 | `blender/lib/founders_50.py:29` | `The small centre board and separate edge connector leave both fin packs open behind the fans.` | 5070 分支沿用 5090 的双贯穿鳍片。5070 实物仅卡尾贯穿，靠挡板的一组还经挡板排风。模型无法用来辨认该卡出风口。 | 给 5070 单独生成挡板侧鳍片方向、背面封挡和出风窗，保留卡尾的贯穿口。调整时按近照核实两把扇各七叶（当前第 75 行统一九叶）。 | [5070 FE 实拍图 14、16、27–31][f5070] |
| GC04 | 缺漏 | 高 | `blender/parts/pcie5_native_psu.py:5` | `build('pciePsu', 'CABLE_pciePsu.out', 21)` | 壳从落座面延到 12 mm，电源端离壳仅 9 mm 即进入可弯曲段。继承的 departureMm 只设曲线切向，不能保证后面仍是直线。显卡端同算法先留 24 mm，末段另有 9 mm 直线。 | 两端均从线材离开插壳的位置量起，按 CORSAIR 留约 30 mm 再缓弯。电源正反装均复核。单独表述 NVIDIA 显卡外侧另留约 36 mm 的空间，并在 5070 步骤也说明如何合板验收。 | [CORSAIR，Can I Bend…][bend]、[NVIDIA 5090，Check your case][s5090]、[5070 R2，PDF 8][nv5070p8] |
| GC05 | 缺漏 | 中 | `src/content/geforce/rtx5090.ts:93` | `将弹扣及四个小信号孔对准顶边的斜口，顺着插座方向压到底。` | 已教会对孔和目视贴合，未说明四个小位中 SENSE0/SENSE1 的作用，也容易把演练的停机联想成真机能发现每一种接触不良。 | 在端子特写补充“座内较短的小针在动力针充分插入后接触。SENSE0/SENSE1 用于告知显卡可用功率。即使能点亮，也请在断电后检查两端插壳齐平、扣牢和线束受力。”保留“演练暂停上电”。 | [Intel §3.3.1 表 3-6][intelp27]、[p.63 座端针长][intelp63] |
| GC06 | 错误 | 中 | `src/content/geforce/rtx5090.ts:125` | `const afterAlignment = steps.slice(steps.findIndex(s => s.id === step)+1, firstBoot).flatMap(s => s.solution)` | 电源端未到位预设在 withStorage 之前展开。5070+LM048 预设漏装唯一 SATA 盘；5090+NM790+870 预设只保留 NM790。修好 16 针后仍遗留无关故障。显卡端未到位预设可正确保留硬盘。 | 在最终步骤表上构造预设，或从已装好的组合仅放松选定端。分别验证两端可以暂停，修复后原选硬盘均识别。 | [NVIDIA R2，PDF 8][nv5090p8]、[ASUS 磁盘识别][detect]；组合顺序见 `builds.ts:110` |
| GC07 | 错误 | 中 | `src/content/am5/cables.ts:26` | `{ all: [{ placed: 'pcieGpu' }, { flag: twoSeated, is: false }] }` | 9070 的两线可互换。实测第一根完整 8 针先装入 B，B 已扣好、A 为空，cables.pcie6Only 仍要求拔出刚装好的整头。原条件把线一和座 A 的标记绑在一起。 | 在 9070 变体逐座判定“此座已有插头且该座的 +2 未到位”。整头先插 B 时，只提示给空的 A 插另一根。对调两根线验证。 | [9070 双座近照][latch9070]、[蓝宝石双 8 针规格][s9070] |
| GC08 | 出处不符 | 中 | `src/content/am5/cables.ts:19` | `本卡需一个 PCIe 8 针` | 9070 的两条主步骤已换来源，但在 B650 组合的 cables.pcie6Only 提示里仍可看到这条单座注释；它链接的商品页写两座。 | 给 9070 错误提示重配引用，写“本卡有两只 8 针，两只都须接满”。单座版本保留原注。 | [SAPPHIRE 9070，System Requirement][s9070] |
| GC09 | 出处不符 | 低 | `src/content/radeon/support.ts:248` | `将三片挡片逐一向上抽出，移到桌面的空位。` | 操作文字正确。B650／North 组合中，该步骤继承 gpu.ts:10 的“拆下相邻两片挡片”出处说明，正好与步骤相冲突。 | 让取三片这一步也引用 9070 的三槽原图。机箱手册只用于说明下舌、螺丝及固定方法，删去该步骤来源中的“两片”。 | [蓝宝石 9070 尺寸图][dim9070]、[North，p.15][northp16] |
| GC10 | 错误 | 中 | `src/content/am5/gpu.ts:126` | `拧下 PCIEX16_1 对应的两片挡片螺丝` | Z790＋9060 的标题、正文及 Z790＋FE 的标题保留 B650 丝印。Z790 顶部长槽在厂图和说明书上标为 PCIEX16(G5)。 | 根据主板生成标题和正文，或统一写“最靠近 CPU 的全长显卡槽”，旁注该板实际丝印。槽数仍由显卡挡板决定。 | [Z790，p.1-2][z790p14]、[B650，p.1-2][b650p12] |
| GC11 | 错误 | 高 | `src/content/am5/gpu.ts:144` | `卸下两个固定螺丝，压开槽尾卡扣，垂直主板提起显卡。` | Z790 的装卡页介绍 Q-Release，随后的固定页却沿用 B650 拆卡提示。5090、5070、9060 配 Z790 均会让用户绕到宽卡下方找槽尾扣。 | Z790 页写“断电，拆掉线缆和挡板螺丝。一手托住卡，按本板的 Q-Release 按钮，确认已解锁后垂直取卡。”B650 保留其实际槽扣操作。 | [ASUS Q-Release，拆卡步骤][q]、[Z790 元件面][boardpic] |
| GC12 | 缺漏 | 高 | `src/content/storage/mechanisms.ts:95` | `const turnSafe = all(` | 四组实测中，装卡后停在 s.gpuScrews（9070 停在 s.gpuSupport），挡板螺丝全部卸下，此时 storage.stand 仍成功。倾转后卡身的重量由插槽承受。 | 在立起和放平两个动作检查已入槽显卡的挡板是否按该卡片数锁好。未固定就提示“让机箱保持当前姿态，托住显卡，先装好机尾固定螺丝。”9070 使用自身的三点固定流程。 | [ASUS 显卡 FAQ，I.3][asusgpu]、[9070 支架固定图][bracket] |
| GC13 | 措辞 | 低 | `src/ui/PostPanel.tsx:55` | `显卡风扇随供电启停，转速与温控策略为简化示意。` | 后半句声明简化，前半句仍像是真机的供电判据。轻载停扇时，照此解释可能让用户反复插拔供电。 | 写“本演练让已接妥供电的显卡风扇慢转，方便观察。真机轻载时可停扇，不能单靠风扇判断供电是否正常。”保留参照文档对教学转速的说明。 | [AMD Adrenalin，Fan Tuning][fan]、[SAPPHIRE 9070，Intelligent Fan Control][s9070] |
| GC14 | 错误 | 高 | `blender/lib/sata_storage.py:63` | `(half, 1.46),` | 7 针与 15 针共用同一方向的 L 形舌，线头孔在第 219 行也共用同一方向。实物两短边相对。此处用错方向会诱导学员硬推电源头，盘端薄舌容易折断。 | 分别建立盘端两种截面，再用各自配合截面生成线头。正对盘尾时两短边应指向中缝。让反向、偏一格及宽窄互换的实体都不能穿过。 | [SATA-IO 图 32][satap104]、[图 34][satap107] |
| GC15 | 错误 | 中 | `blender/lib/sata_storage.py:144` | `receiver(root, (-w / 2 + 14, l / 2, 3.0), 7, dark, gold)` | 第 144–145 行把三个型号的接口组从同一侧按固定偏移放置。按文件的 +Z 盘盖、+Y 盘尾观察，组中心偏向观察者右边；厂图中偏左。宽在左、窄在右的相对顺序则正确。 | 保留两口顺序，按 2.5 英寸和 3.5 英寸各自的盘体基准重新定位整组，并更新盘旁两条线出口。2.5 英寸标准图中心偏 4.80 mm，DM008 图中偏 20.68 mm。 | [SATA-IO 图 27–28][satap99]、[DM008 图 2][dmmanualp18] |
| GC16 | 错误 | 高 | `blender/lib/sata_storage.py:220` | `slab('Mating shell', rounded(rect(0, 0, w, h), 0.46), -2.45, 2.45, dark, handle, holes=holes)` | RMx 的 SATA/PATA 六针座有六格和中间隔筋。模型线头是一块连续实心鼻部，上面凿六孔；落座时它的筋与座的筋占据同一体积，动画接受了无法真正对插的截面。 | 将伸入座内的六根绝缘芯柱、孔内端子与后方整壳分开建模，按原配插头核键形和扣侧。用完全落座时两端绝缘材料不相交作为验收。 | [RM850x 模组正脸][rm850]、[RM1000x 模组正脸][rm1000]、[CORSAIR Type 4 与原线表][cables] |
| GC17 | 错误 | 高 | `blender/lib/sata_storage.py:190` | `lock = (-80, 0, -1)` | 背板双 2.5 英寸托架在 case_north.py:81 又转了 180°。手拧头落在靠机头的一侧，两侧只有通长折边，图中用来挂回机箱的定位耳也没有对应形状。两款机箱实物均是机尾侧解锁。 | 调换手拧头与定位耳两边，校正抓取点。拆时托住架子，先松机尾侧螺钉，将这侧打开再退出另一侧耳。装回时先挂定位耳，再贴平有螺钉的一侧。 | [North，pp.16–17][northp17]、[North XL，pp.19、21][xlp20] |
| GC18 | 错误 | 高 | `blender/lib/sata_storage.py:195` | `(180, 0, 0) if not large else (-90, 0, 0)` | 底仓托架的锁紧螺钉安在竖直端耳，指向开着的侧板。原图前端脚是水平折边，手拧头从上面将托架固定到箱底。按模型方向找不到对应螺孔。 | 把前端锁耳做成水平脚，螺钉轴转为垂直箱底，更新特写、手势和卡钩脱开动作。侧向四颗螺钉仍用于固定盘体。 | [North，p.18 底部三幅、p.26][northp19]、[North XL，p.22][xlp23] |
| GC19 | 缺漏 | 高 | `blender/lib/sata_storage.py:146` | `if kind != 'dm008':` | DM008 分支没有生成任何接收螺钉的侧孔。步骤让用户把四个侧孔对齐胶垫，盘壳上却没有目标。 | 按 Seagate 图 2 在两侧各建 3 个 6-32 UNC 孔口。本架用每侧最外两孔，其中心相距 101.60 mm，孔中心距盘体底面 6.35 mm。 | [Seagate Rev.N，p.17 图 2][dmmanualp18]、[North，p.18][northp19] |
| GC20 | 错误 | 高 | `blender/lib/sata_storage.py:173` | `(0, s * 90, 0), 3.6, 3.3, alloy)` | HDD 固定件复用第 46 行直径 2.9 mm 的直杆，没有压在胶垫上的肩。螺杆从横坐标绝对值 54.5 mm 伸 3.3 mm 就结束，端点仍在半宽 50.8 mm 的盘壳外约 0.4 mm，锁紧后实际零啮合。 | 单做随箱 HDD 带肩螺钉：肩穿胶垫，6-32 螺纹段进入盘侧孔，头部贴住但不压瘪胶垫。通过剖面核实确有啮合，按硬盘手册正文控制拧入深度。 | [North，p.18 螺钉图][northp19]、[Seagate Rev.N，§3.4][dmmanualp18] |
| GC21 | 缺漏 | 中 | `blender/lib/sata_storage.py:161` | `holes = [circle(-sign * 6.35, y, 4.4) for s, y in SIDE if s == sign]` | 托架侧壁画成四个等径圆孔。两本手册的侧面爆炸图可见带宽入口和窄定位部的开口。当前模型只能让胶垫凭空穿过单一小孔。 | 依图重画侧壁孔形。特写演示把胶垫安入开口，令环槽卡住钢片、两唇分居两面，四只坐稳再放盘。 | [North，p.18 左侧及右侧空托架图][northp19]、[North XL，p.22][xlp23] |
| GC22 | 缺漏 | 中 | `src/content/storage/steps.ts:108` | `托住钢板，先向机尾退出卡舌，再将整片平放到工作台。` | 漏了手册图③的外倾和下沿定位。模型目前只有平板和机尾两枚防脱头，复装时也看不到要先承托的下缘。 | 拆时双手扶板、后移解锁、上沿向外倾，再提离下缘。复装时先让下沿定位，合拢上沿，前推到位才手拧两颗螺丝。给钢板补下沿定位部并用近景表现方向。 | [North，p.11 图①–③][northp12]、[North XL，p.13][xlp14] |
| GC23 | 缺漏 | 高 | `src/content/storage/mechanisms.ts:121` | `reverseRequires: all(steelOn, thumbsAt(1)),` | 在 s.sataLockOn，装有盘的托架已回仓但未锁。四组均能合上钢板、拧紧两枚手拧头、放平机箱；盘架可能脱钩、撞击箱内零件。 | 当装盘托架已经回仓时，在关板或转箱前检查 carrier.lock。若未锁，指向“扶稳托架，锁好托架螺丝”。托架安全留在台面时另行处理。 | [North，pp.16–18][northp17]、[North XL，pp.19–22][xlp20] |
| GC24 | 缺漏 | 高 | `src/content/storage/service.ts:18` | `先拔下主板端的 SATA 数据线。` | 模型选用带金属弹片的数据线（sata_storage.py:222），返修只教“拔”。直接拉会把主板或硬盘的薄舌一并带坏。 | 写“断电后握住接头外壳，带扣的数据头先按住金属弹片，沿插拔轴平直退出。电源端 6 针另按自己的塑料扣，盘端 15 针按所用插头结构退出。”在主板端和盘端返回动作复用。 | [SATA-IO §6.2.4，p.108 可释放锁扣][satap108]、[Seagate 图 3][lm048p23] |
| GC25 | 过度断言 | 低 | `src/content/storage/hardware.ts:231` | `先把电源装入底仓。` | 演练只允许在电源入仓、立箱且钢板打开后插 SATA 模组头。这是实现和教学顺序。原配可拆线可在断电时预接，是否预接取决于仓口空间。 | 提示改为“本演练先把电源装入底仓，再从背线侧接 SATA 模组线。真机也可先在桌面接好这根原配线。” | [CORSAIR 2024 全模组线表][cables]、[North，p.11 电源框][northp12] |
| GC26 | 措辞 | 低 | `src/content/storage/diagnostics.ts:79` | `机箱内未装入这块盘。空盘也可完成自检并进入 BIOS。` | 把“盘不在箱内”与“装了没有系统的盘”连在一句里，初学者无法据此判断 BIOS 是否应该列出盘名。 | 改为“这块盘未安装，因此存储列表不会显示它。机器仍可完成自检并进入 BIOS。已接妥的新空盘会列出型号，安装可引导系统后才可从它启动。” | [ASUS 磁盘识别][detect]、[ASUS BIOS 启动条件][boot] |
| GC27 | 出处不符 | 低 | `src/content/storage/drives.ts:39` | `Seagate BarraCuda 2.5 产品手册 · §2.3 外形与 §6.2 SATA 接口` | Rev.H §2.3 是 Recording and interface technology，外形参数在 §2.4；几何脚本首行也指向 §2.3。 | 两处改引 §2.4（印刷 p.10），安装孔附 §3.4 图 6–7，接点附 §6.2 表 12。 | [Seagate Rev.H，p.10][lm048p11]、[p.24][lm048p25]、[p.30][lm048p31] |
| GC28 | 出处不符 | 低 | `blender/lib/sata_storage.py:1` | `Seagate 100807728 §2.3 and 100817550 §2.4` | 其中独立的 3.5 英寸手册定位也错了。Rev.N §2.4 是记录和接口技术，ST2000DM008 外形在 §2.5；只给型号系列和错误章节，不便核对脚本的三维尺寸。 | 3.5 英寸改引 100817550 Rev.N §2.5、§3.4 图 2，以及 DS1900 对应型号的独立列。GC27 处理另一份 2.5 英寸手册。 | [Rev.N，印刷 p.9 §2.5][dmmanualp10]、[DS1900，PDF 3][dm008p3] |
| GC29 | 出处不符 | 低 | `src/content/geforce/rtx5090.ts:18` | `CORSAIR RMx (2024) 随附的 650 mm 原生 PCIe 12V-2x6 线` | 随附清单直接确认每台一根和 650 mm。该网页的 600 W 商品条目在选购线材区，不能单靠它证明箱内那条的额定功率，尤其 5070 可配 RM850x。 | 保留清单佐证根数、长度，按所选 PSU 补型号资料。RM1000x FAQ 明示随附 600 W；CP-9020270 原线额定见独立送测记录。 | [CORSAIR 随箱表][cables]、[RM1000x 商品 FAQ][cp]、[RM850x 测试报告 p.3][cyberp3] |
| GC30 | 缺漏 | 中 | `blender/lib/native_12v.py:47` | `slab('Four-contact sideband nose', rect(0,-3.65,8.75,1.11), -6.2, 6.2, polymer, handle,` | 头部做了四个塑料小孔，12 个大孔各有金属端子。小孔里一个母端子也没有，出线只画了 12 根动力线。端子特写呈现为一根无法传递 SENSE0/SENSE1 的线。 | 在两端相应小孔补 SENSE0/SENSE1 金属母端及两根细线，保持原有四位外形。其他两位是否接线按线材证据处理。 | [Intel §3.3.1 表 3-6][intelp27]、[RM850x 原线列作 12+2，p.3][cyberp3] |

## 已核对无误

| 对象 | 核实结果 |
| --- | --- |
| RTX 5090 FE | 卡长 304 mm、宽 137 mm、双槽挡板，拆两片。R2 另列 304 × 137 × 61 mm 安装空间，并建议在风扇前多留一槽。三个 DP、一个 HDMI。TGP 575 W，R2 整机 1000 W、单根原生线至少 600 W。目录对 RM1000x 的功率提示成立。[规格][s5090]、[R2，PDF 2–3][nv5090p2] |
| RTX 5070 FE | 卡体 242 × 112 mm、双槽，R2 的装机包络为 244 × 112 × 41 mm，拆两片。三个 DP、一个 HDMI。TGP 250 W，整机 650 W、原生线至少 360 W，所选 RMx 600 W 线可用。[规格][s5070]、[R2，PDF 2–3][nv5070p2] |
| PULSE 9060 XT OC | 卡长 240 mm，护罩高 111.25 mm，计金手指 124 mm，厚 46.08 mm／2.3 槽，挡板拆两片。单 8 针、双风扇、两 HDMI 和一 DP。板卡典型 170 W，最小整机 450 W。[规格][s9060]、[尺寸图][dim9060] |
| PULSE 9070 XT | 卡长 320 mm，护罩高 120.25 mm，计金手指 133 mm，厚 61.6 mm／三槽，拆三片。双 8 针、三风扇、两 DP 和两 HDMI。板卡典型 304 W、最小整机 750 W。演练用两根独立线，逐根漏接可分别出现两条独显无信号诊断。可调软垫轻触固定框、避开叶片，三枚机尾螺丝压住短臂。漏支架独立给机械提醒，未被当作必然无法 POST。[规格][s9070]、[尺寸图][dim9070]、[支架图][bracket] |
| 前风扇与卡尾 | 按手册在前置风扇方案的显卡限长，North 为 355 mm、XL 为 413 mm。按 5090、5070、9060、9070 卡体长度扣除，名义纵向余量分别为 North **51／113／115／35 mm**，XL **109／171／173／93 mm**。若按 5070 R2 的 244 mm 安装长度，则两箱为 111、169 mm。上述为长度差，换前置冷排须重新量。5090 限选 XL 的提示已明确为本演练的玻璃与出线路径。[North 规格与限制，印刷 p.3、35][northp4]、[XL 规格，印刷 p.3][xlp4] |
| 两端 16 针诊断 | 电源端用专用 12V-2x6，显卡端沿顶边斜座的轴线压到底。任一端留缝，故障名与对应端一致，本演练暂停上电；完全拔掉与轻放座口是不同状态。返修先关机、拨 O、拔下市电。[NVIDIA R2，PDF 5、8][nv5090p8]、[CORSAIR 受力提示][bend] |
| 两款 2024 RMx | RM850x 有 **5 个 CPU/PCIe、3 个 SATA/PATA** 座，RM1000x 有 **6 个、5 个**。两者分别随附 3、4 根独立的 PCIe 6+2 线以及 2、3 条每条四头的 SATA 线，另各有一条 650 mm 原生 16 针线。传统共享口在电源端可接原配 EPS 或 PCIe 的模组头，设备端 4+4 与 6+2 各有用途。目录展示“显卡厂商建议电源”和“所选额定功率”，比较的是整机建议与 PSU 额定。[CORSAIR 随箱表][cables]、[850 正视图][rm850]、[1000 正视图][rm1000] |
| 三块盘与固定件 | 870 EVO 1 TB 的外形为 100 × 69.85 × 6.8 mm。ST1000LM048 为 100.35 × 69.85 × 7 mm。两者在背板每盘用四颗短 M3 从板背拧入盘底。ST2000DM008 为 3.5 英寸、2 TB，规格表最大 146.99 × 101.85 × 20.20 mm，模型包络在此范围内。底仓侧面用四个胶垫及带肩固定螺钉的**文字**正确。[Samsung p.3][evop3]、[Seagate 2.5 英寸 §2.4][lm048p11]、[3.5 英寸规格表][dm008p3]、[Fractal p.18][northp19] |
| 四端 SATA 与混装 | 数据路径从主板任一可用 SATA6G 经 7 针数据线到盘，供电从本机原配 Type 4 线的 6 针模组端到盘的 15 针。分别遗漏主板数据头、盘端数据头、电源模组头或盘端电源头，预设均只使 SATA 盘未识别。验证的两盘组合中 NM790 仍识别。只选 SATA 也能进入 BIOS；已识别的盘仍可能没有可引导系统。[SATA-IO 图 34][satap107]、[ASUS 磁盘识别][detect]、[ASUS 启动 FAQ][boot] |
| M.2 与 SATA 共享 | B650 说明书明确占用 **M.2_3** 会停用 **PCIEX16_2**；未列禁用 SATA6G。Z790 的 M.2_4 支持 PCIe 4.0 ×4 或 SATA 模式，本型号手册未列占用后禁用某个 SATA6G 的条款。两板演练都把 NM790 装在 M.2_1。当前组合没有理由屏蔽四个 SATA6G 中的任一个。[B650 p.vii][b650p7]、[Z790 p.vi][z790p6]、[Z790 pp.1-11–1-12][z790p23] |

## 未能确认

- 查了四张卡的产品页、两本 FE R2 及 AMD 风扇调校资料，没有对应每种冷启动、固件和温度条件的转速、持续秒数或固定灯态。保留“本演练慢转／暂停／本次无信号”，不能据此判断某一只真机插头是否接牢。[NVIDIA R2][nv5090p5]、[SAPPHIRE 产品页][s9070]、[AMD Fan Tuning][fan]
- 查了 North／North XL 手册和蓝宝石支架图，可以确认支架托点、固定件种类和数量。没有查到这些配件的逐件工程尺寸、软垫预压力、机尾手拧头力矩，或必须拧几圈的规格。模型几何量与行程仍属估算。[North p.18][northp19]、[North XL p.22][xlp23]、[蓝宝石支架图][bracket]
- 核了 NVIDIA 标称包络、Fractal 最大长度和 CORSAIR 走线建议，未在实箱量过两端弯线、实际线束与玻璃或前扇的毫米间隙。尤其 5070 家族网页底部的通用兼容段提及 5090，无法用来给 5070 订出独立的硬性 36 mm 直段要求。[5070 R2][nv5070p2]、[5070 家族页][s5070]、[CORSAIR 弯线说明][bend]
- CORSAIR 模组面图和配线表可数清各座，照片分辨率不足以量出所有端子孔的倒角尺寸。Cybenetics 的 RM850x 样品确认 12+2 接线，未拆检两款零售线的全部旁带端子。GC16 的结论来自现有两个模型在插合区的实心筋直接冲突。[RM1000x 原图][rm1000]、[RM850x 送测记录][cyberp3]

[s5090]: https://www.nvidia.com/en-us/geforce/graphics-cards/50-series/rtx-5090/
[nv5090p2]: https://www.nvidia.com/content/geforce-gtx/geforce-rtx-5090-user-guide-r2.pdf#page=2
[s5070]: https://www.nvidia.com/en-us/geforce/graphics-cards/50-series/rtx-5070-family/
[nv5070p2]: https://www.nvidia.com/content/geforce-gtx/geforce-rtx-5070-user-guide-r2.pdf#page=2
[s9060]: https://www.sapphiretech.com/en/consumer/pulse-radeon-rx-9060-xt-16g-gddr6
[dim9060]: https://media.cdn.sapphiretech.com.cn/-/media/sites/sapphire/components/picture-gallery/dimensions/9000-series/9060xt_16gb_pulse_dimension_1920x1060.ashx
[s9070]: https://www.sapphiretech.com/en/consumer/pulse-radeon-rx-9070-xt-16g-gddr6
[dim9070]: https://media.cdn.sapphiretech.com.cn/-/media/sites/sapphire/components/picture-gallery/dimensions/9000-series/9070xt_pulse_dimension_1920x1060.ashx
[rear9070]: https://media.cdn.sapphiretech.com.cn/-/media/sites/sapphire/pim/product-images/11348_03_rx9070xt_pulse_16ggddr6/rx9070xt_pulse_photo_c02_800x500.ashx?v=b75c866a39844a9a930647562e73e793
[bracket]: https://media.cdn.sapphiretech.com.cn/-/media/sites/sapphire/components/productattractive/rx9000/pulse/product_attractive_config_pulse_lshape_bracket_822x638.ashx
[latch9060]: https://www.nikktech.com/main/images/pics/reviews/sapphire/pulse_rx_9060_xt_16gb/sapphire_pulse_radeon_rx_9060_xt_16gb_review_11.jpg
[latch9070]: https://lanoc.org/images/reviews/2025/sapphire_rx_9070_xt_pulse/image_21.jpg
[f5070]: https://lanoc.org/review/video-cards/nvidia-rtx-5070-founders-edition?showall=1
[intelp27]: https://cdrdv2-public.intel.com/613768/613768_2.11.pdf#page=27
[intelp63]: https://cdrdv2-public.intel.com/613768/613768_2.11.pdf#page=63
[bend]: https://www.corsair.com/us/en/explorer/diy-builder/power-supply-units/is-bending-a-12v-2x6-cable-bad/
[cables]: https://www.corsair.com/us/en/explorer/diy-builder/power-supply-units/rmx-atx-31-psus-cable-compatibility/
[rm850]: https://d1q3zw97enxzq2.cloudfront.net/images/RM850x_RENDERS_10.width-540.format-webp.webp
[rm1000]: https://d1q3zw97enxzq2.cloudfront.net/images/RM1000x_RENDERS_10_NTz92Kn.width-540.format-webp.webp
[cp]: https://www.corsair.com/us/en/p/psu/cp-9020271-na/rmx-series-rm1000x-fully-modular-power-supply-cp-9020271-na
[press]: https://www.corsair.com/us/en/explorer/diy-builder/power-supply-units/corsair-rmx-psus-are-now-atx-31-compatible/
[cyberp3]: https://www.cybenetics.com/evaluations/psus/2399/en/pdf/#page=3
[northp12]: https://assets.fractal-design.com/files/uxzbxy2o/production/6f9ccb3a36843c7b3e696a62dfa5e7370db78da7.pdf#page=12
[xlp14]: https://assets.fractal-design.com/files/uxzbxy2o/production/b9da6c6ccec21bb0859a91f1f2f5c424048391d1.pdf#page=14
[evop3]: https://download.semiconductor.samsung.com/resources/data-sheet/Samsung_SSD_870_EVO_Data_Sheet_Rev1.1_230509.pdf#page=3
[lm048p11]: https://www.seagate.com/content/dam/seagate/migrated-assets/www-content/product-content/seagate-laptop-fam/barracuda_25/en-us/docs/100807728h.pdf#page=11
[dm008p3]: https://www.seagate.com/www-content/datasheets/pdfs/3-5-barracudaDS1900-14-2007US-en_US.pdf#page=3
[dmmanualp18]: https://www.seagate.com/content/dam/seagate/migrated-assets/www-content/product-content/barracuda-fam/barracuda-new/en-us/docs/100817550n.pdf#page=18
[satap99]: https://sata-io.org/system/files/specifications/SerialATA_Revision_3_5_Gold.pdf#page=99
[satap104]: https://sata-io.org/system/files/specifications/SerialATA_Revision_3_5_Gold.pdf#page=104
[satap107]: https://sata-io.org/system/files/specifications/SerialATA_Revision_3_5_Gold.pdf#page=107
[b650p7]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=7
[z790p14]: https://dlcdnets.asus.com/pub/ASUS/mb/LGA1700/TUF_GAMING_Z790-PLUS_WIFI/E21279_TUF_GAMING_Z790-PLUS_WIFI_UM_WEB.pdf#page=14
[z790p23]: https://dlcdnets.asus.com/pub/ASUS/mb/LGA1700/TUF_GAMING_Z790-PLUS_WIFI/E21279_TUF_GAMING_Z790-PLUS_WIFI_UM_WEB.pdf#page=23
[boardpic]: https://dlcdnwebimgs.asus.com/files/media/848c744e-84df-40b3-8f01-f9c66ed99227/V1/img/spec-performance.png
[asusgpu]: https://www.asus.com/us/support/faq/1047391/
[q]: https://www.asus.com/support/faq/1047530/
[detect]: https://www.asus.com/global/support/faq/1044083/
[boot]: https://www.asus.com/support/faq/1042868/
[fan]: https://www.amd.com/en/resources/support-articles/faqs/DH3-020.html
[nv5090p5]: https://www.nvidia.com/content/geforce-gtx/geforce-rtx-5090-user-guide-r2.pdf#page=5
[nv5090p8]: https://www.nvidia.com/content/geforce-gtx/geforce-rtx-5090-user-guide-r2.pdf#page=8
[northp17]: https://assets.fractal-design.com/files/uxzbxy2o/production/6f9ccb3a36843c7b3e696a62dfa5e7370db78da7.pdf#page=17
[xlp23]: https://assets.fractal-design.com/files/uxzbxy2o/production/b9da6c6ccec21bb0859a91f1f2f5c424048391d1.pdf#page=23
[b650p12]: https://dlcdnets.asus.com/pub/ASUS/mb/Socket%20AM5/TUF%20GAMING%20B650-PLUS%20WIFI/E21902_TUF_GAMING_B650-PLUS_WIFI_UM_V3_WEB.pdf#page=12
[nv5070p8]: https://www.nvidia.com/content/geforce-gtx/geforce-rtx-5070-user-guide-r2.pdf#page=8
[northp16]: https://assets.fractal-design.com/files/uxzbxy2o/production/6f9ccb3a36843c7b3e696a62dfa5e7370db78da7.pdf#page=16
[xlp20]: https://assets.fractal-design.com/files/uxzbxy2o/production/b9da6c6ccec21bb0859a91f1f2f5c424048391d1.pdf#page=20
[northp19]: https://assets.fractal-design.com/files/uxzbxy2o/production/6f9ccb3a36843c7b3e696a62dfa5e7370db78da7.pdf#page=19
[satap108]: https://sata-io.org/system/files/specifications/SerialATA_Revision_3_5_Gold.pdf#page=108
[lm048p23]: https://www.seagate.com/content/dam/seagate/migrated-assets/www-content/product-content/seagate-laptop-fam/barracuda_25/en-us/docs/100807728h.pdf#page=23
[lm048p25]: https://www.seagate.com/content/dam/seagate/migrated-assets/www-content/product-content/seagate-laptop-fam/barracuda_25/en-us/docs/100807728h.pdf#page=25
[lm048p31]: https://www.seagate.com/content/dam/seagate/migrated-assets/www-content/product-content/seagate-laptop-fam/barracuda_25/en-us/docs/100807728h.pdf#page=31
[dmmanualp10]: https://www.seagate.com/content/dam/seagate/migrated-assets/www-content/product-content/barracuda-fam/barracuda-new/en-us/docs/100817550n.pdf#page=10
[northp4]: https://assets.fractal-design.com/files/uxzbxy2o/production/6f9ccb3a36843c7b3e696a62dfa5e7370db78da7.pdf#page=4
[xlp4]: https://assets.fractal-design.com/files/uxzbxy2o/production/b9da6c6ccec21bb0859a91f1f2f5c424048391d1.pdf#page=4
[z790p6]: https://dlcdnets.asus.com/pub/ASUS/mb/LGA1700/TUF_GAMING_Z790-PLUS_WIFI/E21279_TUF_GAMING_Z790-PLUS_WIFI_UM_WEB.pdf#page=6
