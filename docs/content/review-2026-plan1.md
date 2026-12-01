# AM5 CPU 与内存内容交叉审查（第一版计划 1）

审查日期：2026-11-24。审查范围：`src/content/am5/*.ts`、`src/content/sources.ts`、`docs/content/reference-products.md`，依据设计文档 §6“核实方式”。

## 已核对的出处

- 华硕手册 E21902 V3，下载了 PDF 并逐页查看：
  - 1-1：断电，拿零件边缘。
  - 1-2：布局图。从 CPU 向外依次为 DIMM_A1、A2、B1、B2，已放大核对。
  - 1-7：Q-LED。出错时对应灯一直亮，灯号只是最可能的原因。
  - 1-10：先拔电源。不要强行压入 CPU。图 1A/1B 压下并外移压杆，图 2A/2B 抬杆、翻载板。页首红叉图表示载板合着时不要用手抠保护盖。
  - 1-11：图 3 对齐放入，图 4A 合载板，图 4B 压杆，图 5 取下保护盖。
  - 1-12：通道表为 A=A1/A2、B=B1/B2，推荐配置单根插 A2，双根插 A2+B2。
  - 1-13：每槽单侧卡扣。图 1 开卡扣，图 2A 双手按两端，图 2B 卡扣回位。
- 华硕 FAQ 1047659：AM5 第 1 步写“请确认在释放杠杆时抓住杠杆”。第 5 步写“CPU保护盖会自动顶出”。问答 3 要求送修时装回保护盖。
- 华硕 FAQ 1042678：A 节标题为“提示没有CPU或CPU错误”，B 节标题为“提示没有内存或内存错误”。B 节第 1 项是“确认内存条是否…完全插入”。
- 华硕 FAQ 1047257：内存安装步骤是“卡扣自动锁紧”。BIOS 识别不到内存时，应重新插牢。
- AMD 折页 906-000736-C 第 1 页：
  - 图 3：Pin 01 小箭头对齐。
  - 图 4：合载板。
  - 警告第 3 项：散热器装好前不要通电。
  - 页首写有“VERIFY THAT YOUR MOTHERBOARD SUPPORTS YOUR PROCESSOR”，并提示可能需要更新 BIOS。
- AMD CPU-100：方向正确时 CPU 应“drop into the socket without applying any force”。Thermal Overstress 一节写有“Damage can occur very quickly if the processor is powered up without a heatsink present”。
- 硬件茶谈 BV1BG4y137mG：页面确认存在，属于 14 集合集，其中 P2 讲 AMD CPU，P4 讲内存。视频画面内容无法用文本逐句核验，所以本审查只把它当作辅助出处。

结论：没有发现与官方资料相反的**错误**。主要问题有两类。第一，“卡扣合上 = 内存到位”说得过满。第二，CPU 与内存阶段漏掉了几条新手高发的坑。

## 问题表

