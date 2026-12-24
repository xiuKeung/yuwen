"use strict";

function renderWorkshopSetup(unit) {
  setFinishAvailable(false);
  body.innerHTML = `
    <form class="workshop-setup">
      <div class="dictation-field">
        <span id="workshop-lesson-label">选课</span>
        <details class="dictation-picker" id="workshop-lesson">
          <summary aria-labelledby="workshop-lesson-label workshop-lesson-value"><span id="workshop-lesson-value"></span></summary>
          <ul aria-labelledby="workshop-lesson-label"></ul>
        </details>
      </div>
      <fieldset>
        <legend>识字表</legend>
        <div class="workshop-actions">
          <button class="secondary" type="submit" value="listen">听音找字</button>
          <button class="secondary" type="submit" value="pinyin">看字选拼音</button>
        </div>
      </fieldset>
      <fieldset>
        <legend>写字表</legend>
        <button class="primary" type="submit" value="write">写字练习</button>
      </fieldset>
    </form>`;
  const form = body.querySelector("form");
  const lessonKey = `lesson:${selectedUnitId()}`;
  const lessonSelect = dictationPicker(form.querySelector("#workshop-lesson"), () => {
    savePracticeSelection(lessonKey, lessonSelect.value);
  });
  lessonSelect.setChoices(
    unit.lessons.map(lesson => ({ value: lesson.id, label: lessonLabel(lesson) })),
    readPracticeSelection(lessonKey)
  );
  closePickersOnOutsidePress(form);

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const lesson = unit.lessons.find(entry => entry.id === lessonSelect.value);
    const mode = event.submitter?.value || "listen";
    document.querySelector("#station-type").textContent = `${unit.name} · ${lessonLabel(lesson)}`;
    if (mode === "write") {
      pinyinPlayback.prepare().catch(() => {});
      const buttons = form.querySelectorAll("button, select, input");
      for (const button of buttons) button.disabled = true;
      let status = form.querySelector(".resource-status");
      if (!status) {
        status = document.createElement("p");
        status.className = "resource-status";
        status.setAttribute("role", "status");
        form.append(status);
      }
      status.textContent = "正在加载笔顺…";
      try {
        await Promise.all([loadPracticeAsset("writer"), loadPracticeAsset("strokes")]);
      } catch {
        for (const button of buttons) button.disabled = false;
        status.textContent = "笔顺加载失败，请再点一次写字练习。";
        return;
      }
      if (!dialog.open || !form.isConnected) return;
      startPracticeRecord("writing", [lesson], lesson.writing.length, "写字表");
      renderWorkshopWriting(lesson.writing);
      return;
    }
    const listening = mode === "listen";
    const questions = workshopRecognitionQuestions(lesson, unit.review, listening);
    startPracticeRecord("recognition", [lesson], questions.length, listening ? "听音找字" : "看字选拼音");
    renderWorkshopRecognition(questions, listening);
  });
}

function shuffleWorkshopOptions(values) {
  const options = [...values];
  for (let index = options.length - 1; index > 0; index--) {
    const target = Math.floor(Math.random() * (index + 1));
    [options[index], options[target]] = [options[target], options[index]];
  }
  return options;
}

function workshopRecognitionQuestions(lesson, examples, listening) {
  return lesson.recognition.map(entry => {
    const example = examples.find(item => item.lessonId === lesson.id &&
      item.character === entry.text && item.answer === entry.pinyin);
    const word = example?.exampleWord || entry.text;
    const syllables = example?.examplePinyin.split(" ") || [entry.pinyin];
    const audio = syllables.join(" ");
    const position = [...word].findIndex((character, index) => character === entry.text && syllables[index] === entry.pinyin);
    const answer = listening ? entry.text : entry.pinyin;
    const distractors = new Set();
    if (!listening && example) {
      for (const reading of example.options) {
        if (reading !== answer) distractors.add(reading);
      }
    }
    for (const other of shuffleWorkshopOptions(lesson.recognition)) {
      if (distractors.size >= 2) break;
      if (other.text === entry.text || other.pinyin === entry.pinyin) continue;
      if (listening && examples.some(item => item.character === other.text && item.answer === entry.pinyin)) continue;
      distractors.add(listening ? other.text : other.pinyin);
    }
    return { entry, word, audio, position, answer, options: shuffleWorkshopOptions([answer, ...distractors]) };
  });
}

