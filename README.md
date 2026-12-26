# 欢乐田园 · 鸟人图鉴

一个纯静态的鸟类主题小游戏合集：先做 10 道“你是欢乐田园里的什么鸟人”测试，拿到属于自己的鸟人身份，再进入对应鸟类的小游戏。

整个项目不需要后端、不需要打包，直接放到 GitHub Pages 就能访问。

## 页面流程

```
首页 index.html
  └─ 进入测试 test/index.html
       └─ 10 道题
            └─ 结果页（立绘 + 科普文案 + 玩法提示）
                 └─ 「体验你的鸟人生活」→ 在当前页打开对应小游戏
                      └─ 游戏内结算 → 成就弹窗
```

小游戏在当前页打开；按浏览器返回键即可回到结果页。结果会写进地址栏（`test/index.html?bird=xxx`），即使返回时页面重新加载，也会回到同一张结果页。

## 目录

只列与网页运行有关的部分：

```
.
├── index.html                  # 首页 / 总入口（GitHub Pages 入口）
├── cover.css                   # 首页样式
├── start-local.bat             # Windows 一键启动本地服务器
├── .nojekyll                   # 关闭 GitHub Pages 的 Jekyll 处理（必须保留）
├── .gitignore                  # 排除课程资料与备份，避免误传
├── test/
│   ├── index.html              # 测试页（答题 + 揭晓 + 结果）
│   ├── style.css               # 测试页样式
│   ├── data.js                 # 题目、鸟类档案、类型映射、游戏入口路径
│   ├── app.js                  # 答题、计分、结果渲染
│   └── textures/
│       ├── 测试+八哥+立绘.png   # 七种鸟的立绘（720×720）
│       ├── thumbs/             # 首页用的 240×240 缩略图
│       └── ...
├── debug/run-myna.html         # 八哥：找出不一样的BUG
├── gugugu/dove.html            # 珠颈斑鸠：挑出绿豆
├── icecream/run‑wagtail.html   # 白鹡鸰：走路（文件名中间是 U+2011）
├── wudong/blackbird-noodles.html  # 乌鸫：乌冬面
├── 斑文鸟/斑文鸟筑巢.html       # 斑文鸟：筑巢
├── 斑鱼狗/斑鱼狗捕鱼.html       # 斑鱼狗：捕鱼
└── 红耳鹎/run-redear.html       # 红耳鹎：填色
```

> 七个游戏的文件都没有改动。测试页只通过相对路径链接到它们原有的入口 HTML。

## 本地预览

**推荐：双击根目录的 `start-local.bat`**，它会启动服务器并打开 <http://localhost:8000/>。关闭弹出的命令行窗口即可停止。

也可以手动在项目根目录运行：

```bash
cd 人工智能导论大作业
python -m http.server 8000
```

然后打开：

- 首页：<http://localhost:8000/>
- 测试：<http://localhost:8000/test/index.html>

> 不建议直接双击 `test/index.html`。浏览器会拦截 `file://` 下的本地 ES Module，八哥、白鹡鸰、珠颈斑鸠会只有文字没有画面。测试页检测到这种情况会弹出启动说明，不会静默失败；乌鸫、斑鱼狗、斑文鸟、红耳鹎可以直接双击运行。

## 发布到 GitHub Pages

1. 在 GitHub 新建仓库（公开仓库才能用免费的 Pages）。
2. 把**本项目根目录里的内容**上传到仓库根目录，保证 `index.html` 在仓库最外层，而不是套一层文件夹。
3. 确认 `.nojekyll` 也上传成功（它是隐藏文件，网页拖拽上传有时会漏掉）。
4. 仓库 **Settings → Pages**：
   - Source 选 `Deploy from a branch`
   - Branch 选 `main`，目录选 `/ (root)`
   - 保存。
5. 等 1–2 分钟，访问 `https://<用户名>.github.io/<仓库名>/`。

