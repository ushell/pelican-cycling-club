# 金光乍现 · 鹈鹕骑士

一只戴着星形金框墨镜的鹈鹕，骑着一辆纯金单车，在巨大的金色光环前，用一记不讲武德的金光闪瞎全场的钛合金狗眼。

纯 Three.js 程序化生成，没有任何外部模型、贴图或字体依赖。

![金光爆发](preview/desktop-gold.webp)

## 直接打开

双击 `index.html` 即可。

- 单文件、约 676 KB，Three.js 已打包在内，**离线可用**，不需要安装依赖或启动服务器。
- 需要支持 WebGL 2 的现代浏览器（Chrome / Edge / Safari / Firefox 的近几年版本）。

## 怎么玩

| 操作 | 效果 |
| --- | --- |
| 等待约 1.9 秒 | 自动触发第一发「金光乍现」 |
| 点击 **再闪一次** / 按 `空格` | 立刻再闪一发 |
| 鼠标或触屏拖动 | 旋转视角（限制在最佳观赏角度内） |
| 滚轮 / 双指捏合 | 拉近拉远 |
| 右下角计数器 | 记录已闪瞎的钛合金狗眼数量（自动连闪也会 +1） |

页面每 8.2 秒自动补一发金光。系统开启「减少动态效果」时：不自动连闪、关闭镜头抖动，并大幅降低白屏强度。

## 画面里有什么

- **鹈鹕**：S 形脖子、带喉囊的大嘴、星形金框墨镜（镜片里有会放大的十字星反光）、胸前金牌、尾羽、头顶冠羽；双腿用两段骨骼 IK 实时踩在旋转的踏板上；平时双翼搭在车把上，金光爆发时弹簧式弹出双翼。
- **纯金单车**：金属车架与前叉、双辐条轮、发光轮圈、链条牙盘、会转的曲柄与踏板、车铃、车灯、皮座。
- **金光系统**：
  - `UnrealBloomPass` 泛光，强度/阈值随闪光包络变化
  - 自定义 `ShaderPass`：径向体积光束、变形宽银幕横向拉丝、六芒星芒、镜头鬼影、色散、暗角与暖色调色
  - 背后的太阳光环：HDR 光晕面片、旋转刻度、星形核心、三层扩散冲击波、地面冲击波
  - 460 颗爆裂火星 + 24 枚带重力和弹跳的金币
  - DOM 白屏叠加层：峰值瞬间致盲白金，随后转为金色径向光斑
- **舞台**：实时镜面地板（`Reflector`）、星盘式地面金环、闪烁金尘、深蓝夜空穹顶与星空、ACES 色调映射。
- **界面**：宋体金属渐变标题、状态胶囊、点击/空格触发按钮、闪瞎计数；适配桌面与手机竖屏。

| 蓄力中 | 爆发中 | 余晖与金币雨 |
| --- | --- | --- |
| ![蓄力](preview/desktop-calm.webp) | ![爆发](preview/desktop-flash.webp) | ![余晖](preview/desktop-gold.webp) |

手机竖屏效果：

<img src="preview/mobile-gold.webp" alt="手机竖屏效果" width="320">

## 项目结构

```
src/
  main.js            主入口：渲染器/场景/灯光、相机取景、闪光时序与 UI、主循环
  materials.js       全场景共享的 PBR 材质表（金、铬、羽毛、喙、喉囊、镜片……）
  effects.js         金尘、爆裂火星、飞天金币三套粒子
  post.js            后期处理链：RenderPass → Bloom → GoldenShader → Output
  lib/
    utils.js         数学 / 向量 / HDR 颜色小工具
    geometry.js      管件、椭球、圆环、星形、羽毛等建模 helper
  objects/
    stage.js         夜空穹顶、镜面地板、星盘地面金环
    bike.js          纯金单车（车架、轮组、曲柄、链条、车铃、车灯）
    pelican.js       鹈鹕（身体、脖子、大嘴、墨镜、翅膀、IK 腿）
    halo.js          太阳光环、光晕面片、星爆与冲击波
  style.css          界面样式、响应式与白屏叠加层
  template.html      页面骨架
build.mjs            esbuild 打包并把 CSS/JS 内联进单文件 index.html
tools/shot.mjs       无头 Chrome 截图脚本
preview/             README 用截图（WebP）
index.html           构建产物（可直接打开，已随仓库提交）
```

## 二次开发

```bash
npm install        # 安装 three / esbuild / puppeteer-core
npm run build      # 重新打包，生成根目录的 index.html
npm run dev        # 打包并在 http://localhost:4173 预览
npm run shot -- shots 1440 900 desktop   # 用本机 Chrome 无头截图（输出到 shots/，已被忽略）
```

> `tools/shot.mjs` 默认调用 macOS 的 `/Applications/Google Chrome.app/...`，其他系统请改成本机 Chrome / Chromium 路径。

常改的参数：

- 闪光节奏：`src/main.js` 里的 `AUTO_INTERVAL`（自动间隔）、`FIRST_FLASH_AT`（首次延迟）、`flashEnvelope()`（衰减曲线与第二次「回马枪」闪光）、`triggerFlash()`。
- 镜头构图：`src/main.js` 里的 `layoutCamera()`（目标点、方位角、俯仰角、距离与宽屏/竖屏适配）。
- 泛光与调色：`src/post.js` 里 `createPostProcessing()` 的 Bloom 基础参数与 `GoldenShader`（光束、鬼影、色散）；随闪光变化的强度/阈值/曝光在 `src/main.js` 的 `tick()` 里。
- 材质颜色：`src/materials.js` 的 `M` 材质表（纯金、羽毛、喙、喉囊、墨镜等）。
- 模型尺寸：`src/objects/bike.js` 的 `BB / SEAT / HEAD_TOP / WHEEL_X / CRANK_R` 等坐标常量，`src/objects/pelican.js` 的腿长 `THIGH / SHIN`。
- 太阳位置：`src/main.js` 里的 `SUN_LOCAL`（同时传给 `halo.js` 和粒子模块）。

在控制台里可以用 `__goldRush.trigger()` 立刻触发一次闪光，或读取 `__goldRush.flashAge / flash / wings` 调试时序。

## 上传到 GitHub / 在线预览

在项目根目录执行（把地址换成你自己的仓库）：

```bash
git init
git add .
git commit -m "feat: 金光乍现 · 鹈鹕骑士"
git branch -M master
git remote add origin https://github.com/<你的用户名>/<仓库名>.git
git push -u origin master
```

开启在线试玩（GitHub Pages）：

1. 打开仓库的 **Settings → Pages**；
2. **Build and deployment** 选择 **Deploy from a branch**；
3. 分支选 `master`、目录选 `/ (root)`，保存；
4. 一两分钟后访问 `https://<你的用户名>.github.io/<仓库名>/`。

`index.html` 已在根目录且完全自包含，不需要在 Pages 上配置构建步骤。之后每次改源码，记得先 `npm run build` 再提交。

## 许可

[MIT](LICENSE)
