"use strict";

function renderWorkshopSetup(unit) {
  setFinishAvailable(false);
  body.innerHTML = `
    <form class="workshop-setup">
      <fieldset>
        <legend>识字表</legend>
        <div class="workshop-paths">
          <button class="primary" type="submit" value="learn">学一遍</button>
          <button class="primary" type="submit" value="review">复习本课</button>
        </div>
      </fieldset>
      <fieldset>
        <legend>写字表</legend>
        <button class="primary" type="submit" value="write">写字练习</button>
      </fieldset>
    </form>`;
  const form = body.querySelector("form");
  const selected = addLessonPicker(form, unit.lessons);

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const lesson = selected();
    const mode = event.submitter?.value || "learn";
    const title = document.querySelector("#station-title");
    const subtitle = document.querySelector("#station-type");
    const opener = event.submitter || form.querySelector('button[value="learn"]');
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
        await Promise.all([loadPracticeScript("workshop-handwriting.js"), loadPracticeAsset("writer"), loadPracticeAsset("strokes")]);
      } catch {
        for (const button of buttons) button.disabled = false;
        status.textContent = "笔顺加载失败，请再点一次写字练习。";
        return;
      }
      if (!dialog.open || !form.isConnected) return;
      for (const button of buttons) button.disabled = false;
      status.remove();
      let cleanup;
      enterStationPractice(opener, () => cleanup?.());
      subtitle.textContent = `${unit.name} · ${lessonLabel(lesson)}`;
      startPracticeRecord("writing", [lesson], lesson.writing.length, "写字表");
      cleanup = renderWorkshopWriting(lesson);
      return;
    }
    const listening = workshopRecognitionQuestions(lesson, unit.review, true);
    const pinyin = workshopRecognitionQuestions(lesson, unit.review, false);
    const questions = listening.flatMap((question, index) => [question, pinyin[index]]);
    if (!questions.length) {
      const status = document.createElement("p");
      status.className = "feedback";
      status.setAttribute("role", "status");
      status.textContent = "本课暂无识字表生字。";
      form.querySelector(".feedback")?.remove();
      form.append(status);
      return;
    }
    const modeLabel = mode === "review" ? "复习本课" : "学一遍";
    enterStationPractice(opener);
    subtitle.textContent = `${unit.name} · ${lessonLabel(lesson)}`;
    title.textContent = modeLabel;
    startPracticeRecord("recognition", [lesson], questions.length, modeLabel);
    pinyinPlayback.prepare().catch(() => {});
    renderWorkshopRecognition(questions, lesson, mode);
  });
}

const workshopWordPool = [
  ...textbookUnits.flat().flatMap(lesson => [...lesson.words, ...lesson.homeworkWords]),
  ...Object.values(pronunciationWords).flat().map(value => {
    const [text, pinyin] = value.split("|");
    return { text, pinyin };
  }),
  ...workshopWordRows.flatMap(readWordRow)
];

function workshopExamples(lesson, entry) {
  const examples = new Map();
  for (const word of [...lesson.words, ...lesson.homeworkWords, ...workshopWordPool]) {
    if (word.text.length < 2 || !word.text.includes(entry.text)) continue;
    const sounds = word.pinyin.split(" ");
    if ([...word.text].some((char, i) => char === entry.text && sounds[i] === entry.pinyin)) {
      examples.set(word.text, word);
      if (examples.size === 2) break;
    }
  }
  return [...examples.values()];
}

function addWorkshopWordButtons(container, examples, read) {
  for (const example of examples) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "secondary";
    const sound = document.createElement("small");
    sound.textContent = example.pinyin;
    button.append(example.text, sound);
    button.onclick = () => read(example);
    container.append(button);
  }
}

