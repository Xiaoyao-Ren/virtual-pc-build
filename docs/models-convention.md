# 零件模型约定

每个零件由 `blender/parts/<名称>.py` 生成。脚本先用 `reset_scene()` 清空场景，再创建零件层级，调用 `export_glb(out)` 导出模型，最后调用 `render_preview(preview)` 生成 800×600 的 Workbench 预览。

## 单位与安装坐标

模型按真实尺寸制作。Blender 使用米，脚本以毫米填写尺寸和位置。`box()`、`cylinder()` 和 `empty()` 内部使用 `mm(v)` 将毫米换算为米。传入 `parent` 时，位置与转角均相对于父节点，`rot_deg` 的单位为度。

Blender 的 +Z 朝上。导出沿用 glTF 的默认 Y 向上转换，Blender 的 +X、+Y、+Z 分别对应 glTF 的 +X、−Z、+Y。内容绑定的平移量以米为单位，旋转角度以度为单位，轴名使用导出后的坐标系。

零件在自身 Blender 坐标系中以 z=0 为接合面，实体向 +Z 延伸，沿 −Z 插入。安装 CPU 或内存条时，把 `PART_ROOT` 作为相应 `SLOT_<slotId>` 的子节点，局部位置与转角归零、缩放为 1，即为正确落座姿态。此时 CPU 与插槽的角标同向，内存条缺口与槽内定位条重合。

姿态的旋转轴使用导出后 glTF / three.js 中 PIVOT 节点的局部坐标。正转角遵循右手定则，静止姿态为零。手势方向使用把手自身的局部坐标。

### AM5 扣具

压杆从南向北伸出。根部的 `PIVOT_mb.socket.leverUnhook` 绕局部 Y 外拨 −5°，子节点 `PIVOT_mb.socket.leverOpen` 绕 X 下压 −2° 或抬起至 +110°。杆尖在锁定时位于挂钩的顶缘下，先下压越过钩唇底缘，再向外退出。

载板从北端铰链向南伸出，绕局部 X 上翻至 −95°。保护盖的显隐节点位于升降节点之内，两者都随载板翻动。主板脚本把与 CPU 模型相同的顶盖网格放在 `SLOT_mb.cpuSocket` 上，用二分法旋转载板至保护盖首次接触 CPU。载板转轴的 `extras.restingDeg` 保存这个带符号的角度，内容常量与它的容差为 0.5°。

### DDR5 内存

内存以金手指接合面为底面，长轴为 X。**a 端在 DIMM 局部 +X，b 端在 −X。** B650 和 Z790 四槽的 a 端均有活动卡扣，长触点排朝 a 端。隔键在局部 X = −1.425 mm，靠板底固定端。判断手指按在哪一端时，使用 `HANDLE_dimm.body` 的局部 X，正向外侧三分之一为 end-a，负向外侧三分之一为 end-b。

层级为 `PART_ROOT → PIVOT_dimm.lift → PIVOT_dimm.tiltA → PIVOT_dimm.tiltB → HANDLE_dimm.body`。把手原点在底边中心，轴与零件根节点平行。两支点在底面距中心 ±66.675 mm。两端均松时整体沿 Y 抬高 4 mm。仅 a 端到底时，绕 tiltA 的 Z 轴转 −1.719°，将 b 端抬高 4 mm。仅 b 端到底时则绕 tiltB 转 +1.719°。

卡扣转轴与主板根节点同向。a 端在主板 −Z 方向，绕主板 X 转 −25° 让竖直卡扣的顶部向外翻。双活动卡扣模型的 b 端在主板 +Z 方向，绕同一轴转 +25°。两端的把手都应将自身局部 +X 指向各自的槽外。

### M.2_1、单面 2280 SSD 与附加橡胶垫

`SLOT_mb.m2_1` 原点是盘压平时金手指前缘中点的底面。PCB 元件面朝上，金手指朝板右、尾部朝板左。槽与 SSD 的根同向。M.2 的就位方向沿盘长轴，插到槽口后仍须斜推、压平。板上默认橡胶位于 2242 和 2260 孔之间。`SLOT_mb.m2_1.pad` 在默认橡胶的顶面，附加垫 `m2_rubber_pad.glb` 的层级是 `PART_ROOT → HANDLE_pad.body`。

