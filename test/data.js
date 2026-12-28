/* ============================================================
 * 鸟人测试 · 数据层
 * ------------------------------------------------------------
 * 这里只放内容：题目、鸟类档案、类型映射、入口路径。
 * 逻辑全部在 app.js，改题目 / 改文案不需要动结构。
 * 评价逻辑见 test/测试评估逻辑.docx，结束文案见 test/测试结束文案.docx。
 * ============================================================ */
(function () {
  "use strict";

  /* ---------- 七种鸟：顺序与测试结束文案一致 ---------- */
  var birds = [
    {
      id: "myna",
      no: "01",
      name: "八哥",
      title: "找出不一样的BUG",
      types: ["ESFP", "ENFJ", "ENTP"],
      accent: "#4f5d63",
      image: "textures/测试+八哥+立绘.webp",
      thumb: "textures/thumbs/测试+八哥+立绘.webp",
      desc: "八哥通体黑色、嘴黄，额前有一簇羽冠，是城市里常见的聪明鸟。它群居、胆子大，吃昆虫、果实和谷物，最出名的是能模仿人话和其他声音。八哥观察力强，爱凑热闹，也爱“找不同”。你大概也是那种反应快、爱琢磨、在人群里很会来事的人。",
      game: "../debug/run-myna.html",
      gameLabel: "开始八哥小游戏",
      howto: "鼠标移动转视角，滚轮缩放，A / D 平移，点击找出三只伪八哥"
    },
    {
      id: "kingfisher",
      no: "02",
      name: "斑鱼狗",
      title: "抓鱼",
      types: ["ENFJ", "INFP"],
      accent: "#41657a",
      image: "textures/测试+斑鱼狗+立绘.webp",
      thumb: "textures/thumbs/测试+斑鱼狗+立绘.webp",
      desc: "斑鱼狗是翠鸟科成员，黑白斑纹醒目，常在水面上空悬停，盯准水里的鱼后迅速俯冲。它吃小鱼、虾和水生昆虫，喜欢河流、池塘、水库等开阔水域。名字里带“狗”，但和狗没关系，是捕鱼高手。你大概也是那种耐心等待、看准时机就果断出手的人。",
      game: "../斑鱼狗/斑鱼狗捕鱼.html",
      gameLabel: "开始斑鱼狗小游戏",
      howto: "看准水下的鱼影，点击俯冲抓鱼，抓满 10 条结算"
    },
    {
      id: "blackbird",
      no: "03",
      name: "乌鸫",
      title: "乌冬面",
      types: ["ISTJ", "ENTJ"],
      accent: "#6b5836",
      image: "textures/测试+乌鸫+立绘.webp",
      thumb: "textures/thumbs/测试+乌鸫+立绘.webp",
      desc: "乌鸫通体乌黑、嘴却亮黄，是城市里常见的“黑衣歌手”。它爱在草地蹦跳、歪头找蚯蚓，蚯蚓、昆虫、浆果都吃；鸣声婉转多变，还能模仿其他鸟叫和城市声响。它不怕人，公园、校园、居民区都能见到。别误会，它可不是乌鸦，而是鸫科成员。你大概也是那种低调、观察力强、关键时刻一鸣惊人的人。",
      game: "../wudong/blackbird-noodles.html",
      gameLabel: "开始乌鸫小游戏",
      howto: "点击地面跳跃移动，点击草丛拔蚯蚓，按住左键或空格把蚯蚓拽出来"
    },
    {
      id: "wagtail",
      no: "04",
      name: "白鹡鸰",
      title: "走路",
      types: ["ESTP", "ESTJ", "ESFJ"],
      accent: "#5c6b73",
      image: "textures/测试+白鹡鸰+立绘.webp",
      thumb: "textures/thumbs/测试+白鹡鸰+立绘.webp",
      desc: "白鹡鸰黑白相间，身形修长，最爱在空地、水边和路边快步走，尾巴一上一下地摆动，像在打节拍。它吃昆虫和小型无脊椎动物，常在地面边走边找食，停停走走，节奏感很强。它不怕人，城市绿地、河滩都能见到。你大概也是那种步履不停、节奏感强、看起来轻松其实很专注的人。",
      game: "../icecream/run%E2%80%91wagtail.html",
      gameLabel: "开始白鹡鸰小游戏",
      howto: "点击桌子、椅子、柜台或地面，小鸟会飞过去并停住，找到神秘方块"
    },
    {
      id: "redwhiskered",
      no: "05",
      name: "红耳鹎",
      title: "填色游戏",
      types: ["ISFP", "ENFP"],
      accent: "#b5533f",
      image: "textures/测试+红耳鹎+立绘.webp",
      thumb: "textures/thumbs/测试+红耳鹎+立绘.webp",
      desc: "红耳鹎头顶有高耸的黑色冠羽，眼后有一撮鲜红耳斑，像自带“红耳朵”和“飞机头”。它吃果实、浆果和昆虫，常见于公园、校园和城市绿地，叫声清脆多变。红耳鹎活泼好动，喜欢成群活动，色彩感很强。你大概也是那种外表有记忆点、性格活泼、对色彩和细节很敏感的人。",
      game: "../红耳鹎/run-redear.html",
      gameLabel: "开始红耳鹎小游戏",
      howto: "先选颜色，再点线稿里的区块上色，八个区块涂完就能交卷"
    },
    {
      id: "munia",
      no: "06",
      name: "斑文鸟",
      title: "收集筑巢材料",
      types: ["INTP", "ISFJ"],
      accent: "#8a6a45",
      image: "textures/测试+斑文鸟+立绘.webp",
      thumb: "textures/thumbs/测试+斑文鸟+立绘.webp",
      desc: "斑文鸟体型小巧，嘴粗厚呈锥形，羽毛带细密鳞状斑纹，像披了一件低调的“麻布衣”。它爱吃谷物和草籽，常成群在草地、农田和公园里活动。繁殖期会认真收集草茎、羽毛等材料筑巢，是出了名的“筑巢小能手”。你大概也是那种不声不响、却能把事情一点点搭起来的人。",
      game: "../斑文鸟/斑文鸟筑巢.html",
      gameLabel: "开始斑文鸟小游戏",
      howto: "点击稻田里的草堆，或按 1 / 2 / 3 拾取材料，按阶段把巢搭起来"
    },
    {
      id: "spotteddove",
      no: "07",
      name: "珠颈斑鸠",
      title: "挑出绿豆",
      types: ["INFJ"],
      accent: "#7a6f63",
      image: "textures/测试+珠颈斑鸠+立绘.webp",
      thumb: "textures/thumbs/测试+珠颈斑鸠+立绘.webp",
      desc: "珠颈斑鸠最显眼的是脖子上一圈黑白点斑，像戴了条“珍珠项链”，因此得名。它通体灰褐，常见于城市绿地、校园和居民区，吃谷物、草籽和果实，常在地面低头啄食。它叫声低沉“咕咕—咕”，飞行时尾巴边缘有白斑。挑食？不，它只是对绿豆格外认真。你大概也是那种看起来温和、其实很有自己节奏的人。",
      game: "../gugugu/dove.html",
      gameLabel: "开始珠颈斑鸠小游戏",
      howto: "滚轮放大缩小，点击谷物啄食，吃满 20 次结算"
    }
  ];

  /* ---------- 十道题：每题两个选项，各带一个维度与极点 ----------
   * EI / SN / TF / JP 依次是四个维度，题目里不出现任何人格标签。
   * 选项顺序已刻意打散，避免“总选 A”形成固定倾向。
   * ------------------------------------------------------------ */
  var questions = [
    {
      text: "周末的公园忽然热闹起来，一群人架着望远镜围住同一棵树。你更可能——",
      options: [
        { text: "先挤过去看看他们在看什么，顺便聊两句", axis: "EI", pole: "E" },
        { text: "绕到旁边的小路，自己慢慢找", axis: "EI", pole: "I" }
      ]
    },
    {
      text: "判断一片林子有没有鸟，你最先靠的是——",
      options: [
        { text: "叶子有没有动静、枝头有没有颜色一闪而过", axis: "SN", pole: "S" },
        { text: "整体的感觉对不对，说不上来，但就是有", axis: "SN", pole: "N" }
      ]
    },
    {
      text: "同行的人把一只鸟认错了，还说得特别肯定。你会——",
      options: [
        { text: "当场把识别依据摆出来，跟他讲清楚", axis: "TF", pole: "T" },
        { text: "先顺着聊，回头自己再查一遍", axis: "TF", pole: "F" }
      ]
    },
    {
      text: "出门观鸟之前，你通常会——",
      options: [
        { text: "查好路线和天气，水、零食、充电宝都带齐", axis: "JP", pole: "J" },
        { text: "大概定个方向，走到哪儿算哪儿", axis: "JP", pole: "P" }
      ]
    },
    {
      text: "看到一只从没见过的鸟，你的第一反应是——",
      options: [
        { text: "先记下特征，回去自己翻图鉴", axis: "EI", pole: "I" },
        { text: "拍下来发到群里，问有没有人认识", axis: "EI", pole: "E" }
      ]
    },
    {
      text: "盯着一个鸟巢看，你更容易注意到——",
      options: [
        { text: "它为什么选这个位置，以后会变成什么样", axis: "SN", pole: "N" },
        { text: "它用了哪些材料，又是怎么编在一起的", axis: "SN", pole: "S" }
      ]
    },
    {
      text: "为了一只难得出现的鸟，要多走四十分钟。你更可能想——",
      options: [
        { text: "看大家想不想去，气氛对了就走", axis: "TF", pole: "F" },
        { text: "算算时间和体力，值不值得", axis: "TF", pole: "T" }
      ]
    },
    {
      text: "一天的观鸟结束时，你通常——",
      options: [
        { text: "意犹未尽，临时再加一个点", axis: "JP", pole: "P" },
        { text: "按计划收尾，把记录整理好", axis: "JP", pole: "J" }
      ]
    },
    {
      text: "小组要做自然观察项目，讨论的时候你更像——",
      options: [
        { text: "先听大家说，想清楚了再开口", axis: "EI", pole: "I" },
        { text: "先把自己的想法说出来，边聊边成形", axis: "EI", pole: "E" }
      ]
    },
    {
      text: "回忆一次印象深刻的公园之行，你先想起的是——",
      options: [
        { text: "当时的光线、声音，还有说不上来的感觉", axis: "SN", pole: "N" },
        { text: "走过的路线，在哪棵树下看到了什么", axis: "SN", pole: "S" }
      ]
    }
  ];

  /* ---------- 十六型到鸟的映射 ----------
   * 前七行完全遵循《测试评估逻辑》。
   * INTJ、ISTP 原文未列出，按最接近的鸟补齐：
   *   INTJ → 乌鸫（I / T / J 三项吻合），ISTP → 白鹡鸰（S / T / P 三项吻合）。
   * 一个类型对应多只鸟时，取名录中靠前的一只（ENFJ → 八哥）。
   * 出现平局时由 app.js 用“维度接近度”兜底，不会卡住。
   * ------------------------------------------------------------ */
  var typeMap = {
    ISTJ: "blackbird",
    ISFJ: "munia",
    INFJ: "spotteddove",
    INTJ: "blackbird",
    ISTP: "wagtail",
    ISFP: "redwhiskered",
    INFP: "kingfisher",
    INTP: "munia",
    ESTP: "wagtail",
    ESFP: "myna",
    ENFP: "redwhiskered",
    ENTP: "myna",
    ESTJ: "wagtail",
    ESFJ: "wagtail",
    ENFJ: "myna",
    ENTJ: "blackbird"
  };

  window.BIRD_TEST = {
    birds: birds,
    questions: questions,
    typeMap: typeMap,
    transition: "10 道题答完啦！正在揭晓你的鸟人身份……"
  };
})();
