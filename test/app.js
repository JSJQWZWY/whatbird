/* ============================================================
 * 鸟人测试 · 交互层
 * ------------------------------------------------------------
 * 纯原生 JS，不依赖构建工具与 ES Module，
 * 直接放在 GitHub Pages / 本地 http.server 下都能运行。
 * 结构：状态 → 题目渲染 → 计分 → 结果渲染。
 * ============================================================ */
(function () {
  "use strict";

  var DATA = window.BIRD_TEST;
  if (!DATA) {
    console.error("[鸟人测试] 没有找到 data.js，请确认 test/data.js 已加载。");
    return;
  }

  var questions = DATA.questions;
  var birds = DATA.birds;
  var answers = new Array(questions.length).fill(null);
  var index = 0;
  var locked = false;
  var revealTimer = 0;
  var advanceTimer = 0;
  var isFile = window.location.protocol === "file:";

  /* 这三个游戏的脚本是本地 ES Module，file:// 下会被浏览器 CORS 拦截；
     其余四个（乌鸫 / 斑鱼狗 / 斑文鸟 / 红耳鹎）可直接双击运行。 */
  var NEEDS_SERVER = { myna: 1, wagtail: 1, spotteddove: 1 };

  if (isFile) document.documentElement.setAttribute("data-file-mode", "1");

  /* ---------- DOM ---------- */
  var screens = {
    intro: document.getElementById("screen-intro"),
    quiz: document.getElementById("screen-quiz"),
    reveal: document.getElementById("screen-reveal"),
    result: document.getElementById("screen-result")
  };
  var el = {
    start: document.getElementById("start-btn"),
    qIndex: document.getElementById("q-index"),
    qTotal: document.getElementById("q-total"),
    qBar: document.getElementById("q-bar"),
    qText: document.getElementById("q-text"),
    options: document.getElementById("options"),
    back: document.getElementById("back-btn"),
    revealText: document.getElementById("reveal-text"),
    resultCard: document.getElementById("result-card"),
    resultImg: document.getElementById("result-img"),
    resultNo: document.getElementById("result-no"),
    resultTitle: document.getElementById("result-title"),
    resultDesc: document.getElementById("result-desc"),
    resultHowto: document.getElementById("result-howto"),
    play: document.getElementById("play-btn"),
    playSub: document.getElementById("play-sub"),
    retry: document.getElementById("retry-btn"),
    fileNote: document.getElementById("file-note"),
    fileNoteBtn: document.getElementById("file-note-btn"),
    modal: document.getElementById("local-modal"),
    modalCancel: document.getElementById("modal-cancel"),
    modalOpen: document.getElementById("modal-open"),
    copyBtn: document.getElementById("copy-btn"),
    cmdText: document.getElementById("cmd-text")
  };

  /* ---------- 工具 ---------- */
  function findBird(id) {
    for (var i = 0; i < birds.length; i++) {
      if (birds[i].id === id) return birds[i];
    }
    return null;
  }

  function setScreen(name) {
    Object.keys(screens).forEach(function (key) {
      if (screens[key]) screens[key].hidden = key !== name;
    });
    document.body.setAttribute("data-screen", name);
    window.scrollTo(0, 0);
  }

  /* ---------- 计分 ----------
   * 1. 先数每个极点的得票。
   * 2. 四个维度都能分出胜负 → 直接查 typeMap（完全按文档映射）。
   * 3. 有维度平票 → 用“维度接近度”逐只鸟打分，平票维度记 0.5，
   *    取最高分；同分时用答卷哈希在并列鸟中挑一只（见下）。
   * ------------------------------------------------------------ */
  var AXES = [["E", "I"], ["S", "N"], ["T", "F"], ["J", "P"]];

  function axisLetter(a, b, count) {
    if (count[a] > count[b]) return a;
    if (count[b] > count[a]) return b;
    return null;
  }

  function scoreBird(bird, letters) {
    var best = -1;
    for (var t = 0; t < bird.types.length; t++) {
      var type = bird.types[t];
      var sum = 0;
      for (var i = 0; i < 4; i++) {
        var mine = letters[i];
        if (mine === null || mine === undefined) sum += 0.5;
        else sum += mine === type.charAt(i) ? 1 : 0;
      }
      var avg = sum / 4;
      if (avg > best) best = avg;
    }
    return best;
  }

  /* 平票时不能总让名录靠前的鸟占便宜：
   * 用整份答卷做一个稳定哈希，在并列最高分的鸟里挑一只。
   * 同一份答卷永远得到同一只鸟，但不同人之间是均匀的。 */
  function answerHash(answerList) {
    var h = 2166136261;
    for (var i = 0; i < answerList.length; i++) {
      var v = answerList[i] === null || answerList[i] === undefined ? 7 : answerList[i] + 1;
      h ^= v;
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h;
  }

  function closestBird(letters, answerList) {
    var top = [];
    var best = -1;
    for (var i = 0; i < birds.length; i++) {
      var s = scoreBird(birds[i], letters);
      if (s > best + 1e-9) {
        best = s;
        top = [birds[i]];
      } else if (Math.abs(s - best) < 1e-9) {
        top.push(birds[i]);
      }
    }
    if (top.length === 1) return top[0];
    var h = answerList ? answerHash(answerList) : 0;
    return top[h % top.length];
  }

  function computeResult(answerList) {
    var count = { E: 0, I: 0, S: 0, N: 0, T: 0, F: 0, J: 0, P: 0 };
    answerList.forEach(function (choice, qi) {
      if (choice === null || choice === undefined) return;
      var opt = questions[qi].options[choice];
      if (opt && count[opt.pole] !== undefined) count[opt.pole] += 1;
    });

    var letters = [
      axisLetter("E", "I", count),
      axisLetter("S", "N", count),
      axisLetter("T", "F", count),
      axisLetter("J", "P", count)
    ];

    if (letters.every(function (x) { return x !== null; })) {
      var mapped = findBird(DATA.typeMap[letters.join("")]);
      if (mapped) return mapped;
    }
    return closestBird(letters, answerList);
  }

  function birdForType(type) {
    var mapped = findBird(DATA.typeMap[type]);
    if (mapped) return mapped;
    return closestBird(type.split(""), null);
  }

  /* ---------- 题目 ---------- */
  function answeredCount() {
    return answers.filter(function (a) { return a !== null; }).length;
  }

  function renderQuestion() {
    window.clearTimeout(advanceTimer);
    locked = false;
    var q = questions[index];

    el.qIndex.textContent = "第 " + (index + 1) + " 题";
    el.qTotal.textContent = "共 " + questions.length + " 题";
    el.qText.textContent = q.text;

    var percent = Math.round((answeredCount() / questions.length) * 100);
    el.qBar.style.width = percent + "%";
    el.qBar.parentNode.setAttribute("aria-valuenow", String(percent));

    el.options.innerHTML = "";
    q.options.forEach(function (opt, i) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "option";
      btn.setAttribute("data-choice", String(i));
      if (answers[index] === i) btn.classList.add("is-picked");

      var num = document.createElement("span");
      num.className = "option-num";
      num.textContent = String(i + 1);

      var label = document.createElement("span");
      label.className = "option-text";
      label.textContent = opt.text;

      btn.appendChild(num);
      btn.appendChild(label);
      btn.addEventListener("click", function () { choose(i); });
      el.options.appendChild(btn);
    });

    el.back.disabled = index === 0;
    el.back.textContent = index === 0 ? "已是第一题" : "上一题";

    setScreen("quiz");
  }

  function choose(choice) {
    if (locked) return;
    locked = true;
    answers[index] = choice;

    var buttons = el.options.querySelectorAll(".option");
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].classList.toggle("is-picked", i === choice);
      buttons[i].disabled = true;
    }
    el.qBar.style.width = Math.round((answeredCount() / questions.length) * 100) + "%";

    advanceTimer = window.setTimeout(function () {
      if (index < questions.length - 1) {
        index += 1;
        renderQuestion();
      } else {
        showReveal();
      }
    }, 180);  }

  function goBack() {
    if (index === 0) return;
    index -= 1;
    renderQuestion();
  }

  /* ---------- 揭晓 ---------- */
  function showReveal() {
    el.revealText.textContent = DATA.transition;
    setScreen("reveal");
    window.clearTimeout(revealTimer);
    revealTimer = window.setTimeout(function () {
      renderResult(computeResult(answers));
    }, 1200);
  }

  /* ---------- 结果 ---------- */
  function renderResult(bird) {
    document.documentElement.style.setProperty("--accent", bird.accent);

    el.resultImg.src = bird.image;
    el.resultImg.alt = bird.name + "的立绘";
    el.resultNo.textContent = "鸟人图鉴 " + bird.no + " / 07 · " + bird.title;
    el.resultTitle.textContent = "你是" + bird.name + "！";
    el.resultDesc.textContent = bird.desc;
    el.resultHowto.textContent = bird.howto;

    el.play.href = bird.game;
    el.play.setAttribute("data-bird", bird.id);
    el.play.setAttribute("data-needs-server", NEEDS_SERVER[bird.id] ? "1" : "0");
    el.playSub.textContent = bird.gameLabel;
    el.modalOpen.href = bird.game;

    if (isFile && NEEDS_SERVER[bird.id]) {
      el.fileNote.hidden = false;
    } else {
      el.fileNote.hidden = true;
    }

    el.resultCard.classList.remove("is-in");
    setScreen("result");
    // 触发入场动画
    void el.resultCard.offsetWidth;
    el.resultCard.classList.add("is-in");

    /* 把结果写进地址栏：从游戏页按返回时，即使浏览器没走 bfcache，
       也会按 ?bird=xxx 重新渲染同一张结果页，不会退回开始页。 */
    try {
      var target = "?bird=" + encodeURIComponent(bird.id);
      if (window.location.search !== target) {
        window.history.replaceState(null, "", target);
      }
    } catch (err) {
      /* file:// 下个别浏览器不允许 replaceState，忽略即可 */
    }
  }

  /* ---------- 本地服务器说明 ---------- */
  var lastFocus = null;

  function openServerModal() {
    if (!el.modal) return;
    lastFocus = document.activeElement;
    el.modal.hidden = false;
    document.body.classList.add("modal-open");
    el.modalCancel.focus();
  }

  function closeServerModal() {
    if (!el.modal) return;
    el.modal.hidden = true;
    document.body.classList.remove("modal-open");
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function copyCommand() {
    var text = el.cmdText ? el.cmdText.textContent : "python -m http.server 8000";
    var old = el.copyBtn.textContent;

    function done(ok) {
      el.copyBtn.textContent = ok ? "已复制" : "请手动复制";
      window.setTimeout(function () { el.copyBtn.textContent = old; }, 1600);
    }

    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "readonly");
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (err) { ok = false; }
      document.body.removeChild(ta);
      done(ok);
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, fallback);
    } else {
      fallback();
    }
  }

  /* ---------- 事件 ---------- */
  el.start.addEventListener("click", function () {
    answers = new Array(questions.length).fill(null);
    index = 0;
    renderQuestion();
  });

  el.back.addEventListener("click", goBack);

  el.play.addEventListener("click", function (e) {
    /* file:// 下这三种游戏的模块脚本必定被拦截，先说明再让用户决定，
       避免点进去只看到一块没有画面的页面。 */
    if (isFile && el.play.getAttribute("data-needs-server") === "1") {
      e.preventDefault();
      openServerModal();
    }
  });

  el.fileNoteBtn.addEventListener("click", openServerModal);
  el.modalCancel.addEventListener("click", closeServerModal);
  el.copyBtn.addEventListener("click", copyCommand);

  el.modal.addEventListener("click", function (e) {
    if (e.target.getAttribute("data-close") === "1") closeServerModal();
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !el.modal.hidden) closeServerModal();
  });

  el.retry.addEventListener("click", function () {
    window.clearTimeout(revealTimer);
    answers = new Array(questions.length).fill(null);
    index = 0;
    try {
      window.history.replaceState(null, "", window.location.pathname);
    } catch (err) {
      /* 忽略 file:// 下的限制 */
    }
    el.fileNote.hidden = true;
    renderQuestion();
  });

  document.addEventListener("keydown", function (e) {
    if (document.body.getAttribute("data-screen") !== "quiz") return;
    if (e.key === "1" || e.key === "2") {
      var i = Number(e.key) - 1;
      if (i < questions[index].options.length) choose(i);
    } else if (e.key === "ArrowLeft" || e.key === "Backspace") {
      if (index > 0) {
        e.preventDefault();
        goBack();
      }
    }
  });

  /* ---------- 预览：?bird=myna 可直接看某只鸟的结果页 ---------- */
  var preview = "";
  try {
    preview = new URLSearchParams(window.location.search).get("bird") || "";
  } catch (err) {
    preview = "";
  }
  if (preview && findBird(preview)) {
    renderResult(findBird(preview));
  } else {
    setScreen("intro");
  }

  /* ---------- 给调试 / 自动检查用 ---------- */
  window.__birdTest = {
    computeResult: computeResult,
    birdForType: birdForType,
    questions: questions,
    birds: birds
  };
})();
