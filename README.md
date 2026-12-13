# DamBreak Lab · 山谷溃坝实验室

**[在线运行 · Launch the lab](https://tuxiaobin-123.github.io/dam-break-lab/)**

**[水工程安全监控 · Monitoring workspace](https://tuxiaobin-123.github.io/dam-break-lab/monitor.html)**

**[李家峡 · 坝体内部观测](https://tuxiaobin-123.github.io/dam-break-lab/interior.html)**　[廊道与仪器](https://tuxiaobin-123.github.io/dam-break-lab/interior.html#hall)　[独立坝段](https://tuxiaobin-123.github.io/dam-break-lab/interior.html#block)

在「坝体内部」拖动旋转、滚轮或双指缩放，右键平移。点选测站后按「定位」单独观察坝段，选「廊道」环视放大的仪器原理场景，选「剖面图」查看正、倒垂线。WebGL 2 绘制参数化曲面、廊道与装置，测点标注透显。无 WebGL 2 时保留二维剖面与数据工具。公开版仅含合成序列，内部布置为教学示意。个人档案可在本地浏览器载入，页面不会上传记录。高程参考层和仪器编号无法确定实际安装坐标。页面未接入电站实时系统。

**[步行巡检](https://tuxiaobin-123.github.io/dam-break-lab/interior.html#walk)**　**[变形与残差](https://tuxiaobin-123.github.io/dam-break-lab/interior.html#field)**

- 巡检可用 WASD、方向键或屏幕方向按钮移动，拖动转头。「下一站」在测读装置、排水沟、交通支洞和设备间之间切换。选择「拆解仪器」可展开部件关系，再按「重新装配」复位。所有布置、行走范围与设备均为教学几何。
- 变形视图按当日与基准日的 Y 读数差生成。公开示例可用前一日原值对照。载入含 fit 字段的本地档案后可查看模型对照段，残差为观测减回算。缺少回算值的日期不参与计算。全段色标跨日保持一致，当日色标随日期重算。增益调整可视偏移量，原始数据与导出不变。
- 图中坐标、符号方向与比例均为展示假设。表面依据示意弧长及高程，以反距离平方权重绘制 Y 标量，测点处取原差值。前后日测量时刻可能不同。连续曲面不代表独立观测、力学场、实际工程状况或预警等级。模型为同日环境响应回算，未验证提前预报能力。
- 可选档案字段 `fit` 含连续日期范围 `start`、`end` 和 `models`。按 HST、SVR、GPR、ELM 四个模型名称分组，每个模型按点名提供有限数值数组，日期包含两端。浏览器校验所有序列的长度。档案文件只在本地处理，请勿将个人档案提交至公开仓库。

在三维山谷中点选 D-02，点「定位最大误差」，再从「预警复核」回看缺测日。三个示意测点各有 180 天合成记录。导入 CSV 后，页面会显示独立的本地测点。坐标需另行登记。数据仅保存在本次页面会话中。

- **专业分析**支持插补与中值滤波、三角形重力坝截面合力、二维稳态渗流、指定圆弧的普通条分法以及同步折减强度参数的平衡计算。选择「流域洪水情景」可在理想化 9.6 km² 汇水区推演一小时的降雨和出流。
- **模型边界**包括虚构地形、独立的教学参数和示例残差阈值。回算使用当日环境输入，误差仅在有观测的留出记录上计算。现场控制值、率定资料与工程风险等级需另行核定。
- **监测助手**用本地规则执行查询。语音识别取决于浏览器支持与麦克风授权，识别服务可能在线处理语音。知识文件支持本地文本检索。报告可自定义模板，浏览器已有可用的 LanguageModel 时可手动生成辅助建议。
- **高斯泼溅**预览接受标准 32 字节 .splat 记录，最多 10 万点。示例由程序生成，导入的模型可独立预览，已配准的数据可按原始坐标叠加。叠加层未做地形遮挡。
- **离线运行**可将 docs 目录下载到本地，打开 monitor.html。三维场景共用洪水模块的几何与着色器，另有软件三维显示模式。通过 python3 build.py 重新生成三个网页。

A WebGL 2 viewer and a Blender Cycles renderer for the same 2D shallow-water simulation.

**一座河心岛能让洪水前缘慢多少？** 打开 [交互版文件](docs/index.html)，把时刻调到 3.00 s，再切换河心岛，观察洪水如何绕过山体并在下游重新汇合。下载 HTML 后可直接在浏览器打开。若设备不支持 WebGL 2，页面会回退到平面视图。

| 3.00 s，初始水位 2.65 m | 湿前缘 x 坐标 | 坝下湿区面积 |
| --- | ---: | ---: |
| 160 × 96，有岛 | 32.25 m | 145.25 m² |
| 160 × 96，移除主岛 | 35.25 m | 173.44 m² |
| 240 × 144，有岛 | 33.33 m | 148.89 m² |

默认网格里，两种地形的前缘相差 3.00 m。加密网格也会改变前缘位置，比较时要固定网格、水位、时刻和干湿阈值。前缘取最远湿单元的下游边界，湿区面积按坝下湿单元计数。不要根据画面里的泡沫边沿反推水深。

## Reproduce · 复现

在项目根目录执行。网页构建使用 Python 3，导出几何和回归测试另需 Node.js。渲染脚本在 Blender 4.3.2 验证。

```sh
python3 build.py
node verify.cjs
python3 build.py --geometry
blender -b --python-exit-code 1 -P blender/cinema.py -- blend Valley.blend
blender -b --python-exit-code 1 -P blender/cinema.py -- 0 60 120
```

- `src/hydro.js` 同时供浏览器和离线导出使用。默认工况输出 121 组水深与深度平均速度场，间隔 0.05 s。渲染器读取同一套网格，无需重新计算水动力。
- `build/info.json` 的列依次是模型时间 (s)、坝下湿区面积 (m²)、湿区最大流速 (m/s)、前缘坐标 (m)、总水量 (m³)。`build/mesh/<k>.bin` 按三角形依次存储 Float32 顶点，每顶点为 x, y, 显示高程, h, u, v, 标记。
- `Valley.blend` 内嵌水面、飞沫、静态场景和机位。Blender 第 61 帧对应模型 3.00 s。镜头在第 1、33、83 帧切换。时间轴播放速度为 12 fps。
- 最后一条命令输出三张 PNG 到 `frames/`。把 `0 60 120` 换成 `all` 可渲染完整序列。默认宽度 1280、8 samples。可在运行前设置环境变量 `WIDTH=1920` 和 `SPP=32` 提升画质。渲染序列不含成片的剪辑、调色、字幕或声音。
- `node verify.cjs` 检查静水平衡、平床横向速度、非负水深、相对水量偏差，并比对 [18 组工况](src/cases.csv) 的前缘和面积。这些是数值回归检查，尚无实测校准。

## 同机位对照 · Matched overhead views

先按上方步骤导出默认工况，再在 macOS 或 Linux 终端执行以下命令。两张俯视图固定在 3.00 s，使用同一正交相机。第二套输出保存在独立目录，保留原来的默认工况。

```sh
python3 build.py --geometry --no-island
blender -b --python-exit-code 1 -P blender/cinema.py -- top island.png
LAB_DATA=build-no-island blender -b --python-exit-code 1 -P blender/cinema.py -- top no-island.png
```

比较两个输出目录下各自的 `info.json`，索引 60 的第 4 列即为湿前缘的 x 坐标。两组渲染图从上到下对应 x = 12.2 至 37.4 m。图中看到的岸线经过插值，数值指标来自网格单元。

## Model · 适用范围

40 × 24 m 虚构山谷，坝线 x = 14 m，瞬时移坝，坝下初始干床。采用二维浅水方程、静水重构、Rusanov 通量和显式有限体积更新。四周反射，无底摩阻。湿区阈值为 h ≥ 0.012 m。默认工况约 3.95 s 到达下游边界，后段受反射影响。

显示高程放大 1.18 倍。光照、天气、微波纹和飞沫属于画面效果，不反馈到求解器。该模型适用于教学和图形实验，不模拟坝体断裂、真实三维湍流或实际洪灾风险。

## Archive & license

The root `index.html` and `archive/` preserve earlier demos. The current build lives in `docs/`. [Project portfolio](https://github.com/tuxiaobin-123/xiaobin-ai-lab/blob/master/projects/README.md).

Source code is available under the [MIT License](LICENSE). The finished film and its soundtrack are distributed separately, with all rights reserved. 代码采用 MIT 许可，成片及音轨单独保留版权。