function renderWorkshopRecognition(questions, listening) {
  const mistakes = new Map();

  function showQuestion(round, index = 0, retry = false) {
    const question = round[index];
    const { entry, word, position, audio, answer, options } = question;
    body.innerHTML = `
      <div class="workshop-round">
        <p class="workshop-progress">${retry ? "错题重练 · " : ""}第 ${index + 1} / ${round.length} 题</p>
        <fieldset>
          <legend tabindex="-1"></legend>
          <div class="workshop-prompt"></div>
          <p class="feedback" role="status"></p>
          <div class="workshop-options"></div>
          <p class="feedback workshop-answer" role="status"></p>
        </fieldset>
      </div>`;
    const title = body.querySelector("legend");
    const prompt = body.querySelector(".workshop-prompt");
    const feedback = body.querySelector(".workshop-answer");
    const choices = body.querySelector(".workshop-options");
    const read = createWordReader(body.querySelector(".feedback"));
    const hasNext = index + 1 < round.length;
    if (listening) {
      title.textContent = word === entry.text ? "听读音，选出对应的字" : `听例词，选出第 ${position + 1} 个字`;
      const speak = document.createElement("button");
      speak.className = "secondary";
      speak.type = "button";
      speak.textContent = word === entry.text ? "听读音" : "听例词";
      speak.addEventListener("click", () => read({ text: word, pinyin: audio }));
      prompt.append(speak);
    } else {
      title.textContent = word === entry.text ? "选出这个字的拼音" : "选出加粗字在词里的拼音";
      for (const [index, character] of [...word].entries()) {
        if (index !== position) {
          prompt.append(character);
          continue;
        }
        const target = document.createElement("strong");
        target.className = "target-character";
        target.textContent = character;
        prompt.append(target);
      }
    }
    for (const option of options) {
      const choice = document.createElement("button");
      choice.type = "button";
      choice.className = "secondary";
      choice.textContent = option;
      choice.addEventListener("click", () => {
        if (option !== answer) {
          if (!retry) {
            if (!mistakes.has(question)) mistakes.set(question, new Set());
            mistakes.get(question).add(option);
          }
          choice.dataset.result = "wrong";
          feedback.classList.add("wrong-answer");
          feedback.textContent = listening ? "再听一次，想想是哪个字。" : "这个读音不对，再试一次。";
          return;
        }
        choice.dataset.result = "correct";
        feedback.classList.remove("wrong-answer");
        const context = word === entry.text ? "" : `「${word}」里的`;
        feedback.textContent = `答对了！${context}「${entry.text}」读 ${entry.pinyin}。`;
        for (const button of choices.children) button.disabled = true;
        window.setTimeout(() => {
          if (!dialog.open || !feedback.isConnected) return;
          pinyinPlayback.stop();
          if (hasNext) showQuestion(round, index + 1, retry);
          else if (!retry && mistakes.size) showQuestion([...mistakes.keys()], 0, true);
          else showResult();
        }, 1000);
      });
      choices.append(choice);
    }

    title.focus();
    if (listening) read({ text: word, pinyin: audio });
  }

  function showResult() {
    activePractice.mistakes = [...mistakes].map(([question, selections]) => ({
      text: question.word,
      answer: question.answer,
      choices: [...selections]
    }));
    body.innerHTML = `
      <div class="workshop-round">
        <h3>识字练习完成</h3>
        <p>首轮答对 ${questions.length - mistakes.size} / ${questions.length} 题。</p>
      </div>`;
    setFinishAvailable(true);
    finish.focus();
  }

  showQuestion(questions);
}

