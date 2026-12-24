"use strict";

const bubbleModes = { radical: "认偏旁", character: "看拼音认字", pinyin: "看字认拼音" };

// 本册字表中未收入查字典关卡的字，部首取自 hanzi 的部首索引，并校正异常字形。
const additionalBubbleRadicals = new Map([
  ["口", "哀哥号句哭名命唐同喂员周嘴"], ["阝", "除都陡队防际邻那阴隐阵"], ["钅", "错钓钉钢锦镜"], ["土", "场城垂堆坚墓坡塘"],
  ["女", "奶嫩婆始"], ["扌", "捕擦捏扑摔托扎撞"], ["疒", "疲疼"], ["矢", "短"],
  ["艹", "薄苍荡芦茫莓荣萄著"], ["爫", "爱"], ["石", "碧码碗研硬"], ["日", "暗暴景晒晚映"],
  ["王", "环理琴玩现珍"], ["宀", "宝察富客密宁守"], ["木", "柴楚果架梁楼榕条杏朱"], ["广", "底度庄座"],
  ["讠", "订谁谢"], ["鸟", "鸽鹤鹊鹰"], ["革", "革鞋"], ["亻", "傍像依"],
  ["犭", "狗狂狼"], ["山", "岸岛峰岁岩"], ["月", "朝肚脚腊能腿"], ["卩", "却"],
  ["皿", "盖盘盛"], ["攵", "敌改教敬救散收数效整"], ["辶", "遥"], ["灬", "羔烈照"],
  ["犬", "状"], ["羽", "翠翔"], ["虫", "蜂蜜"], ["金", "金"],
  ["衤", "被裤裙"], ["大", "奔夹奇失央"], ["马", "骆驶驼"], ["忄", "怪恨慢忙"],
  ["亠", "离亮"], ["氵", "汉浑瀑潭泄"], ["竹", "答第管笼签筝"], ["米", "粗"],
  ["足", "踩跌蹲距路踏跳踪"], ["父", "爷"], ["手", "摩拿掌"], ["贝", "货贫赛赞"],
  ["禾", "称秀"], ["舟", "船舟"], ["页", "顶颗领题颜"], ["力", "劳勤劝助"],
  ["十", "卖升"], ["纟", "维约"], ["巾", "布常带帆幕市"], ["勹", "勺"],
  ["子", "孩季孔"], ["火", "爆灰灵灭灾炸"], ["衣", "袋"], ["饣", "饿饥"],
  ["匕", "化"], ["夂", "备处复"], ["心", "慈恩息想怨愿怎总"], ["车", "辉轿轻"],
  ["田", "界留由"], ["用", "甩"], ["水", "永"], ["尸", "层尽居屋"],
  ["鼻", "鼻"], ["彳", "得德很径"], ["门", "闭闪闻闲闸"], ["弓", "弹弯引张"],
  ["廾", "弄"], ["户", "扁"], ["穴", "穿穷"], ["匚", "区"],
  ["卜", "卧"], ["又", "变发反取受友"], ["辛", "辛"], ["彡", "彩形"],
  ["刂", "别刺刮刻利刘制"], ["歹", "死"], ["冫", "凝准"], ["一", "丑丛两且世"],
  ["干", "干年"], ["止", "步"], ["欠", "次歌欲"], ["目", "盯省直"],
  ["人", "令以"], ["曰", "更曲"], ["丿", "乘之"], ["臼", "舅"],
  ["工", "巨"], ["见", "观觉视"], ["礻", "神祥祝祖"], ["丷", "兰"],
  ["小", "慕"], ["走", "起趣越"], ["戈", "成戴或戏战"], ["隹", "难雀雄雁"],
  ["刀", "初分切争"], ["二", "些于"], ["川", "川"], ["夕", "够外"],
  ["丨", "串丰临"], ["寸", "将寿寻"], ["甘", "甚"], ["丶", "丽为"],
  ["彐", "当归"], ["糸", "累系紫"], ["癶", "登"], ["几", "凳"],
  ["氏", "民"], ["羊", "群"], ["耂", "考者"], ["斗", "斗"],
  ["母", "每"], ["牜", "特"], ["立", "童章"], ["囗", "图围因园圆"],
  ["身", "躲"], ["方", "旅旁族"], ["非", "非靠"], ["鼠", "鼠"],
  ["麦", "麦"], ["覀", "要"], ["香", "香"], ["尢", "就"],
  ["艮", "艰"], ["龙", "龙"], ["谷", "谷"], ["鼓", "鼓"],
  ["冖", "军农"], ["龟", "龟"], ["虍", "虚"], ["行", "街行"],
  ["士", "壶声士壮"], ["乙", "买"], ["己", "已"], ["里", "量野重"],
  ["攴", "敲"], ["亅", "事"], ["至", "至"]
].flatMap(([radical, chars]) => [...chars].map(char => [char, radical])));