> 只需要上传网页运行相关的内容：`index.html`、`cover.css`、`start-local.bat`、`.nojekyll`、`test/` 和七个游戏文件夹。`programme.docx`、`资料库(1).docx`、`流程ddl.xlsx`、`小游戏.xlsx`、`操作说明.txt`、`备份/`、`.workbuddy/` 都不要上传；根目录的 `.gitignore` 已经把它们排除。用 `git add .` 或 GitHub Desktop 最稳，网页拖拽不会读取 `.gitignore`。

也可以用 GitHub Desktop 或命令行：

```bash
git init
git add .
git commit -m "鸟类小游戏合集"
git branch -M main
git remote add origin https://github.com/<用户名>/<仓库名>.git
git push -u origin main
```

## 测试部分说明

- 共 10 题，每题两个选项，按第一反应选即可；测试里不出现 MBTI 字样。
- 四个维度分别为 E/I、S/N、T/F、J/P，题目分布是 3 / 3 / 2 / 2。
- 结果先按四字母类型查表；遇到 T/F 或 J/P 打平，就用“维度接近度”给七只鸟打分，平票维度记半分，再在最高分的鸟里用答卷哈希挑一只。同一份答卷结果稳定。
- 十六型映射（前七行来自《测试评估逻辑》，INTJ / ISTP 为补齐项）：

| 类型 | 鸟 | 类型 | 鸟 |
| --- | --- | --- | --- |
| ISTJ | 乌鸫 | ESTP | 白鹡鸰 |
| ISFJ | 斑文鸟 | ESFP | 八哥 |
| INFJ | 珠颈斑鸠 | ENFP | 红耳鹎 |
| INTJ | 乌鸫（补齐） | ENTP | 八哥 |
| ISTP | 白鹡鸰（补齐） | ESTJ | 白鹡鸰 |
| ISFP | 红耳鹎 | ESFJ | 白鹡鸰 |
| INFP | 斑鱼狗 | ENFJ | 八哥 |
| INTP | 斑文鸟 | ENTJ | 乌鸫 |

- 快速检查某只鸟的结果页：`test/index.html?bird=myna`。可用 id：`myna`、`kingfisher`、`blackbird`、`wagtail`、`redwhiskered`、`munia`、`spotteddove`。
- 改题目 / 改文案 / 换入口路径，只改 `test/data.js`，不用动 `app.js`。

## GitHub 兼容性清单

- 所有链接、脚本、图片都用**相对路径**，没有 `C:\` 或 `/绝对路径`。
- 根目录有 `index.html`，`test/` 下有 `index.html`，目录链接可直接访问。
- `.nojekyll` 已保留，避免 Jekyll 处理中文文件名和大文件。
- 中文文件名、`+` 号、空格都按 UTF-8 保存；白鹡鸰入口文件名里的 `‑` 是 U+2011，链接里写成 `run%E2%80%91wagtail.html`。
- 文件名大小写敏感：上传后不要改文件名；如果改名，要同步修改 `test/data.js` 里的 `game` 字段。
- 八哥、白鹡鸰、珠颈斑鸠、乌鸫等通过 jsDelivr 加载 Three.js，**首次打开需要联网**；斑文鸟、斑鱼狗把 Three.js 内嵌在 HTML 里，可离线运行。
- 游戏按钮改为当前页跳转，兼容内置浏览器与拦截弹窗的环境；结果页地址带 `?bird=`，返回时能恢复同一结果。
- 立绘为 720×720 PNG，首页缩略图为 240×240，避免首屏加载过重。
- 已在本地 `python -m http.server` 下验证：首页、测试页、七张立绘、七个游戏入口全部返回 200，测试流程和七个结果页无控制台报错。

## 立绘命名

按《脚本-测试.docx》的命名规则放在 `test/textures/`：

```
测试+八哥+立绘.png
测试+斑鱼狗+立绘.png
测试+乌鸫+立绘.png
测试+白鹡鸰+立绘.png
测试+红耳鹎+立绘.png
测试+斑文鸟+立绘.png
测试+珠颈斑鸠+立绘.png
```

七张图使用同一套水彩绘本风格生成，背景为米白纸纹，便于在结果卡片里统一呈现。