| 条目 id | 问题 | 依据（source/URL 或推理） | 严重度 | 建议修改 |
| --- | --- | --- | --- | --- |
| `s.ram`、`s.ramB2`、`mistakes: ram.unseated`、`actions: mb.dimm.*.seat` | 文中把“活动卡扣合拢”当作内存已到位的标志，例如“直到活动卡扣合拢”“让卡扣随内存到位而合上”。本板每槽只有一端有卡扣，常见情况是：活动端已咔哒锁住，固定端的金手指还没完全插下去。新手看到卡扣锁上就会以为装好了。 | 手册 1-13 图 2A 要求双手同时压两端，并没有说卡扣合上就代表两端到位。华硕 FAQ 1047257 Q1 写“确保内存牢固的插入到插槽内”。单侧卡扣槽的固定端未到位，是常见装机经验，也符合机械结构。 | 夸大 | 在 `s.ram` 末尾补一句：“卡扣锁上后再看固定端：两端金手指都应完全没入插槽，内存上沿左右一样高。”`ram.unseated` 的 hint 改为“…均匀按下两端，直到卡扣锁住、两端都插到底”。模拟只检测卡扣状态，可以不改逻辑，只改文字。 |
| `s.openSocket` | 缺少“压杆有弹力，松开挂钩后要握住压杆，慢慢抬起”。新手松手后，压杆会弹起来打到手或附近元件。 | 华硕 FAQ 1047659 第 1 步写“抬起杠杆时要小心，请确认在释放杠杆时抓住杠杆”。这是官方出处，而且已经在 `asus.am5` 里。 | 缺失（应现在加） | 改为“握住压杆末端，轻轻下压并向外移出挂钩，**一直握着压杆**慢慢抬起。” |
| `s.openSocket` | 缺少“不要先用手把塑料保护盖抠下来”。手册专门画了红叉图，新手也常犯这个错误：先抠盖子，触点就暴露了，盖子还可能掰坏。 | 手册 1-10 页首图：载板合着时，手抠保护盖被画了红叉。 | 缺失（应现在加） | 在 `s.openSocket` 补一句：“保护盖不要用手抠下，它会在装好 CPU、扣紧压杆后自己顶出。”`storeCover` 的 blockedReason 也可以加这个出处，即 `asus.cpuOpen` 1-10 页首图。 |
| `s.placeCpu` | 缺少“不要碰插槽里的针脚和 CPU 底部的金属触点，装之前看一眼插槽有没有歪针、异物”。AM5 是 LGA 插槽，针在主板上。歪针是新手最贵的错误，损坏通常不在保修范围内。正文只写了“拿住 CPU 边缘”。 | 手册 1-1 写“Hold components by the edges”。手册 1-10 警告不要强行压入，否则可能压弯插槽针脚，并说明安装不当的损坏不在保修范围内。华硕 FAQ 1042678 A 节第 2、3 项要求检查插槽针脚是否脏污或损坏。 | 缺失（应现在加） | 在 `s.placeCpu` 开头加：“不要用手碰插槽里的针脚，也不要碰 CPU 底面的金属触点。放之前先看插槽，确认没有歪针、灰尘。” |
| `s.closePlate`、`s.lockLever` | 缺少两点。① 合载板时，载板前端的舌片要滑到插槽前方那颗螺丝的台阶下面，否则压杆按不下去，或者载板压不正。② 压杆需要明显用力，有阻力属于正常，新手常因此不敢按或怀疑装错。 | 手册 1-11 图 4A/4B 只画了动作，没有写这两点。这两点是普遍的装机经验，但本项目还没有收录出处，按规则只能写成提示语气。 | 缺失（应现在加，写成提示） | 在 `s.lockLever` 补一句：“合载板时，让载板前端滑到前方螺丝下面。按压杆会有一定阻力，这是正常的。按不下去时先检查 CPU 是否放平，不要硬压。”同时补一个社区出处，例如硬件茶谈 P2 的时间点。如果找不到第二个出处，就在说明卡里写成提示。 |
| 开机自检成功路径（`post` 中 outcome 为 ok 时），可以放在 `s.ramB2` | 缺少“DDR5 首次开机要做内存训练，DRAM 灯可能亮着停一段时间，有时长达数分钟，屏幕也是黑的，先别断电重插”。这是 AM5 新手最常见的误判：以为点不亮，就反复断电，结果训练反复从头开始。 | 华硕 ROG 论坛官方帖《Understanding memory training on AMD AM5 motherboards (Q-Code 15)》说明，首次开机会停在 Q-CODE 15，低端型号上表现为黄色 DRAM 灯。ASRock 官方装机指南（asrock.com/microsite/PCInstallationGuide/Memory.html）的搜索摘录写有“expect long POST time on AM5 platform at first boot”。本次两页都没能直接打开（403 或空页），需要复核原文。本板手册没有给出时长。 | 缺失（应现在加，hint） | 加一条 hint：“第一次开机或更换内存后，主板要做内存训练，DRAM 灯可能亮一会儿（可能几分钟）。请耐心等待。很久都不熄灭时再按排错步骤检查。”不要写具体秒数。时长随型号和配置变化很大。 |
| `s.ram` | 缺少拿内存的方法：拿边缘，不要碰金手指。 | 手册 1-1 写“Hold components by the edges to avoid touching the ICs”。 | 缺失（应现在加，一句即可） | 在 `s.ram` 开头加：“拿内存的两侧边缘，不要摸金手指。” |
| `post.unseatedRam` | 现在一律判定为不能自检。真机上两根内存里有一根没插好时，也可能照常开机，只是内存容量变少或只能单通道。certainty 已标为 hint，但新手看了可能以为“能开机 = 内存都插好了”。 | 华硕 FAQ 1047257 Q1 建议开机后进 BIOS EZ Mode，在 [DRAM Status] 里确认识别到的内存，识别不到就重新插牢。 | 措辞 | 在 explanation 末尾补一句：“有时真机也能开机，但识别到的容量变少。开机后可以进 BIOS 看 DRAM Status。” |
| `s.placeCpu` | “再核对两侧的定位缺口”说得模糊。AM5 CPU 的两个缺口在相对的两条边上，要对准插槽里的凸起。三角标记的位置也没说清楚。 | 华硕 FAQ 1047659 第 3 步：“CPU左上角三角标与CPU插槽左上角同向对齐，将CPU的凹口对准插槽的凸口”。AMD 折页图 3 写“Pin 01 indicators are located in the top left corners”。 | 措辞 | 改为“让 CPU 角上的小三角和插槽角上的小三角在同一个角，再看 CPU 边上的两个缺口是否对着插槽里的两个凸起。” |
| `s.storeCover` | “以后需要拆下 CPU 寄修主板时，**可以**装回盖子”说轻了。华硕原文要求装回，很多厂商在送修时也要求装回保护盖。 | 华硕 FAQ 1047659 问答 3：“请重新安装购买时附带的保护盖到CPU插座上”。 | 措辞 | 把“可以装回”改为“应装回”。如果要提售后影响，必须先补出处，并写成提示。 |
| `post.noRam` | explanation 只写“把一根内存装入 A2”，而这次演练有两根内存，读起来像是叫用户只装一根。 | 手册 1-12：单根插 A2，双根插 A2+B2。 | 措辞 | 改为“…把内存装入 A2（两根就装 A2 和 B2），确认按到底、卡扣合上。” |
| `sources.ts: community.hardwareTea` | 各条 note 引用的是“P2/P4 分集”，但 URL 指向主视频的 `?t=393`。读者按链接找不到对应的分集。参考文档里已有 P2 `BV1hg411J7Zv` 和 P4 `BV1fD4y1h7aK`，`sources.ts` 没有收录。 | `reference-products.md` 第 75–76 行。B 站页面确认 P2 是 AMD CPU，P4 是内存。 | 措辞（出处定位） | 新增 `community.hardwareTea.cpu` 和 `community.hardwareTea.ram` 两条出处，直接链到分集，最好带时间点。按 reference 文档的规则，它们仍算同一份来源。 |
| `sources.ts: amd.am5` | AMD 折页的链接托管在 Amazon 图床（m.media-amazon.com）。内容确实是 AMD 原版，但这个链接随时可能失效，读者看了也会怀疑它不是官方来源。 | 下载核对，内容与标注一致：906-000736-C，© 2022。 | 措辞（出处） | 保持现状也可以。可以在标题里注明“零售商托管的 AMD 原版 PDF”。日后找到 amd.com 上的链接再替换。 |
| （新增）CPU 与 BIOS 兼容 | 手册 1-10 写本板是为 Ryzen 7000 设计的。用 Ryzen 8000/9000 时可能需要先更新 BIOS，否则可能点不亮，CPU 灯亮。新手买“新 U + 老库存 B650”时经常遇到。本阶段内容完全没有提到。 | AMD 折页第 1 页“VERIFY THAT YOUR MOTHERBOARD SUPPORTS YOUR PROCESSOR … may be required to support newer processors … system does not boot up”。本板有 BIOS FlashBack（手册 1-7 第 18 项）。 | 缺失（以后加） | 以后加一条 post 规则或说明卡：“CPU 灯亮、确认安装没问题时，检查主板 BIOS 是否支持这颗 CPU。可以用 BIOS FlashBack 更新。”这一条是官方出处，可以标 confirmed。现在可以先在 `s.placeCpu` 的 variantNote 里放一句。 |
| （新增）`post.otherPair` 同通道 | 两根内存插在同一通道（A1+A2 或 B1+B2）时，按手册通道表只能单通道运行，这一点可以算确定事实。现在的内容只说“不在推荐槽位”。设计文档 §6 也要求提示“没组成双通道”。 | 手册 1-12 通道表。 | 缺失（以后加） | 把同一通道的组合拆出来，单独写一条：“两根都在 A 通道（或 B 通道），只能单通道运行，内存带宽约减半。”结论部分可以标 confirmed，具体的性能数字不要写。 |
| （新增）其他新手坑 | ① 大型风冷可能挡住 A1/A2 的卡扣，内存最好在装散热器前装好。② 先触摸接地金属释放静电，主板放在纸盒上操作，不要放在防静电袋上。③ DDR4 插不进 DDR5 槽，缺口位置不同。④ 四根内存的推荐插法。 | ② 见手册 1-1。③ 见手册 1-12 警告。④ 见手册 1-12 推荐图。① 是常见装机经验。 | 缺失（以后加） | 下一版按阶段补充。②和③有官方出处，可以标 confirmed。 |