function renderWorkshopWordUsage(entry, examples, progress, nextLabel, onNext) {
  body.innerHTML = `<section class="workshop-round word-study">
    <p class="workshop-progress">${progress}</p>
    <div class="word-study-page">
      <button type="button" class="word-study-character"><small></small><strong></strong></button>
      <p class="word-study-caption">点词语，听读音</p>
      <div class="workshop-examples"></div>
    </div>
    <button class="primary word-study-next" type="button"></button>
    <p class="feedback" role="status"></p>
  </section>`;
  body.querySelector(".word-study-character small").textContent = entry.pinyin;
  body.querySelector(".word-study-character strong").textContent = entry.text;
  const feedback = body.querySelector(".feedback");
  const read = createWordReader(feedback);
  function readExample(index) {
    if (!dialog.open || !feedback.isConnected || index >= examples.length) return;
    read(examples[index], () => readExample(index + 1));
  }
  const character = body.querySelector(".word-study-character");
  character.setAttribute("aria-label", `听读「${entry.text}」`);
  body.querySelector(".word-study-caption").hidden = !examples.length;
  const autoRead = window.setTimeout(() => {
    if (!dialog.open || !feedback.isConnected) return;
    if (examples.length) readExample(0);
    else read(entry);
  }, 200);
  character.onclick = () => {
    window.clearTimeout(autoRead);
    read(entry);
  };
  addWorkshopWordButtons(body.querySelector(".workshop-examples"), examples, example => {
    window.clearTimeout(autoRead);
    read(example);
  });
  const next = body.querySelector(".word-study-next");
  next.textContent = nextLabel;
  next.onclick = () => {
    window.clearTimeout(autoRead);
    pinyinPlayback.stop();
    onNext();
  };
  character.focus();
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
    return { listening, entry, word, audio, position, answer, options: shuffleWorkshopOptions([answer, ...distractors]) };
  });
}

