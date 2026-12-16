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

顺着荷塘走进亭子，坐下来，伸手就够得到一幅手卷、一张琴和一支笔。手卷里收着我的作品和经历。琴和笔，留给你。

### 在亭子里坐一会儿

<p align="center">
  <a href="https://samanthamengjunyu.github.io/Samantha-creative.github.io/?view=lotus&amp;focus=flower"><img width="49%" src="./paper/lotus-close.jpg" alt="白日观荷，近看花瓣和水里的树影"></a>
  <a href="https://samanthamengjunyu.github.io/Samantha-creative.github.io/?view=seat&amp;look=table&amp;sheet=qin&amp;time=night"><img width="49%" src="./paper/qin-night.jpg" alt="入夜后在烛光下抚琴"></a>
</p>

**[看一朵荷花](https://samanthamengjunyu.github.io/Samantha-creative.github.io/?view=lotus&focus=flower)**　试着把天气调成细雨。看一会儿池面，再抬头看绢帘。水纹、帘子和荷叶都跟着同一阵风动。

**[借一支笔](https://samanthamengjunyu.github.io/Samantha-creative.github.io/?view=seat&look=table)**　点松石纹笔筒，琴会往后让，露出一张兰花笺。选「成文」打字，或选「挥毫」蘸墨。写到一半按 <kbd>F2</kbd> 看看荷塘，再按一次接着写。「换纸」里能翻回旧稿。稿子存在当前浏览器里，喜欢的记得导出。

**[夜里试琴](https://samanthamengjunyu.github.io/Samantha-creative.github.io/?view=seat&look=table&sheet=qin&time=night)**　左手按住 <kbd>D</kbd>，右手轻点 <kbd>O</kbd>。松开左手，再拨一次同一根弦。听出差别了吗？想学一小段，可以跟弹《秋风词》的起句。

### 展开手卷

[直接展卷](https://samanthamengjunyu.github.io/Samantha-creative.github.io/portfolio.html) 可以跳过三维场景。卷里有两件开源作品和[我的行履](https://samanthamengjunyu.github.io/Samantha-creative.github.io/portfolio.html#career)。

- [星云之间 · Mystery](https://samanthamengjunyu.github.io/Samantha-creative.github.io/portfolio.html#mystery)　我把手的动作放进洗牌的过程，从鼠标的一次停顿，到手机的一次轻摇。
- [画中取字 · AVL-SubtitleOCR](https://samanthamengjunyu.github.io/Samantha-creative.github.io/portfolio.html#ocr)　我为团队的字幕提取工具设计了 Windows 界面。点一句字幕，原片就停在对应画面，改字和调时间都在这一页。

卷外还有[四则造物手记](https://samanthamengjunyu.github.io/Samantha-creative.github.io/notes.html)。其中一则写的是[灰虎斑小栗](https://samanthamengjunyu.github.io/Samantha-creative.github.io/notes.html#cat)。给像素猫绑好骨骼，怎样让它抬头挺胸时，两只前爪还稳稳踩在原地？

### 游园小笺

电脑用 <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> 或方向键走动，拖动环顾。点金色菱形与物件互动，按 <kbd>H</kbd> 隐藏界面。手机用左下角方向键移动，轻触金菱即可。

初次入园时，角落的「正在细绘庭院」表示模型还在加载。可以先往亭子里走，琴案和亭子会优先就绪。网络慢时也可以先读手卷。

<details>
<summary><strong>这座园子怎么搭起来的？</strong>　运行、模型与交互说明</summary>

我在 Blender 里搭建庭院，用 Three.js 和 WebGL 2 把它搬进浏览器。普通入口先展示简化的场景，再按视线和位置补齐细节。池塘只计算水面能映到的景物，砚台里的墨则会在笔尖落下时微微凹陷。

在仓库根目录运行下列命令，打开 [本地庭院](http://localhost:8000/) 即可预览。

```sh
python3 -m http.server 8000
```

[游园与制作说明](GARDEN.md) 里保留了操作、模型分组、光影、水面、天气和部署细节。手卷内容在 [content.mjs](content.mjs)，书案和古琴分别在 [writing/](writing/) 与 [qin/](qin/)。

</details>

[素材与许可](GARDEN.md#素材与许可)　·　[古琴录音与采样](assets/qin/credits.txt)　·　[雨声与雷声](assets/rain/credits.txt)　·　[园主的 GitHub](https://github.com/SamanthaMengjunyu)