## 无问题条目

以下条目的事实、出处和 certainty 都与官方资料一致，措辞也适合新手：

- `actions`：`mb.socket.openLever`、`mb.socket.openPlate`、`mb.socket.closePlate`、`mb.socket.lockLever`、`mb.socket.lockEmpty`、`mb.socket.storeCover`、`mb.dimm.*.open`，包括 label 和 blockedReason。已结合 `pickHandleAction` 核对：只有在该把手上的动作全部不可用时，才会显示 blockedReason，各状态下显示的提示都正确。
- `slots`：CPU 槽与 DIMM 槽的 blockedReason、rotationReason、removeBlockedReason。
- `steps`：`s.openSocket` 已有内容正确：保护盖留在载板上（手册 1-10 图 2），先拔电源线。需要补充的内容见上表。
- `steps`：`s.closePlate` 现有文字正确（手册图 4A，AMD 图 4）。`s.lockLever` 的“首次锁紧时保护盖会自行顶出”正确（华硕 FAQ 第 5 步写的是“自动顶出”）。
- `steps`：`s.storeCover` 的“真机还要装好散热器才能通电”正确（AMD 折页警告第 3 项，AMD CPU-100）。“保护插槽触点”比华硕原文的“CPU 的针脚”更准确。
- `steps`：`s.ram` 和 `s.ramB2` 的槽位描述正确：A2 是从 CPU 向外数第二条，B2 是第四条，已核对手册 1-2 布局图。`ramVariant` 的单侧卡扣说法正确（手册 1-13）。
- `mistakes`：`cpu.leverLoose` 的步骤与 confirmed 标签都有官方依据。`ram.otherPair` 的“推荐 A2 和 B2”可以标 confirmed（手册 1-12）。
- `post`：
  - `post.noCpu` 标 CPU 灯、confirmed，有依据。华硕 FAQ 1042678 A 节标题写“提示没有CPU或CPU错误”。
  - `post.noRam` 标 DRAM 灯、confirmed，有依据（B 节标题“提示没有内存”）。措辞的小改动见上表。
  - `post.cpuNotLocked` 标 hint，并说明“这次模拟”，这样处理是正确的。手册没有写这种状态会亮哪个灯。
  - `post.otherPair` 标为 warning 加 hint。它没有编造性能损失，符合规则。
