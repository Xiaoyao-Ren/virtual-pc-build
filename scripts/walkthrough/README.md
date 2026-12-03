# 真实指针走查

在项目根目录执行 `npm run walkthrough`。命令构建生产包，启动临时本地预览，用种子 1、2、3 分别启动独立的 Chrome 会话，完成 1440×800 鼠标、390×844 单指触摸的全部 66 步。需要可用的本机 Chrome 和支持内置 WebSocket 的 Node（本次使用 Node 24）。macOS 使用标准的 Google Chrome 安装路径，其他环境通过 `CHROME_PATH` 指定可执行文件。慢速走查独立于 `npm test`。

每次从选配首页冷启动，禁用 HTTP 缓存，检查图片解码、页面宽度及零装机模型与零 3D 渲染模块请求。驱动点选平台、显卡和电源并进入装机台，确认普通装机界面没有 `window.__bench`，读取第一个可见压杆箭头，等其屏幕位置稳定，用真实输入拨动，记录导航到提示出现和第一次操作获接受的时间。随后从带 `e2e=1` 和所选配置的链接重新开始，用新装机状态连续操作到屏幕显示 BIOS。首尾都检查六个规定尺寸的横向溢出和 HTML 控件大小。完成时按资源计时记录 JS、GLB 各自的网络传输字节和请求数。

## 驱动怎样操作

- 读取步骤文字、高亮托盘按钮、画出来的箭头、模型高亮和来源／目的地圆圈。只读测量接口返回屏幕坐标、可见表面或已发生的按下反馈。移动、按下、释放都通过 Chrome DevTools 的鼠标／触摸命令发送。
- 等自动取景结束。对大件，先用前景深度确定可见实体轮廓，从本轮种子生成的序列抽取一个身体位置。已经放在桌上的独立配件不属于主板轮廓。托盘零件经可见按钮领取。实际按下命中了别的模型或手柄时，该轮失败，并保留现场。
- 大件从种子抽取方位，在离提示中心恰好 80 CSS px 的圆周上松手。只剔除画布外或指定接收区域（包围盒投影凸包外扩 24 px）之外的点。圆周可以落在轮廓边的空像素上。线头沿画布中央方向偏离插座提示 25 CSS px。归位时从画面中随机选择空桌面，实际拖过松手阈值，并用松手前的放置预览排除该零件可安装的其它槽位。圆周和直线手势由当前可见箭头决定，下一支可见箭头仍指向同一手柄和握持区域时保持按下。多螺丝优先轮到转动次数少、与上一颗相距远的可见螺丝。每次操作都检查引导有可见进展。
- 控制台错误、未处理异常和警告均使运行失败。唯一例外是 Fiber 使用 THREE.Clock 时的这条已知弃用提示：`THREE.Clock: This module has been deprecated. Please use THREE.Timer instead.`，仍会记入 run.json。
- 截图、每一步的实际按下点和松手坐标、最终数据存于 `.superpowers/sdd/2026-11-30-plan7-镜头/after/<配置>/seed-{1,2,3}/{1440,390}/`。每步一张 PNG，到 BIOS 后还会用真实触摸或滚轮将自检读数滚进可见区域，另有 BIOS 截图和 `run.json`。失败时写入 `failure.png`。每步的 camera 字段记录逐帧累计的视线、滚转、整体转动和首末夹角，以及步内累计转动和每次转场的实走角与最短角。走查检验每次转场的额外转动不超过 10°，并与单元测试共用步内例外清单。这些文件由 Git 忽略。

## 定位失败

`WALK_TRACE=1 npm run walkthrough` 输出动作、坐标和命中对象。`WALKTHROUGH_SEED=2` 可单独复查一个种子。`WALKTHROUGH_WIDTH=390` 或 `1440` 可单独复查一个设备。已有 Vite 开发服务器时，可设 `WALKTHROUGH_URL=http://127.0.0.1:5173` 检查开发版 React 警告，产物写入截图目录的 `development/`。自定义地址只接受站点源。以上方式仍从第 1 步开始。

默认会从首页点选原版显卡和电源。可设 `WALKTHROUGH_CONFIG=v1.pulse9060xt.rm1000x` 走查 Radeon 与 1000 W 组合，两个料号也可以独立更换。脚本从所选配置的第一步走到 BIOS，并核对实际请求的显卡和电源型号。独立生产构建可通过 `WALKTHROUGH_DIST=/绝对路径 node scripts/walkthrough/run.mjs` 验证。

运行 `node --test scripts/walkthrough/aim.check.mjs` 可单独检查种子落点选择与连续手势。

## 模型传输与恢复

先执行 `npm run build`，再执行 `node scripts/walkthrough/model-network.mjs`。脚本校验所有压缩文件和回退文件与源 GLB 逐字节相同，在本地端口启动测试服务器。每种情况使用全新的无头 Chrome。

