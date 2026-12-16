# 小拙亭 · 游园与制作说明

[回到仓库首页](README.md) · [走进庭院](https://samanthamengjunyu.github.io/Samantha-creative.github.io/) · [轻量手卷](https://samanthamengjunyu.github.io/Samantha-creative.github.io/portfolio.html)

仓库根目录就是 GitHub Pages 的发布目录。部署时需保留目录结构，让模型、贴图、运行库和着色器都能按相对路径读取。下文提及的 `output/` 是原制作工程中的离线工具目录，未随网页发布。浏览庭院不需要运行这些工具。

本地预览可在该文件夹里运行 `python3 -m http.server 8000`，再打开 `http://localhost:8000/`。网页需要支持 WebGL 2 的浏览器。

## 内容和交互

- 首次打开时，宣纸上逐笔写出「小拙亭 一隅观荷」，立体网格庭院随加载进度搭建。实景首帧就绪、题字落印后，墨迹洇开，从池东步道望见琴亭。可用 `?view=threshold` 从月洞门边朝园内起步，两处都可直接走动。开启系统的「减少动态效果」时显示静态题字与缩景，跳过洇墨转场。
- 可用 `?view=pond` 从琴亭前沿看整片荷塘，用 `?view=lotus` 观荷，`?view=lotus&focus=flower` 核对花冠，移动或按 Esc 退出取景。
- 默认使用园林图标界面。桌面悬停或用 Tab 聚焦可见说明。靠近物件点击金菱，或对准后按 E。按 H 净屏或恢复，按 V 在园林图标与原版文字界面间切换。坐定约 5 秒后控件自动淡出，移动鼠标或轻触画面唤回。
- 右下角的问号打开《游园小笺》，用页脚箭头或键盘左右键翻页，按 Esc 合上。打开 `?view=seat&look=table` 可从正面看琴案和荷塘。可用 `?view=seat&sheet=help`、`?view=seat&sheet=profile` 分别预览帮助和展卷。网页使用本目录的 `garden-ui.mjs`、`garden-ui.css`、`garden-icons.mjs` 和 `paper/`，发布时请一起保留。
- 走下琴亭西阶，朝八角花窗或月洞门看，点「听竹」「寻幽」或对准按 E 取景。拖动环顾，移动、按 E 或 Esc 退出。可直接打开 `?view=window` 或 `?view=gate`。
- 电脑用 WASD 或方向键移动，拖动环顾，点道具或按 E 交互。双击场景可锁定鼠标，Esc 退出。
- 手机用屏幕方向键移动，拖动视野环顾。
- 可走范围包括池东步道、东廊与台阶、琴亭、西阶和月洞门前。月洞门内侧设有空气墙，门外石径仅供观赏。池水、种植区、外缘、桌椅和柱脚由客户端碰撞约束。
- 手卷打开作品资料，笔筒提笔写作，古琴可听曲、实景拨弦和跟弹，挥毫时可在砚台上蘸墨，椅子可坐下赏景。右上角可独立开关环境声。
- 点右上角天气图标打开磨砂面板。前两排选晴、阴、细雨、薄雾、暴雨、雷雨、小雪、大雪，风向与风速下方选清晨、白天、暮色、夜晚，底部开关控制昼夜循环。循环时每 30 秒进入下一时段，光照过渡约 10 秒，选任一固定时段即可停止循环。切换天气会保留当前时段。
- 点击烛台、金菱或对准烛台按 E 可以点烛与吹熄。默认清晨和白天熄灭，暮色和夜晚点亮。手动操作保持到刷新页面。
- 暮色下，六角挂灯的绢面会泛出暖光。绢帘、竹枝和池中荷叶会随风轻动。开启系统的「减少动态效果」后，植物和帘子的摆动会关闭。
- 如需增加琴曲，将录音放进 `assets/`，在 `content.mjs` 的 `profile.music.source` 填写文件路径，并填入 `profile.music.title`。

## 亭中提笔

- 从 `?view=seat&look=table` 看向纸和砚之间的笔筒。悬停时长笔稍稍抬起。点笔筒、笔或「提笔」金菱，或对准后按 E。站着提笔会自动入座。提笔时移琴铺纸，退出时归琴还笔。
- 初次进入「成文」。顶部切换「成文」「挥毫」，下次沿用上次选择。点击「全案」稍退，点「观荷」或按 F2 看景。Esc 逐层退回，右上角 × 可直接搁笔。听琴与环境声独立控制。
- 观荷时拖动画面或按方向键环顾，可以展卷和点烛。点古琴播放或暂停琴曲，顶部可切曲和开关环境声。若要拨弦或跟弹，请先搁笔回园。点纸张、笔筒或「续写」，也可按 F2 或 Esc 回到原稿。
- 成文支持 Markdown 原文编辑和 .md 导出。「阅稿」可预览一至三级标题、粗体、引用和简单无序列表。
- 初次进入「挥毫」自动蘸墨。在纸上拖动落笔，鼠标根据速度模拟提按，手写笔读取压感。左下水滴显示余墨，墨少时留下飞白。把笔移到砚台上稍停、点砚台或水滴、在纸上按空格都能续墨，无需等待动画结束即可落笔。
- 可切换笔径、撤回最近八笔，导出透明底 PNG。
- 点「换纸」可换新纸，或前后翻看旧稿。成文和挥毫分开存放，分别使用当前浏览器的 localStorage 和 IndexedDB。换纸时会清空本页的撤笔记录。换设备、清理网站数据或使用隐私窗口时，旧稿可能无法恢复，请及时导出。
- 部署时保留 `writing/`。其中 `holder.mjs` 从 `04-desk-relief.glb` 分离笔筒与长笔，笔尾、笔杆沿用桌架中的合并网格。更换桌面模型时需重新核对原笔筒中心、分件边界、纸面投影和琴身间距。

## 展卷 · 作品与履历

- 用 `?view=seat&look=table&sheet=profile` 在三维琴亭中直接展卷。[轻量入口](portfolio.html) 使用同一套内容与交互，以实景截图为背景，不加载 Three.js 或庭院模型。合卷后可以选择进入庭院。
- 点卷底目录或用左右键翻阅四折。项目图片可点开放大，左右键切图，Esc 逐层返回。[星云之间](portfolio.html#mystery) 和 [画中取字](portfolio.html#ocr) 的主按钮分别在新标签页打开对应的 GitHub 仓库。
- 从卷首或目录「手记」进入[造物手记](notes.html)。从三维庭院点开时保留原标签页。手记可直接链接至[影游](notes.html#film)、[小栗](notes.html#cat)、[曲式草图](notes.html#music)和 [Tiny Agent](notes.html#agent)。正文在 `notes.html`，样式与互动在 `paper/notes.css`、`paper/notes.mjs`。
- 手记题图 `paper/notes-cover.jpg` 是 AI 插画。题字沿用 Ma Shan Zheng 的本地字库子集。影游试片与分镜截图来自独立 Demo 的《钟声》示例。小栗的动图沿用桌宠原型的场景和路线，用骨骼实验里的灰虎斑重新演示找玩具的动作。面板上的拖图提示是原型文案，图片转像素道具尚未实现。低伏、挺身对照图来自同一套骨骼实验。灰虎斑造型参考了 Dcoetzee 的[幼猫照片](https://commons.wikimedia.org/wiki/File:Tabby_kitten_profile_standing_facing_right.jpg)，使用 AI 辅助绘制。曲式草图为工作台内置示例，Tiny Agent 截图使用虚构关系数据。手记只加载静态媒体，运行时不依赖原型工程或本地接口。
- 编辑 `content.mjs` 中的公开简介、项目、图库与经历。图库每项的第四个字段可附上设计说明。[行履](portfolio.html#career) 的时间轴与各阶段介绍来自 `profile.experience`。点击阶段或聚焦后用上下键切换，窄屏下介绍在对应条目下展开。可在经历中用 `topics` 添加可切换的工作主题。站点目录仅存放可公开的内容。
- 卷首 `paper/crane.jpg` 为本项目生成的青绿山水插画，`paper/garden-still.jpg` 取自琴亭视角。题字使用 [Ma Shan Zheng](https://github.com/googlefonts/mashanzheng) 字体子集，附 [SIL OFL](paper/OFL.txt)。
- `paper/mystery-*-silver.jpg` 为 Sasa 的 [Mystery 公开截图](https://github.com/SamanthaMengjunyu/Mystery/tree/main/docs/assets)，附[项目许可](paper/Mystery-LICENSE.txt)。`paper/proofread.png`、`new-task.png`、`startup.png` 对应 [AllVoiceLab 的 AVL-SubtitleOCR 使用指南](https://github.com/allvoicelab/AVL-SubtitleOCR/tree/main/docs/images/user-guide) 中同名的 `userguide-*-ch.png`。`paper/readme-preview.png` 来自同一仓库的 `docs/images/readme/readme-preview-ch.png`。Copyright 2026 AllVoiceLab and contributors，附[项目许可](paper/AVL-SubtitleOCR-LICENSE.txt)。

## 网页资产

默认入口用 `assets/entry.glb` 展示初景，先开放走动，再由 `streaming.mjs` 安排加载。琴案和亭子优先，天暗时会提前加载灯具，余下区域根据视线、位置和取景方式逐步补齐。角落的「正在细绘庭院」提示会随进度变化。模型使用独立版本号，浏览器可以复用未改变的文件。带指定取景或展卷参数的入口会等待相应场景资源就绪。

部署时保留 `garden-intro.mjs`、`garden-build.mjs` 和 `garden-plan.mjs`。缩景由简化几何生成，与步道共用岸线和入园位置。支持时用离屏画布在独立线程渲染，否则回到主线程。进度按模型文件数、下载、场景安装及首帧分段估算。

入园题字使用生图模型生成的透明底墨稿 `assets/xiaozhuoting.png`。`garden-inscription.mjs` 中的运笔路径按原图 2172 × 724 像素手工标定，更换墨稿时需同步调整。`garden-wash.mjs` 负责纸纹、逐笔显墨及洇墨转场。墨稿无法读取时改用文字标题，仍可入园。

| 文件组 | 内容 |
| --- | --- |
| `01-courtyard-*.glb` | 琴亭、东廊、铺地、墙体、台阶和池体 |
| `02-pond-edge.glb` | 荷叶、花苞、半开花、近岸竹和地被。池心荷丛复用这些网格和贴图，简化索引保存在 `assets/finish/lotus/middle.bin` |
| `02-summer-lotus.glb` | 东西两处盛花共用 11 个网格，专用贴图在 `assets/finish/lotus/` |
| `03-pavilion-silk.glb` | 八幅暖绢、草书、云山暗纹和布边 |
| `04-desk-relief.glb` | 琴案、古琴、手卷、椅子和文房 |
| `04-jade.glb` | 青白玉烛台、暖白蜡、蜡泪和焦化棉芯，与琴案一起按需加载 |
| `05-borrowed-scenery-*.glb` | 围墙以外的乔竹、叠石和借景 |
| `06-shore-rocks-near-*.glb` | 入园画面里的主要湖石 |
| `07-pavilion-lamps-*.glb` | 六角挂灯、青石灯 |
| `08-shore-rocks-rest-*.glb` | 剩余岸石 |
| `09-borders-*.glb` | 池东竹篱、东廊漏窗、月门曲径、西岸和西窗竹石，分为主体和枝叶 |
| `10-shore-flowers.glb` | 岸边花木与地被。紫薇和杜鹃共用 `azalea-tint.png`，法线和表面属性贴图分开保留 |

各区域的正式模型使用整合主工程中的可见网格。GLB 会三角化网格，Meshopt 压缩阶段沿用浮点精度。网页材质使用原贴图和重点表面的 Blender 烘焙。`assets/finish/` 存放从原工程取出的绢帘墨迹、石材和木材法线、粉墙及岸土贴图，也包含原工程的 AgX 中高对比度显示变换。

### 月门寻幽

用 `?view=gate` 直接从门前取景。沿石径方向走到门槛前，拖动视角可看两侧。门后沿用原有通行边界。桌面端会计算竹影，触屏端沿用原场景的无实时投影模式。

- `gate.mjs` 在 GLB 材质准备后、批量绘制前整理月门竹石、墙脚灌木、玉簪和紫薇。`gate-plants.mjs` 生成石畔麦冬，`gate-finish.mjs` 处理湖石纹理、苔痕、石径磨损和落叶。修改只保存在网页端。
- `assets/finish/gate/copies.bin` 是新增竹石、玉簪与地被副本的简化三角面索引，使用原网格顶点。依赖 `09-borders-1.glb`、`10-shore-flowers.glb`、`05-borrowed-scenery-2.glb` 中的顶点顺序。替换上述模型后，应使用项目根目录的 `output/moon-gate-install/reduce.mjs` 重新生成。索引加载失败会使用完整网格。
- `gate-sky.mjs` 把 AI 生成的树冠与亭檐 `treetops.webp`、带透明通道的柳枝 `willow.webp` 投影到北向坐标 17.5 m 与 12.25 m 处。墙头由实景模型遮挡，边缘与荷塘环景融合。柳枝随风动，开启减少动态效果后保持静止。两层共用环景的时段、天气和雾色，缺图时回退到原环景。远景视差针对院内活动范围设计，开放门外游览时需要重新制作。

### 烛台近景

在网址后加 `?view=candle&time=day` 或 `?view=candle&time=night` 从案边看烛台。按移动键后视点回到站立高度。玉纹和如意浅刻取自整合主工程。网页通过着色器近似玉和蜡的透光，在灯芯处实时计算火焰的颜色和随风偏移。桌面局部阴影使用玉台圈足和浅盘尺寸估算，附近道具不会投射动态烛影。

### 庭院光影

用 `?view=corridor&time=night` 从琴亭望向东廊三盏挂灯和花窗，`?time=night` 从池东步道看两岸灯影，`?view=gate&time=night` 看月洞门后的花树。三个入口沿用原有移动与赏景操作。

`lanterns.mjs` 按网页坐标统一管理灯位。琴亭四角各挂一盏六角素绢灯，临水两盏稍亮，后两盏挂在侧檐避开墙瓦，光线稍柔和。东廊三盏连同吊钩缩至原尺寸的 74%，两端挂在后梁，中间一盏挂在临水侧梁。两座青石方灯降低亮度，东岸竹池和西岸叠石上的小铜灯共用网格与材质，门后用隐藏光源照花枝。改动在载入模型时应用，原始 GLB 保持不变。

`garden-light.mjs` 读取 `assets/finish/garden-light.bin`（约 2.1 MiB）。每隔 10 厘米记录一处天空可见度和清晨、白天、暮色三个太阳方向的一次漫反射。浏览器随时段和天气混合这些数据。文件加载或解压失败时保留基础光照。

院外树冠用投影模拟，随太阳转向，开启「减少动态效果」后停止随风晃动。露天灰岩在细雨中会变暗、反光。移动端使用 1024 像素阴影图，桌面端使用 2048 像素阴影图并在点灯时加入柔光。

如果移动建筑或大型景石，请按工程目录下 `output/light-study/README.md` 重新生成光照数据。搬动桌椅时还需同步调整 `garden-light.mjs` 里桌椅脚的接地阴影位置。部署时只需网页文件夹，无需烘焙工具。

### 漫游性能

高面数的灯具、湖石和竹木按空间分批绘制。`sight.mjs` 分别检查主相机、倒影与池底相机能看到的范围，给随风摆动的植物和绢帘留出余量。更新阴影时保留所有投影物。北墙遮挡范围按现有实墙内侧保守设置，改墙或新开窗时需同步检查 `behindWall`。场景分组安装后固定模型矩阵，新增需要改变位置的模型应开启自身的 `matrixAutoUpdate`。

局部倒影由 `mirror-region.mjs` 根据水面范围、风力和雨势排除不会出现在水中的物件。`occlusion.mjs` 使用实体墙面和地板检查遮挡，保留门洞和花窗的视线。池面完全离开视野才跳过倒影，回到视野时立即更新。灯光衰减到零后跳过这盏灯的直接光材质运算。烛光在进入时以零亮度加入，琴案加载时无需改变场景光源数量。

### 材质与反射

琴案以《我的箱庭-整合主工程》为准。宣纸为折枝兰笺，笔筒为松石竹刻，琴尾为叠云漆雕，前牙条为如意卷草，砚侧为浪纹。画案面心和前长边冰盘沿一起烘焙。七处材质的底色、切线法线和粗糙度均内嵌在 `04-desk-relief.glb`。表面控制图的红、绿、蓝通道依次为涂层权重、粗糙度和涂层粗糙度。面心另用 `panel-ao.png` 叠加接触阴影。网址加 `?view=seat&look=desk` 可直接从坐席俯看案面。

`day.rgba16f` 和 `dusk.rgba16f` 是在琴案上方用 Cycles 渲染的两张 512 × 256 线性环境贴图。它们用于桌椅和文房的光照与反射，随着天气切换混合。反射随视线变化，采样点固定，无法反映周围物体的实时摆动。绢帘和植物的透光用实时近似处理。非独立烘焙的建筑表面复用从原材质节点烘焙的平铺纹理。

`foliage.json` 和 `foliage.rgb` 对应 `02-pond-edge.glb` 中的 26 组竹木和地被。顶点顺序与模型绑定，替换模型时需要同步更新这两份数据。

近岸和池心的荷丛由 `pond-lotus.mjs` 布置。`lotus-detail.mjs` 在载入时按叶片半径塑造浮叶和立叶的褶皱、翘边与叶心，叶背和正面共用贴合叶面的放射脉纹。花冠以花托为轴调整朝向，花瓣沿高度过渡到粉色。修改源网格时需同时复核花托、叶柄位置和池心简化索引。

亭内望池和池东游览共用一张苏州荷塘晴日环景图。远岸细节由 AI 以原图为参考分区重建。电脑优先加载 `assets/finish/garden-sunny-8k.jpg`（8192 × 4096），触屏设备或纹理尺寸受限时优先加载 `garden-sunny-4k.jpg`（4096 × 2048）。高清图不可用时回到原图 `garden-horizon.png`，原图也继续用于环境照明。网址末尾加 `?horizon=original` 可对照原版，加 `?horizon=8k` 或 `?horizon=4k` 可在设备支持时指定画质。

各时段和天气共用同一幅环景。浏览器用 `assets/finish/garden-field.bin`（约 2 MiB）估算树冠起伏、枝叶遮挡与开放水面，再按院内光源的方向计算向阳面、透光和投影。环景底图已经包含固定阴影，估算的表面朝向和遮挡无法还原完整几何。晴天白昼的太阳方向和亭内坐席取自原工程。

高清环景采用 2.5D 分层。浏览器用 `assets/finish/willow-layers.bin` 分开原图中的柳丝与后方墙景。枝梢按近景风力摆动，露出的细小空隙由同一高度附近的背景补足。远景仍以原图为基础，走动时没有完整视差。远近水面共用 `ripples.mjs` 中的波形，远处按视线与水面交点模拟倒影、波光和雨纹，尽量避开荷叶与岸石。

更换环景构图时需要重新标注岸线、荷丛和垂柳。可在项目根目录用 `node output/garden-weather/build-field.mjs` 和 `node output/garden-weather/build-willow-layers.mjs` 重新生成辅助数据。生成时需要 FFmpeg。网页使用浏览器内置的 DecompressionStream 解码数据，加载失败时保留静态底图。

使用 `?view=seat&time=dusk` 可直接进入亭中坐席看暮色，点击「起身走走」可继续漫游。

可通过网址参数指定初始状态，例如 `?time=dawn&weather=mist`。时段支持 `dawn`、`day`、`dusk`、`night`、`auto`，天气支持 `sun`、`cloud`、`rain`、`mist`、`downpour`、`storm`、`snow`、`blizzard`。默认晴天白昼。

### 雨雪和风

- 天气面板的数值是模拟室外风速，单位为米每秒。风向按来向命名。各天气的主方向、风速、阵风强度和偏转幅度集中在 `climate.mjs`。切换天气会沿较短的角度平滑转向。
- `weather-fx.mjs` 积分得到空气流动的位移。雨雪、叶片、帘子和水波使用同一组风参数。琴亭和东廊根据檐口范围近似挡雨。积雪是材质覆盖效果，随着天气过渡，未模拟堆积厚度和融雪。园中原有荷花四季保留。
- 雷雨使用云层和环境光照亮庭院，开启环境声后，雷声滞后约 1.15 到 3.25 秒。系统选择减少动态效果时关闭雷光，减慢雨雪。

水面使用原场景的池底深度和岸石计算折射。俯看浅水能看到水下细节，低角度看时倒影更明显。波纹随风变化，细雨会在池面叠加涟漪。

## 素材与许可

- [雨声和雷声](assets/rain/credits.txt)与[古琴曲及采样](assets/qin/credits.txt)的作者、来源及许可随站点一同保留。
- 目录内保留的两张 Blender 渲染图采用 Rose Abrams 拍摄的拙政园底图，原工程做了裁幅与调色。[原图](https://commons.wikimedia.org/wiki/File:Touring_the_Humble_Administrator%27s_Garden_10.jpg) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- 绢帘暗纹采用米友仁《云山图》的裁片。[克利夫兰艺术博物馆开放图像](https://www.clevelandart.org/art/1933.220)
- 建筑、灯具与道具沿用原工程所用的 Poly Haven 扫描贴图。[Poly Haven 许可](https://polyhaven.com/license)
- Three.js 和 Meshoptimizer 解码器随站点提供。许可见 `vendor/three/LICENSE` 和 `vendor/meshoptimizer/LICENSE.md`。

## 琴案

用 `?view=seat&look=table&sheet=qin&time=night` 直接试琴。坐下后可用右下角的点烛或熄烛控制桌面补光。弹琴时可直接点烛台或用左上角开关。

- 在模型上点弦，纵划扫弦，向右拖动升音。点蚌徽改变音高，再点一次取消。抚琴和跟弹共用左右手布局。左手按住 `W E R` 或 `S D F` 分别选择十一、十、九、八、七、五徽，松开还原。
- 右手用 `U I O P` 拨一至四弦，`J K L` 拨五至七弦，也可用数字 1–7。`Q` 回到散音，`A` 切换泛音，空格止音或暂停听曲。按 Esc 返回庭院。
- 点播放后，加载图标会在琴曲开始播放时切换为暂停图标。用扬声器按钮调节琴曲音量，环境声另有开关。
- 听曲按需加载五首真人录音。跟弹含《秋风词》起句简化听写及《与古斋琴谱》两段调弦练习，点示范可逐音试听。演奏用散音录音模拟按、滑、泛音。出处与授权见 [琴音资料](assets/qin/credits.txt)。

听曲时闲置四秒，按钮和进度条会淡出。移动鼠标或轻触即可唤回。默认顺序播放，末曲结束后停止。点播放方式可改为随机播放、列表循环或单曲循环，浏览器会记住选择。

- 「回园」或 Esc 保留播放或暂停状态，回到庭院后可在左上角暂停、继续。
- 点琴面右上角或庭院播放键旁的 × 可结束听曲，清除进度并收起播放器。暂停和结束时只淡出琴声。
