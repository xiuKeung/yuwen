"use strict";

// 按 hanzi 项目的部首索引和简体笔画数整理。每组只收同部首、同部外笔画的字。
const dictionaryGroups = [
  ["氵", 4, "沟没汽"], ["氵", 5, "法泥泼沿油泽沼"], ["氵", 6, "活浇派洒洋"],
  ["氵", 7, "海消"], ["氵", 8, "淡淋深添渔"], ["氵", 9, "港湖滑渴湾温游"],
  ["氵", 10, "滚漠溪"], ["氵", 11, "滴漂漱"],
  ["木", 3, "村杆杠极杉杨"], ["木", 4, "板枫松枝"], ["木", 5, "柏栋枯树"],
  ["木", 6, "根桂桦桐"], ["木", 7, "梯梧"], ["木", 8, "棵椅植"],
  ["扌", 4, "抄护抢折抓"], ["扌", 5, "抽担拉拍披抬"], ["扌", 6, "挂挑挺指"],
  ["扌", 8, "接据推"], ["扌", 9, "提握"],
  ["亻", 3, "代付仙仔"], ["亻", 4, "份伙似伍休仰"], ["亻", 5, "伴但低伸体位作"],
  ["亻", 7, "保俩信"], ["亻", 8, "倒候"], ["亻", 9, "假做"],
  ["口", 3, "吗吸"], ["口", 4, "吧吵呜呀"], ["口", 5, "哎呢味"], ["口", 6, "哪哇咱"],
  ["口", 7, "啊唤"], ["月", 4, "肥服朋"], ["月", 5, "胆胜"], ["月", 6, "朗脑"],
  ["艹", 5, "苦茂苹"], ["艹", 9, "葫葡"], ["讠", 4, "论许"], ["讠", 5, "识诉"],
  ["讠", 6, "诚该话"], ["虫", 3, "虹虽"], ["虫", 4, "蚕蚪蚓"], ["虫", 5, "蚯蛇"],
  ["虫", 9, "蝶蝴蝗蝌"], ["女", 3, "好如"], ["土", 4, "坏块"],
  ["辶", 4, "连迎"], ["辶", 6, "送逃退"], ["纟", 4, "纷纸"], ["纟", 5, "经线终"],
  ["纟", 6, "给绝绕"], ["钅", 5, "铁钻"], ["钅", 6, "铜银"], ["钅", 7, "锋铺"],
  ["冫", 4, "冰冲"], ["冫", 5, "冻冷"], ["日", 4, "昌旺"], ["火", 4, "炒炉"],
  ["火", 6, "烧烟"], ["禾", 4, "科秋种"], ["禾", 10, "稻稼"], ["犭", 6, "独狮"],
  ["犭", 8, "猫猛"], ["犭", 9, "猬猩"], ["宀", 7, "宽容"], ["雨", 5, "雷雾"],
  ["广", 4, "库庐"], ["心", 3, "忘志"], ["心", 7, "您悠"], ["车", 4, "软转"]
];
const dictionaryIndex = new Map(dictionaryGroups.flatMap(group => [...group[2]].map(char => [char, group])));

function dictionaryCharacters(lesson) {
  return [...new Set([...lesson.writing, ...lesson.recognition].map(entry => entry.text))]
    .filter(char => dictionaryIndex.has(char));
}

function renderDictionarySetup(unit) {
  setFinishAvailable(false);
  body.innerHTML = `<form class="workshop-setup">
    <label class="dictation-field">选课<select class="course-select"></select></label>
    <p class="workshop-progress"></p>
    <button class="primary">开始查字</button>
  </form>`;
  const form = body.querySelector("form");
  const select = form.querySelector("select");
  const lessons = unit.lessons.filter(lesson => dictionaryCharacters(lesson).length);
  const key = `lesson:${selectedUnitId()}`;
  for (const lesson of lessons) select.add(new Option(lessonLabel(lesson), lesson.id));
  const previous = readPracticeSelection(key);
  if (lessons.some(lesson => lesson.id === previous)) select.value = previous;
  const selected = () => lessons[select.selectedIndex];
  function preview() {
    const count = Math.min(3, dictionaryCharacters(selected()).length);
    form.querySelector("p").textContent = `本轮查 ${count} 个字，先找部首，再数部首外的笔画。`;
  }
  preview();
  select.onchange = () => {
    savePracticeSelection(key, select.value);
    preview();
  };
  form.onsubmit = event => {
    event.preventDefault();
    const lesson = selected();
    document.querySelector("#station-type").textContent = `${unit.name} · ${lessonLabel(lesson)}`;
    const chars = shuffleWorkshopOptions(dictionaryCharacters(lesson)).slice(0, 3);
    const entries = [...lesson.writing, ...lesson.recognition];
    const steps = chars.flatMap(char => {
      const [radical, strokes] = dictionaryIndex.get(char);
      const reading = entries.find(entry => entry.text === char).pinyin;
      const radicals = [...new Set(dictionaryGroups.map(group => group[0]))];
      const choices = (answer, pool) => shuffleWorkshopOptions([answer, ...shuffleWorkshopOptions(pool.filter(value => value !== answer)).slice(0, 2)]);
      return [
        { char, prompt: "先查哪个部首？", answer: radical, options: choices(radical, radicals) },
        { char, reading, prompt: `除去「${radical}」，还剩几画？`, answer: strokes + " 画", options: choices(strokes + " 画", [strokes - 1, strokes + 1, strokes + 2].map(n => n + " 画")) }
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
      feedback.textContent = step.reading ? `查到了！「${step.char}」在本课读 ${step.reading}。` : "答对了！";
      setTimeout(() => {
        if (!dialog.open || !feedback.isConnected) return;
        if (index + 1 < steps.length) return renderDictionaryStep(steps, index + 1);
        body.innerHTML = `<p>查完了 ${steps.length / 2} 个字！</p><p>首轮答对 ${steps.length - activePractice.mistakes.length} / ${steps.length} 步</p>`;
        setFinishAvailable(true);
        finish.focus();
      }, step.reading ? 1800 : 1000);
    };
    choices.append(button);
  }
  body.querySelector("legend").focus();
}