function renderWorkshopRecognition(questions, lesson, mode) {
  const mistakes = new Map();

  function characterProgress(entry, entries) {
    return `第 ${entries.indexOf(entry) + 1} / ${entries.length} 个字`;
  }

  function showCard(index, label, next) {
    const entry = questions[index].entry;
    const progress = characterProgress(entry, lesson.recognition);
    renderWorkshopWordUsage(entry, workshopExamples(lesson, entry), progress, label, next);
  }

  function startFirstRoundQuestion(index) {
    if (mode === "learn" && questions[index].listening) {
      showCard(index, "练一下", () => showQuestion(questions, index));
    } else {
      showQuestion(questions, index);
    }
  }

  function showQuestion(round, index, retry = false) {
    const question = round[index];
    const { listening, entry, word, position, audio, answer, options } = question;
    const entries = retry ? [...new Set(round.map(item => item.entry))] : lesson.recognition;
    const progress = characterProgress(entry, entries);
    body.innerHTML = `
      <div class="workshop-round">
        <p class="workshop-progress">${retry ? "错题重练 · " : ""}${progress}</p>
        <fieldset>
          <legend tabindex="-1"></legend>
          <div class="workshop-prompt"></div>
          <div class="workshop-options"></div>
          <div class="recognition-status">
            <p class="feedback reading-status" role="status"></p>
            <p class="feedback workshop-answer" role="status"></p>
          </div>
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
      speak.className = "playback-button";
      speak.type = "button";
      speak.textContent = word === entry.text ? "🔊 听读音" : "🔊 听例词";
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
        target.className = word === entry.text ? "workshop-single-character" : "target-character";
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
        if (listening) {
          const selected = option === answer ? entry : lesson.recognition.find(item => item.text === option);
          read(selected);
        } else {
          read({ pinyin: option });
        }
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
        feedback.textContent = listening ? "答对了！" : `答对了！「${entry.text}」读 ${entry.pinyin}。`;
        for (const button of choices.children) button.disabled = true;
        const showReviewCard = mode === "review" && !retry && !listening;
        if (!hasNext && (retry || !mistakes.size)) saveRecognitionResult();
        window.setTimeout(() => {
          if (!dialog.open || !feedback.isConnected) return;
          pinyinPlayback.stop();
          function advance() {
            if (hasNext && !retry) startFirstRoundQuestion(index + 1);
            else if (hasNext) showQuestion(round, index + 1, true);
            else if (!retry && mistakes.size) showQuestion([...mistakes.keys()], 0, true);
            else showResult();
          }
          if (showReviewCard) {
            const label = hasNext ? "下一个字" : mistakes.size ? "进入错题重练" : "查看结果";
            showCard(index, label, advance);
          } else {
            advance();
          }
        }, 1000);
      });
      choices.append(choice);
    }

    title.focus();
    if (listening) read({ text: word, pinyin: audio });
  }

  function saveRecognitionResult() {
    activePractice.mistakes = [...mistakes].map(([question, selections]) => ({
      text: question.word,
      answer: question.answer,
      choices: [...selections]
    }));
    saveCompletedStation();
  }

  function showResult() {
    body.innerHTML = `
      <div class="workshop-round">
        <h3>识字练习完成</h3>
        <p>首轮答对 ${questions.length - mistakes.size} / ${questions.length} 题。</p>
      </div>`;
    setFinishAvailable(true);
    finish.focus();
  }

  startFirstRoundQuestion(0);
}

function renderWorkshopWriting(lesson) {
  const words = lesson.writing;
  const subtitle = document.querySelector("#station-type");
  const lessonInfo = subtitle.textContent;
  document.querySelector("#station-title").textContent = "写字练习";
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


  function showWord(index) {
    stopReading();
    stopDemo();
    stopHandwriting?.();
    stopHandwriting = undefined;
    setFinishAvailable(false);
    const word = words[index];
    const result = results[index];
    subtitle.textContent = `${lessonInfo} · 第 ${index + 1}/${words.length} 个字`;
    body.innerHTML = `
      <div class="workshop-round writing-page">
        <h3 tabindex="-1" hidden>在屏幕上写汉字和拼音</h3>
        <div class="workshop-model">
          <button class="workshop-listen" type="button">
            <span class="workshop-pinyin"></span>
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <path d="M11 5 6 9H3v6h3l5 4z M15 8a6 6 0 0 1 0 8 M18 5a10 10 0 0 1 0 14"/>
            </svg>
          </button>
          <div class="workshop-square" tabindex="-1"></div>
          <button class="workshop-strokes" type="button">演示笔顺</button>
          <div class="writing-examples"><span>词组</span><div class="workshop-examples"></div></div>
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
        <div class="workshop-start">
          <div class="writing-nav">
            <button class="secondary" type="button" id="workshop-previous">上一个</button>
            <button class="primary workshop-handwrite" type="button">开始手写</button>
            <button class="primary" type="button" id="workshop-writing-next">${index + 1 === words.length ? "查看结果" : "下一个"}</button>
          </div>
          <p>写完汉字和拼音，就能练下一个。</p>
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
    const examples = workshopExamples(lesson, word);
    model.querySelector(".writing-examples").hidden = !examples.length;
    listen.setAttribute("aria-label", `听「${word.text}」的读音`);
    addWorkshopWordButtons(model.querySelector(".workshop-examples"), examples, example => {
      window.clearTimeout(autoRead);
      read(example);
    });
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
      heading.hidden = true;
      handwrite.textContent = checked ? "再写一次" : "开始手写";
      handwrite.className = `${checked ? "secondary" : "primary"} workshop-handwrite`;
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
      const focusTarget = checked ? (handwritingResult.hidden ? pinyinCheck : handwritingResult) : square;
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
      handwriting.hidden = false;
      stopHandwriting = mountWorkshopHandwriting(handwriting, word, assessment => {
        result.handwriting = assessment;
        saveWritingResult();
        leaveHandwriting();
        queueReading();
      }, leaveHandwriting);
      heading.focus();
    }
    handwrite.addEventListener("click", startHandwriting);

    pinyinCheck.addEventListener("change", () => {
      result.pinyinWrong = pinyinCheck.checked;
      saveWritingResult();
    });
    previous.addEventListener("click", () => showWord(index - 1));
    next.addEventListener("click", advance);
    showStage();
    queueDemo();
    queueReading();
  }

  function saveWritingResult() {
    if (!results.every(item => item.handwriting)) return;
    activePractice.mistakes = words.flatMap((word, index) =>
      results[index].pinyinWrong ? [{ text: word.text, pinyin: word.pinyin, kinds: ["拼音"] }] : []);
    saveCompletedStation();
  }

  function showResult() {
    stopReading();
    stopDemo();
    subtitle.textContent = lessonInfo;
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
  return () => {
    stopReading();
    stopDemo();
    stopHandwriting?.();
  };
}
