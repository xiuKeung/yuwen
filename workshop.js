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

  form.addEventListener("submit", event => {
    event.preventDefault();
    const lesson = unit.lessons.find(entry => entry.id === lessonSelect.value);
    const mode = event.submitter?.value || "listen";
    document.querySelector("#station-type").textContent = `${unit.name} · ${lessonLabel(lesson)}`;
    if (mode === "write") {
      pinyinPlayback.prepare().catch(() => {});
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
      speak.addEventListener("click", () => read(audio));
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
    if (listening) read(audio);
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
  const results = words.map(() => ({ checking: false, kinds: new Set() }));
  let writer;
  let autoRead;
  let stopHandwriting;
  function stopReading() {
    window.clearTimeout(autoRead);
    pinyinPlayback.stop();
  }
  function stopDemo() {
    writer?.showCharacter({ duration: 0 });
    writer = undefined;
  }
  dialog.addEventListener("close", () => {
    window.clearTimeout(autoRead);
    stopDemo();
    stopHandwriting?.();
  }, { once: true });

  function showWord(index, screenHandwriting = false) {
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
          <button class="secondary workshop-handwrite" type="button">屏幕手写</button>
        </div>
        <p class="feedback" role="status"></p>
        <section class="workshop-handwriting" aria-label="屏幕手写" hidden></section>
        <div class="workshop-actions workshop-writing-controls">
          <button class="secondary" type="button" id="workshop-cover" aria-pressed="false">遮住范字和拼音</button>
          <button class="primary" type="button" id="workshop-compare">写好了，对照检查</button>
        </div>
        <fieldset class="workshop-mark">
          <legend>核对纸上的字和拼音，有错就勾选</legend>
          <p class="handwriting-result" role="status" hidden></p>
          <div class="handwriting-review" hidden></div>
          <div class="workshop-actions">
            <label><input type="checkbox" value="汉字">汉字写错</label>
            <label><input type="checkbox" value="拼音">拼音写错</label>
          </div>
        </fieldset>
        <div class="workshop-actions">
          <button class="secondary" type="button" id="workshop-previous">上一个</button>
          <button class="primary" type="button" id="workshop-writing-next">${index + 1 === words.length ? "查看结果" : "下一个字"}</button>
        </div>
      </div>`;
    const heading = body.querySelector("h3");
    const model = body.querySelector(".workshop-model");
    const square = model.querySelector(".workshop-square");
    const demo = body.querySelector(".workshop-strokes");
    const listen = body.querySelector(".workshop-listen");
    const handwrite = body.querySelector(".workshop-handwrite");
    const handwriting = body.querySelector(".workshop-handwriting");
    const feedback = body.querySelector(".feedback");
    const isVisible = () => dialog.open && !model.classList.contains("covered");
    const read = createWordReader(feedback, isVisible);
    const cover = body.querySelector("#workshop-cover");
    const controls = body.querySelector(".workshop-writing-controls");
    const marks = body.querySelector(".workshop-mark");
    const checks = marks.querySelectorAll("input");
    const hanziCheck = marks.querySelector('input[value="汉字"]').closest("label");
    const handwritingResult = marks.querySelector(".handwriting-result");
    const handwritingReview = marks.querySelector(".handwriting-review");
    const previous = body.querySelector("#workshop-previous");
    const next = body.querySelector("#workshop-writing-next");
    square.textContent = word.text;
    model.querySelector(".workshop-pinyin").textContent = word.pinyin;
    previous.hidden = index === 0;
    function queueReading() {
      autoRead = window.setTimeout(() => {
        if (model.isConnected && isVisible()) read(word.pinyin);
      }, 200);
    }
    listen.addEventListener("click", () => {
      window.clearTimeout(autoRead);
      read(word.pinyin);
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
    demo.addEventListener("click", () => {
      demo.textContent = "重播笔顺";
      writer?.animateCharacter();
    });

    function showStage() {
      heading.textContent = result.checking ? "对照范字和拼音" : "在纸上写下汉字和拼音";
      marks.querySelector("legend").textContent = result.handwriting
        ? "对照范例检查拼音"
        : "核对纸上的字和拼音，有错就勾选";
      hanziCheck.hidden = Boolean(result.handwriting);
      handwritingResult.hidden = !result.handwriting;
      if (result.handwriting) {
        const { hanzi, pinyinDrawing } = result.handwriting;
        handwritingResult.textContent = hanzi === "match" ? "汉字笔顺核对通过。" :
          hanzi === "empty" ? "没有检测到汉字笔迹。" : "汉字笔顺还没有全部匹配，请对照范字。";
        handwritingReview.replaceChildren();
        if (pinyinDrawing) handwritingReview.append(pinyinDrawing);
        handwritingReview.hidden = !pinyinDrawing;
      }
      controls.hidden = result.checking;
      marks.hidden = !result.checking;
      for (const checkbox of checks) checkbox.checked = result.kinds.has(checkbox.value);
      next.hidden = !result.checking;
      heading.focus();
    }

    function leaveHandwriting() {
      stopHandwriting?.();
      stopHandwriting = undefined;
      handwriting.hidden = true;
      model.hidden = false;
      demo.hidden = !strokeData;
      demo.disabled = false;
      handwrite.hidden = false;
      previous.hidden = index === 0;
      showStage();
    }
    function advance(stayInHandwriting) {
      if (index + 1 < words.length) showWord(index + 1, stayInHandwriting);
      else showResult();
    }

    function startHandwriting() {
      stopReading();
      writer?.showCharacter({ duration: 0 });
      model.classList.remove("covered");
      model.hidden = true;
      cover.textContent = "遮住范字和拼音";
      cover.setAttribute("aria-pressed", "false");
      listen.disabled = false;
      demo.hidden = handwrite.hidden = controls.hidden = marks.hidden = previous.hidden = next.hidden = true;
      heading.textContent = "在屏幕上写汉字和拼音";
      handwriting.hidden = false;
      stopHandwriting = mountWorkshopHandwriting(handwriting, word, assessment => {
        result.handwriting = assessment;
        result.checking = true;
        result.kinds.delete("汉字");
        leaveHandwriting();
        queueReading();
      }, leaveHandwriting);
      heading.focus();
    }
    handwrite.addEventListener("click", startHandwriting);

    cover.addEventListener("click", () => {
      const covered = model.classList.toggle("covered");
      demo.disabled = covered;
      listen.disabled = covered;
      if (covered) {
        stopReading();
        feedback.textContent = "";
        writer?.showCharacter({ duration: 0 });
      } else {
        queueReading();
      }
      cover.textContent = covered ? "显示范字和拼音" : "遮住范字和拼音";
      cover.setAttribute("aria-pressed", String(covered));
    });
    body.querySelector("#workshop-compare").addEventListener("click", () => {
      result.checking = true;
      const wasCovered = model.classList.contains("covered");
      model.classList.remove("covered");
      demo.disabled = false;
      listen.disabled = false;
      if (wasCovered) queueReading();
      showStage();
    });
    for (const checkbox of checks) {
      checkbox.addEventListener("change", () => {
        if (checkbox.checked) result.kinds.add(checkbox.value);
        else result.kinds.delete(checkbox.value);
      });
    }
    previous.addEventListener("click", () => showWord(index - 1));
    next.addEventListener("click", () => advance(Boolean(result.handwriting)));
    if (screenHandwriting) startHandwriting();
    else showStage();
    queueReading();
  }

  function showResult() {
    stopReading();
    stopDemo();
    activePractice.mistakes = words.flatMap((word, index) => {
      const kinds = [...results[index].kinds];
      return kinds.length ? [{ text: word.text, pinyin: word.pinyin, kinds }] : [];
    });
    const counts = ["汉字", "拼音"].map(kind => results.filter(result => result.kinds.has(kind)).length);
    const hanziSummary = results.some(result => !result.handwriting) ? `汉字写错 ${counts[0]} 个 · ` : "";
    body.innerHTML = `
      <div class="workshop-round">
        <h3>写字练习完成</h3>
        <p>${hanziSummary}拼音写错 ${counts[1]} 个</p>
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