function renderWorkshopWriting(words) {
  const results = words.map(() => ({ handwriting: null, pinyinWrong: false }));
  let writer;
  let autoRead;
  let autoDemo;
  let stopHandwriting;
  function stopReading() {
    window.clearTimeout(autoRead);
    pinyinPlayback.stop();
  }
  function stopDemo() {
    window.clearTimeout(autoDemo);
    writer?.showCharacter({ duration: 0 });
    writer = undefined;
  }
  dialog.addEventListener("close", () => {
    window.clearTimeout(autoRead);
    stopDemo();
    stopHandwriting?.();
  }, { once: true });

  function showWord(index) {
    stopReading();
    stopDemo();
    stopHandwriting?.();
    stopHandwriting = undefined;
    setFinishAvailable(false);
    const word = words[index];
    const result = results[index];
    body.innerHTML = `
      <div class="workshop-round">
        <p class="workshop-progress">第 ${index + 1} / ${words.length} 个字</p>
        <h3 tabindex="-1"></h3>
        <div class="workshop-model">
          <div class="workshop-square"></div>
          <p class="workshop-pinyin"></p>
        </div>
        <div class="workshop-actions workshop-model-actions">
          <button class="secondary workshop-listen" type="button">听读音</button>
          <button class="secondary workshop-strokes" type="button">演示笔顺</button>
        </div>
        <div class="workshop-start">
          <button class="primary workshop-handwrite" type="button">开始屏幕手写</button>
          <p>先手写这个字和拼音，再核对进入下一字。</p>
        </div>
        <p class="feedback" role="status"></p>
        <section class="workshop-handwriting" aria-label="屏幕手写" hidden></section>
        <fieldset class="workshop-mark" hidden>
          <legend>对照范例检查拼音</legend>
          <p class="handwriting-result" role="status" tabindex="-1"></p>
          <div class="handwriting-review" hidden></div>
          <div class="workshop-actions">
            <label><input type="checkbox" value="拼音">拼音写错</label>
          </div>
        </fieldset>
        <div class="workshop-actions">
          <button class="secondary" type="button" id="workshop-previous">上一个</button>
          <button class="primary" type="button" id="workshop-writing-next">${index + 1 === words.length ? "查看结果" : "下一个"}</button>
        </div>
      </div>`;
    const heading = body.querySelector("h3");
    const model = body.querySelector(".workshop-model");
    const square = model.querySelector(".workshop-square");
    const demo = body.querySelector(".workshop-strokes");
    const listen = body.querySelector(".workshop-listen");
    const handwrite = body.querySelector(".workshop-handwrite");
    const start = body.querySelector(".workshop-start");
    const handwriting = body.querySelector(".workshop-handwriting");
    const feedback = body.querySelector(".feedback");
    const read = createWordReader(feedback);
    const marks = body.querySelector(".workshop-mark");
    const pinyinCheck = marks.querySelector("input");
    const handwritingResult = marks.querySelector(".handwriting-result");
    const handwritingReview = marks.querySelector(".handwriting-review");
    const previous = body.querySelector("#workshop-previous");
    const next = body.querySelector("#workshop-writing-next");
    square.textContent = word.text;
    model.querySelector(".workshop-pinyin").textContent = word.pinyin;
    previous.hidden = index === 0;
    function queueReading() {
      autoRead = window.setTimeout(() => {
        if (model.isConnected && dialog.open) read(word);
      }, 200);
    }
    listen.addEventListener("click", () => {
      window.clearTimeout(autoRead);
      read(word);
    });
    const strokeData = globalThis.HanziWriter && typeof workshopStrokes !== "undefined" && workshopStrokes[word.text];
    demo.hidden = !strokeData;
    if (strokeData) {
      square.textContent = "";
      square.setAttribute("role", "img");
      square.setAttribute("aria-label", `范字「${word.text}」`);
      writer = HanziWriter.create(square, word.text, {
        width: square.clientWidth,
        height: square.clientHeight,
        padding: 16,
        strokeColor: getComputedStyle(square).color,
        showOutline: false,
        strokeAnimationSpeed: 0.75,
        delayBetweenStrokes: 400,
        charDataLoader: (_character, loaded) => loaded(strokeData)
      });
    }
    function playDemo() {
      window.clearTimeout(autoDemo);
      demo.textContent = "重播笔顺";
      writer?.animateCharacter();
    }
    function queueDemo() {
      if (!writer) return;
      autoDemo = window.setTimeout(() => {
        if (dialog.open && model.isConnected && !model.hidden) playDemo();
      }, 200);
    }
    demo.addEventListener("click", playDemo);

    function showStage() {
      const checked = Boolean(result.handwriting);
      heading.hidden = checked;
      heading.textContent = "观察范字，准备手写";
      handwrite.textContent = checked ? "再写一次" : "开始屏幕手写";
      start.querySelector("p").hidden = checked;
      if (result.handwriting) {
        const { hanzi, pinyinDrawing } = result.handwriting;
        handwritingResult.textContent = hanzi === "match" ? "汉字笔顺核对通过。" :
          hanzi === "empty" ? "没有检测到汉字笔迹。" : "";
        handwritingResult.hidden = !handwritingResult.textContent;
        handwritingReview.replaceChildren();
        if (pinyinDrawing) handwritingReview.append(pinyinDrawing);
        handwritingReview.hidden = !pinyinDrawing;
      }
      marks.hidden = !checked;
      pinyinCheck.checked = result.pinyinWrong;
      next.hidden = !checked;
      const focusTarget = checked ? (handwritingResult.hidden ? pinyinCheck : handwritingResult) : heading;
      focusTarget.focus();
    }

    function leaveHandwriting() {
      stopHandwriting?.();
      stopHandwriting = undefined;
      handwriting.hidden = true;
      model.hidden = false;
      demo.hidden = !strokeData;
      start.hidden = false;
      previous.hidden = index === 0;
      showStage();
      queueDemo();
    }
    function advance() {
      if (index + 1 < words.length) showWord(index + 1);
      else showResult();
    }

    function startHandwriting() {
      stopReading();
      window.clearTimeout(autoDemo);
      writer?.showCharacter({ duration: 0 });
      model.hidden = true;
      demo.hidden = start.hidden = marks.hidden = previous.hidden = next.hidden = true;
      heading.hidden = false;
      heading.textContent = "在屏幕上写汉字和拼音";
      handwriting.hidden = false;
      stopHandwriting = mountWorkshopHandwriting(handwriting, word, assessment => {
        result.handwriting = assessment;
        leaveHandwriting();
        queueReading();
      }, leaveHandwriting);
      heading.focus();
    }
    handwrite.addEventListener("click", startHandwriting);

    pinyinCheck.addEventListener("change", () => {
      result.pinyinWrong = pinyinCheck.checked;
    });
    previous.addEventListener("click", () => showWord(index - 1));
    next.addEventListener("click", advance);
    showStage();
    queueDemo();
    queueReading();
  }

  function showResult() {
    stopReading();
    stopDemo();
    activePractice.mistakes = words.flatMap((word, index) =>
      results[index].pinyinWrong ? [{ text: word.text, pinyin: word.pinyin, kinds: ["拼音"] }] : []);
    body.innerHTML = `
      <div class="workshop-round">
        <h3>写字练习完成</h3>
        <p>拼音写错 ${activePractice.mistakes.length} 个</p>
        <ul class="workshop-mistakes" hidden></ul>
        <button type="button" class="secondary" id="workshop-check-again">返回订正</button>
      </div>`;
    const list = body.querySelector(".workshop-mistakes");
    for (const { text, pinyin, kinds } of activePractice.mistakes) {
      const item = document.createElement("li");
      item.textContent = `${text} ${pinyin} · ${kinds.join("、")}写错`;
      list.append(item);
    }
    list.hidden = !list.children.length;
    body.querySelector("#workshop-check-again").addEventListener("click", () => showWord(words.length - 1));
    setFinishAvailable(true);
    finish.focus();
  }

  showWord(0);
}