- `sources.ts`：华硕手册各页的 `#page=` 跳转都与印刷页码对应，已核对 PDF 第 11、12、17、20–23 页。`asus.ledFAQ` 的 A、B 节，`asus.am5` 的问答 3，`amd.am5` 的图 3、图 4 和警告第 3 项，都与 note 所写一致。

## 处理结果（2026-11-24）

保持上方原始审查不变。下表与问题表逐行对应；文件名 `steps.ts`、`actions.ts`、`mistakes.ts` 和 `post.ts` 均指 `src/content/am5/` 下的文件。采用的出处和具体图号见[参照产品与装配依据](./reference-products.md)。

| 审查条目 | 处理结果 |
| --- | --- |
| 01 · 单侧 DIMM 卡扣 | 已修改 `steps.ts`（A2、B2）、`actions.ts`（四槽 seat）、`mistakes.ts`（ram.unseated）及 `post.ts`：卡扣回位后仍要看固定端，检查两端插到底、没有一头翘起。手册 1-13、华硕 FAQ 1042678 B1。未把某段金手指可见长度设为通用判断标准。 |
| 02 · 握住压杆 | 已修改 `steps.ts`：脱钩后一直握住，慢慢抬起。华硕 FAQ 1047659 的 AM5 步骤 1。 |
| 03 · 不要先抠保护盖 | 已修改 `steps.ts`、`actions.ts`：不手抠；首次装好并锁紧后再取。手册 1-10 页首红叉、华硕 FAQ 1047659 步骤 5。 |
| 04 · 歪针、异物及触点 | 已修改 `steps.ts`：先目检，遇异常先停；只拿边缘，不碰主板针脚或 CPU 底面触点。华硕 FAQ 1042678 A2–3、ROG 装机指南第 2 部分步骤 4。未推断保修结果。 |
| 05 · 载板舌片及压杆阻力 | 已修改 `steps.ts`（closePlate、lockLever）：给出舌片和压杆的位置提示，有些阻力不等于卡住可以硬压。**不采用“滑到前方螺丝下面”**：本板手册 1-11 图 3–5 中，前缘舌片对着压杆转轴的弯起段；[实装 AM5 教程](https://www.tomshardware.com/how-to/install-a-cpu)也描述舌片在杆下。[Intel S1200BT 指南，步骤 H](https://cdrdv2-public.intel.com/840970/g23642002_p4000s_qig.pdf)才要求滑入螺丝下方，不能迁移到本板。力感仅写作操作提示。 |
| 06 · DDR5 首启训练 | 已修改 `steps.ts`（B2 的真机开机提示）、`src/content/sources.ts`：重新读到华擎指南 AMD AM5 B 项和 ROG 版主原帖，并补华硕 FAQ 1014276。可能暂亮 DRAM 灯、黑屏几分钟；先等，不反复断电。没有本型号的固定时限，也不把训练作为故障或模拟结果。 |
| 07 · 内存拿取 | 已修改 `steps.ts`：拿边缘、不摸金手指。手册 1-1、ROG 装机指南第 14 部分步骤 2。 |
| 08 · 未插实仍可能开机 | 已修改 `post.ts`（post.unseatedRam）：保留模拟停检和 `hint`；真机可能少认容量，能进 BIOS 时先看 EZ Mode → DRAM Status。华硕 FAQ 1047257 问答 1。 |
| 09 · 三角和定位缺口 | 已修改 `steps.ts`：三角标记位于同一角，基板边上两个缺口对槽内凸起，不依赖观看方向。手册 1-11 图 3、华硕 FAQ 1047659 的 AM5 步骤 3。 |
| 10 · 寄修盖子 | 已修改 `steps.ts`、`reference-products.md`：拆下 CPU 寄修本板时，应装回原盖。华硕 FAQ 1047659 问答 3。 |
| 11 · 缺内存的排错 | 已修改 `post.ts`（post.noRam）：一根装 A2，两根装 A2 和 B2，均检查两端。手册 1-12、1-13。 |
| 12 · 硬件茶谈出处定位 | 已修改 `src/content/sources.ts`、`steps.ts`、`mistakes.ts`、`reference-products.md`：P2 和 P4 分别直链到各自视频，核对了 B 站标题及作者；同一作者不算独立佐证，不编造集内时间点。 |
| 13 · AMD 折页托管 | 已修改 `src/content/sources.ts`：标题明示零售商托管、AMD 原版及文号，保留已核对的 PDF 和页码。 |
| 14 · CPU 与 BIOS 兼容 | 以后再加：留到 BIOS/开机排错阶段，本次没有 BIOS 版本或处理器型号选择。 |
| 15 · 同通道组合 | 以后再加：保留现有“不在推荐槽位”规则，本次不拆分同通道情形，不写性能数字。 |
| 16 · 其他新手坑 | 以后再加：风冷遮挡、静电与工作台、DDR4/DDR5 防呆、四条插法，分别留到相应器材和阶段。 |

“无问题条目”不作事实或确定性调整；只在上表点名的条目更新文案和出处。目检歪针、固定端高度、载板对位、训练耗时都不是当前引擎可观察的独立状态，因此不为它们新增错误或自检规则。