function bubbleEntries(lesson) {
  const entries = new Map();
  for (const entry of [...lesson.writing, ...lesson.recognition]) {
    if (!entries.has(entry.text)) entries.set(entry.text, entry);
  }
  return [...entries.values()];
}

function bubbleQuestions(lesson) {
  const entries = bubbleEntries(lesson);
  const writing = new Set(lesson.writing.map(entry => entry.text));
  const passes = [[], [], []];
  const readings = item => [item.pinyin, pronunciationContexts[item.text]?.[2]];
  function step(mode, prompt, answer, pool) {
    const seen = new Set([answer.trim().normalize("NFC")]);
    const alternatives = [];
    for (const value of shuffleWorkshopOptions([...new Set(pool)])) {
      const key = value.trim().normalize("NFC");
      if (seen.has(key)) continue;
      seen.add(key);
      alternatives.push(value);
      if (alternatives.length === 2) break;
    }
    return { mode, prompt, answer, options: shuffleWorkshopOptions([answer, ...alternatives]) };
  }
  for (const [index, entry] of shuffleWorkshopOptions(entries).entries()) {
    const others = entries.filter(other => other.text !== entry.text);
    const steps = [step("pinyin", entry.text, entry.pinyin, others.filter(other => !readings(entry).includes(other.pinyin)).map(other => other.pinyin))];
    if (writing.has(entry.text)) {
      const radical = dictionaryIndex.get(entry.text)?.[0] || additionalBubbleRadicals.get(entry.text);
      steps.push(
        step("character", entry.pinyin, entry.text, others.filter(other => !readings(other).includes(entry.pinyin)).map(other => other.text)),
        step("radical", entry.text, radical, dictionaryGroups.map(group => group[0]))
      );
    }
    steps.forEach((question, offset) => passes[(index + offset) % passes.length].push({ entry, ...question }));
  }
  return passes.flatMap(pass => shuffleWorkshopOptions(pass));
}

function renderBubbleSetup() {
  setFinishAvailable(false);
  body.innerHTML = `<form class="workshop-setup"><p class="bubble-count"></p>
    <p>点答案泡泡直接发射，也可以拖动瞄准，松手发射。</p>
    <button class="primary">开始打泡泡</button></form>`;
  const form = body.querySelector("form");
  const selected = addLessonPicker(form, currentUnit().lessons, preview);
  let questions;
  function preview() {
    const lesson = selected();
    questions = bubbleQuestions(lesson);
    const count = bubbleEntries(lesson).length;
    form.querySelector(".bubble-count").textContent = `本课 ${count} 个字 · ${questions.length} 次挑战`;
  }
  preview();
  form.onsubmit = event => {
    event.preventDefault();
    const lesson = selected();
    startPracticeRecord("bubbles", [lesson], questions.length, "认偏旁 · 看拼音认字 · 看字认拼音");
    activePractice.charactersPracticed = bubbleEntries(lesson).map(entry => entry.text);
    document.querySelector("#station-type").textContent = `${currentUnit().name} · ${lessonLabel(lesson)}`;
    playBubbleRound(questions);
  };
}

