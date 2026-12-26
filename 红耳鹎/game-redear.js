/* ===== 红耳鹎填色 · 2D 游戏模块（icecream 格式，无 3D / 无 Three.js）=====
 * 从 D:/redearbird-game/code/红耳鹎.html 抽出组件逻辑，保持脚本玩法与素材不变。
 * 用法：<script src="game-redear.js"></script>，页面提供 #game 容器并设 data-asset-root="./"
 * 接口：window.RedEarGame.mount(target, {assetRoot}) / makeGame / PALETTE / REGIONS
 * 也可显式调用 RedEarGame.mount('#game', { assetRoot: './' })。
 * 素材：与 run-redear.html 同级的 textures/ 文件夹（与 icecream 包结构一致）。
 * 区域判定：HTTP 下用 textures/redear-regions.png 像素遮罩；file:// 下自动退化为多边形模式。
 * 眼睛保护：羽冠遮罩包住了整只眼睛，上色时统一绕开 EYE_GUARDS，避免把眼睛涂掉。
 */

/* ===== 红耳鹎填色 · 组件主体 ===== */
(function (global) {
  "use strict";

  /* ===== 区域数据（坐标基于 900x1350 线稿） ===== */
  var REGION_DATA = [{"id":1,"key":"crest","name":"羽冠","answer":"black","polys":[[[272,460],[272,457],[270,456],[292,419],[290,418],[298,410],[294,409],[304,394],[300,393],[308,383],[304,380],[312,376],[308,374],[316,368],[314,365],[318,365],[316,357],[322,359],[318,354],[322,354],[318,342],[329,350],[326,332],[334,341],[335,312],[342,329],[342,313],[346,300],[348,313],[350,314],[352,291],[364,240],[365,236],[368,237],[374,226],[376,254],[378,237],[386,236],[382,246],[378,245],[382,270],[387,288],[384,264],[387,242],[390,282],[402,328],[408,336],[410,331],[438,367],[446,383],[439,386],[436,382],[431,382],[436,390],[434,398],[402,414],[402,417],[398,418],[404,420],[401,422],[372,432],[367,432],[366,427],[377,424],[384,417],[386,399],[373,384],[355,384],[344,393],[341,402],[328,402],[314,410],[310,419],[310,435]]]},{"id":2,"key":"ear","name":"眼后斑","answer":"red","polys":[[[328,436],[310,434],[310,419],[314,410],[328,402],[341,402],[344,417],[355,426],[366,427],[366,430],[359,434]]]},{"id":3,"key":"cheek","name":"脸颊","answer":"white","polys":[[[339,474],[291,470],[296,454],[294,453],[329,440],[366,438],[380,434],[386,437],[380,448],[370,458]],[[284,480],[267,476],[268,470],[266,469],[270,460],[285,454],[288,455],[284,458],[288,459],[284,464],[288,464]],[[309,484],[292,482],[290,470],[334,475]],[[298,446],[296,445],[309,436],[324,437]]]},{"id":4,"key":"band","name":"胸侧横带","answer":"black","polys":[[[551,840],[514,793],[506,788],[494,757],[440,669],[443,666],[446,669],[474,720],[520,790],[557,832],[558,830],[530,798],[486,734],[436,646],[418,593],[431,570],[446,621],[474,677],[522,751],[572,814],[572,822],[560,838],[558,836]],[[581,816],[568,805],[528,755],[488,694],[456,634],[440,594],[438,585],[441,582],[450,594],[446,594],[446,599],[458,619],[456,624],[500,702],[532,750],[580,808]],[[420,578],[416,578],[412,572],[412,541],[415,534],[420,533],[422,528],[436,522],[436,512],[441,508],[446,514],[440,525],[436,526],[432,558],[424,568]],[[600,850],[568,840],[572,833],[578,830],[579,822],[582,829],[598,841]],[[596,832],[586,823],[586,808],[594,808],[606,825],[600,828],[587,816],[598,829]],[[424,516],[422,515],[420,506],[424,502],[414,496],[424,494],[427,500],[428,495],[432,495],[430,492],[432,490],[438,504],[432,506]],[[441,542],[438,538],[440,532],[453,510],[458,512]],[[440,582],[436,572],[437,556],[442,556],[442,580]],[[504,890],[502,889],[515,868],[518,871]],[[434,654],[428,642],[430,640],[436,651]]]},{"id":5,"key":"throat","name":"喉与腹","answer":"white","polys":[[[497,882],[472,870],[464,870],[454,862],[452,866],[442,856],[440,858],[418,846],[414,848],[402,838],[401,842],[388,826],[384,830],[366,814],[365,818],[324,772],[300,739],[278,694],[264,631],[264,615],[272,598],[268,597],[270,589],[266,593],[265,604],[265,584],[260,594],[260,571],[264,566],[256,573],[264,553],[254,564],[254,553],[250,555],[258,531],[257,530],[250,536],[258,519],[258,516],[254,516],[260,508],[256,508],[260,495],[256,495],[266,474],[285,480],[288,487],[294,489],[276,504],[288,501],[274,516],[268,528],[270,532],[278,524],[276,522],[284,511],[298,501],[291,500],[292,498],[288,496],[297,490],[299,496],[306,496],[301,500],[312,498],[349,498],[375,490],[393,478],[398,459],[418,452],[415,450],[403,456],[393,456],[388,450],[391,444],[396,443],[392,443],[396,434],[390,440],[390,436],[403,424],[418,419],[404,420],[441,410],[444,411],[438,420],[422,424],[412,433],[432,424],[454,421],[444,435],[434,475],[433,472],[430,475],[432,490],[428,492],[427,484],[424,494],[414,493],[406,516],[406,534],[408,516],[415,496],[418,499],[412,510],[408,534],[406,538],[403,532],[400,536],[406,544],[404,568],[411,592],[406,568],[408,544],[414,596],[410,597],[405,608],[402,605],[399,614],[396,613],[392,626],[383,614],[382,617],[392,636],[392,628],[396,626],[398,619],[414,603],[426,645],[450,691],[492,757],[504,788],[514,793],[548,833],[548,840],[551,842],[554,840],[541,858],[535,850],[532,856],[530,850],[532,858],[524,866],[526,860],[523,856],[518,860],[514,854],[511,858],[508,842],[506,840],[506,852],[504,846],[491,832],[500,845],[502,862],[506,865]],[[580,808],[522,733],[478,662],[459,622],[472,638],[466,636],[480,648],[474,648],[526,708],[552,745],[580,788],[580,796],[574,791]],[[349,496],[306,495],[345,480],[386,452],[396,459],[395,464],[366,469],[394,466],[390,478],[375,488]],[[360,581],[373,556],[376,561],[371,570],[385,548],[388,554],[394,548],[400,534],[399,530],[389,548],[385,542],[379,552],[377,548],[374,555],[370,554],[364,561],[356,576],[356,580]],[[320,706],[302,678],[292,642],[292,660],[298,679],[306,693]],[[324,701],[324,685],[330,688],[334,686],[334,674],[338,672],[342,664],[341,658],[335,672],[333,670],[332,674],[328,667],[330,685],[322,679],[322,697],[312,689]],[[278,655],[276,614],[272,626],[272,646]],[[270,619],[291,574],[272,603],[268,614]],[[428,642],[416,609],[420,606],[430,637]],[[418,524],[417,522],[414,522],[414,517],[421,498],[424,502],[420,506],[422,515],[428,514],[430,519],[422,516]],[[344,662],[354,646],[356,629],[360,630],[354,624],[352,643],[344,655]],[[441,668],[434,655],[436,652],[444,666]],[[366,596],[364,582],[360,596],[363,592]],[[272,539],[278,534],[279,530],[270,538]],[[432,433],[430,431],[434,426],[428,431]]]},{"id":6,"key":"upper","name":"上体","answer":"brown","polys":[[[627,842],[594,766],[564,718],[540,688],[520,642],[518,641],[536,690],[554,708],[580,747],[615,822],[562,730],[526,691],[512,668],[520,688],[548,721],[552,721],[562,736],[608,818],[558,740],[502,674],[452,601],[454,595],[448,589],[448,585],[451,586],[452,584],[446,580],[440,543],[443,542],[445,548],[450,543],[451,538],[456,539],[456,529],[452,524],[457,512],[484,528],[510,553],[534,586],[558,628],[582,679],[604,733],[622,802],[625,822],[620,806],[612,797],[626,832]],[[630,1276],[620,1264],[610,1244],[592,1184],[585,1148],[652,1167],[654,1182],[644,1239],[638,1264]],[[621,976],[610,972],[586,888],[588,908],[607,972],[598,968],[582,910],[576,881],[579,876],[584,878],[580,869],[585,870],[586,865],[588,868],[590,865],[576,856],[584,866],[579,866],[577,862],[574,865],[575,872],[571,870],[567,874],[554,870],[534,874],[530,872],[536,866],[539,868],[550,856],[555,854],[567,842],[600,854],[602,851],[604,861],[601,860],[600,864],[604,888],[599,880],[598,882]],[[676,1282],[672,1273],[676,1260],[676,1242],[674,1240],[672,1272],[662,1264],[652,1218],[656,1184],[664,1205],[657,1168],[664,1170],[672,1212],[672,1201],[666,1171],[676,1173],[684,1210],[688,1252],[684,1270]],[[617,1282],[602,1268],[594,1247],[582,1176],[584,1169],[583,1168],[582,1170],[580,1166],[578,1146],[582,1147],[602,1230],[620,1270]],[[644,904],[630,894],[607,850],[638,882]],[[618,798],[590,731],[553,682],[588,736]],[[548,688],[552,678],[550,661],[544,642],[536,630],[546,657]],[[578,786],[535,720],[560,752],[576,778]],[[609,844],[594,832],[599,830],[610,840]],[[609,888],[608,870],[618,882],[610,884]],[[613,844],[601,828],[606,827],[614,841]],[[623,860],[612,850],[614,848],[618,849]]]},{"id":7,"key":"undertail","name":"尾下覆羽","answer":"red","polys":[[[593,968],[536,951],[528,919],[518,902],[523,892],[530,896],[530,899],[546,928],[540,912],[532,899],[530,895],[534,893],[530,890],[550,894],[539,886],[538,888],[524,886],[524,890],[517,890],[516,887],[520,880],[529,878],[531,886],[533,876],[548,874],[561,874],[566,879],[558,886],[550,887],[557,892],[560,892],[562,886],[570,891],[576,929],[578,912]]]},{"id":8,"key":"beak_foot","name":"嘴与脚","answer":"black","polys":[[[420,412],[420,408],[440,400],[451,400],[456,396],[445,394],[442,398],[442,392],[446,388],[484,390],[510,403],[495,400],[462,402],[467,390],[461,402]],[[394,914],[393,908],[388,912],[368,906],[360,906],[348,912],[346,908],[336,907],[341,902],[335,904],[328,899],[335,898],[346,902],[345,898],[336,895],[344,894],[352,899],[348,902],[350,904],[353,902],[358,898],[344,891],[351,890],[362,894],[358,891],[361,890],[366,894],[365,890],[352,886],[362,884],[370,889],[370,894],[376,900],[394,904]],[[323,896],[262,879],[266,876],[324,892],[393,854],[398,850],[392,845],[394,844],[406,851],[365,876],[351,880],[342,888]],[[372,888],[364,881],[366,880],[413,852],[422,858]],[[495,910],[488,907],[488,904],[514,865],[521,868],[523,864],[524,867]],[[288,968],[270,945],[272,932],[278,922],[282,924],[274,937],[274,946],[280,954],[288,934],[294,934],[302,927],[292,948]],[[443,418],[440,418],[448,410],[440,410],[445,408],[478,404],[506,405]],[[522,948],[492,939],[498,932],[499,924],[520,935]],[[485,936],[480,932],[472,934],[469,926],[462,923],[464,922],[473,926],[475,924],[454,916],[471,918],[484,924],[488,930]],[[419,934],[417,922],[425,920],[426,922],[422,924],[442,923],[442,928]],[[347,940],[340,926],[336,924],[336,915],[332,912],[336,910],[344,911],[342,920],[352,935]],[[449,940],[444,936],[449,930],[463,926],[468,929],[468,932],[455,934]],[[413,914],[408,914],[406,906],[406,912],[400,914],[398,903],[410,904],[414,909]],[[412,938],[409,932],[400,928],[412,924],[416,927],[416,935]],[[514,910],[508,902],[513,892],[522,898],[517,902],[514,902]],[[390,952],[390,945],[394,935],[398,932],[406,932],[394,944]],[[504,890],[518,871],[515,868],[502,889]],[[492,932],[483,920],[474,916],[487,918],[494,927]],[[491,920],[480,912],[483,910],[492,912],[494,918]],[[444,928],[446,920],[454,918],[458,922]],[[302,958],[294,954],[296,948],[304,951]],[[327,928],[322,925],[331,916],[332,924]],[[310,938],[304,934],[308,928],[314,929]],[[304,948],[298,945],[302,938],[308,940]],[[438,950],[438,941],[446,940],[448,942]],[[321,918],[314,917],[322,910],[327,912]],[[297,900],[291,898],[284,892],[300,896]],[[316,928],[310,924],[312,920],[320,921]],[[329,910],[324,908],[327,904],[320,904],[326,902],[333,906]]]}];

  var ART_W = 900;
  var ART_H = 1350;

  /* ===== 眼睛保护区（900x1350 线稿坐标）=====
   * 羽冠遮罩把整只眼睛也包了进去，直接填色会把眼白和高光一起盖掉，鸟就“瞎”了。
   * 这里圈出眼睛外轮廓的范围，任何区块上色都绕开它；多边形模式则在填完后把这块挖空。
   */
  var EYE_GUARDS = [{ cx: 364, cy: 405, rx: 23, ry: 22 }];

  function inEyeGuard(x, y) {
    for (var i = 0; i < EYE_GUARDS.length; i++) {
      var g = EYE_GUARDS[i];
      var dx = (x - g.cx) / g.rx;
      var dy = (y - g.cy) / g.ry;
      if (dx * dx + dy * dy <= 1) return true;
    }
    return false;
  }

  function guardPath(c, g) {
    c.save();
    c.beginPath();
    c.translate(g.cx, g.cy);
    c.scale(g.rx, g.ry);
    c.arc(0, 0, 1, 0, Math.PI * 2);
    c.restore();
  }

  var PALETTE = [
    { key: "black", name: "黑色", hex: "#292524" },
    { key: "red", name: "红色", hex: "#e3111f" },
    { key: "white", name: "白色", hex: "#ece7de" },
    { key: "brown", name: "棕褐色", hex: "#6d5537" },
    { key: "orange", name: "橙红色", hex: "#d2691e" }
  ];

  /* 文案：卡片 1（开始上色前）、卡片 2（涂羽冠 / 眼后斑时）、卡片 3（判定结束弹窗） */
  var CARD_BEFORE = {
    title: "红耳鹎长什么样？",
    text: "红耳鹎头顶有一簇高耸的黑色冠羽，像一顶小尖帽；眼后有一撮鲜红色耳斑，是它最醒目的标志；脸颊白色，上体棕褐色，喉白，胸侧有黑色横带，尾下覆羽红色，嘴和脚黑色。这些色块组合起来，就是野外识别它的关键。"
  };
  var CARD_DURING = {
    title: "红耳朵和飞机头有什么用？",
    text: "红耳鹎的黑色冠羽和红色耳斑不只是好看，在求偶和群体交流中能传递信号。它活泼好动，常成群在树冠层活动，叫声清脆多变，有时像连续的哨音。它主要吃果实、浆果和昆虫，城市公园、校园绿地都能见到。"
  };
  var CARD_AFTER = {
    title: "城市里的红耳鹎",
    text: "红耳鹎是南方常见的留鸟，喜欢公园、校园、居民区等有树有果的地方。它不怕人，常成群活动，繁殖期会用草茎、细根在树丛里筑杯状巢。它吃浆果和昆虫，对城市环境适应得很好。你涂出的每一块颜色，都是它真实生活的一部分。"
  };

  var ACH_DESC = {
    "鸟会画师": "8 个区域全部涂对，红耳鹎都想跟你学画画。",
    "抽象派大师": "涂对的区域不超过 3 个，这只红耳鹎有点看不懂自己。",
    "腮红涂歪了一点点": "颜色对了一大半，就差腮红那一小笔。"
  };

  var TEMPLATE = [
    '<div class="reb-top">',
    '  <div class="reb-title">红耳鹎填色</div>',
    '  <div class="reb-hint">先选下面的颜色，再点线稿里的区块上色；同一个区块可以反复改色</div>',
    '</div>',
    '<div class="reb-stage">',
    '  <canvas class="reb-canvas" width="' + ART_W + '" height="' + ART_H + '"></canvas>',
    '  <div class="reb-tip">正在加载线稿…</div>',
    '</div>',
    '<div class="reb-bar">',
    '  <div class="reb-swatches"></div>',
    '  <div class="reb-progress">已涂 0/8</div>',
    '  <button class="reb-done-btn" type="button" disabled>完成</button>',
    '</div>',
    '<div class="reb-note" hidden>',
    '  <h4></h4><p></p>',
    '  <button type="button" data-role="note-ok">知道了</button>',
    '</div>',
    '<div class="reb-veil" data-role="intro">',
    '  <div class="reb-modal">',
    '    <h2>红耳鹎填色</h2>',
    '    <p>这是一只还没上色的红耳鹎。<br>它对自己现在灰扑扑的样子很不满意。<br>请你替它上色吧！</p>',
    '    <button class="btn" type="button" data-role="start">开始上色</button>',
    '  </div>',
    '</div>',
    '<div class="reb-veil" data-role="result" hidden>',
    '  <div class="reb-modal reb-result">',
    '    <img class="reb-done-img" alt="上完色的红耳鹎" />',
    '    <h2>上色完成！你对它的了解程度：<b class="reb-score">0/8</b></h2>',
    '    <div class="reb-ach">',
    '      <img alt="" /><div><b></b><span></span></div>',
    '    </div>',
    '    <div class="reb-know"></div>',
    '    <div style="text-align:center"><button class="btn" type="button" data-role="again">重新开始</button></div>',
    '  </div>',
    '</div>'
  ].join("\n");

  function hexToRgb(hex) {
    var v = hex.replace("#", "");
    return {
      r: parseInt(v.substr(0, 2), 16),
      g: parseInt(v.substr(2, 2), 16),
      b: parseInt(v.substr(4, 2), 16)
    };
  }

  function paletteByKey(key) {
    for (var i = 0; i < PALETTE.length; i++) if (PALETTE[i].key === key) return PALETTE[i];
    return PALETTE[0];
  }

  function loadImage(src) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error("图片加载失败：" + src)); };
      img.src = src;
    });
  }

  function pointInPoly(x, y, poly) {
    var inside = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var xi = poly[i][0], yi = poly[i][1];
      var xj = poly[j][0], yj = poly[j][1];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }

  function makeGame(host, options) {
    options = options || {};
    var assetRoot = options.assetRoot || host.getAttribute("data-asset-root") || "../";

    var MASK_DATA = "data:image/png;base64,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";

    var assets = {
      line: assetRoot + "textures/红耳鹎+线稿+分区.png",
      mask: MASK_DATA,
      done: assetRoot + "textures/红耳鹎+鸟+成鸟1.jpg",
      ach: {
        "鸟会画师": assetRoot + "textures/红耳鹎+成就+鸟会画师.png",
        "抽象派大师": assetRoot + "textures/红耳鹎+成就+抽象派大师.png",
        "腮红涂歪了一点点": assetRoot + "textures/红耳鹎+成就+腮红涂歪了一点点.png"
      }
    };

    var app = document.createElement("div");
    app.className = "reb-app";
    app.innerHTML = TEMPLATE;
    host.appendChild(app);

    var canvas = app.querySelector(".reb-canvas");
    var ctx = canvas.getContext("2d");
    var stage = app.querySelector(".reb-stage");
    var tipEl = app.querySelector(".reb-tip");
    var swatchWrap = app.querySelector(".reb-swatches");
    var progressEl = app.querySelector(".reb-progress");
    var doneBtn = app.querySelector(".reb-done-btn");
    var noteEl = app.querySelector(".reb-note");
    var noteTitle = noteEl.querySelector("h4");
    var noteText = noteEl.querySelector("p");
    var introVeil = app.querySelector('[data-role="intro"]');
    var resultVeil = app.querySelector('[data-role="result"]');
    var resultCard = resultVeil.querySelector(".reb-modal");
    var doneImg = resultCard.querySelector(".reb-done-img");
    var scoreEl = resultCard.querySelector(".reb-score");
    var achImg = resultCard.querySelector(".reb-ach img");
    var achName = resultCard.querySelector(".reb-ach b");
    var achDesc = resultCard.querySelector(".reb-ach span");
    var knowEl = resultCard.querySelector(".reb-know");

    var fillCanvas = document.createElement("canvas");
    fillCanvas.width = ART_W;
    fillCanvas.height = ART_H;
    var fillCtx = fillCanvas.getContext("2d", { willReadFrequently: true });
    var fillData = fillCtx.createImageData(ART_W, ART_H);

    var st = {
      mode: "mask",
      ids: null,
      bbox: [],
      tint: [],
      lineImg: null,
      selected: "black",
      painted: {},
      hover: 0,
      ready: false,
      finished: false,
      showedDuringNote: false,
      destroyed: false
    };

    var ro = null;
    var bound = {};

    /* ---------- 配色块 ---------- */
    PALETTE.forEach(function (p, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "reb-swatch" + (i === 0 ? " is-on" : "");
      b.title = p.name;
      b.setAttribute("aria-label", p.name);
      b.setAttribute("aria-pressed", i === 0 ? "true" : "false");
      var dot = document.createElement("i");
      dot.style.background = p.hex;
      var label = document.createElement("span");
      label.textContent = p.name;
      b.appendChild(dot);
      b.appendChild(label);
      b.addEventListener("click", function () { selectColor(p.key); });
      swatchWrap.appendChild(b);
    });

    function selectColor(key) {
      st.selected = key;
      var list = swatchWrap.querySelectorAll(".reb-swatch");
      for (var i = 0; i < list.length; i++) {
        var on = PALETTE[i].key === key;
        list[i].classList.toggle("is-on", on);
        list[i].setAttribute("aria-pressed", on ? "true" : "false");
      }
      setTip("已选「" + paletteByKey(key).name + "」，点线稿里的区块上色");
    }

    function setTip(text) {
      tipEl.textContent = text;
    }

    /* ---------- 尺寸自适应 ---------- */
    function fit() {
      if (!stage || !canvas || st.destroyed) return;
      var w = stage.clientWidth - 6;
      var h = stage.clientHeight - 6;
      if (w <= 0 || h <= 0) return;
      var s = Math.min(w / ART_W, h / ART_H);
      canvas.style.width = Math.max(120, Math.floor(ART_W * s)) + "px";
      canvas.style.height = Math.max(180, Math.floor(ART_H * s)) + "px";
    }

    /* ---------- 区域遮罩 ---------- */
    function loadMask() {
      return loadImage(assets.mask).then(function (img) {
        var c = document.createElement("canvas");
        c.width = ART_W;
        c.height = ART_H;
        var cx = c.getContext("2d", { willReadFrequently: true });
        cx.drawImage(img, 0, 0, ART_W, ART_H);
        var data = cx.getImageData(0, 0, ART_W, ART_H).data; // file:// 打开时可能抛安全错误
        var ids = new Uint8Array(ART_W * ART_H);
        for (var i = 0, n = ids.length; i < n; i++) ids[i] = data[i * 4];
        return ids;
      });
    }

    function computeBBox(ids) {
      var out = [];
      var i;
      for (i = 0; i < REGION_DATA.length; i++) out.push({ x0: 1e9, y0: 1e9, x1: -1, y1: -1, n: 0 });
      for (var y = 0; y < ART_H; y++) {
        var row = y * ART_W;
        for (var x = 0; x < ART_W; x++) {
          var id = ids[row + x];
          if (!id) continue;
          var b = out[id - 1];
          if (!b) continue;
          if (x < b.x0) b.x0 = x;
          if (x > b.x1) b.x1 = x;
          if (y < b.y0) b.y0 = y;
          if (y > b.y1) b.y1 = y;
          b.n++;
        }
      }
      return out;
    }

    function buildTints(ids, bbox) {
      var list = [];
      for (var k = 0; k < bbox.length; k++) {
        var b = bbox[k];
        if (!b || b.n === 0) { list.push(null); continue; }
        var w = b.x1 - b.x0 + 1;
        var h = b.y1 - b.y0 + 1;
        var c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        var cx = c.getContext("2d");
        var im = cx.createImageData(w, h);
        var d = im.data;
        for (var y = b.y0; y <= b.y1; y++) {
          var row = y * ART_W;
          for (var x = b.x0; x <= b.x1; x++) {
            if (ids[row + x] === k + 1 && !inEyeGuard(x, y)) {
              var p = ((y - b.y0) * w + (x - b.x0)) * 4;
              d[p] = 255; d[p + 1] = 206; d[p + 2] = 92; d[p + 3] = 96;
            }
          }
        }
        cx.putImageData(im, 0, 0);
        list.push(c);
      }
      return list;
    }

    /* ---------- 命中测试 ---------- */
    function pickId(px, py) {
      if (st.mode === "mask" && st.ids) {
        var x = Math.round(px);
        var y = Math.round(py);
        if (x < 0 || y < 0 || x >= ART_W || y >= ART_H) return 0;
        var id = st.ids[y * ART_W + x];
        if (id) return id;
        for (var r = 1; r <= 12; r++) {
          for (var dy = -r; dy <= r; dy++) {
            for (var dx = -r; dx <= r; dx++) {
              if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
              var xx = x + dx;
              var yy = y + dy;
              if (xx < 0 || yy < 0 || xx >= ART_W || yy >= ART_H) continue;
              var v = st.ids[yy * ART_W + xx];
              if (v) return v;
            }
          }
        }
        return 0;
      }
      for (var i = 0; i < REGION_DATA.length; i++) {
        var polys = REGION_DATA[i].polys;
        for (var j = 0; j < polys.length; j++) {
          if (pointInPoly(px, py, polys[j])) return REGION_DATA[i].id;
        }
      }
      return 0;
    }

    function regionById(id) {
      for (var i = 0; i < REGION_DATA.length; i++) if (REGION_DATA[i].id === id) return REGION_DATA[i];
      return null;
    }

    /* ---------- 上色 ---------- */
    function clearFill() {
      fillData = fillCtx.createImageData(ART_W, ART_H);
      fillCtx.clearRect(0, 0, ART_W, ART_H);
      redraw();
    }

    function drawPolyFills() {
      fillCtx.globalCompositeOperation = "source-over";
      fillCtx.clearRect(0, 0, ART_W, ART_H);
      for (var id in st.painted) {
        if (!Object.prototype.hasOwnProperty.call(st.painted, id)) continue;
        var reg = regionById(Number(id));
        if (!reg) continue;
        fillCtx.fillStyle = paletteByKey(st.painted[id]).hex;
        for (var j = 0; j < reg.polys.length; j++) {
          var poly = reg.polys[j];
          fillCtx.beginPath();
          fillCtx.moveTo(poly[0][0], poly[0][1]);
          for (var k = 1; k < poly.length; k++) fillCtx.lineTo(poly[k][0], poly[k][1]);
          fillCtx.closePath();
          fillCtx.fill();
        }
      }
      // 多边形是粗略勾的，会把眼睛也圈进去 → 填完后把眼睛挖空，保证眼睛始终露出来
      fillCtx.globalCompositeOperation = "destination-out";
      fillCtx.fillStyle = "#000";
      for (var e = 0; e < EYE_GUARDS.length; e++) {
        guardPath(fillCtx, EYE_GUARDS[e]);
        fillCtx.fill();
      }
      fillCtx.globalCompositeOperation = "source-over";
    }

    function paintRegion(id, key) {
      var rgb = hexToRgb(paletteByKey(key).hex);
      if (st.mode === "mask" && st.ids) {
        var b = st.bbox[id - 1];
        if (!b || b.n === 0) return;
        var d = fillData.data;
        for (var y = b.y0; y <= b.y1; y++) {
          var row = y * ART_W;
          for (var x = b.x0; x <= b.x1; x++) {
            if (st.ids[row + x] === id && !inEyeGuard(x, y)) {
              var p = (row + x) * 4;
              d[p] = rgb.r; d[p + 1] = rgb.g; d[p + 2] = rgb.b; d[p + 3] = 255;
            }
          }
        }
        fillCtx.putImageData(fillData, 0, 0, b.x0, b.y0, b.x1 - b.x0 + 1, b.y1 - b.y0 + 1);
      } else {
        drawPolyFills();
      }
    }

    /* ---------- 绘制 ---------- */
    function redraw() {
      if (st.destroyed || !ctx) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, ART_W, ART_H);
      ctx.fillStyle = "#fffdf7";
      ctx.fillRect(0, 0, ART_W, ART_H);
      if (st.lineImg) ctx.drawImage(st.lineImg, 0, 0, ART_W, ART_H);
      // 正片叠底：颜色压在纸面细节上，羽毛线条与明暗不会被色块盖住
      if (st.lineImg) ctx.globalCompositeOperation = "multiply";
      ctx.drawImage(fillCanvas, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      if (st.lineImg) ctx.drawImage(st.lineImg, 0, 0, ART_W, ART_H);
      if (st.hover && st.tint[st.hover - 1]) {
        var b = st.bbox[st.hover - 1];
        ctx.drawImage(st.tint[st.hover - 1], b.x0, b.y0);
      }
    }

    /* ---------- 进度与判定 ---------- */
    function paintedCount() {
      return Object.keys(st.painted).length;
    }

    function updateProgress() {
      var n = paintedCount();
      progressEl.textContent = "已涂 " + n + "/" + REGION_DATA.length;
      var ok = n >= REGION_DATA.length;
      doneBtn.disabled = !ok;
      doneBtn.classList.toggle("is-on", ok);
    }

    function showNote(card) {
      noteTitle.textContent = card.title;
      noteText.textContent = card.text;
      noteEl.hidden = false;
    }

    function hideNote() {
      noteEl.hidden = true;
    }

    function buildKnowledge() {
      knowEl.innerHTML = "";
      [CARD_AFTER].forEach(function (card) {
        var h = document.createElement("h3");
        h.textContent = card.title;
        var p = document.createElement("p");
        p.textContent = card.text;
        knowEl.appendChild(h);
        knowEl.appendChild(p);
      });
    }

    function finish() {
      if (st.finished) return;
      var correct = 0;
      for (var i = 0; i < REGION_DATA.length; i++) {
        var r = REGION_DATA[i];
        if (st.painted[r.id] === r.answer) correct++;
      }
      st.finished = true;
      var name = correct === REGION_DATA.length
        ? "鸟会画师"
        : (correct <= 3 ? "抽象派大师" : "腮红涂歪了一点点");
      scoreEl.textContent = correct + "/" + REGION_DATA.length;
      achName.textContent = name;
      achDesc.textContent = ACH_DESC[name];
      achImg.src = assets.ach[name];
      achImg.alt = name;
      doneImg.src = assets.done;
      hideNote();
      resultVeil.hidden = false;
    }

    function restart() {
      st.painted = {};
      st.finished = false;
      st.hover = 0;
      clearFill();
      updateProgress();
      resultVeil.hidden = true;
      setTip("选择颜色，点击线稿里的区块上色");
      redraw();
    }

    /* ---------- 指针事件 ---------- */
    function posOf(ev) {
      var rect = canvas.getBoundingClientRect();
      var src = ev.touches && ev.touches.length ? ev.touches[0] : ev;
      return {
        x: ((src.clientX - rect.left) / rect.width) * ART_W,
        y: ((src.clientY - rect.top) / rect.height) * ART_H
      };
    }

    function onDown(ev) {
      if (!st.ready || st.finished) return;
      ev.preventDefault();
      var p = posOf(ev);
      if (inEyeGuard(p.x, p.y)) {
        st.hover = 0;
        redraw();
        setTip("这里是红耳鹎的眼睛，不用上色，它会一直露出来");
        return;
      }
      var id = pickId(p.x, p.y);
      if (!id) {
        setTip("这里没有可以填色的区块，点在线稿围出的区域里试试");
        return;
      }
      var reg = regionById(id);
      st.painted[id] = st.selected;
      paintRegion(id, st.selected);
      updateProgress();
      st.hover = 0;
      redraw();
      setTip("「" + reg.name + "」涂好了，已涂 " + paintedCount() + "/" + REGION_DATA.length);

      if (!st.showedDuringNote && (reg.key === "crest" || reg.key === "ear")) {
        st.showedDuringNote = true;
        showNote(CARD_DURING);
      }
      if (paintedCount() >= REGION_DATA.length) {
        setTip("8 个区块都涂好了，点右下角「完成」看看成绩吧");
      }
    }

    function onMove(ev) {
      if (!st.ready || st.finished) return;
      if (ev.pointerType && ev.pointerType !== "mouse") return;
      var p = posOf(ev);
      if (inEyeGuard(p.x, p.y)) {
        if (st.hover) {
          st.hover = 0;
          redraw();
        }
        setTip("红耳鹎的眼睛，不用上色");
        return;
      }
      var id = pickId(p.x, p.y);
      if (id === st.hover) return;
      st.hover = id;
      redraw();
      var reg = id ? regionById(id) : null;
      if (reg) setTip("这里是「" + reg.name + "」" + (st.painted[id] ? "（已涂色，可点击改色）" : ""));
    }

    function onLeave() {
      if (st.hover) {
        st.hover = 0;
        redraw();
      }
    }

    function onStart() {
      introVeil.hidden = true;
      if (!st.ready) {
        setTip("线稿还在加载，请稍等一下…");
        return;
      }
      showNote(CARD_BEFORE);
    }

    function bind() {
      bound.down = onDown;
      bound.move = onMove;
      bound.leave = onLeave;
      if (global.PointerEvent) {
        canvas.addEventListener("pointerdown", bound.down, { passive: false });
        canvas.addEventListener("pointermove", bound.move);
        canvas.addEventListener("pointerleave", bound.leave);
      } else {
        canvas.addEventListener("mousedown", bound.down);
        canvas.addEventListener("mousemove", bound.move);
        canvas.addEventListener("mouseleave", bound.leave);
        canvas.addEventListener("touchstart", bound.down, { passive: false });
      }

      bound.start = onStart;
      bound.done = finish;
      bound.again = restart;
      bound.noteOk = hideNote;
      app.querySelector('[data-role="start"]').addEventListener("click", bound.start);
      doneBtn.addEventListener("click", bound.done);
      resultCard.querySelector('[data-role="again"]').addEventListener("click", bound.again);
      noteEl.querySelector('[data-role="note-ok"]').addEventListener("click", bound.noteOk);

      bound.resize = fit;
      global.addEventListener("resize", bound.resize);
      if (typeof global.ResizeObserver === "function") {
        ro = new global.ResizeObserver(fit);
        ro.observe(stage);
      }
    }

    /* ---------- 初始化 ---------- */
    function init() {
      fit();
      bind();
      buildKnowledge();
      updateProgress();
      setTip("正在加载线稿…");

      var maskPromise = loadMask().then(function (ids) {
        st.ids = ids;
        st.bbox = computeBBox(ids);
        st.tint = buildTints(ids, st.bbox);
        st.mode = "mask";
      }).catch(function (err) {
        // 直接双击 html（file://）时浏览器禁止读像素，退化为按多边形填色
        console.warn("[红耳鹎填色] 区域图读取失败，改用多边形模式：", err && err.message);
        st.mode = "polygon";
      });

      Promise.all([loadImage(assets.line), maskPromise]).then(function (res) {
        if (st.destroyed) return;
        st.lineImg = res[0];
        st.ready = true;
        fit();
        redraw();
        if (st.mode === "polygon") {
          setTip("提示：直接双击打开时改用简易填色；用本地服务器打开效果更好");
        } else {
          setTip("选择颜色，点击线稿里的区块上色");
        }
      }).catch(function (err) {
        setTip("图片资源加载失败，请检查 images / data 文件夹");
        console.error(err);
      });
    }

    function destroy() {
      if (st.destroyed) return;
      st.destroyed = true;
      if (global.PointerEvent) {
        canvas.removeEventListener("pointerdown", bound.down);
        canvas.removeEventListener("pointermove", bound.move);
        canvas.removeEventListener("pointerleave", bound.leave);
      } else {
        canvas.removeEventListener("mousedown", bound.down);
        canvas.removeEventListener("mousemove", bound.move);
        canvas.removeEventListener("mouseleave", bound.leave);
        canvas.removeEventListener("touchstart", bound.down);
      }
      global.removeEventListener("resize", bound.resize);
      if (ro) { ro.disconnect(); ro = null; }
      if (app.parentNode) app.parentNode.removeChild(app);
      ctx = null;
      canvas = null;
      st.ids = null;
      st.tint = [];
      st.lineImg = null;
    }

    init();

    return {
      init: init,
      destroy: destroy,
      restart: restart,
      get paintedCount() { return paintedCount(); },
      get finished() { return st.finished; }
    };
  }

  global.RedEarBulbul = {
    mount: function (target, options) {
      var host = typeof target === "string" ? document.querySelector(target) : target;
      if (!host) throw new Error("找不到挂载容器");
      host.innerHTML = "";
      return makeGame(host, options);
    },
    makeGame: makeGame,
    PALETTE: PALETTE,
    REGIONS: REGION_DATA
  };

  // desktop icecream 格式：同时支持 #game 与 #redear-bulbul-root 自动挂载
  // data-asset-root 指向本文件夹（textures/ 与 run-redear.html 同级）
  global.RedEarGame = global.RedEarBulbul;
  document.addEventListener("DOMContentLoaded", function () {
    var host = document.getElementById("game") || document.getElementById("redear-bulbul-root");
    if (!host) return;
    if (host.getAttribute("data-auto") === "off") return;
    makeGame(host, { assetRoot: host.getAttribute("data-asset-root") || "./" });
  });
})(window);