可在命令末尾写一个或多个用例名。`reset` 注入连接重置。`truncated` 返回截断的 gzip 数据。`404` 检查缺件提示和手动重试。`board404` 检查首步主板缺失时，其他模型仍能加载。`gpu404` 从首页选择 Radeon 与 RM1000x，模拟显卡模型缺失并重试，核对托盘恢复、已完成动作和实际下载型号。`sata404` 从首页选择 9800X3D、顶置 240 水冷、Radeon 与 M.2 + SATA 双盘，让 870 EVO 返回 404 后重试，并检查双盘及所选配件的加载清单。`503` 检查退避耗尽后的恢复。`encoded` 由浏览器解开 HTTP gzip，并验证说明弹窗的键盘焦点。`raw` 检查缺少解压 API 的回退。`offline` 切断连接，等浏览器重试耗尽后恢复网络。`slow` 以 1 Mbps 和 300 ms 延迟执行首个真实触摸动作。

输出记录模型数、目标模型请求次数和从导航到首个提示与首个有效操作的毫秒数。故障用例允许对应的网络错误，其余错误将使检查失败。完整走查的 `transfer.glb` 含浏览器报告的传输开销，生产版只统计实际请求的压缩模型。

## Intel 旗舰验证

`WALKTHROUGH_CONFIG=v2.z790.rtx5090fe.rm1000x WALKTHROUGH_SEED=2 npm run walkthrough` 从选配到 BIOS 验证桌面鼠标和手机触屏。运行 `node scripts/walkthrough/free.mjs` 可从空桌关闭引导，先装 M.2 再装 CPU。它按指定装配动作读取模型实际投影、使用「查看安装位置」切换镜头，默认在 1440 像素宽的桌面上用鼠标拾取、转动和插接，再逐项检查状态变化。设置 `WALKTHROUGH_WIDTH=390` 可在手机尺寸下用触摸手势完成相同操作。该脚本默认读取现有 `dist` 生产包。

`WALKTHROUGH_FAULT=gpu WALKTHROUGH_FROM=s.pcieGpu node scripts/walkthrough/free.mjs` 从显卡供电步骤进入，故意漏接后开机，使用配置菜单的进度链接恢复无信号现场。选择排错会断开市电，随后用鼠标开侧板、接好 16 针、合板，再次开机到 BIOS。

单独检查某个机位时，可运行 `WALKTHROUGH_URL=http://127.0.0.1:5173 node scripts/walkthrough/step.mjs s.aioBackplate s.aioRadiatorScrews`。单步结果只覆盖传入的步骤。

## 自定义配置与硬盘返修

从选配页选择配件后，「开始装机」链接中的 `config` 可以直接用作 `WALKTHROUGH_CONFIG`。脚本从首页选好所有配件，检查进入装机台后实际下载的模型与清单一致。以下示例使用现有生产构建。

```sh
# AMD 游戏机，240 顶排、双 8 针 Radeon、M.2 和 3.5 英寸硬盘
WALKTHROUGH_CONFIG=v3.r9800x3d.north.nautilus240.pulse9070xt.rm850x.fury32.nm790-dm008 WALKTHROUGH_WIDTH=1440 WALKTHROUGH_SEED=2 node scripts/walkthrough/run.mjs

# 单 SATA 固态，从空桌用触屏装到 BIOS
WALKTHROUGH_CONFIG=v3.r7700x.north.ba120.pulse9060xt.rm850x.ddr5.evo870 WALKTHROUGH_WIDTH=390 WALKTHROUGH_SEED=2 node scripts/walkthrough/run.mjs

# 混合盘漏接电源，进 BIOS 后保存现场、断电修复并复查两块盘
WALKTHROUGH_CONFIG=v3.r9600x.north.nautilus240.pulse9060xt.rm850x.fury64.nm790-dm008 WALKTHROUGH_FAULT=sata-power WALKTHROUGH_FROM=s.sataPower node scripts/walkthrough/free.mjs
```

可用以下故障名分别检查真实插接、进度恢复、诊断及修复。省略 `WALKTHROUGH_FROM` 会从空桌开始。SATA 用例会核对第一次和第二次开机的硬盘列表。

| `WALKTHROUGH_FAULT` | 适用配置 | 最短起始步骤 |
| --- | --- | --- |
| `gpu` | 漏接第一根显卡供电 | `s.pcieGpu` |
| `gpu-partial` | 5070 FE、5090 FE 或 RTX PRO 6000 工作站版的原生 16 针只对准座口 | `s.pcieGpu` |
| `gpu2` | 9070 XT 漏接第二根 8 针 | `s.pcieGpu2` |
| `board-hdmi` | i5-14400F 的显示线接到主板（工作站版使用 DP，其余配置使用 HDMI） | `s.hdmi` |
| `sata-data`、`sata-power` | SATA 硬盘缺少盘端数据或电源 | `s.sataData`、`s.sataPower` |

运行 `npm run test:catalog` 可重放全部允许的配置，检查实际 GLB、插座、手柄、自检、磁盘识别与存档。可在命令后加 `-- r9600x` 等处理器标识分批检查。