以下轴、平移量和角度采用导出后 glTF 坐标。所有姿态相对于节点的静止姿态，名义尺寸和估算出处见[参照产品](content/reference-products.md#m2-固态)。

| 节点 | Task 5 可用的姿态与几何 |
| --- | --- |
| `PART_ROOT → PIVOT_ssd.tilt → PIVOT_ssd.slide → HANDLE_ssd.body` | 静止时盘平躺。tilt 原点在接合线，绕局部 +X 加上 `extras.insertDeg = 20` 抬尾。slide 在已倾斜的坐标系里沿 +Z 移动 `extras.mouthMm = 3.5` mm 到达槽口。插到底时 slide 平移为零。tilt 的静止系与 PART_ROOT 绕 X 相差 180°，须在静止四元数上叠加转角。把手的轴与 PART_ROOT 同向，抓盘向接口推时把手局部方向是 +Z。 |
| `PIVOT_mb.m2_1.latch → HANDLE_mb.m2_1.latch` | 0° 压住尾部半圆缺口旁的铜环。绕板法线 +Y 转到 `extras.openDeg = 90` 时手柄朝板左。按住盘尾，顺时针回到 0°。闭扣压盘的穿模证据来自 20° 至 0° 的压盘行程，在 1.3° 至 0.1° 区间命中。0° 终点与正常锁住姿态相同。内容层须在卡扣关闭时按状态拦截开始压盘的动作。 |
| `PIVOT_mb.m2_1.heatsink → HANDLE_mb.m2_1.heatsink` | 安装位的父节点承担定位，PIVOT 在此处为单位姿态。其 `extras.desk` 可直接作 Transform，按序叠加导出转角（约 X +171.5084°、Z +0.3422°），相对平移约 `[-0.005, -0.00286621, -0.183]` 米。短片平行于主板上缘，放在 CPU 供电插座一侧的桌面上。两颗全松螺丝头的边缘与短片长边靠接口端的一点形成支撑三角形。放回时在板上方将短片对准两根螺柱，再沿板法线下降。 |
| `PIVOT_mb.m2_1.screwA/B → HANDLE_mb.m2_1.screwA/B` | 两个 PIVOT 都直接挂在散热片 PIVOT 下，A 在 2280 端，B 在接口端。局部 +Y 从板面指向螺丝头。静止时为拧紧。每拧松一圈，绕 +Y 转 +360°、沿 +Y 升高 `extras.pitchMm = 0.4` mm。两颗的 `extras.turns` 都是 3。顺时针拧紧时角度和高度同时减小。 |
| `PIVOT_mb.m2_1.film → HANDLE_mb.m2_1.film` | film 的 PIVOT 也是散热片 PIVOT 的直接子节点。薄膜和翘起的拉角是一个网格，剥离或隐藏时保留下面 1.25 mm 厚的导热垫。 |

真机装回并紧固散热片后，柔软的导热垫会贴合 SSD 型号贴纸。此模型用固定厚度的 1.25 mm 导热垫和 0.035 mm 独立保护膜，同时保留“忘撕膜也能装回”的姿态。两种姿态共用螺柱高度。揭膜时，从导热垫底面到贴纸的字面、银色区域、黑色底面分别留有约 0.050、0.061、0.070 mm 的建模余隙。把垫和膜一起下移 0.050 mm 刚好接触最高字面时，带膜姿态会检出膜与 SSD 的 84 对三角面交叉。这里的余隙用于表现两种刚性网格叠放状态，真机贴合时会发生的局部压缩尚未模拟。

### BA120 SE 单塔风冷

下列坐标使用 glTF 轴与米。螺丝的静止姿态是拧紧，局部 +Y 指向螺丝头外侧。从头部看，松一圈绕 +Y 转 +360° 并沿 +Y 升高 `pitchMm/1000`。胶柱、支架和塔体各自的零姿态均直接装入对应槽。[来源与尺寸估算](content/reference-products.md#单塔风冷)

| 模型与节点 | 装配基准和 extras |
| --- | --- |
| 主板 `PIVOT_mb.cooler.hookN`、`PIVOT_mb.cooler.hookS` | 各有同后缀 `HANDLE_`。每条挂钩座的两个子轴 `.screwE`、`.screwW` 下各有同名后缀的把手。`pitchMm = 0.79375`、`turns = 2`。四个背板安装点横距 54 mm、纵距 90 mm。 |
| 两个挂钩座的 `extras.desk` | 可直接传给 `bindPose`。N 的相对平移约为 `[0.010, −0.00188, −0.0995]`，S 为 `[0.012, −0.00188, −0.1755]`，两者 `rot = []`。桌面高度由 Blender 在两颗螺丝均已松两圈时测得的最低顶点确定。两条座以平底支撑，位置让开 M.2 散热片。 |
| `SLOT_mb.cooler.spacers`、`SLOT_mb.cooler.bracketE`、`SLOT_mb.cooler.bracketW` | 胶柱组原点在四孔中心、板面高 1.68 mm。支架原点在同侧两孔中点、高 10.192 mm。西侧槽自带绕 Y 转 180°。相同的 D 支架 GLB 装两次，西件局部 screwN 落在板南端。 |
| `cooler_spacers.glb`、`cooler_bracket.glb` | `PART_ROOT → HANDLE_spacers.body` 一次移动四只 H；`PART_ROOT → HANDLE_bracket.body` 是 D。支架的 `PIVOT_bracket.screwN`、`PIVOT_bracket.screwS` 均带同后缀 `HANDLE_`，F 螺丝 `pitchMm = 0.79375`、`turns = 2`。 |
| `SLOT_mb.cooler.tower`、`SLOT_mb.cooler.towerDesk` | 压紧位置对准 CPU 中心，接触面离板底 9.6754 mm，铜带、铝缝与 IHS 高差约 0.0004 mm。桌面槽的世界坐标是 `[−0.085, 0.1478, −0.235]`，底面朝上，12 个热管封口平顶支撑在 y = −0.0002 的桌面。 |
| `cooler_ba120se.glb` | `PART_ROOT → PIVOT_cooler.tilt → HANDLE_cooler.body`。tilt 下的 `PIVOT_cooler.film`、`PIVOT_cooler.springE`、`PIVOT_cooler.springW` 各带同后缀 `HANDLE_`。两侧弹簧件 `pitchMm = 0.7`、`turns = 4`，轴距 76 mm。`tiltDegPerTurn ≈ 0.52771`，东端压低时 tilt 绕局部 −Z 旋转。 |
| `SLOT_cooler.fan`、`fan_tlc12c.glb` | 风扇槽相对 tilt 在 `[0.03552, 0.086, 0]`。开口扇叶面朝局部 +X（正常装配时为内存侧），气流朝 −X。`PART_ROOT → HANDLE_fan.body`。两个 `PIVOT_fan.clipE`、`PIVOT_fan.clipW` 各带同后缀 `HANDLE_`。静止为松开，绕局部 +Y 分别叠加 `closedDeg = +17`、`−17` 扣入槽内。 |
| `CABLE_fan.out`、`fan_plug_4pin.glb` | 出线点相对风扇在 `[−0.010, −0.0615, 0.046]`。未插时导线从这里垂下，插头口朝下，底面落在板面 y = 0.0016。`PART_ROOT → HANDLE_plug.body`；`CABLE_plug.out` 在插头局部 `[0, 0.0097, 0]`。四孔分别环绕板针，两条导轨让开塑料舌片。插到底时将根挂入 `SLOT_mb.fan.CPU_FAN`、`SLOT_mb.fan.CPU_OPT` 或 `SLOT_mb.fan.AIO_PUMP`，局部姿态归零。 |
| `paste_tube.glb`、`cpu_am5.glb` | `PART_ROOT → HANDLE_paste.body`，根原点位于管口，管身向上倾斜。CPU 的 `PIVOT_cpu.paste.stroke1`、`PIVOT_cpu.paste.stroke2`、`PIVOT_cpu.paste.used` 各含独立硅脂网格。`extras.defaultVisible = false` 供实例化时隐藏；姿态绑定可以分别显示两笔或已压平的旧膏。 |

两道硅脂笔画的底面分别高出 IHS 0.015 mm 和 0.035 mm，旧膏层底面高出 0.055 mm。这三层用于显示涂膏与拆塔后的外观。`SLOT_mb.cooler.tower` 就座时底座与 IHS 的模型间隙只有约 0.0004 mm，内容层必须隐藏两道笔画和旧膏层，并保留涂膏状态供教学判定。提起塔体后可显示 `PIVOT_cpu.paste.used`，表示已压开的旧膏；厚度和悬高均为视觉近似。

风扇落座后，扇框挡住塔体局部 +X 一侧的弹簧螺丝。塔体正装时这颗螺丝靠内存，塔体反装时靠后置 I/O。利民 AMD 安装图先锁两端弹簧螺丝，再装风扇。拆装时需先取下风扇，才能拧动它下面这颗螺丝。[利民 BA120 SE 安装折页，AMD 下中、下右图](https://download.thermalright.com/manuals/BURSTASSASSIN120SE.pdf#page=1)

插头悬垂落点和三个接口的进线控制点按本模型净空估算。悬垂落点随出线口旋转，插头按世界重力摆正。接线时导线沿扇框下方朝主板顶边延伸，绕开内存，在供电散热片上方回弯进入接口。曲线以估算的 300 mm 为长度上限。

风扇自身绕 Y 反装 180° 时，线扣需要改挂到扇框另一面的角孔，开合后仍扣住鳍片侧槽。在两个 clip PIVOT 的静止位上叠加平移 `[−0.020, 0, 0]`，旋转按序叠加 Z +180°、Y `closedDeg × 扣合进度`。穿模测试覆盖塔体和风扇分别转向的四种组合，以及每种组合的松开和扣合状态。

塔体从托盘拖出即切换到 55°，在桌面或 CPU 上均沿用该视野，放回托盘后回到 39°。视角和目标点在 250 ms 内平滑过渡，相机与轨道目标点同步平移，保留用户的旋转、平移与观察距离。六种画布按对应的宽窄目标检查桌面零件及落座塔体、风扇和两侧线扣的完整包围盒。

BVH 使用发布的 GLB，包括锁住的裸插槽框、供电散热片、M.2 散热片、安装件及内存条。正装及水平反转 180° 的裸塔均能落座。反装时，裸塔至 A2、B2 两根内存的最小网格距离分别为 **19.930 mm、38.930 mm**。两种朝向的风扇框和线扣也让开 A1/A2/B2；这些净空仅适用于本项目的估算几何。

保留原装挂钩座时，**裸塔仍能落到顶盖上**。物理拦截位于前一步：四只红色胶柱会与黑色挂钩座相交，换装支架前必须先拆挂钩。另两个反例分别将塔体按缺少隔套的高度下移，及将风扇朝鳍片内推 3 mm，均应检出穿插。

## 节点与层级

| 节点 | 建模要求 |
| --- | --- |
| `PART_ROOT` | 每个 GLB 只有这一个根节点。用空物体表示，原点放在零件的安装基准点。零件的所有网格和定位节点都是它的后代。 |
| `SLOT_<slotId>` | 在宿主零件的安装位放置空物体。原点是装到底时的接合点。Blender 中局部 +Z 指向零件接近插槽的一侧，沿局部 −Z 插入（导出后沿局部 −Y 插入）。局部 X 与零件正确安装时的 X 轴同向。安装完成时，零件的 `PART_ROOT` 与插槽坐标系的位置和朝向重合。 |
| `PIVOT_<名称>` | 把可动部件挂到这个空物体下。将原点放在铰链或转轴上，局部轴与绑定指定的运动方向对齐。姿态数据通过 `PivotPoses.node` 引用转轴，例如 `PIVOT_mb.socket.leverOpen`。 |
| 可点击网格 | 节点名由 `handleNode(action)` 决定，取 `action.handle`，缺省为 `HANDLE_<actionId>`。同一实体上的多个动作共用一个网格。例如抬起和扣回压杆都使用 `HANDLE_mb.socket.lever`。把网格挂在对应活动部件下，使点击位置随部件运动。 |

节点名区分大小写。保留内容 ID 中的点号，例如 `SLOT_mb.dimm.A2`。把名称赋给 Blender 对象，导出时对象名会成为 glTF 节点名。three.js 的 GLTFLoader 会在 `Object3D.name` 中移除点号，查找及分发交互时可用 `Object3D.userData.name` 取得 GLB 原名。把手名称的计算逻辑见 [handles.ts](../src/engine/handles.ts)。

## North TG 机箱、玻璃与主板紧固件

黑色 North 的十条胡桃木前饰条按规格书封面设置，截面与间距为外观估算。选配缩略图把独立玻璃模型扣在机箱实际侧板槽上，再将整机转至直立，装机台则保持钢侧朝下的操作姿态。[Fractal Design North 产品规格书](https://assets.fractal-design.com/files/uxzbxy2o/production/23a01a08f4b1cecd7b3efda20f85d8dcee09d891.pdf)

以下位置用 glTF 米。机箱的原点取**右侧钢板外表面、433.5 × 450 mm 箱身的中心**。机尾在 −X，机顶在 −Z，玻璃在 +Y。取景可以直接用导出网格的包围盒，四只脚使 +Z 一侧比箱身多出 19 mm。工作台桌面高 −0.0002 m。尺寸出处和估算见[机箱参照](content/reference-products.md#机箱)。

| 文件与节点 | 安装基准与活动方向 |
| --- | --- |
| `case_north` 的 `PART_ROOT → PIVOT_case.boardCarrier → SLOT_case.tray` | `caseModel.position = [−0.405, −0.0002, −0.245]`。落平时板根与槽重合，机箱局部板根为 [−0.07475, 0.03235, −0.0275]，世界板根为 [−0.47975, 0.03215, −0.2725]。托架静止轴在机箱局部 [−0.13075, 0.059985, −0.0275]，沿 glTF Z 轴转。staged 相对静止位平移 [+0.006, +0.012, 0] 并转 +8°，pushed 保留升高和倾角、X 偏移归零，seated 平移和转角全归零。 |
| `PART_ROOT → SLOT_case.hole.<孔>` | 九槽与机箱根同向，原点是柱肩底面接触托盘的位置。孔名为 F、J、M、C、L、H、A、G、K。柱固定在托盘上，托架移动时它们仍在原位。 |
| `PART_ROOT → SLOT_case.side`、工作台 `SLOT_bench.glassDesk` | 两槽原点均为裸玻璃内面的中心。关闭位在机箱局部 [−0.04875, 0.212, 0]，桌面位在世界 [−0.045, 0.0088, 0.385]，两者均为单位旋转。桌上钢轨下表面落在 −0.0002 m。裸片为 333 × 420 mm。两螺丝松开后，零件局部 XZ 投影外形为 343.1 × 423 mm，中心偏移 (−5.05, +1.5) mm，含手拧头与下沿耳。 |
| `case_glass_panel` 的 `PART_ROOT → PIVOT_glass.panel → HANDLE_glass.panel` | 转轴在下沿的 +Z 边，局部位置 [0, 0, +0.210]。后滑沿 −X 共 8 mm，上沿抬起用局部 X +15°。玻璃、四边钢轨、下沿三耳及防脱螺丝总成都随轴运动。 |
| `PIVOT_glass.screwT/B → HANDLE_glass.screwT/B` | T 靠机顶，B 靠机底。两套固定导向座在玻璃转轴下，使螺丝及其父坐标的 +Y 都指向机尾 −X。拧紧为静止姿态；每松一圈，沿父坐标 +Y 平移 0.0008 m，绕自身 +Y 转 +360°。两轴的 `extras.pitchMm = 0.8`、`turns = 2`。 |
| `standoff`、`standoff_locator` 的 `PART_ROOT → HANDLE_standoff.body` | 原点为六角柱肩底面，底牙伸入托盘 −Y；柱轴沿 +Y。两种根及把手均标 `heightMm = 6.35`，代表承托 PCB 的肩高。H 柱另有 2 mm 凸头穿过中央孔。 |
| 主板 `SLOT_mb.screws`、`mb_screws` 的 `PIVOT_mbScrew.<孔> → HANDLE_mbScrew.<孔>` | 槽、主板和螺丝组的根重合。F、J、M、C、L、A、G、K 各有独立的 PH2 圆头螺丝，H 保留定位凸头。每个转轴 +Y 向上，`extras.pitchMm = 0.79375`、`turns = 2`。拧松两圈时头、杆整体升高 1.5875 mm。 |
| 箱体外观及装配检查网格 | `Chassis` 含右侧板、托盘、固定前窄板和箱壁。`Rear bulkhead` 带贯通 I/O 窗；主板 `Integrated I-O shield` 随板进入窗口。`PCI covers`、`Rear fan mount`、`PSU shroud`、`Drive tray A`、`Front fan upper/lower` 分组保留。机尾转接框由独立的 `psu_bracket.glb` 提供。后部是 120 mm 空风扇位，前部有两把 140 mm 风扇。 |

安装位数据由[机箱尺寸表](../blender/lib/case_dimensions.py)共用。落平时挡板四边各留 0.85 mm、塔顶距玻璃内面约 21.975 mm。穿模检查使用导出后的三角网格，沿推进、落平、侧板后滑及倾出行程取样。对共面的 PCB 支承面，仅在 BVH 检测时沿法线加 0.1 µm，以区分接触与穿透；板再下移 1 mm 时九处柱肩均检出交叉。

## RM850x 电源与 North 转接框

以下坐标使用导出后的 glTF 轴。电源根在 AC 面中心，+Y 指向 AC 面外侧，机身沿 −Y 延伸 160 mm，风扇格栅位于 −Z 面。可绕局部 Y 旋转 0° 或 180°。[电源尺寸与孔位](content/reference-products.md#电源)

| 模型与节点 | 安装与运动 |
| --- | --- |
| `psu_rm850x` 的 `HANDLE_psu.gripN`、`HANDLE_psu.gripS` | 两个可拾取网格分别沿机身 −X、+X 的长边延伸，透明度为 0。外观网格 `PSU fan grille` 的外表面法线指向局部 −Z。 |
| `SLOT_psu.bracket`、`SLOT_psu.screws` | 均与电源根重合。框内面贴 AC 面，四颗螺丝穿过框，头下承压面位于局部 Y = 0.001 m。模组面沿 −Y，AC 基准面至模组座前缘为 160 mm。 |
| `psu_bracket` 的 `HANDLE_psuBracket.frame` 与 `PIVOT_psuBracket.thumbT/B` | 框把手是带四个通孔的钢板。两枚防脱螺丝的同后缀 `HANDLE_` 随轴运动。每松一圈绕 +Y 转 +360°，沿父坐标 +Y 退 0.8 mm，`extras.pitchMm = 0.8`、`turns = 2`。单独取框时沿 AC 法线向外拉 10 mm。 |
| `psu_screws` 的 `PIVOT_psuScrew.1` 至 `.4` | 同后缀 `HANDLE_` 是六角法兰头十字螺丝。风扇朝上、IEC 在右时按 Intel 图 13-1 编号，局部 (X, Z) 依次为 (−69, −37)、(69, −37)、(−69, 27)、(45, 37) mm。+Y 朝头外，`extras.pitchMm = 0.79375`、`turns = 2`。 |
| `PART_ROOT → PIVOT_case.psuCarrier → SLOT_case.psu` | 托架静止轴与箱体同向。到底时，电源槽与固定在机尾的 `SLOT_case.psuBracket` 同姿态。两者机箱局部位置为 [−0.21675, 0.109, 0.175] m，+Y 指向机尾 −X。旋转 0° 时风扇对准机底进风口，即世界 +Z。入仓前将托架相对静止位沿 −X 退出 `extras.stagedMm = 180` mm，模组端距机尾 20 mm。 |
| 工作台 `SLOT_bench.psuDesk`、`SLOT_bench.bracketDesk` | 电源 AC 中心位于世界 [−0.650, 0.0428, 0.110] m，+Y 指向世界 +X，旋转 0° 时风扇贴近桌面。框停放在 [−0.714, −0.0002, −0.293] m，头朝上，防脱件松开两圈后框内面平放在桌上。 |

穿模测试把框与四颗螺丝装在电源上，分别检查正常及翻转 180° 的姿态。在入仓前和到底位，电源总成均让开箱体、电源罩、A 位托架和落平的主板。沿 +X 越过到底位 5 mm 时，总成与机尾钢板、电源罩后缘相交。A 位托架距机尾 281 mm，此时仍有空间。检测对贴合的机尾安装面采用 0.1 µm 的接触容差。

## EPS 插头与走线

两只插头都沿自身 glTF −Y 插入，+Y 朝出线端，+Z 朝弹扣侧。把零件根以单位变换挂到安装位即为扣合姿态。尺寸取值见[EPS 模型参照](content/reference-products.md#eps-插头与走线孔)。

| 模型与节点 | 装配基准 |
| --- | --- |
| `eps_psu_8pin` 的 `HANDLE_epsPsu.body`、`CABLE_epsPsu.out` | 把手直属 `PART_ROOT`。根在面板对接面，八个键柱伸入座内 9.14 mm，八根短引线在局部 Y = 19.04 mm 处收拢到出线点。 |
| `SLOT_psu.cpuPcie1` 至 `SLOT_psu.cpuPcie5` | 模组面印字朝上正视，依次为上排左、中、右及下排左、右。各座的局部 +Y 指向模组面外，+Z 指向照片右侧的锁扣窗口。 |
| `eps_cpu_4p4` 的 `HANDLE_epsCpu.body`、`CABLE_plug.out` | 把手直属 `PART_ROOT`，两只 2×2 壳体沿第二、三列之间的滑轨并齐。根在八个键柱的前端平面，可直接放在桌面或托盘上。出线点位于局部 Y = 28.18 mm。 |
| `SLOT_mb.atx12v1` | 复用板图坐标 (59, 8) mm 的八针座，座底上方留 0.05 mm 建模间隙。两半插头的弹扣都朝 PCB 顶边。左邻四针座为可选供电。 |
| `ROUTE_case.psu.eps.*`、`ROUTE_case.psu.eps2.*` | 两根 EPS 线经电源罩中部开口，在 2.5 寸硬盘托架背后的侧沿分开布线，从板顶 EPS 孔的不同位置折向插头。第二根线接到主板后经 `eps2.rise` 抬高到插头附近，给扣具留出空间。 |

在 North、AM5 与 RM850x 组合中，固定段按弦长的 1.05 倍计入 750 mm 预算，另为模组端折弯预留 22 mm。五个插座、两种电源朝向保留 67.0–120.7 mm 自由线长。最后一个经过点至已插妥设备端的出线点相距 54.3 mm。

## ATX 24 针插头与走线

三只插头都以根的 glTF −Y 为插入方向、+Z 为弹扣侧。直接挂到各自的 `SLOT_` 即为扣合姿态。下表中的局部坐标以 mm 为单位。

| 模型 | 节点与装配基准 |
| --- | --- |
| `psu_rm850x` | `SLOT_psu.mb18`、`SLOT_psu.mb10` 位于模组面对接平面。各座 +Y 朝面板外，+Z 朝字样转正后面板的上边缘。 |
| `atx24_psu_18` | `HANDLE_atx24Psu.body` 为握持网格。主线出线点 `CABLE_atx24Psu.out` 在 (0, 30.04, 0)。朝向相邻 10 针座的分叉点 `CABLE_atx24Psu.split` 在 (−12, 30.04, 0)。 |
| `atx24_psu_10` | `HANDLE_atx10.body` 为握持网格，`CABLE_plug.out` 在 (0, 19.04, 0)。两个电源头的根均在模组面，键柱前伸 9.14。 |
| `motherboard_am5_atx`、`atx24_mb` | `SLOT_mb.atxPwr` 在板坐标 (236.5, 83) 的 ATX_PWR 座底上方 0.05。设备端根位于键柱尖端，`HANDLE_atx24Mb.body` 的弹扣朝 PCB 右缘，`CABLE_plug.out` 在 (0, 38.38, 0)。 |
| `case_north` | 经 `ROUTE_case.psu.atx.*` 绕过 2.5 寸硬盘托架前沿，由 `ROUTE_case.grommetUpper` 折向板座。上护孔点在机箱局部 (83.25, 19, −94)，位于护孔中心、托盘上表面下方 7。 |

North、AM5 与 RM850x 的 610 mm 主线按固定段弦长的 1.05 倍计入预算，另为模组端折弯预留 26 mm。电源旋转 0°、180° 时，自由段分别余 91.7、157.6 mm。上护孔至插到底的设备端出线点相距 70.2 mm。两只电源头同时插到底时，短支线两端的模型出线点直线相距 22.8 mm。实物分叉线长待测，动画取值为估算。[24 针线模型参照](content/reference-products.md#atx-24-针插头与右缘护孔)

## PCIe 显卡与机尾挡片

模型按 glTF 局部轴装配，长度单位为 mm。零件上的动作平移以米传给姿态绑定。

| 节点 | 位置与动作 |
| --- | --- |
| `SLOT_mb.pcie16_1` → `gpu_dual5060ti.PART_ROOT` | 板坐标 (87, 182, 4.8)。根在金手指底边的槽长中心，+X 向卡尾，+Y 垂直离开主板，+Z 向风扇面。 |
| `PIVOT_gpu.seat` | 直属根。零偏移是落座几何，入槽前的内容姿态沿 +Y 加 `raisedMm = 10`。`HANDLE_gpu.gripN/S` 与 `SLOT_gpu.pcie8` 直属该枢轴。两条长边抓取网格透明且可拾取。8 针座基准在孔底上方 0.05 mm，+Y 朝侧板，+Z 朝弹扣。 |
| `PIVOT_mb.pcieLatch` → `HANDLE_mb.pcieLatch` | 绕 glTF 局部 Z 轴，`closedDeg = 0`，`openDeg = −19`。负角将槽尾压柄向主板压低。 |
| `SLOT_case.pci2/3`、`pci_cover.PART_ROOT` → `HANDLE_pciCover.body` | 一种零件共两片，按从机顶数的第 2、3 位安装。挡片下舌穿过机尾定位缝，顶端折耳朝机尾。装在机箱时，挡片局部 −Z 沿主板法线朝上。桌面复用同一根，`SLOT_bench.pciCoverDesk2/3` 使冲孔面平放、折耳朝上。 |
| `PIVOT_case.pciScrew2/3` → 对应 `HANDLE_case.pciScrew2/3` | 每颗局部 +Y 朝头外侧。紧固位为零偏移，`pitchMm = 0.79375`、`turns = 2`。完全松脱后的 `parkedMm = 16` 是沿原轴抬起的总偏移，给抬高 10 mm 的显卡折耳和螺杆留出间隙。 |

导出网格测试检查金手指、两个螺丝耳和两处下舌，采样落座、入槽前及 M.2_1 散热片在机箱与桌面之间的双向轨迹。显卡从落座面继续下压 1 mm 时会穿入 PCIEX16_1 槽底。

## PCIe 6+2 插头与走线

| 模型与节点 | 装配基准（glTF 局部坐标，mm） |
| --- | --- |
| `pcie_psu_8pin` 的 `HANDLE_pciePsu.body`、`CABLE_pciePsu.out` | 与 EPS 电源端共用整壳尺寸及安装姿态。根在模组面，出线点为 (0, 19.04, 0)。 |
| `pcie_gpu_6p2` 的 `HANDLE_pcieGpu.body`、`CABLE_plug.out` | 根在键柱尖端，直接挂到 `SLOT_gpu.pcie8`。前三列和弹扣属于六针壳，+Z 朝显卡风扇侧的扣台。出线点为 (0, 40.18, 0)。 |
| `PIVOT_pcieGpu.two` → `HANDLE_pcieGpu.two` | 第四列的壳、键柱与端子随枢轴移动。枢轴零偏移时两壳齐平。只插六针时沿局部 +Y 抬起枢轴，偏移读自 extras 的 `raisedMm = 10`。 |
| `case_north` 的 `ROUTE_case.shroudGpu` | 机箱局部 (−47.75, 31, 132)，在电源罩中部开口靠显卡的一侧。单根显卡线从中央开口穿出。双 8 针显卡的两根独立线分别经中央和前方开口，避开后扇插头及主板下沿。走线和折弯位置均为估算。 |

插头对插面朝观察者、扣在上时，从左到右，PCIe 扣侧一排为削、削、方、方，另一排为方、削、削、削。附加两针是最右列的 8 号和 4 号。[PCIe 键位与实物参照](content/reference-products.md#pcie-62-插头与显卡走线孔)

在 North、AM5、RM850x 与 5060 Ti 组合中，650 mm 线经过罩顶口后，五个电源座在两种电源朝向下余 356.8–494.6 mm。最后一个经过点到已插好设备端的出线点直线距离为 177.5 mm。模型检查采用卡座局部 `cableApproach = [0, 0.030, 0.035]` m，使直径约 8 mm 的线从风扇侧绕过散热罩，回到卡顶插头。

## 前面板插座、插头与走线孔

板上七个吸附位都使用插头尖端的落座面。局部 +Y 沿针轴离开 PCB，插头的线从 +Y 端引出。两个 USB 座都采用竖插，插座长边沿主板右缘。下列中心位置从 PCB 左上角向右、向下量取，单位为 mm，属板图估算（hint）。[针位、接口图与估算出处](content/reference-products.md#前面板跳线与顶部-io)

| 插座节点 | 针床与对位 |
| --- | --- |
| `SLOT_mb.panel.pwr`、`SLOT_mb.panel.pled`、`SLOT_mb.panel.reset`、`SLOT_mb.panel.hdd` | PANEL 中心 (231, 300)，2 × 10，缺 10、13、17。以元件面左下为 1，朝 CPU 的上排是偶数。PWR 取 6、8，PLED 取 2、4，RESET 取 5、7，HDD_LED 取 1、3。四个基准分别在两针中心的中点，局部 +X 从 2 指向 4。 |
| `SLOT_mb.aafp` | AAFP 中心 (46, 300)，2 × 5，缺 8。插头第 8 位封孔。 |
| `SLOT_mb.usb3` | U32G1_89 中心 (236.5, 127)，2 × 10，靠板顶、朝 CPU 的角缺一针。右长壁开槽，插头封孔对缺针、凸键对槽。 |
| `SLOT_mb.usbc` | U32_C10 中心 (236.5, 147.5)。元件面左下角削角，接触片两面各十个触点。 |

| GLB | 抓取网格 | `CABLE_plug.out` 的局部高度（mm） |
| --- | --- | ---: |
| `fp_2pin` | `HANDLE_fp2pin.body` | 17 |
| `fp_usb3` | `HANDLE_fpUsb3.body` | 20 |
| `fp_usbc` | `HANDLE_fpUsbc.body` | 20.8 |
| `fp_hda` | `HANDLE_fpHda.body` | 18 |

两个小插头共用同一 GLB。局部 +X 从灯线正极指向负极，旋转 0° 为正确极性。`PIVOT_fp2pin.legendPwr` 默认可见，`PIVOT_fp2pin.legendPled` 默认隐藏。灯线实例显示后者并隐藏前者。文字、极性印刷和出线长度均为外观估算（hint）。

机箱顶部 I/O 组件有五个固定线尾，分别为 `CABLE_case.fp.pwr`、`CABLE_case.fp.pled`、`CABLE_case.fp.usb3`、`CABLE_case.fp.usbc`、`CABLE_case.fp.hda`。它们位于靠机头的 −Z 端。USB 线经过 `ROUTE_case.grommetLower`，机箱局部坐标为 (83.25, 21, 48) mm。PANEL 和音频线经过 `ROUTE_case.shroudPanel`，坐标为 (48.25, 32.5, 128) mm，在罩顶前方开口的板侧。该节点绕机箱 +Y 转 180°，平放的插头线尾朝向开口。出线点和经过点均带 `certainty = hint`。

## 前置风扇插座与引线

主板上的 `SLOT_mb.fan.CHA_FAN1`、`SLOT_mb.fan.CHA_FAN2`、`SLOT_mb.fan.CHA_FAN3`、`SLOT_mb.fan.CHA_FAN4` 沿用 CPU_FAN 的针距、卡舌和落座高度。插头根节点以零局部位姿挂在对应插座上，局部 +Y 沿针轴离开板面。四个座均带 `certainty = hint`。[板图坐标与卡舌方向](content/reference-products.md#前置风扇与-cha_fan-插座)

下表坐标使用机箱 glTF 局部轴，单位为 mm。两把前扇的引线从相邻的内侧框角出线。下扇活动插头停放在 (58.25, 29.1, 4)。串接座由机箱持有，约 80 mm 的固定分支从停放位附近的主线分出，上扇与下扇的活动插头共用 `fan_plug_4pin.glb`。表中节点均带 `certainty = hint`。

| 机箱节点 | 位置 | 用途 |
| --- | --- | --- |
| `CABLE_case.frontFanUpper` | (188.75, 52, −62) | 上扇护套出口 |
| `CABLE_case.frontFanLower` | (188.75, 52, −38) | 下扇单根主线护套出口 |
| `SLOT_case.frontFan.chain` | (93.20, 40, −34) | 上扇插头落座面，座口朝机尾 −X |
| `ROUTE_case.frontFanUpper` | (88.25, 29.1, −66) | 上扇引线折向串接座 |
| `ROUTE_case.frontFanLower` | (65.25, 29.1, −15) | 下扇引线从托盘上方绕到主板右缘 |
| `ROUTE_case.frontFanFork` | (80.25, 50, −10) | 下扇主线和固定分支的交点 |
| `ROUTE_case.frontFanNorth` | (41.25, 63, −203) | 接板顶 CPU 或水泵风扇插座时绕过内存 |
| `ROUTE_case.frontFanSouth` | (67.25, 49, 94) | 接板底 CHA_FAN3、4 时绕过显卡前端 |

散热器主风扇插到 CHA 时，`ROUTE_mb.fan.*` 经过点随主板移动。接 CHA_FAN1、2 时从塔的装扇侧折向插座。接板底的 CHA_FAN3、4 时，引线沿内存下端或从反装塔体的热管之间引出，经过 `UnderCard` 从显卡底部通过。经过点为模型估算。散热器风扇线仍按 300 mm 估算。

停放检查将五个前面板插头和两个前扇插头同时摆到各自的停放位，逐个对闭合的玻璃、入仓的电源总成和机箱网格做 BVH 检查，并比对全部 21 对插头。

## 选装后置风扇与四枚螺丝

下表采用 glTF 局部坐标，单位为 mm。风扇原点在 120 × 120 × 25 外框中心。局部 XY 是风扇平面，−Z 从叶片穿向电机支撑筋，即出风方向。[Aspect 12 PWM 参照与估算](content/reference-products.md#选装后置风扇-aspect-12-pwm)

| 模型与节点 | 安装基准 |
| --- | --- |
| `fan_aspect12` 的 `HANDLE_rearFan.frame`、`CABLE_rearFan.out` | 扇框可抓取。出线口位于风扇局部 (−47, 60, −7.8)，其 +Y 指向护套外。线端复用 `fan_plug_4pin`。 |
| `case_north` 的 `SLOT_case.rearFan` | 箱体局部 (−203.05, 145, −112)。槽的局部 X、Y、Z 分别沿机箱 +Y、+Z、+X。0° 时支撑筋朝机尾 −X。绕槽的局部 Y 转 180° 后，出风朝机内 +X，两面均贴在钢板内面。 |
| `SLOT_case.rearFan.screws` | 箱体局部 (−216.75, 145, −112)，原点在钢板外表面，局部 +Y 指向机尾。 |
| `rear_fan_screws` 的 `PIVOT_rearFan.screw1…4` 与对应的 `HANDLE_rearFan.screw1…4` | 螺杆沿局部 −Y，+Y 从钉头朝机外。静止姿态为拧到底。螺丝组局部的四个安装点按对角顺序编号为 (−52.5, 0, −52.5)、(+52.5, 0, +52.5)、(+52.5, 0, −52.5)、(−52.5, 0, +52.5)。 |
| `ROUTE_rearFan.exit` | 风扇局部 (−47, 65, −7.8)。引线先沿护套出口伸出 5 mm，再向机箱经过点弯曲。 |
| `ROUTE_case.rearFanLower` | 箱体局部 (−185.75, 145, −26)。靠机尾的估算经过点。拔下的插头原点在该点局部 (0, −20, 18)。 |
| `ROUTE_case.rearFanGpu` | 箱体局部 (20.25, 195, 60)。接 CHA_FAN3 或 CHA_FAN4 时，引线沿此估算点越过显卡长边，再落到主板底边。 |

## PULSE RX 9060 XT 与 RM1000x

PULSE 16 GB OC（11350-03-20G）的正投影图给出两个高度。从护罩底边到顶边为 111.25 mm，从 PCIe 金手指底边到同一顶边为 124 mm。240 mm 从 I/O 挡板面量到卡尾，散热器总厚 46.08 mm。背板的尾部开口和供电口凹槽、双风扇和两个 HDMI 均有独立几何。小孔、鳍片密度和图案作了简化。插座中心从厂商图按比例估算。[厂商尺寸图](https://media.cdn.sapphiretech.com.cn/-/media/sites/sapphire/components/picture-gallery/dimensions/9000-series/9060xt_16gb_pulse_dimension_1920x1060.ashx?v=e08689b0d60b444f90f99d6986b2d233)

| 部件 | glTF 安装基准（mm） |
| --- | --- |
| PULSE 显示输出 | 两个 HDMI 槽位在显卡落座轴下，分别为 (−94, 22, 9)、(−94, 53, 9)，局部 +Y 均沿显卡 −X。上部开孔为 DisplayPort。 |
| PULSE 整机后扇线 | 后扇线接 CHA_FAN3/4 时，经新的 `ROUTE_case.rearFanGpuHigh` 越过背板，机箱局部为 (+20.25, 203, 40)。原版卡沿用 (+20.25, 195, 60)。 |
| PULSE 8 针供电 | `SLOT_gpu.pcie8` 在 (+46.5, 101.55, 6)，基准取插到底的 6+2 芯柱端面，口沿比基准高 8.95 mm。两款 PULSE 的弹扣均朝 PCB 背板缺口，八格键位与插头随扣侧定向。 |
| RM1000x 2024 模组端 | 从正视图左上角向右、向下读数。CPU/PCIe 六座从左至右、从上至下编号，两排中心分别为 (99, 22)、(116, 22)、(135, 22) 与 (99, 43)、(116, 43)、(135, 43)。五个 SATA/PATA 线束座的横坐标为 13、27、42、57、72，高度均为 41。18+10、原生 12V-2x6、AC 入口和安装框沿用同代 RMx 基准。 |

RM1000x 接口排列及卡扣朝向依据厂商正视图估算。模型支持 18+10、六个 CPU/PCIe 座、一个原生 16 针座和五个 SATA/PATA 模组座。[CORSAIR 模组面正视图](https://d1q3zw97enxzq2.cloudfront.net/images/RM1000x_RENDERS_10_NTz92Kn.width-540.format-webp.webp)

North 玻璃板闭合时，按导出网格沿玻璃法线测量，PULSE 护罩到玻璃内表面约 50.8 mm，插到底的 6+2 线头到玻璃约 33.1 mm。原版 Dual 对应为 57.3 mm 和 28.1 mm。线头数据只计插头模型，后续线束另用带直径的曲线检测。四个组合都检查了每个可用的电源模组口及电源两种朝向。以上数值适用于模拟场景的装配基准。[整机几何检查](../src/models/content-models.test.ts)

## RTX 5070 Founders Edition 与 PULSE RX 9070 XT

**RTX 5070 FE。** NVIDIA 产品规格标明卡长 242 mm、宽 112 mm、双槽。R2 快速指南第 2 页另列装机所需净空 244 × 112 × 41 mm，并建议在风扇进风面前方再留一个槽位。第 5–7 页给出一个顶边 16 针座、一个 HDMI、三个 DP 和拆除两片相邻挡片的图示。模型取约 40 mm 的双槽散热器厚度。风扇直径、交叉金属外框的开窗、插座凹进量和约 30° 的倾角按产品图估算。两把风扇各七叶。挡板侧鳍片向机尾出风，背面有封板。卡尾一组前后贯通。PCIe 金手指、挡板孔距和 16 针端子的尺寸保持一致。[NVIDIA 产品规格与图片](https://www.nvidia.com/en-us/geforce/graphics-cards/50-series/rtx-5070-family/) · [RTX 5070 FE R2 安装指南](https://www.nvidia.com/content/geforce-gtx/geforce-rtx-5070-user-guide-r2.pdf)

**RTX PRO 6000 Blackwell Workstation Edition。** 规格表给出长 12 英寸（304.8 mm）、高 5.4 英寸（约 137.2 mm）、加高双槽和双贯流。模型复用 FE 的 PCIe 基准和贯流风道。深色金属外框、侧面 NVIDIA 字样、背面 RTX PRO 6000 字样及顶边盖板按工作站版产品图制作。散热器厚约 40 mm、风扇叶形、散热片间距、开窗及下述局部尺寸均为**估算**。[NVIDIA 工作站版规格表第 3 页](https://www.nvidia.com/content/dam/en-zz/Solutions/data-center/rtx-pro-6000-blackwell-workstation-edition/workstation-blackwell-rtx-pro-6000-workstation-edition-nvidia-us-3519208-web.pdf#page=3) · [产品外观图](https://www.nvidia.com/en-us/products/workstations/professional-desktop-gpus/rtx-pro-6000/)

- **供电。** 从定位耳的外端量，顶边插座中心约在 202 mm 处，较卡顶低约 4 mm。模型取出线轴偏向卡尾约 33°，六列端子沿卡厚排列，弹扣朝卡尾。RM1000x 原生线的 GPU 插壳长 12 mm，刚性出线段 24 mm，轴向延伸 6 mm 后进入柔性曲线。按导出网格计算，标准 North 闭合玻璃到插头组件约 9.68 mm，到直径 8 mm 线束外缘的最小间距约 2.40 mm。North XL 对应为 34.68 mm 和 27.40 mm。这些是演练模型的采样值。[NVIDIA 安装指南第 10 页步骤 8](https://images.nvidia.com/aem-dam/en-zz/Solutions/design-visualization/quadro-product-literature/nvidia-rtx-pro-blackwell-online-qsg.pdf#page=10)
- **显示。** 从定位舌到折耳依次为 `SLOT_gpu.dp1` 至 `SLOT_gpu.dp4`，中心距取 24 mm。挡板保留四角沉入的固定件。插头鼻部伸入口内 6.3 mm，单角斜削，前端有两个金属弹扣，外壳有带防滑筋的释放键。显示器端预接在背壳的 DP 孔内。两块主板各有独立的 `SLOT_mb.dp`。零件 ID `hdmiPlug` 和步骤 ID `s.hdmi` 沿用原有存档语义，工作站版绑定 `dp_plug`、`monitor_dp` 和实际 DP 槽位。[安装指南第 13 页左图](https://images.nvidia.com/aem-dam/en-zz/Solutions/design-visualization/quadro-product-literature/nvidia-rtx-pro-blackwell-online-qsg.pdf#page=13)

**PULSE RX 9070 XT，11348-03-20G。** 蓝宝石正投影尺寸图标出护罩长 320 mm、高 120.25 mm、厚 61.6 mm。从金手指底边到护罩顶边为 133 mm。挡板横跨三个扩展槽，从定位舌到折耳依次是 HDMI、HDMI、DP、DP。卡顶两只 8 针座的卡钩均朝背板缺口。模型按照片比例把两座中心放在距挡板面约 159、181 mm 处。22 mm 中心距、三把风扇的中心位置、尾部背板开窗和鳍片间距均为估算值。[蓝宝石尺寸图](https://media.cdn.sapphiretech.com.cn/-/media/sites/sapphire/components/picture-gallery/dimensions/9000-series/9070xt_pulse_dimension_1920x1060.ashx) · [产品图册与接口规格](https://www.sapphiretech.com/en/consumer/pulse-radeon-rx-9070-xt-16g-gddr6)

**随卡 L 形托架。** 蓝宝石安装示意图显示短臂沿机尾排列三个固定点，长臂平行显卡下缘，尾端旋钮可沿长槽调节，并以软垫托住卡框。模型中三枚机尾螺丝穿过托架与挡板折耳，孔中心按标准扩展槽间距 20.32 mm 对齐。长臂约 248 mm、板厚 1.25 mm、滑槽和软垫尺寸均按图估算。装配检查验证托点落在护罩外沿，避开风扇转动区域。[蓝宝石随卡托架安装图](https://media.cdn.sapphiretech.com.cn/-/media/sites/sapphire/components/productattractive/rx9000/pulse/product_attractive_config_pulse_lshape_bracket_822x638.ashx) · [显卡与托架网格检查](../src/models/graphics-options.test.ts)

按 RM850x / RM1000x 2024 随附线材的标称长度计算可达距离。主板 24 针 610 mm、CPU 4+4 针 750 mm、PCIe 6+2 针和原生 12V-2x6 各 650 mm。North 与 North XL 的 ATX 托盘和穿线孔给出布线位置。演示中的卡线点、束线直径和分叉形状取自简化模型。翻转电源时，靠近模组面的线束随插座换到另一组经过点。[CORSAIR 原厂 RMx 线材表](https://www.corsair.com/us/en/explorer/diy-builder/power-supply-units/rmx-atx-31-psus-cable-compatibility/) · [North 官方规格](https://assets.fractal-design.com/files/uxzbxy2o/production/23a01a08f4b1cecd7b3efda20f85d8dcee09d891.pdf#page=6) · [North XL 托盘图](https://assets.fractal-design.com/files/uxzbxy2o/production/b9da6c6ccec21bb0859a91f1f2f5c424048391d1.pdf#page=16)

PULSE RX 9070 XT 中间叶轮的叶片弯向与两侧相反，模型据官方正面照片推定相对旋向。演练在显卡正确供电时用慢转展示旋向。真卡轻载可停扇，排查供电要断电后检查两端插头。第一代 NAUTILUS RS（CW-9060088-WW / CW-9060089-WW）的泵接 CPU_FAN。第二排扇接第一扇的四位三针支路，再由第一扇接 CPU_OPT。360 的第三扇单接 CHA_FAN1。开机时的慢转用于观察各把风扇是否有供电，具体温控曲线和转速作了简化。[PULSE 正面产品照](https://media.cdn.sapphiretech.com.cn/-/media/sites/sapphire/pim/product-images/11348_03_rx9070xt_pulse_16ggddr6/rx9070xt_pulse_photo_c01_800x500.ashx?v=c0e23daa79d4428eaa10f5b1da50082e) · [CORSAIR NAUTILUS RS 安装指南](https://www.corsair.com/us/en/explorer/diy-builder/cpu-coolers/nautilus-240-360-rs/)

水冷的两根密闭软管按 240 套件 400 mm、360 套件 450 mm 建模。先固定冷头时，冷排从主侧开口越过侧框，再在箱内对正顶架。动画中的初始支位、转角、C/E/F 的绝对尺寸及压紧档数用于演示。软管、带扇冷排、VRM 和内存的碰撞按导出的实体检查。机箱集线器线长按 450 mm 估算。[NAUTILUS 尺寸表](https://www.corsair.com/us/en/explorer/diy-builder/cpu-coolers/corsair-nautilus-rs-and-rs-argb-aios-everything-you-need-to-know/) · [机箱与套件参照](content/reference-products.md#nautilus-rs-顶置水冷与-north-xl)

原生 12V-2x6 两端从插壳出线处留约 30 mm，随后缓弯。5090 FE 的 36 mm 是显卡外侧额外走线净空。5070 FE 合板前检查线束是否受压。两端四个小孔中，S3/S4 内的金属母端分别传递 SENSE0/SENSE1，告知显卡可用功率。模型保留其余两个孔位的塑壳。[CORSAIR 弯线说明](https://www.corsair.com/us/en/explorer/diy-builder/power-supply-units/is-bending-a-12v-2x6-cable-bad/) · [Intel 表 5-10](https://cdrdv2-public.intel.com/613768/613768_2.11.pdf#page=68) · [RTX 5090 规格](https://www.nvidia.com/en-us/geforce/graphics-cards/50-series/rtx-5090/)

## SATA 接口与可拆盘架

正对盘尾、标签朝上，左边是 15 针供电，右边是 7 针数据。两段 L 形舌的短边都指向中缝。两口整体中心相对盘体中线向左偏，2.5 英寸盘为 4.80 mm，DM008 为 20.68 mm。Z790 朝上的 SATA6G_3/4 从主板元件面看在左端下折。RMx 的 SATA/PATA 模组头有六根独立绝缘芯柱，电源座扣窗朝下。模组插头的倒角和扣窗尺寸按照片估算。[SATA-IO 图 27–28](https://sata-io.org/system/files/specifications/SerialATA_Revision_3_5_Gold.pdf#page=99) · [Seagate 图 2](https://www.seagate.com/content/dam/seagate/migrated-assets/www-content/product-content/barracuda-fam/barracuda-new/en-us/docs/100817550n.pdf#page=18) · [华硕 Z790 手册](https://dlcdnets.asus.com/pub/ASUS/mb/LGA1700/TUF_GAMING_Z790-PLUS_WIFI/E21279_TUF_GAMING_Z790-PLUS_WIFI_UM_WEB.pdf#page=24) · [RM850x Type 4 实物接头](https://www.technewstoday.com/wp-content/uploads/2023/07/connecting-sata-on-psu-side.webp)

2.5 英寸托架在机尾侧设手拧螺丝，对侧有两只定位耳。3.5 英寸 A 位托架的锁耳平贴箱底，螺丝从上方拧入。减震胶垫从宽口进入，环槽卡在窄部。DM008 两侧各有三个盲孔，孔轴高出盘底 6.35 mm。此架用每侧相距 101.60 mm 的外侧两孔。模型螺纹段拧入约 2.6 mm，手册上限为 3.56 mm。托架折边、胶垫和螺钉的肩部尺寸为估算。[North 盘架安装图](https://assets.fractal-design.com/files/uxzbxy2o/production/6f9ccb3a36843c7b3e696a62dfa5e7370db78da7.pdf#page=19) · [Seagate §3.4](https://www.seagate.com/content/dam/seagate/migrated-assets/www-content/product-content/barracuda-fam/barracuda-new/en-us/docs/100817550n.pdf#page=18)

## 开机、外部线头与显示器

| 节点 | glTF 坐标与用法 |
| --- | --- |
| `SLOT_psu.ac`、`SLOT_mb.hdmi`、`SLOT_gpu.hdmi`、`SLOT_mb.dp`、`SLOT_gpu.dp1` 至 `SLOT_gpu.dp4` | 原点在插座口沿中心，局部 +Y 朝外。线头根以单位变换挂上即为插到底。显卡口直接挂在 `PIVOT_gpu.seat` 下，随卡升降。主板 HDMI 和其上方的 DP 有独立开孔。 |
| `ac_plug_c13`、`hdmi_plug` 的 `HANDLE_plug.body` 与 `CABLE_plug.out` | 插头前段伸向局部 −Y，C13 深 13 mm，HDMI 深 6.3 mm。两只插头均从 +Y 端出线，线尾分别距口沿 38.25 mm、26.25 mm。 |
| `PIVOT_psu.rocker` | `HANDLE_psu.rocker.on` 带直线，`HANDLE_psu.rocker.off` 带圆圈。绕局部 Z 设**绝对角度**，`extras.offDeg = +8`（导出姿态），`extras.onDeg = −8`。点中的把手决定动作。 |
| `PIVOT_case.powerButton`、`HANDLE_case.powerButton` | 把手在轴下。相对初始位置沿轴的局部 +Y 按入 `extras.travelMm = 1.1` mm，松手回初始位置。 |
| `LED_case.power`、`LED_mb.qled.CPU/DRAM/VGA/BOOT` | 灯窗和四个灯面各用独立的标准材质。初始发光为黑，点亮时可将 `material.userData.litColor` 赋给 `material.emissive`。主板从顶边向下依次红、黄、白、黄绿。机箱暖白灯条在顶部同排 USB-C 的外端，模型尺寸 1.2 × 32 mm，中心距按钮 121 mm，尺寸和色值为估算。 |
| `PIVOT_fan.rotor`、`PIVOT_rearFan.rotor`、`PIVOT_case.frontFanUpper.rotor`、`PIVOT_case.frontFanLower.rotor` | 叶片、轮毂和进风面轮毂装饰随轴转动。绕轴节点自身的 `extras.axis` 单位向量旋转，塔扇为 [1, 0, 0]，另三把为 [0, 1, 0]。外框、支撑筋和引线固定。 |
| `PIVOT_gpu.fan1.rotor`、`PIVOT_gpu.fan2.rotor`、`PIVOT_gpu.fan3.rotor` | 每个节点的原点在对应风扇的轴心。叶片、轮毂及贴在轮毂上的装饰随轴转动，支架、护罩和鳍片固定。PULSE 9070 XT 的中扇沿局部 −Y 转动，其余显卡风扇沿局部 +Y 转动。 |
| `PIVOT_rs120.rotor` | 每把冷排扇沿自己的局部 +Y 绕轴转动。240 mm 冷排挂两份 RS120，360 mm 挂三份。演示按各实例的装配和 PWM 供电路径驱动叶轮，固定外框及线缆接口。 |
| `ANCHOR_outlet`、`ANCHOR_monitor` | 桌面空节点分别接 `ac_outlet` 和所选显示器的根（`monitor` 或 `monitor_dp`）。墙端已接好，`CABLE_outlet.out` 位于固定插头护套末端。`CABLE_monitor.hdmi` 或 `CABLE_monitor.dp` 位于屏幕后侧。两个固定线尾的局部 +Y 均指向电缆离开护套的方向。 |
| `ROUTE_ac.*`、`ROUTE_hdmi.*` | 六个工作台空节点给外部线束定位。交流线的两处桌边经过点只在电源位于桌面时启用。HDMI 和 DP 线均从显示器背后绕过机箱外侧。 |
| `SCREEN_monitor` | 480 × 270 mm 的单面平面，世界中心 (0.290, 0.2998, −0.380) m。glTF UV 的 (0, 0) 在屏幕左上，(1, 1) 在右下。直接赋 Three.js `CanvasTexture` 时设 `flipY = false`。 |

交流面的实物方位和主板后视图见[外部接口参照](content/reference-products.md#开机外部接口)。模型检查在侧放机箱中装上主板、显卡、电源、转接框和螺丝，对插到底的插头及翘板两端分别检查实体相交。横移插头 2 mm 或偏移翘板 3 mm 均可检出碰撞。

## 预算

`export_glb(out, keep=...)` 导出前会合并同一父节点下的静态叶子网格。导出脚本先应用各网格的修改器，再按材质分组，每组生成一个名为 `<父节点名>.<材质名>` 的网格。多材质静态网格按面拆分后参与分组。以 `PART_ROOT`、`SLOT_`、`PIVOT_`、`HANDLE_` 开头的节点及其局部坐标系均保留。`HANDLE_` 网格下可合并的直接子网格并入把手，沿用把手的名称、原点和轴向。

按对象名做射线或碰撞检查时，用 `keep` 传入要保留的名称集合，例如 CPU 使用 `export_glb(out, keep={'IHS flange'})`。需要单网格局部包围盒判定点击区域的把手应保持单材质。可将异材质装饰放到把手下的空物体内，如内存条的 `Module profile`。

每个 GLB 的三个上限分别取合并后实测值的 1.25 倍并向上取整。绘制单元数取文件内所有 mesh 的 primitive 总数，文件大小以字节计。

| 模型 | 绘制单元上限 | 三角面上限 | 字节上限 |
| --- | ---: | ---: | ---: |
| `bench.glb` | 0 | 0 | 3,085 |
| `ac_outlet.glb` | 4 | 1,015 | 57,815 |
| `ac_plug_c13.glb` | 4 | 595 | 34,450 |
| `hdmi_plug.glb` | 5 | 530 | 32,040 |
| `dp_plug.glb` | 5 | 1,600 | 110,000 |
| `monitor_dp.glb` | 8 | 2,450 | 175,000 |
| `monitor.glb` | 4 | 1,373 | 100,945 |
| `case_north.glb` | 50 | 69,465 | 2,061,320 |
| `psu_rm850x.glb` | 32 | 34,092 | 1,053,505 |
| `psu_rm1000x.glb` | 37 | 40,074 | 1,230,815 |
| `psu_bracket.glb` | 4 | 2,890 | 169,830 |
| `psu_screws.glb` | 5 | 2,320 | 139,150 |
| `fan_aspect12.glb` | 8 | 16,854 | 967,050 |
| `rear_fan_screws.glb` | 5 | 5,600 | 350,130 |
| `case_glass_panel.glb` | 8 | 2,570 | 163,810 |
| `standoff.glb` | 2 | 1,655 | 110,720 |
| `standoff_locator.glb` | 2 | 1,030 | 69,215 |
| `mb_screws.glb` | 10 | 7,740 | 437,720 |
| `motherboard_am5_atx.glb` | 82 | 67,024 | 2,332,265 |
| `gpu_dual5060ti.glb` | 33 | 14,278 | 445,365 |
| `gpu_pulse9060xt.glb` | 39 | 12,828 | 408,430 |
| `pci_cover.glb` | 2 | 825 | 34,510 |
| `cpu_am5.glb` | 12 | 10,764 | 537,150 |
| `dimm_ddr5.glb` | 9 | 5,264 | 258,030 |
| `ssd_m2_2280.glb` | 10 | 1,529 | 82,075 |
| `m2_rubber_pad.glb` | 2 | 195 | 11,005 |
| `cooler_ba120se.glb` | 14 | 45,615 | 2,338,645 |
| `cooler_bracket.glb` | 4 | 3,140 | 190,105 |
| `cooler_spacers.glb` | 2 | 1,920 | 93,610 |
| `fp_2pin.glb` | 7 | 912 | 49,340 |
| `fp_hda.glb` | 5 | 1,542 | 77,860 |
| `fp_usb3.glb` | 5 | 2,579 | 126,810 |
| `fp_usbc.glb` | 7 | 793 | 50,100 |
| `fan_plug_4pin.glb` | 3 | 1,085 | 72,480 |
| `eps_psu_8pin.glb` | 4 | 3,075 | 201,405 |
| `pcie_psu_8pin.glb` | 4 | 3,075 | 201,410 |
| `pcie_gpu_6p2.glb` | 7 | 3,680 | 231,455 |
| `atx24_psu_18.glb` | 4 | 5,365 | 339,240 |
| `atx24_psu_10.glb` | 4 | 3,485 | 225,585 |
| `atx24_mb.glb` | 4 | 6,675 | 419,490 |
| `eps_cpu_4p4.glb` | 4 | 4,650 | 309,065 |
| `fan_tlc12c.glb` | 9 | 21,340 | 1,000,600 |
| `paste_tube.glb` | 5 | 1,687 | 113,540 |
| `case_glass_north_xl.glb` | 8 | 2,570 | 163,790 |
| `case_north_xl.glb` | 48 | 60,265 | 1,792,655 |
| `case_north_xl_top.glb` | 4 | 28,250 | 1,149,780 |
| `cpu_i7_14700k.glb` | 10 | 8,344 | 431,635 |
| `fan_rs120.glb` | 15 | 3,230 | 169,565 |
| `gpu_rtx_pro6000.glb` | 33 | 15,702 | 488,085 |
| `gpu_rtx5090_fe.glb` | 33 | 15,702 | 488,085 |
| `motherboard_z790_atx.glb` | 82 | 57,714 | 2,035,210 |
| `nautilus_360_pump.glb` | 20 | 3,417 | 195,705 |
| `nautilus_360_radiator.glb` | 37 | 8,385 | 492,300 |
| `nautilus_lga1700_backplate.glb` | 3 | 440 | 25,500 |
| `nautilus_lga1700_standoffs.glb` | 7 | 320 | 24,540 |
| `pcie5_native_gpu.glb` | 5 | 2,683 | 166,045 |
| `pcie5_native_psu.glb` | 5 | 2,683 | 166,050 |
| `aio_bench_cradle.glb` | 2 | 1,880 | 136,585 |
| `ba120_lga1700_backplate.glb` | 3 | 800 | 45,000 |
| `ba120_lga1700_bracket.glb` | 4 | 3,140 | 191,295 |
| `ba120_lga1700_spacers.glb` | 2 | 1,920 | 93,600 |
| `case_north_top.glb` | 4 | 19,745 | 576,110 |
| `case_steel_north.glb` | 4 | 865 | 50,580 |
| `case_steel_north_xl.glb` | 4 | 865 | 50,575 |
| `cpu_i5_14400f.glb` | 10 | 8,402 | 433,740 |
| `cpu_ryzen_9600x.glb` | 12 | 10,870 | 540,910 |
| `cpu_ryzen_9800x3d.glb` | 12 | 10,940 | 543,570 |
| `dimm_fury_16.glb` | 8 | 4,585 | 216,965 |
| `dimm_fury_32.glb` | 8 | 5,060 | 244,060 |
| `gpu_pulse9070xt.glb` | 43 | 17,720 | 537,740 |
| `gpu_rtx5070_fe.glb` | 33 | 14,374 | 438,590 |
| `gpu_support_pulse.glb` | 7 | 1,703 | 97,540 |
| `nautilus_240_radiator.glb` | 27 | 6,005 | 356,130 |
| `nautilus_am5_bracket.glb` | 2 | 895 | 38,535 |
| `nautilus_am5_pump.glb` | 22 | 3,712 | 201,310 |
| `nautilus_am5_standoffs.glb` | 7 | 320 | 24,535 |
| `sata_870_evo.glb` | 9 | 2,088 | 131,775 |
| `sata_data.glb` | 3 | 560 | 39,140 |
| `sata_grommet.glb` | 2 | 540 | 24,165 |
| `sata_power15.glb` | 2 | 325 | 16,615 |
| `sata_psu6.glb` | 2 | 675 | 42,940 |
| `sata_st1000lm048.glb` | 10 | 2,484 | 155,455 |
| `sata_st2000dm008.glb` | 10 | 2,280 | 143,330 |
| `sata_tray25.glb` | 12 | 3,670 | 195,465 |
| `sata_tray35.glb` | 13 | 3,490 | 184,105 |
| 整机 | 500 | 2,000,000 | 15,728,640（15 MiB） |

预算测试扫描 `public/models/*.glb`，要求每个文件在 `src/models/budgets.ts` 中有对应上限。每套可启动的平台、显卡与电源组合按 `buildContent(selection).parts` 的实例数独立相加，两根内存、两条支架和八根普通柱均按实计数。每根 EPS 线和显卡 PCIe 线各计两个插头实例，ATX 24 针线计三个。另计一张显卡和两片可拆 PCI 挡片。前面板计两个两孔插头，另计 USB 3.0、USB-C 与 HD Audio 插头各一个。选装后扇和它的四枚螺丝按整组计入。四针风扇插头共计四个实例，分别用于塔扇、前上扇、前下扇和后扇。插座、C13 插头、所选显示插头和配套显示器各计一次。

旗舰配置额外计入第二根 EPS、LGA1700 背板与立柱、冷头、冷排、顶盖、工作台支撑块和三把独立的 RS120。相同 GLB 的多次实例只需下载一次。两根水管与活动线缆的曲线由场景运行时生成。

达到 450,000 字节的无纹理零件在模型构建时保留原始顶点坐标、三角索引、插座及活动节点，移除未使用的 UV，并通过 glTF 的 `KHR_mesh_quantization` 将光照法线存成有符号归一化字节。这一步在 gzip 传输压缩前进行。[构建处理](../scripts/pack-model.mjs)

## 构建与验证

在项目根目录运行以下命令。

```sh
# 生成全部正式零件，自动跳过以下划线开头的脚本
node scripts/build-models.mjs

# 只生成指定零件，名称与脚本文件名对应，省略 .py
node scripts/build-models.mjs motherboard_am5_atx cpu_am5 dimm_ddr5

# 在临时目录生成管线样件，正式模型目录只存参与预算的 GLB
MODEL_BUILD_ROOT="$(mktemp -d)" node scripts/build-models.mjs _pipeline_test
# 运行模型预算、内容绑定、穿模和管线测试
npm run test:models
```

其中 `src/models/overlap.test.ts` 将教学手势的角度传给 Blender，直接对导出的主板 GLB 做 BVH 三角形相交检查，覆盖锁定、下压、脱钩、全开、搭板、压平及其间的拖动姿态。单独运行 `Blender -b --factory-startup --python-exit-code 1 -P blender/checks/overlap_check.py` 可查看 CPU 关键姿态逐对的 JSON 结果。

M.2 检查将主板固定件、接口壳体与触点、默认和附加橡胶、卡扣、散热片及盘的实际导出网格放在同一坐标系内。对照样本包括压回散热片撞到斜盘、闭扣挡住接近压平的盘尾，以及横向偏移 2 mm 时金手指撞到槽壳。

构建脚本自动创建目录，把模型写入 `public/models/<名称>.glb`，预览写入 `previews/<名称>.png`。默认 Blender 可执行文件为 `/Applications/Blender.app/Contents/MacOS/Blender`，可用环境变量 `BLENDER` 指定其他安装位置。
