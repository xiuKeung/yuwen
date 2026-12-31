"use strict";

function dictionaryCharacters(lesson) {
  return [...new Set([...lesson.writing, ...lesson.recognition].map(entry => entry.text))]
    .filter(char => radicalRecords.has(char));
}

function renderDictionarySetup(unit) {
  setFinishAvailable(false);
  body.innerHTML = `<form class="workshop-setup">
    <p class="workshop-progress"></p>
    <button class="primary">开始查字</button>
  </form>`;
  const form = body.querySelector("form");
  const lessons = unit.lessons.filter(lesson => dictionaryCharacters(lesson).length);
  const selected = addLessonPicker(form, lessons, preview);
  function preview() {
    const count = Math.min(3, dictionaryCharacters(selected()).length);
    form.querySelector("p").textContent = `本轮查 ${count} 个字，先找部首，再数部首外的笔画。`;
  }
  preview();
  form.onsubmit = event => {
    event.preventDefault();
    const lesson = selected();
    enterStationPractice(form.querySelector(".primary"));
    document.querySelector("#station-type").textContent = `${unit.name} · ${lessonLabel(lesson)}`;
    const chars = shuffleWorkshopOptions(dictionaryCharacters(lesson)).slice(0, 3);
    const entries = [...lesson.writing, ...lesson.recognition];
    const steps = chars.flatMap(char => {
      const { form, remaining: strokes } = radicalRecords.get(char);
      const reading = entries.find(entry => entry.text === char).pinyin;
      const choices = (answer, pool) => shuffleWorkshopOptions([answer, ...shuffleWorkshopOptions(pool.filter(value => value !== answer)).slice(0, 2)]);
      return [
        { char, prompt: "这个字的部首是哪个？", answer: form, options: choices(form, radicalDistractors(char)) },
        { char, reading, prompt: `除去「${form}」，还剩几画？`, answer: strokes + " 画", options: choices(strokes + " 画", [Math.max(0, strokes - 1), strokes + 1, strokes + 2].map(n => n + " 画")) }
      ];
    });
    startPracticeRecord("dictionary", [lesson], steps.length, "部首查字法");
    renderDictionaryStep(steps, 0);
  };
}

function renderDictionaryStep(steps, index) {
  const step = steps[index];
  body.innerHTML = `<div class="workshop-round">
    <p class="workshop-progress">第 ${Math.floor(index / 2) + 1} / ${steps.length / 2} 个字 · 第 ${index % 2 + 1} 步</p>
    <p class="workshop-prompt">查「${step.char}」</p>
    <fieldset><legend tabindex="-1">${step.prompt}</legend><div class="workshop-options"></div>
    <p class="feedback workshop-answer" role="status"></p></fieldset></div>`;
  const feedback = body.querySelector(".feedback");
  const choices = body.querySelector(".workshop-options");
  let mistake;
  for (const option of step.options) {
    const button = document.createElement("button");
    button.className = "secondary";
    button.textContent = option;
    button.onclick = () => {
      if (option !== step.answer) {
        if (!mistake) {
          mistake = { text: `「${step.char}」· ${step.prompt}`, answer: step.answer, choices: [] };
          activePractice.mistakes.push(mistake);
        }
        if (!mistake.choices.includes(option)) mistake.choices.push(option);
        button.dataset.result = "wrong";
        feedback.classList.add("wrong-answer");
        feedback.textContent = "再仔细看一看。";
        return;
      }
      for (const choice of choices.children) choice.disabled = true;
      button.dataset.result = "correct";
      feedback.classList.remove("wrong-answer");
      feedback.textContent = step.reading ? `查到了！「${step.char}」在本课读 ${step.reading}。` : `答对了！${radicalFeedback(step.char)}`;
      if (index + 1 === steps.length) saveCompletedStation();
      setTimeout(() => {
        if (!dialog.open || !feedback.isConnected) return;
        if (index + 1 < steps.length) return renderDictionaryStep(steps, index + 1);
        body.innerHTML = `<p>查完了 ${steps.length / 2} 个字！</p><p>首轮答对 ${steps.length - activePractice.mistakes.length} / ${steps.length} 步</p>`;
        setFinishAvailable(true);
        finish.focus();
      }, 1800);
    };
    choices.append(button);
  }
  body.querySelector("legend").focus();
}
