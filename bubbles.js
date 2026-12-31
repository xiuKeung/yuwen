"use strict";

const bubbleModes = { radical: "认偏旁", character: "看拼音认字", pinyin: "看字认拼音" };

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
      const record = radicalRecords.get(entry.text);
      steps.push(
        step("character", entry.pinyin, entry.text, others.filter(other => !readings(other).includes(entry.pinyin)).map(other => other.text))
      );
      if (record) {
        steps.push(step("radical", entry.text, record.form, radicalDistractors(entry.text)));
      }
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
  function preview() {
    const lesson = selected();
    const questions = bubbleQuestions(lesson);
    const count = bubbleEntries(lesson).length;
    form.querySelector(".bubble-count").textContent = `本课 ${count} 个字 · ${questions.length} 次挑战`;
  }
  preview();
  form.onsubmit = event => {
    event.preventDefault();
    const lesson = selected();
    const questions = bubbleQuestions(lesson);
    enterStationPractice(form.querySelector(".primary"));
    startPracticeRecord("bubbles", [lesson], questions.length, "认偏旁 · 看拼音认字 · 看字认拼音");
    activePractice.charactersPracticed = bubbleEntries(lesson).map(entry => entry.text);
    document.querySelector("#station-type").textContent = `${currentUnit().name} · ${lessonLabel(lesson)}`;
    playBubbleRound(questions);
  };
}

function playBubbleRound(questions) {
  body.innerHTML = `<section class="bubble-game">
    <div class="bubble-hud" role="status" aria-atomic="true">
      <strong class="bubble-task"></strong><small class="bubble-progress"></small>
      <button type="button" class="bubble-question"><strong></strong><span class="bubble-prompt-speaker" aria-hidden="true"></span></button>
    </div>
    <div class="bubble-board">
      <div class="bubble-targets"></div><div class="bubble-guide"></div>
      <div class="bubble-shot" hidden></div>
      <img class="bubble-launcher" src="assets/storybook-tank.webp" alt="" draggable="false">
    </div><p class="bubble-message" role="status"></p></section>`;
  const board = body.querySelector(".bubble-board");
  const rack = board.querySelector(".bubble-targets");
  const prompt = body.querySelector(".bubble-question");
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
    const [task, question] = {
      radical: ["找部首", `「${q.prompt}」的部首是哪个？`],
      character: ["找汉字", `哪个字读「${q.prompt}」？`],
      pinyin: ["找读音", `「${q.prompt}」在本课读什么音？`]
    }[q.mode];
    hud.dataset.mode = q.mode;
    hud.querySelector(".bubble-task").textContent = task;
    hud.querySelector(".bubble-progress").textContent = `第 ${index + 1} / ${questions.length} 题`;
    board.style.setProperty("--aim-angle", "0rad");
    prompt.querySelector("strong").textContent = question;
    prompt.setAttribute("aria-label", `${question} 听读「${q.prompt}」`);
    prompt.onclick = () => {
      if (busy) return;
      pinyinPlayback.play(q.entry.pinyin).catch(() => {
        if (board.isConnected && dialog.open && questions[index] === q) {
          document.querySelector("#announcement").textContent = "这次没能播放题目的读音。";
        }
      });
    };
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
    message.textContent = "";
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
    pinyinPlayback.playBubbleShot().catch(() => {});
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
    function readHit(reading, onEnd) {
      pinyinPlayback.play(reading, onEnd).catch(() => {
        if (!board.isConnected || !dialog.open) return;
        document.querySelector("#announcement").textContent = "这次没能播放泡泡的读音。";
        onEnd?.();
      });
    }
    if (hit?.value !== q.answer) {
      if (hit && q.mode === "pinyin") readHit(hit.value);
      if (hit && hit === intended) {
        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        hit.button.animate(reducedMotion
          ? [{ borderColor: "#b54f47" }, { borderColor: "#53877a" }]
          : ["0px", "-5px", "5px", "-3px", "3px", "0px"].map(translate => ({ translate })),
        { duration: 280, easing: "ease-out" });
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
    const learnedRadical = q.mode === "radical" ? radicalFeedback(q.entry.text) : "";
    message.textContent = learnedRadical ? `命中！${learnedRadical}` : `${bounced ? "反弹命中" : "命中"}！`;
    index++;
    const done = index === questions.length;
    const notice = done ? finishPracticeRecord() : "";
    function advance() {
      if (!board.isConnected || !dialog.open) return;
      if (!done) return show();
      body.innerHTML = `<div class="bubble-result"><h3>本课泡泡挑战完成！</h3>${learnedRadical ? `<p>${learnedRadical}</p>` : ""}<p>已完成 ${questions.length} 题${notice}</p><button class="primary">返回选课</button></div>`;
      body.querySelector("button").onclick = stationPractice;
      body.querySelector("button").focus();
    }
    const afterFeedback = () => setTimeout(advance, 220);
    if (q.mode === "radical") {
      pinyinPlayback.stop();
      afterFeedback();
    } else {
      readHit(q.entry.pinyin, afterFeedback);
    }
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
