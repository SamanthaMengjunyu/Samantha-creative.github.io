<h1 align="center">小拙亭　·　一隅观荷</h1>

<p align="center">
  <strong><a href="https://samanthamengjunyu.github.io/Samantha-creative.github.io/">走进庭院 ↗</a></strong> &nbsp;·&nbsp; <a href="https://samanthamengjunyu.github.io/Samantha-creative.github.io/portfolio.html">展卷看作品</a> &nbsp;·&nbsp; <a href="https://samanthamengjunyu.github.io/Samantha-creative.github.io/notes.html">读造物手记</a>
</p>

<p align="center"><a href="https://samanthamengjunyu.github.io/Samantha-creative.github.io/">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./paper/pond-dusk.jpg">
    <img width="100%" src="./paper/pond-day.jpg" alt="从池东望向小拙亭，荷花浮在水面，绢帘垂在檐下。点击入园">
  </picture>
</a></p>

我是 [Sasa](https://github.com/SamanthaMengjunyu)，一名 AI 产品经理。我想在主页上给来访的人留一张椅子。

沿着荷塘走进小拙亭，坐下，伸手就够得到一幅手卷、一张古琴和一支毛笔。手卷里记着我的作品和经历。琴和笔，留给你。

### 亭中三事

<p align="center">
  <a href="https://samanthamengjunyu.github.io/Samantha-creative.github.io/?view=lotus&amp;focus=flower"><img width="49%" src="./paper/lotus-close.jpg" alt="白日观荷，近看花瓣和水里的树影"></a>
  <a href="https://samanthamengjunyu.github.io/Samantha-creative.github.io/?view=seat&amp;look=table&amp;sheet=qin&amp;time=night"><img width="49%" src="./paper/qin-night.jpg" alt="入夜后在烛光下抚琴"></a>
</p>

**[听雨看荷](https://samanthamengjunyu.github.io/Samantha-creative.github.io/?view=lotus&focus=flower)**　点开右上角的天气菜单，选「细雨」。低头看雨点在池面敲出涟漪，再抬头看檐下的绢帘，它和池里的荷叶正跟着同一阵风摆动。

**[提笔落墨](https://samanthamengjunyu.github.io/Samantha-creative.github.io/?view=seat&look=table)**　点松石纹笔筒，古琴往后让，露出一张兰花笺。选「成文」打字，或选「挥毫」蘸墨。墨少时，笔下会露出飞白。写到一半按 <kbd>F2</kbd> 抬头看荷，再按一次接着写。点「换纸」能翻回旧稿。稿子只存于当前浏览器，想留的记得导出。

**[夜深试琴](https://samanthamengjunyu.github.io/Samantha-creative.github.io/?view=seat&look=table&sheet=qin&time=night)**　左手按住 <kbd>D</kbd> 选中七徽，右手点 <kbd>O</kbd> 拨第三弦。松开左手再拨一次，听听按音和散音的差别。想学一小段，可以跟弹《秋风词》的起句。

### 案上手卷

想先看作品，可以[直接展卷](https://samanthamengjunyu.github.io/Samantha-creative.github.io/portfolio.html)，跳过三维场景。卷里收着两件开源作品和[我的行履](https://samanthamengjunyu.github.io/Samantha-creative.github.io/portfolio.html#career)。

- [星云之间 · Mystery](https://samanthamengjunyu.github.io/Samantha-creative.github.io/portfolio.html#mystery)　我的个人开源作品。鼠标的一次停顿会参与洗牌，手机的一次轻摇能决定从哪里切牌。
- [画中取字 · AVL-SubtitleOCR](https://samanthamengjunyu.github.io/Samantha-creative.github.io/portfolio.html#ocr)　团队开源项目。我设计了 Windows 客户端界面，点选一句字幕，原片就会停在对应画面，方便同屏改字和调时间轴。

卷外还有[四则造物手记](https://samanthamengjunyu.github.io/Samantha-creative.github.io/notes.html)。有一则写的是[小栗](https://samanthamengjunyu.github.io/Samantha-creative.github.io/notes.html#cat)。为了让这只灰虎斑抬头时前爪不打滑，我把它的脊柱分成了几段，再顺着肩胛往下算，前腿该弯多少。

### 游园小笺

电脑用 <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> 或方向键走动，拖动画面环顾。靠近物件点金色菱形互动，按 <kbd>H</kbd> 可以净屏。手机用左下角方向键移动，轻触金菱即可。

初次入园时，角落出现「正在细绘庭院」说明模型还在加载。琴案和亭子会优先就绪，这时就可以往亭里走了。网络慢时也可以先读手卷。

<details>
<summary><strong>这座园子怎么搭起来的？</strong>　运行、模型与交互说明</summary>

我在 Blender 里搭好庭院，再用 Three.js 和 WebGL 2 把它搬进浏览器。模型按视线和位置分批加载，只给能映入池水的景物算倒影。再看案上的砚台，笔尖蘸下去，墨面也会微微凹陷。

在仓库根目录运行这行命令，打开 [本地庭院](http://localhost:8000/) 就能预览。

```sh
python3 -m http.server 8000
```

完整的操作、模型分组、水面光影和天气细节都在 [游园与制作说明](GARDEN.md) 里。想直接改内容可以翻看 [content.mjs](content.mjs)，书案和古琴的代码分别放在 [writing/](writing/) 与 [qin/](qin/)。

</details>

[素材与许可](GARDEN.md#素材与许可)　·　[古琴录音与采样](assets/qin/credits.txt)　·　[雨声与雷声](assets/rain/credits.txt)　·　[园主的 GitHub](https://github.com/SamanthaMengjunyu)