function playBubbleRound(questions) {
  body.innerHTML = `<section class="bubble-game">
    <div class="bubble-hud"><strong></strong></div>
    <div class="bubble-board">
      <div class="bubble-targets"></div><div class="bubble-guide"></div>
      <div class="bubble-shot" hidden></div>
      <img class="bubble-launcher" src="assets/bubble-tank.png" alt="" draggable="false">
      <b class="bubble-prompt" aria-label="题目"></b>
    </div><p class="bubble-message" role="status"></p></section>`;
  const board = body.querySelector(".bubble-board");
  const rack = board.querySelector(".bubble-targets");
  const prompt = body.querySelector(".bubble-prompt");
  const guide = board.querySelector(".bubble-guide");
  const ball = board.querySelector(".bubble-shot");
  const message = body.querySelector(".bubble-message");
  const hud = body.querySelector(".bubble-hud");
  const width = 360, height = 300, start = { x: 180, y: 247.5 };
  let index = 0, busy = false, pointer = null, targets, mistake;

  function show() {
    const q = questions[index];
    mistake = undefined;
    busy = false;
    guide.hidden = true;
    hud.firstElementChild.textContent = `第 ${index + 1} / ${questions.length} 题`;
    board.style.setProperty("--aim-angle", "0rad");
    prompt.textContent = q.prompt;
    rack.replaceChildren();
    targets = q.options.map((value, i) => {
      const x = (i + .5) * width / q.options.length;
      const y = 57 + Math.random() * 50;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "bubble-target";
      button.textContent = value;
      button.setAttribute("aria-label", value);
      button.style.left = x / width * 100 + "%";
      button.style.top = y / height * 100 + "%";
      rack.append(button);
      const target = {
        x, y, value, button, originX: x, originY: y,
        phaseX: Math.random() * 2 * Math.PI, phaseY: Math.random() * 2 * Math.PI,
        speedX: .001 + Math.random() * .0007, speedY: .001 + Math.random() * .0007
      };
      button.onclick = event => { if (event.detail === 0) fire(target.x, target.y, target); };
      return target;
    });
    message.textContent = { radical: "打中这个字的部首", character: "打中读这个音的字", pinyin: "打中这个字的课本读音" }[q.mode];
  }
  function position(event) {
    const box = board.getBoundingClientRect();
    return { x: (event.clientX - box.left) * width / box.width, y: (event.clientY - box.top) * height / box.height };
  }
  function angle(x, y) {
    return Math.max(-1.17, Math.min(1.17, Math.atan2(x - start.x, Math.max(8, start.y - y))));
  }
  function aim(event) {
    const { x, y } = position(event);
    guide.hidden = false;
    board.style.setProperty("--aim-angle", `${angle(x, y)}rad`);
  }
  board.onpointerdown = event => {
    if (busy || pointer !== null || !event.isPrimary || event.button !== 0) return;
    pointer = event.pointerId;
    board.setPointerCapture(pointer);
    aim(event);
  };
  board.onpointermove = event => { if (event.pointerId === pointer) aim(event); };
  board.onpointercancel = () => { pointer = null; guide.hidden = true; };
  board.onpointerup = event => {
    if (event.pointerId !== pointer) return;
    pointer = null;
    guide.hidden = true;
    const { x, y } = position(event);
    const intended = targets.find(t => Math.hypot(t.x - x, t.y - y) <= 30);
    fire(x, y, intended);
  };
  function fire(x, y, intended) {
    if (busy || y >= start.y) return;
    busy = true;
    guide.hidden = true;
    const direction = angle(x, y);
    let dx = Math.sin(direction), dy = -Math.cos(direction);
    board.style.setProperty("--aim-angle", `${direction}rad`);
    let px = start.x + dx * 37, py = start.y + dy * 37;
    let bounced = false, previous = performance.now();
    function frame(now) {
      if (!board.isConnected || !dialog.open) return;
      let distance = Math.min(48, now - previous) * .7;
      previous = now;
      while (distance > 0) {
        const move = Math.min(4, distance);
        distance -= move;
        px += dx * move;
        py += dy * move;
        if (px <= 6 || px >= width - 6) {
          px = Math.max(6, Math.min(width - 6, px));
          dx = -dx;
          bounced = true;
        }
        const hit = targets.find(t => Math.hypot(t.x - px, t.y - py) <= 33);
        if (hit || py <= 6) {
          ball.hidden = true;
          resolveShot(hit, intended, bounced);
          return;
        }
      }
      ball.hidden = false;
      ball.style.left = px / width * 100 + "%";
      ball.style.top = py / height * 100 + "%";
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  function resolveShot(hit, intended, bounced) {
    const q = questions[index];
    if (hit?.value !== q.answer) {
      if (hit && hit === intended) {
        if (!mistake) {
          mistake = { text: `${q.entry.text} · ${bubbleModes[q.mode]}（${q.prompt}）`, choices: [], answer: q.answer };
          activePractice.mistakes.push(mistake);
        }
        if (!mistake.choices.includes(hit.value)) mistake.choices.push(hit.value);
        message.textContent = `再看看「${q.prompt}」，换个泡泡试试。`;
      } else {
        message.textContent = "打偏啦，再瞄一次！";
      }
      busy = false;
      return;
    }
    hit.button.classList.add("popped");
    message.textContent = `${bounced ? "反弹命中" : "命中"}！`;
    index++;
    const done = index === questions.length;
    const notice = done ? finishPracticeRecord() : "";
    setTimeout(() => {
      if (!board.isConnected || !dialog.open) return;
      if (!done) return show();
      body.innerHTML = `<div class="bubble-result"><h3>本课泡泡挑战完成！</h3><p>已完成 ${questions.length} 题${notice}</p><button class="primary">再玩一局</button></div>`;
      body.querySelector("button").onclick = renderBubbleSetup;
      body.querySelector("button").focus();
    }, 500);
  }
  function drift(time) {
    if (!board.isConnected || !dialog.open) return;
    for (const target of targets) {
      target.x = target.originX + 8 * Math.sin(time * target.speedX + target.phaseX);
      target.y = target.originY + 6 * Math.sin(time * target.speedY + target.phaseY);
      target.button.style.left = target.x / width * 100 + "%";
      target.button.style.top = target.y / height * 100 + "%";
    }
    requestAnimationFrame(drift);
  }
  show();
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) requestAnimationFrame(drift);
}
