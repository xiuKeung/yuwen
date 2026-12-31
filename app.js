"use strict";

const stations = [
  { id: "copy", name: "生字工坊", type: "生字", icon: "认", tint: "#f8edc9", summary: "认生字、读词组、学写字" },
  { id: "dictation", name: "词语听写", type: "听写", icon: "听", tint: "#dfece4", summary: "逐词听写，整组交卷后订正" },
  { id: "review", name: "多音字练习", type: "多音字", icon: "音", tint: "#eee6f7", summary: "在句子里选出正确读音" },
  { id: "dictionary", name: "查字典闯关", type: "部首查字", icon: "查", tint: "#f4e4d6", summary: "找部首，数部首外的笔画" },
  { id: "bubbles", name: "汉字泡泡", type: "字泡闯关", icon: "玩", tint: "#e1eff1", summary: "打泡泡，认汉字、拼音和部首" },
  { id: "word-path", name: "组词搭桥", type: "组词", icon: "词", tint: "#e8ecd6", summary: "拼词搭桥，送小兔过河" }
];

const storageKey = "zizidao.unit-practice.v1";
const completed = new Set();
const dialog = document.querySelector("#station");
const body = document.querySelector("#station-body");
const finish = document.querySelector("#finish");
const finishActions = finish.parentElement;
const unitSelect = document.querySelector("#practice-unit");
const unitOptions = document.querySelector("#unit-options");
const courseSelect = document.querySelector("#course-select");
const availableCourse = "2-upper";
const cardList = document.querySelector("#cards");
let activeStation;
let activePractice;
let practiceInProgress = false;
let practiceHistory;
let practiceScrollY = 0;

try {
  const saved = JSON.parse(localStorage.getItem(storageKey) || "[]");
  if (Array.isArray(saved)) {
    for (const [unitId, unit] of Object.entries(practiceUnits)) {
      for (const station of stations) {
        const key = `${unitId}:${station.id}`;
        if (unit[station.id]?.length && saved.includes(key)) completed.add(key);
      }
    }
  }
} catch {
  // Practice remains available when browser storage is unavailable.
}

function selectedUnitId() {
  return unitSelect.querySelector(":checked").value;
}

function currentUnit() {
  return practiceUnits[selectedUnitId()];
}

function renderMissionsTitle() {
  document.querySelector("#missions-title").textContent =
    courseSelect.value === availableCourse ? `${currentUnit().name}关卡` : "单元关卡";
}

function completionKey(station) {
  return `${selectedUnitId()}:${station.id}`;
}

function readPracticeSelection(key) {
  try {
    return localStorage.getItem(`zizidao.practice-selection.v1:${availableCourse}:${key}`);
  } catch {
    return null;
  }
}

function savePracticeSelection(key, value) {
  try {
    localStorage.setItem(`zizidao.practice-selection.v1:${availableCourse}:${key}`, value);
  } catch {
    // The current practice can continue when browser storage is unavailable.
  }
}

function renderMap() {
  document.querySelector("#star-count").textContent = completed.size;
  renderMissionsTitle();

  cardList.replaceChildren(...stations.map(station => {
    const card = document.createElement("button");
    const exercises = currentUnit()[station.id];
    card.className = "card";
    card.type = "button";
    card.disabled = station.id !== "word-path" && !exercises?.length;
    card.style.setProperty("--tint", station.tint);
    card.innerHTML = `
      <span class="card-top"><span class="icon" aria-hidden="true">${station.icon}</span></span>
      <span class="card-title">${station.name}</span>
      <span class="card-detail">${station.summary}</span>
      ${card.disabled ? `<span class="card-status">${exercises ? "待添加题目" : "待实现"}</span>` : ""}`;
    card.addEventListener("click", () => openStation(station));
    return card;
  }));
  renderTextbook();
}

function lessonLabel(lesson) {
  return lesson.id === "园地" ? "语文园地" : `第 ${lesson.id} 课`;
}

function extraWordsKey(unitId, lesson) {
  return `zizidao.extra-words.v1:${unitId}:${lesson.id}`;
}

function extraLessonWords(unitId, lesson) {
  const key = extraWordsKey(unitId, lesson);
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(key) || "[]");
  } catch {
    return [];
  }
  if (!Array.isArray(saved) || !saved.length) return [];

  const existing = new Set([...lesson.words, ...lesson.homeworkWords].map(entry => entry.text));
  const unique = new Map();
  for (const entry of saved) {
    if (typeof entry?.text !== "string" || typeof entry.pinyin !== "string") continue;
    const text = entry.text.trim().normalize("NFC");
    if (text && !existing.has(text)) unique.set(text, { ...entry, text });
  }
  const words = [...unique.values()];
  if (words.length !== saved.length) {
    try {
      if (words.length) localStorage.setItem(key, JSON.stringify(words));
      else localStorage.removeItem(key);
    } catch {
      // Keep duplicates out of the practice session even if storage is read-only.
    }
  }
  return words;
}

function lessonWords(unitId, lesson) {
  return [
    ...lesson.words,
    ...lesson.homeworkWords.map(entry => ({ ...entry, supplemental: true })),
    ...extraLessonWords(unitId, lesson).map(entry => ({ ...entry, supplemental: true, manual: true }))
  ];
}

function renderTextbookRows(container, lessons, key, unitId, read, removeWord, matches) {
  container.replaceChildren();
  let countShown = 0;
  for (const lesson of lessons) {
    const all = key === "words" ? lessonWords(unitId, lesson) : lesson[key];
    const vocabulary = matches ? all.filter(matches) : all;
    countShown += vocabulary.length;
    if (!vocabulary.length) continue;
    const label = document.createElement("p");
    label.className = "lesson-label";
    label.textContent = lessonLabel(lesson);
    const count = document.createElement("span");
    count.className = "lesson-count";
    const countUnit = key === "words" ? "个词语" : "个字";
    count.textContent = `${vocabulary.length} ${countUnit}`;
    label.append(count);
    const entries = document.createElement("ul");
    entries.className = "textbook-entries";
    for (const entry of vocabulary) {
      const item = document.createElement("li");
      const button = document.createElement("button");
      const term = document.createElement("strong");
      term.textContent = entry.text;
      button.type = "button";
      button.setAttribute("aria-label", `听读 ${entry.text}，${entry.pinyin}${entry.polyphonic ? "，多音字" : ""}`);
      if (entry.polyphonic) {
        item.className = "polyphonic";
      }
      button.append(term, document.createElement("br"), entry.pinyin);
      if (entry.supplemental) {
        const note = document.createElement("small");
        note.textContent = "补充";
        button.append(note);
      }
      button.addEventListener("click", () => read(entry));
      item.append(button);
      if (entry.manual && removeWord) {
        const remove = document.createElement("button");
        item.classList.add("manual-word");
        remove.type = "button";
        remove.className = "remove-word";
        remove.textContent = "删除";
        remove.setAttribute("aria-label", `删除${lessonLabel(lesson)}手动补充的「${entry.text}」`);
        remove.addEventListener("click", () => {
          if (!window.confirm(`确定删除${lessonLabel(lesson)}手动补充的「${entry.text}」吗？删除后将从该课的词语听写中移除。`)) return;
          if (!removeWord(lesson, entry)) return;
          const neighbor = item.nextElementSibling || item.previousElementSibling;
          item.remove();
          if (neighbor) {
            count.textContent = `${entries.childElementCount} ${countUnit}`;
            neighbor.querySelector("button").focus();
          }
          else {
            container.closest("details").querySelector("summary").focus({ preventScroll: true });
            label.remove();
            entries.remove();
          }
        });
        item.append(remove);
      }
      entries.append(item);
    }
    container.append(label, entries);
  }
  return countShown;
}

function vocabularyForm(unitId, lessons, onSave) {
  return wordEntryForm({
    lessons,
    hasWord: (text, lesson) => lessonWords(unitId, lesson).some(entry => entry.text === text),
    saveWord(entry, lesson) {
      localStorage.setItem(extraWordsKey(unitId, lesson), JSON.stringify([...extraLessonWords(unitId, lesson), entry]));
      onSave();
    }
  });
}

function wordEntryForm({ lessons = [], hasWord, saveWord }) {
  const form = document.createElement("form");
  form.className = "vocabulary-form";
  form.innerHTML = `
    <p>${lessons.length ? "添加补充词语" : "添加自由练习词语"}</p>
    <div class="vocabulary-fields">
      ${lessons.length ? '<label>课次<select name="lesson"></select></label>' : ""}
      <label>词语<input name="word" placeholder="如：连忙" required></label>
      <label>拼音（可修改）<input name="pinyin" placeholder="输入词语后自动生成"></label>
      <button class="secondary" type="submit">添加词语</button>
    </div>
    <span class="feedback" role="status"></span>`;
  const lessonSelect = form.elements.namedItem("lesson");
  const wordInput = form.elements.namedItem("word");
  const pinyinInput = form.elements.namedItem("pinyin");
  const feedback = form.querySelector(".feedback");
  let successTimer;
  const readWordInput = () => wordInput.value.trim().normalize("NFC");
  const isChineseWord = text => /^\p{Script=Han}+$/u.test(text);
  async function suggestPinyin(text) {
    if (!isChineseWord(text)) return "";
    const known = textbookUnits.flat().flatMap(lesson => lesson.words).find(entry => entry.text === text);
    if (known) return known.pinyin;
    // Keep the reading taught in the second unit for these examples.
    if (text === "一场雨") return "yī cháng yǔ";
    if (text === "一场雪") return "yī cháng xuě";
    try { await loadPracticeAsset("pinyin"); } catch { return ""; }
    const suggestion = window.pinyinPro?.pinyin(text, { toneType: "symbol", toneSandhi: false });
    return suggestion && !/\p{Script=Han}/u.test(suggestion) ? suggestion : "";
  }
  async function autofillPinyin() {
    const text = readWordInput();
    clearTimeout(successTimer);
    feedback.textContent = "";
    pinyinInput.value = "";
    const suggestion = await suggestPinyin(text);
    if (readWordInput() !== text || pinyinInput.value) return;
    pinyinInput.value = suggestion;
  }
  wordInput.addEventListener("input", event => {
    if (!event.isComposing) autofillPinyin();
  });
  wordInput.addEventListener("compositionend", autofillPinyin);
  for (const lesson of lessons) lessonSelect.add(new Option(lessonLabel(lesson), lesson.id));
  form.addEventListener("submit", async event => {
    event.preventDefault();
    clearTimeout(successTimer);
    const lesson = lessons.find(item => item.id === lessonSelect?.value);
    const text = readWordInput();
    if (!isChineseWord(text)) {
      feedback.textContent = "请输入中文词语。";
      return;
    }
    if (hasWord(text, lesson)) {
      feedback.textContent = `${lesson ? lessonLabel(lesson) : "自由词单"}已有「${text}」。`;
      return;
    }
    const pinyin = pinyinInput.value.trim().normalize("NFC").replace(/\s+/g, " ") || await suggestPinyin(text);
    if (readWordInput() !== text || lesson?.id !== lessonSelect?.value || !form.isConnected) return;
    if (!pinyin || pinyinPlayback.codes(pinyin).some(code => !code)) {
      feedback.textContent = "请在拼音栏填写或核对这个词的拼音。";
      pinyinInput.focus();
      return;
    }
    try {
      if (hasWord(text, lesson)) return;
      saveWord({ text, pinyin }, lesson);
    } catch {
      feedback.textContent = "浏览器暂时无法保存，请检查存储设置后重试。";
      return;
    }
    wordInput.value = "";
    pinyinInput.value = "";
    feedback.textContent = `「${text}」已加入${lesson ? lessonLabel(lesson) + "的词语听写" : "自由词单"}。`;
    successTimer = setTimeout(() => { feedback.textContent = ""; }, 3000);
    wordInput.focus();
  });
  return form;
}

const textbookCategories = [
  ["recognition", "识字表", "认字、读音"],
  ["writing", "写字表", "写字、写拼音"],
  ["words", "词语表", "写词语、写拼音"]
];

function renderTextbook() {
  const unitId = selectedUnitId();
  const panel = document.querySelector("#textbook");
  const content = document.querySelector("#textbook-lessons");
  const lessons = currentUnit().lessons;
  panel.hidden = !lessons;
  content.replaceChildren();
  if (!lessons) return;

  const instruction = document.createElement("p");
  instruction.className = "textbook-hint";
  instruction.textContent = "点击字词听读。";
  const feedback = document.createElement("span");
  feedback.className = "feedback";
  feedback.setAttribute("role", "status");
  content.append(instruction, feedback);
  const read = createWordReader(feedback, () => panel.open && !panel.closest("#map-view").hidden);
  function removeWord(lesson, entry) {
    try {
      const remaining = extraLessonWords(unitId, lesson).filter(word => word.text !== entry.text);
      const key = extraWordsKey(unitId, lesson);
      if (remaining.length) localStorage.setItem(key, JSON.stringify(remaining));
      else localStorage.removeItem(key);
    } catch {
      feedback.textContent = "浏览器暂时无法删除，请检查存储设置后重试。";
      return false;
    }
    feedback.textContent = `已删除${lessonLabel(lesson)}手动补充的「${entry.text}」。`;
    return true;
  }

  for (const [key, title, description] of textbookCategories) {
    const list = document.createElement("details");
    const heading = document.createElement("summary");
    const name = document.createElement("strong");
    name.textContent = title;
    const hint = document.createElement("span");
    hint.textContent = description;
    heading.append(name, hint);
    list.append(heading);
    const rows = document.createElement("div");
    const showRows = () => renderTextbookRows(rows, lessons, key, unitId, read, removeWord);
    if (key === "words") list.append(vocabularyForm(unitId, lessons, showRows));
    showRows();
    list.append(rows);
    content.append(list);
  }
}

function bookSearchMatcher(query) {
  // Keep ü distinct from u; accept v on keyboards without ü.
  const accented = /[\u0300\u0301\u0304\u030c]/u.test(query.normalize("NFD"));
  const normalize = value => {
    let result = value.toLowerCase().replaceAll("v", "ü").normalize("NFD");
    if (!accented) result = result.replace(/[\u0300\u0301\u0304\u030c]/gu, "");
    return result.normalize("NFC").replace(/[\s'’]+/gu, "");
  };
  const pinyin = normalize(query);
  return entry => entry.text.includes(query) || (pinyin.length > 0 && normalize(entry.pinyin).includes(pinyin));
}

const bookSearch = document.querySelector("#book-search");
bookSearch.addEventListener("compositionend", () => {
  bookSearch.dispatchEvent(new Event("input"));
});

document.querySelector("#book-back-top").addEventListener("click", () => {
  document.querySelector("#book-title").focus({ preventScroll: true });
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: reducedMotion ? "instant" : "smooth" });
});

function renderBook(hasContent, courseLabel) {
  const page = document.querySelector("#book-view");
  const navigation = document.querySelector("#book-navigation");
  const sections = document.querySelector("#book-sections");
  const feedback = document.querySelector("#book-feedback");
  document.querySelector("#book-title").textContent = `${courseLabel} · 全册字词`;
  navigation.replaceChildren();
  navigation.hidden = !hasContent;
  sections.replaceChildren();
  feedback.textContent = hasContent ? "" : `${courseLabel}暂无课本字词。`;
  const clear = document.querySelector("#book-search-clear");
  const status = document.querySelector("#book-search-status");
  document.querySelector("#book-search-tools").hidden = !hasContent;
  status.textContent = "";
  if (!hasContent) return;

  const read = createWordReader(feedback, () => !page.hidden);
  function showResults() {
    const query = bookSearch.value.trim();
    const matches = query ? bookSearchMatcher(query) : undefined;
    let total = 0;
    sections.replaceChildren();
    navigation.replaceChildren();
    clear.hidden = !bookSearch.value;
    for (const [key, title] of textbookCategories) {
      const section = document.createElement("section");
      const heading = document.createElement("h2");
      heading.textContent = title;
      heading.tabIndex = -1;
      section.append(heading);
      const jump = document.createElement("button");
      jump.type = "button";
      jump.className = "section-link";
      jump.textContent = title;
      jump.addEventListener("click", () => {
        heading.focus({ preventScroll: true });
        heading.scrollIntoView({ block: "start" });
      });

      for (const [unitId, unit] of Object.entries(practiceUnits)) {
        const rows = document.createElement("div");
        total += renderTextbookRows(rows, unit.lessons, key, unitId, read, undefined, matches);
        if (!rows.childElementCount) continue;
        const unitName = document.createElement("h3");
        unitName.textContent = unit.name;
        section.append(unitName, rows);
      }
      if (section.childElementCount > 1) {
        navigation.append(jump);
        sections.append(section);
      }
    }
    navigation.hidden = total === 0;
    status.textContent = query ? (total ? `找到 ${total} 条匹配` : "没有找到匹配的字词。") : "";
  }
  bookSearch.oninput = event => { if (!event.isComposing) showResults(); };
  clear.onclick = () => {
    bookSearch.value = "";
    showResults();
    bookSearch.focus();
  };
  showResults();
}

let stationPractice;

function setFinishAvailable(available) {
  finish.disabled = !available;
  finishActions.hidden = !available;
}

function enterStationPractice(opener, cleanup) {
  dialog.classList.remove("station-entry");
  practiceInProgress = true;
  const setup = [...body.children];
  const title = document.querySelector("#station-title");
  const subtitle = document.querySelector("#station-type");
  const setupTitle = title.textContent;
  const setupSubtitle = subtitle.textContent;
  stationPractice = () => {
    dialog.classList.add("station-entry");
    cleanup?.();
    pinyinPlayback.stop();
    activePractice = undefined;
    practiceInProgress = false;
    stationPractice = undefined;
    setFinishAvailable(false);
    title.textContent = setupTitle;
    subtitle.textContent = setupSubtitle;
    body.replaceChildren(...setup);
    dialog.scrollTop = 0;
    opener.focus({ preventScroll: true });
  };
}

function startPracticeRecord(activity, lessons, count, source = "") {
  activePractice = {
    activity,
    course: courseSelect.selectedOptions[0].text,
    unit: currentUnit().name,
    lessons: lessons.map(lessonLabel),
    count,
    source
  };
  if (!["review", "word-path"].includes(activity)) activePractice.mistakes = [];
}

function markPracticeFinished() {
  practiceInProgress = false;
  if (practiceExit.open) practiceExit.close();
}

function finishPracticeRecord() {
  if (!activePractice) return "";
  const saved = practiceCalendar.add(activePractice);
  markPracticeFinished();
  activePractice = undefined;
  return saved ? "" : " 浏览器无法保存学习记录，刷新后可能丢失。";
}

function dictationPicker(panel, onChange) {
  const summary = panel.querySelector("summary");
  const selected = summary.querySelector("span");
  const list = panel.querySelector("ul");
  let value;

  function setChoices(choices, preferredValue = value) {
    const choice = choices.find(entry => entry.value === preferredValue) || choices[0];
    value = choice.value;
    selected.textContent = choice.label;
    list.replaceChildren(...choices.map(entry => {
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = entry.label;
      button.setAttribute("aria-pressed", String(entry.value === value));
      button.addEventListener("click", () => {
        value = entry.value;
        setChoices(choices);
        panel.open = false;
        summary.focus();
        onChange?.();
      });
      item.append(button);
      return item;
    }));
  }

  panel.addEventListener("keydown", event => {
    if (event.key !== "Escape" || !panel.open) return;
    event.preventDefault();
    panel.open = false;
    summary.focus();
  });
  panel.addEventListener("toggle", () => {
    if (!panel.open || !panel.isConnected) return;
    const bounds = dialog.getBoundingClientRect();
    const anchor = summary.getBoundingClientRect();
    const below = bounds.bottom - anchor.bottom - 12;
    const above = anchor.top - bounds.top - 12;
    const openAbove = below < Math.min(list.scrollHeight + 2, 224) && above > below;
    panel.classList.toggle("opens-above", openAbove);
    list.style.setProperty("--picker-space", `${Math.max(0, openAbove ? above : below)}px`);
  });

  return { get value() { return value; }, setChoices };
}

function closePickersOnOutsidePress(form) {
  form.addEventListener("pointerdown", event => {
    for (const picker of form.querySelectorAll(".dictation-picker[open]")) {
      if (!picker.contains(event.target)) picker.open = false;
    }
  });
}

function addLessonPicker(form, lessons, onChange) {
  form.insertAdjacentHTML("afterbegin", `<div class="dictation-field">
        <span id="workshop-lesson-label">选课</span>
        <details class="dictation-picker" id="workshop-lesson">
          <summary aria-labelledby="workshop-lesson-label workshop-lesson-value"><span id="workshop-lesson-value"></span></summary>
          <ul aria-labelledby="workshop-lesson-label"></ul>
        </details>
      </div>`);
  const key = `lesson:${selectedUnitId()}`;
  const picker = dictationPicker(form.querySelector(".dictation-picker"), () => {
    savePracticeSelection(key, picker.value);
    onChange?.();
  });
  picker.setChoices(lessons.map(lesson => ({ value: lesson.id, label: lessonLabel(lesson) })), readPracticeSelection(key));
  closePickersOnOutsidePress(form);
  return () => lessons.find(lesson => lesson.id === picker.value);
}

function renderDictationSetup(unit) {
  setFinishAvailable(false);
  body.innerHTML = `
    <form class="dictation-setup">
      <fieldset class="dictation-modes">
        <legend class="sr-only">练习模式</legend>
        <label><input class="sr-only" type="radio" name="dictation-mode" value="dictation" checked><span>听写</span></label>
        <label><input class="sr-only" type="radio" name="dictation-mode" value="review"><span>复习</span></label>
        <label><input class="sr-only" type="radio" name="dictation-mode" value="free"><span>自由模式</span></label>
      </fieldset>
      <div class="dictation-field">
        <span id="dictation-lesson-label">选课</span>
        <details class="dictation-picker" id="dictation-lesson" name="dictation-setup">
          <summary aria-labelledby="dictation-lesson-label dictation-lesson-value"><span id="dictation-lesson-value"></span></summary>
          <ul aria-labelledby="dictation-lesson-label"></ul>
        </details>
      </div>
      <div class="dictation-field">
        <span id="dictation-source-label">题目</span>
        <details class="dictation-picker" id="dictation-source" name="dictation-setup">
          <summary aria-labelledby="dictation-source-label dictation-source-value"><span id="dictation-source-value"></span></summary>
          <ul aria-labelledby="dictation-source-label"></ul>
        </details>
      </div>
      <button class="primary" type="submit">进入听写</button>
    </form>
    <section class="free-dictation" aria-label="自由词单" hidden>
      <ul class="free-dictation-words"></ul>
      <div class="workshop-actions">
        <button class="primary" type="button" data-free-practice="dictation">进入听写</button>
        <button class="primary" type="button" data-free-practice="review">进入复习</button>
      </div>
    </section>`;
  const form = body.querySelector("form");
  const modes = form.querySelector(".dictation-modes");
  const isReviewMode = () => modes.querySelector(":checked").value === "review";
  const unitId = selectedUnitId();
  const lessonKey = `lesson:${unitId}`;
  const lessonSelect = dictationPicker(form.querySelector("#dictation-lesson"), () => {
    savePracticeSelection(lessonKey, lessonSelect.value);
    updateSources();
  });
  const sourceSelect = dictationPicker(form.querySelector("#dictation-source"));
  const start = form.querySelector('button[type="submit"]');
  const selectedLesson = () => unit.lessons.find(lesson => lesson.id === lessonSelect.value);
  function updateSources() {
    const lesson = selectedLesson();
    const words = lessonWords(unitId, lesson);
    const choices = [{ value: "writing", label: `写字表（${lesson.writing.length} 题）` }];
    if (words.length) choices.unshift({ value: "words", label: `词语表（${words.length} 题）` });
    sourceSelect.setChoices(choices);
  }
  lessonSelect.setChoices(
    unit.lessons.map(lesson => ({ value: lesson.id, label: lessonLabel(lesson) })),
    readPracticeSelection(lessonKey)
  );
  updateSources();
  closePickersOnOutsidePress(form);
  const free = body.querySelector(".free-dictation");
  const fields = form.querySelectorAll(".dictation-field");
  const freeMode = () => modes.querySelector(":checked").value === "free";
  function updateMode() {
    const isFree = freeMode();
    for (const field of fields) field.hidden = isFree;
    start.hidden = isFree;
    free.hidden = !isFree;
    start.textContent = isReviewMode() ? "进入复习" : "进入听写";
    document.querySelector("#station-type").textContent = isFree
      ? "自由模式"
      : `${unit.name} · 听写`;
  }
  modes.addEventListener("change", updateMode);
  form.addEventListener("submit", event => {
    event.preventDefault();
    if (freeMode()) return;
    const lesson = selectedLesson();
    const writing = sourceSelect.value === "writing";
    const words = writing ? writingPrompts(lesson) : lessonWords(unitId, lesson);
    startDictationPractice(isReviewMode(), words, [lesson], writing ? "写字表" : "词语表", start);
  });
  setupFreeDictation(free);
}

function startDictationPractice(review, words, lessons, source, opener) {
  if (!words.length) return;
  enterStationPractice(opener);
  if (lessons.length) document.querySelector("#station-type").textContent = `${currentUnit().name} · ${lessons.map(lessonLabel).join("、")} · 听写`;
  pinyinPlayback.prepare().catch(() => {});
  pinyinPlayback.stop();
  startPracticeRecord(review ? "review" : "dictation", lessons, words.length, source);
  if (!lessons.length) activePractice.unit = "自由模式";
  if (review) renderDictationReview(words);
  else renderDictation(words);
  body.querySelector("#speak").focus();
}

function setupFreeDictation(panel) {
  const key = "zizidao.free-dictation.v2";
  let state = { lists: [], selected: 0 };
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(saved?.lists)) {
      state = saved;
    } else {
      const legacy = JSON.parse(localStorage.getItem("zizidao.free-dictation.v1") || "[]");
      const words = Array.isArray(legacy) ? legacy.filter(word =>
        typeof word?.text === "string" && typeof word.pinyin === "string") : [];
      if (words.length) state.lists.push({ name: "原有词单", words });
      localStorage.setItem(key, JSON.stringify(state));
    }
  } catch {
    // The word lists remain available in the current dialog when storage is unavailable.
  }
  const list = panel.querySelector("ul");
  const buttons = panel.querySelectorAll("[data-free-practice]");
  const manager = document.createElement("div");
  manager.className = "free-list-manager";
  manager.innerHTML = `
    <p class="free-list-empty">先新建一张词单，再添加要练习的词语。</p>
    <label>当前词单<select></select></label>
    <div class="workshop-actions">
      <button class="secondary" type="button" data-list-action="new">新建词单</button>
      <button class="secondary" type="button" data-list-action="rename">重命名</button>
      <button class="secondary" type="button" data-list-action="delete">删除词单</button>
    </div>
    <form class="free-list-name" hidden>
      <label>词单名称<input name="name" maxlength="40" required></label>
      <div class="workshop-actions">
        <button class="primary" type="submit">保存</button>
        <button class="secondary" type="button" data-list-action="cancel">取消</button>
      </div>
    </form>
    <p class="feedback" role="status"></p>`;
  const editor = document.createElement("div");
  panel.prepend(manager, editor);
  const picker = manager.querySelector("select");
  const empty = manager.querySelector(".free-list-empty");
  const nameForm = manager.querySelector("form");
  const nameInput = nameForm.elements.namedItem("name");
  const status = manager.querySelector(".feedback");
  const action = name => manager.querySelector(`[data-list-action="${name}"]`);
  const current = () => state.lists[state.selected];
  let namingAction;

  function saveLists() {
    status.textContent = "";
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch {
      status.textContent = "浏览器无法保存词单，本次打开期间仍可练习。";
    }
  }

  function showList() {
    picker.replaceChildren(...state.lists.map(({ name }, index) => new Option(name, index)));
    const hasList = Boolean(current());
    picker.closest("label").hidden = !hasList;
    picker.selectedIndex = state.selected;
    empty.hidden = hasList;
    action("new").className = hasList ? "secondary" : "primary";
    action("rename").hidden = action("delete").hidden = !hasList;
    nameForm.hidden = true;
    editor.replaceChildren();
    const wordList = current();
    if (wordList) {
      editor.append(wordEntryForm({
        hasWord: text => wordList.words.some(word => word.text === text),
        saveWord(word) {
          wordList.words.push(word);
          saveLists();
          renderWords();
        }
      }));
    }
    renderWords();
  }

  picker.onchange = () => {
    state.selected = picker.selectedIndex;
    saveLists();
    showList();
    picker.focus();
  };

  for (const mode of ["new", "rename"]) {
    action(mode).onclick = () => {
      namingAction = mode;
      status.textContent = "";
      nameInput.value = mode === "rename" ? current().name : "";
      nameForm.hidden = false;
      empty.hidden = true;
      nameInput.select();
      nameInput.focus();
    };
  }
  action("cancel").onclick = () => {
    nameForm.hidden = true;
    status.textContent = "";
    empty.hidden = Boolean(current());
    action(namingAction).focus();
  };
  nameForm.onsubmit = event => {
    event.preventDefault();
    const name = nameInput.value.trim().normalize("NFC");
    if (!name || state.lists.some(item => item.name === name &&
        (namingAction === "new" || item !== current()))) {
      status.textContent = name ? "已有同名词单，请换一个名称。" : "请输入词单名称。";
      nameInput.focus();
      return;
    }
    if (namingAction === "rename") {
      current().name = name;
    } else {
      state.selected = state.lists.push({ name, words: [] }) - 1;
    }
    saveLists();
    showList();
    picker.focus();
  };
  action("delete").onclick = () => {
    if (!window.confirm(`删除词单「${current().name}」及其中的词语？`)) return;
    state.lists.splice(state.selected, 1);
    state.selected = Math.max(0, Math.min(state.selected, state.lists.length - 1));
    saveLists();
    showList();
    (current() ? picker : action("new")).focus();
  };

  function renderWords() {
    const words = current()?.words || [];
    list.replaceChildren();
    list.hidden = !words.length;
    for (const word of words) {
      const row = document.createElement("li");
      const label = document.createElement("span");
      label.textContent = `${word.text} · ${word.pinyin}`;
      const remove = document.createElement("button");
      remove.className = "secondary";
      remove.type = "button";
      remove.textContent = "删除";
      remove.setAttribute("aria-label", `删除「${word.text}」`);
      remove.onclick = () => {
        if (!window.confirm(`从自由词单删除「${word.text}」？`)) return;
        current().words = words.filter(item => item !== word);
        saveLists();
        renderWords();
        editor.querySelector('input[name="word"]').focus();
      };
      row.append(label, remove);
      list.append(row);
    }
    buttons[0].parentElement.hidden = !words.length;
  }
  for (const button of buttons) {
    button.onclick = () => {
      const { name, words } = current();
      startDictationPractice(button.dataset.freePractice === "review", words, [], `词单：${name}`, button);
    };
  }
  showList();
}

function writingPrompts(lesson) {
  return lesson.writing.map(entry => {
    const related = lesson.words.find(word => [...word.text].some((character, index) =>
      character === entry.text && word.pinyin.split(" ")[index] === entry.pinyin));
    const [text, pinyin] = readingCues[`${entry.text}:${entry.pinyin}`] || [related?.text, related?.pinyin];
    if (!text) return entry;
    const position = text.indexOf(entry.text);
    const instruction = position === 0 ? "dì yī ge zì"
      : position === text.length - 1 ? "zuì hòu yī ge zì"
      : `dì ${["yī", "èr", "sān", "sì"][position]} ge zì`;
    return { ...entry, spokenText: text, spokenPinyin: `${pinyin} ， ${instruction}` };
  });
}

function createWordReader(feedback, isOpen = () => dialog.open) {
  let revision = 0;
  return function read(entry, onEnd, onError) {
    const current = ++revision;
    const isCurrent = () => current === revision && feedback.isConnected && isOpen();
    feedback.textContent = typeof pinyinAudioBank === "undefined" ? "正在加载读音…" : "";
    pinyinPlayback.play(entry.spokenPinyin || entry.pinyin, () => {
      if (isCurrent()) {
        feedback.textContent = "";
        onEnd?.();
      }
    }, entry.spokenText || entry.text).catch(error => {
      if (!isCurrent()) return;
      feedback.textContent = error.message === "missing-pinyin"
        ? "这项缺少可用的书面读音，请核对拼音。"
        : "没能播放书面读音，请再点一次听读。";
      onError?.();
    });
  };
}

function renderDictationReview(words) {
  setFinishAvailable(false);
  body.innerHTML = `
    <p>听一听，看着屏幕，在纸上写字词和拼音。</p>
    <div class="exercise">
      <div role="status">
        <p id="word-progress"></p>
        <p class="review-word"><strong id="review-term"></strong><span id="review-pinyin"></span></p>
      </div>
      <div class="dictation-controls">
        <button type="button" id="previous-word">上一个</button>
        <button type="button" id="speak" class="playback-button">🔊 听读</button>
        <button type="button" id="next-word">下一个</button>
      </div>
      <span id="word-feedback" class="feedback" role="status"></span>
    </div>`;
  const progress = body.querySelector("#word-progress");
  const term = body.querySelector("#review-term");
  const pinyin = body.querySelector("#review-pinyin");
  const speak = body.querySelector("#speak");
  const previous = body.querySelector("#previous-word");
  const next = body.querySelector("#next-word");
  const feedback = body.querySelector("#word-feedback");
  const read = createWordReader(feedback);
  let index = 0;
  let autoRead;

  function showWord() {
    window.clearTimeout(autoRead);
    pinyinPlayback.stop();
    feedback.textContent = "";
    progress.textContent = `复习 · 第 ${index + 1} / ${words.length} 个`;
    term.textContent = words[index].text;
    pinyin.textContent = words[index].pinyin;
    previous.disabled = index === 0;
    next.textContent = index === words.length - 1 ? "结束复习" : "下一个";
    autoRead = window.setTimeout(() => {
      if (dialog.open && feedback.isConnected) read(words[index]);
    }, 200);
  }

  speak.addEventListener("click", () => {
    window.clearTimeout(autoRead);
    read(words[index]);
  });
  previous.addEventListener("click", () => {
    index -= 1;
    showWord();
    if (previous.disabled) speak.focus();
  });
  next.addEventListener("click", () => {
    if (index === words.length - 1) {
      window.clearTimeout(autoRead);
      pinyinPlayback.stop();
      document.querySelector("#announcement").textContent = `复习完成。${finishPracticeRecord()}`;
      stationPractice();
      return;
    }
    index += 1;
    showWord();
  });
  showWord();
}

function renderDictation(words, retry = false) {
  if (retry) practiceInProgress = true;
  setFinishAvailable(false);
  body.innerHTML = `
    <p>听到字词后，在纸上写字和拼音。写完一题，再点「下一个」。</p>
    <div class="exercise">
      <p id="word-progress" role="status"></p>
      <div class="dictation-controls">
        <button type="button" id="previous-word" disabled>上一个</button>
        <button type="button" id="speak" class="playback-button">🔊 再听一遍</button>
        <button type="button" id="next-word" disabled>下一个</button>
      </div>
      <span id="word-feedback" class="feedback" role="status"></span>
    </div>`;
  const progress = body.querySelector("#word-progress");
  const speak = body.querySelector("#speak");
  const previous = body.querySelector("#previous-word");
  const next = body.querySelector("#next-word");
  const feedback = body.querySelector("#word-feedback");
  const read = createWordReader(feedback);
  let index = 0;

  function showWordPosition() {
    progress.textContent = `${retry ? "错词重听" : "听写"} · 第 ${index + 1} / ${words.length} 题`;
    previous.disabled = index === 0;
    next.textContent = index === words.length - 1 ? "我写完了" : "下一个";
  }

  function readWord() {
    next.disabled = true;
    read(words[index], () => { next.disabled = false; });
  }

  speak.addEventListener("click", readWord);
  previous.addEventListener("click", () => {
    index -= 1;
    showWordPosition();
    readWord();
    if (previous.disabled) speak.focus();
  });
  next.addEventListener("click", () => {
    if (index === words.length - 1) {
      pinyinPlayback.stop();
      renderCorrection(words, retry);
      return;
    }
    index += 1;
    showWordPosition();
    readWord();
    speak.focus();
  });
  showWordPosition();
  if (retry) speak.focus();
  readWord();
}

function correctionSyllables(pinyin, characters) {
  const syllables = pinyin.trim().split(/[\s'’]+|(?<=[1-5])(?=\p{L})/u);
  for (let index = 1; index < characters.length && syllables.length < characters.length; index += 1) {
    const previous = syllables[index - 1] || "";
    if (characters[index] === "儿" && /r[1-5]?$/.test(previous)) {
      syllables[index - 1] = previous.replace(/r([1-5])?$/, "$1");
      syllables.splice(index, 0, "r");
    }
  }
  return syllables.length === characters.length ? syllables : [];
}

function renderCorrection(words, isRetry) {
  body.innerHTML = `
    <h3 id="correction-title" tabindex="-1">对照订正</h3>
    <p>逐字核对纸上的答案，再勾选每个字的汉字或拼音是否写错。</p>
    <ol class="answer-list"></ol>
    <button type="button" class="secondary" id="retry-words" disabled>只重听写错的字词</button>`;
  const list = body.querySelector(".answer-list");
  const retry = body.querySelector("#retry-words");
  const mistakes = new Map();

  for (const word of words) {
    const row = document.createElement("li");
    const characters = [...word.text];
    const syllables = correctionSyllables(word.pinyin, characters);
    const cells = document.createElement("div");
    const characterMistakes = new Map();
    cells.className = "answer-characters";
    for (const [index, character] of characters.entries()) {
      const cell = document.createElement("fieldset");
      const heading = document.createElement("legend");
      const syllable = document.createElement("span");
      const checks = document.createElement("div");
      heading.textContent = character;
      syllable.className = "answer-syllable";
      syllable.textContent = syllables[index] || "";
      checks.className = "answer-checks";
      const kinds = new Set();
      for (const kind of ["汉字", "拼音"]) {
        const label = document.createElement("label");
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.setAttribute("aria-label", `${word.text}第 ${index + 1} 个字「${character}」的${kind}写错了`);
        checkbox.addEventListener("change", () => {
          if (checkbox.checked) kinds.add(kind);
          else kinds.delete(kind);
          if (kinds.size) characterMistakes.set(index, { index, character, pinyin: syllables[index], kinds: [...kinds] });
          else characterMistakes.delete(index);
          if (characterMistakes.size) mistakes.set(word, [...characterMistakes.values()].sort((a, b) => a.index - b.index));
          else mistakes.delete(word);
          retry.disabled = mistakes.size === 0;
          if (!isRetry && activePractice?.activity === "dictation") {
            activePractice.mistakes = words.filter(entry => mistakes.has(entry)).map(entry => ({
              text: entry.text, pinyin: entry.pinyin, characters: mistakes.get(entry)
            }));
            saveCompletedStation();
          }
        });
        label.append(checkbox, `${kind}错`);
        checks.append(label);
      }
      cell.append(heading, syllable, checks);
      cells.append(cell);
    }
    row.append(cells);
    list.append(row);
  }

  retry.addEventListener("click", () => renderDictation(words.filter(word => mistakes.has(word)), true));
  if (isRetry) markPracticeFinished();
  else saveCompletedStation();
  setFinishAvailable(true);
  body.querySelector("#correction-title").focus();
}

function renderPronunciationOverview(examples) {
  setFinishAvailable(false);
  body.innerHTML = `
    <h3 id="pronunciation-overview-title">本单元多音字</h3>
    <p class="pronunciation-overview-help">点例词听读。</p>
    <ul class="pronunciation-overview" aria-labelledby="pronunciation-overview-title"></ul>
    <span class="feedback" role="status"></span>
    <button type="button" class="primary" id="start-pronunciation">开始练习</button>`;
  const readingsByCharacter = new Map();
  for (const { character, answer, exampleWord, examplePinyin } of examples) {
    if (!readingsByCharacter.has(character)) readingsByCharacter.set(character, new Map());
    readingsByCharacter.get(character).set(answer, { word: exampleWord, pinyin: examplePinyin });
  }
  const list = body.querySelector(".pronunciation-overview");
  const read = createWordReader(body.querySelector(".feedback"));
  for (const [character, readings] of readingsByCharacter) {
    const item = document.createElement("li");
    const term = document.createElement("strong");
    term.textContent = character;
    item.append(term);
    for (const [pinyin, exampleWord] of readings) {
      const { word, pinyin: wordPinyin } = exampleWord;
      const button = document.createElement("button");
      button.type = "button";
      button.setAttribute("aria-label", `听读 ${word}，${character}读 ${pinyin}`);
      const reading = document.createElement("span");
      reading.textContent = pinyin;
      const example = document.createElement("span");
      example.textContent = word;
      button.append(reading, example);
      button.addEventListener("click", () => read({ text: word, pinyin: wordPinyin }));
      item.append(button);
    }
    list.append(item);
  }
  body.querySelector("#start-pronunciation").addEventListener("click", () => {
    pinyinPlayback.stop();
    const lessonIds = new Set(examples.map(example => example.lessonId));
    const lessons = currentUnit().lessons.filter(lesson => lessonIds.has(lesson.id));
    enterStationPractice(body.querySelector("#start-pronunciation"));
    startPracticeRecord("pronunciation", lessons, examples.length);
    renderPronunciation(examples);
    body.querySelector("legend").focus();
  });
}

function renderPronunciation(examples, { index = 0, mistakes = new Set(), retry = false } = {}) {
  setFinishAvailable(false);
  const example = examples[index];
  body.innerHTML = `
    <p>${retry ? "错题重做 · " : ""}第 ${index + 1} / ${examples.length} 题 · 选出加粗字的读音</p>
    <div class="exercise">
      <fieldset>
        <legend tabindex="-1"></legend>
        <div class="pronunciation-options"></div>
        <span class="feedback" role="status"></span>
      </fieldset>
    </div>`;
  const group = body.querySelector("fieldset");
  const sentence = group.querySelector("legend");
  const target = document.createElement("strong");
  target.className = "target-character";
  target.textContent = example.character;
  sentence.append(example.before, target, example.after);
  const feedback = group.querySelector(".feedback");
  const choices = group.querySelector(".pronunciation-options");
  let recordedMistake;
  const options = example.options.map(reading => {
    const choice = document.createElement("button");
    choice.type = "button";
    choice.textContent = reading;
    choice.setAttribute("aria-pressed", "false");
    choices.append(choice);
    return choice;
  });

  for (const choice of options) {
    choice.addEventListener("click", () => {
      for (const option of options) option.setAttribute("aria-pressed", String(option === choice));
      pinyinPlayback.play(choice.textContent).catch(() => {
        if (dialog.open && choice.isConnected && choice.getAttribute("aria-pressed") === "true") {
          document.querySelector("#announcement").textContent = "这次没能播放选项读音。";
        }
      });
      if (choice.textContent !== example.answer) {
        mistakes.add(example);
        if (!retry && activePractice?.activity === "pronunciation") {
          if (!recordedMistake) {
            recordedMistake = {
              text: sentence.textContent,
              character: example.character,
              pinyin: example.answer,
              choices: []
            };
            activePractice.mistakes.push(recordedMistake);
          }
          if (!recordedMistake.choices.includes(choice.textContent)) {
            recordedMistake.choices.push(choice.textContent);
          }
        }
        feedback.classList.add("wrong-answer");
        feedback.textContent = `再试一次。${example.hint}`;
        return;
      }
      feedback.classList.remove("wrong-answer");
      feedback.textContent = `答对了！这里的「${example.character}」读 ${example.answer}。`;
      for (const option of options) option.disabled = true;
      if (index + 1 === examples.length && !mistakes.size) saveCompletedStation();
      window.setTimeout(() => {
        if (!dialog.open || !feedback.isConnected) return;
        if (index + 1 < examples.length) {
          renderPronunciation(examples, { index: index + 1, mistakes, retry });
        } else if (mistakes.size) {
          renderPronunciation([...mistakes], { retry: true });
        } else {
          setFinishAvailable(true);
          finish.focus();
          return;
        }
        body.querySelector("legend").focus();
      }, 1000);
    });
  }
}

function openStation(station) {
  activeStation = station;
  dialog.classList.add("station-entry");
  stationPractice = undefined;
  activePractice = undefined;
  dialog.classList.toggle("dictation", station.id === "dictation");
  dialog.classList.toggle("pronunciation", station.id === "review");
  dialog.classList.toggle("storybook-game", ["bubbles", "word-path"].includes(station.id));
  dialog.classList.toggle("workshop", ["copy", "dictionary", "bubbles", "word-path"].includes(station.id));
  document.querySelector("#station-title").textContent = station.name;
  document.querySelector("#station-type").textContent = [currentUnit().name, station.type].filter(Boolean).join(" · ");
  const exercises = currentUnit()[station.id];
  if (["bubbles", "word-path"].includes(station.id)) {
    const loading = document.createElement("p");
    loading.setAttribute("role", "status");
    body.replaceChildren(loading);
    function loadGame() {
      loading.textContent = "正在打开游戏…";
      loadPracticeScript(station.id + ".js").then(() => {
        if (!dialog.open || !loading.isConnected) return;
        if (station.id === "bubbles") renderBubbleSetup();
        else renderWordPathSetup(currentUnit());
        body.querySelector("#workshop-lesson summary")?.focus();
      }).catch(() => {
        if (!dialog.open || !loading.isConnected) return;
        const retry = document.createElement("button");
        retry.className = "secondary";
        retry.textContent = "重新加载";
        retry.onclick = loadGame;
        loading.textContent = "游戏加载失败。";
        loading.append(retry);
      });
    }
    loadGame();
  }
  if (station.id === "dictionary") renderDictionarySetup(currentUnit());
  if (station.id === "copy") renderWorkshopSetup(currentUnit());
  if (station.id === "dictation") renderDictationSetup(currentUnit());
  if (station.id === "review") renderPronunciationOverview(exercises);
  practiceScrollY = window.scrollY;
  document.documentElement.style.setProperty("--practice-scroll-offset", `${-practiceScrollY}px`);
  dialog.showModal();
  // Keep an in-page Back destination while the practice dialog is open.
  const precedingState = history.state;
  const url = location.href;
  history.pushState({ ...precedingState, zizidaoPractice: true }, "", url);
  practiceHistory = { precedingState, url };
  body.querySelector(".dictation-modes input:checked, #start-pronunciation, #workshop-lesson summary")?.focus();
}

const savedUnit = readPracticeSelection("unit");
const initialUnit = Object.hasOwn(practiceUnits, savedUnit) ? savedUnit : "1";
for (const [id, unit] of Object.entries(practiceUnits)) {
  const label = document.createElement("label");
  label.className = "unit-option";
  const input = document.createElement("input");
  input.className = "sr-only";
  input.type = "radio";
  input.name = "practice-unit";
  input.value = id;
  input.checked = id === initialUnit;
  const title = document.createElement("span");
  title.textContent = unit.name;
  label.append(input, title);
  unitOptions.append(label);
}

function revealUnit(label, behavior = "auto", includeNeighbor = false) {
  const viewport = unitOptions.getBoundingClientRect();
  const button = label.getBoundingClientRect();
  const inset = 3;
  const left = button.left - viewport.left - inset;
  const right = button.right - viewport.right + inset;
  let distance = left < 0 ? left : Math.max(0, right);
  if (includeNeighbor) {
    const previous = label.previousElementSibling?.getBoundingClientRect() ?? button;
    const next = label.nextElementSibling?.getBoundingClientRect() ?? button;
    const revealLeft = previous.left - viewport.left - inset;
    const revealRight = next.right - viewport.right + inset;
    // On narrow screens, reveal the neighbor on the tapped side while keeping the selection visible.
    if (revealRight > 0 && (revealLeft >= 0 || button.right + button.left >= viewport.right + viewport.left)) {
      distance = Math.min(revealRight, Math.max(0, left));
    } else if (revealLeft < 0) {
      distance = Math.max(revealLeft, Math.min(0, right));
    }
  }
  if (distance) unitOptions.scrollBy({ left: distance, behavior });
}

unitOptions.addEventListener("click", event => {
  const label = event.target.closest(".unit-option");
  if (label) revealUnit(label, "auto", true);
});
unitSelect.addEventListener("change", event => {
  savePracticeSelection("unit", event.target.value);
  revealUnit(event.target.closest(".unit-option"), "auto", true);
  renderMap();
});

function saveCompletedStation() {
  if (!activePractice) return;
  const saved = practiceCalendar.add(activePractice);
  markPracticeFinished();
  const key = completionKey(activeStation);
  const announcement = document.querySelector("#announcement");
  announcement.textContent = saved ? "练习已完成。" : "浏览器无法保存学习记录，刷新后可能丢失。";
  if (completed.has(key)) return;
  completed.add(key);
  try {
    localStorage.setItem(storageKey, JSON.stringify([...completed]));
    if (saved) announcement.textContent = "获得一颗星！";
  } catch {
    announcement.textContent += " 浏览器无法保存星星。";
  }
  renderMap();
}

finish.addEventListener("click", () => {
  if (!dialog.open || finish.disabled) return;
  if (stationPractice) stationPractice();
  else dialog.close();
});

const practiceExit = document.querySelector("#practice-exit");
dialog.querySelector('form[method="dialog"]').addEventListener("submit", event => {
  if (!stationPractice) return;
  event.preventDefault();
  if (practiceInProgress) practiceExit.showModal();
  else stationPractice();
});
practiceExit.querySelector("form").addEventListener("submit", event => {
  if (event.submitter?.value !== "exit") return;
  event.preventDefault();
  practiceExit.close();
  stationPractice();
});
dialog.addEventListener("cancel", event => event.preventDefault());
window.addEventListener("popstate", () => {
  if (!dialog.open || !practiceHistory || history.state?.zizidaoPractice) return;
  const { precedingState, url } = practiceHistory;
  history.pushState({ ...precedingState, zizidaoPractice: true }, "", url);
});

dialog.addEventListener("close", () => {
  practiceInProgress = false;
  document.documentElement.style.removeProperty("--practice-scroll-offset");
  window.scrollTo({ top: practiceScrollY, behavior: "instant" });
  if (practiceHistory && history.state?.zizidaoPractice) history.back();
  practiceHistory = undefined;
  pinyinPlayback.stop();
  if (document.querySelector("#map-view").hidden) return;
  const opener = cardList.children[stations.indexOf(activeStation)];
  opener.focus({ preventScroll: true });
});

for (const [index, number] of [..."一二三四五六"].entries()) {
  const group = document.createElement("optgroup");
  group.label = `${number}年级`;
  group.append(
    new Option(`${group.label}上册`, `${index + 1}-upper`),
    new Option(`${group.label}下册`, `${index + 1}-lower`)
  );
  courseSelect.append(group);
}
courseSelect.value = availableCourse;

function renderView() {
  if (dialog.open) return;
  const view = { "#calendar": "calendar", "#book": "book" }[location.hash] || "map";
  const bookPage = document.querySelector("#book-view");
  const leavingBook = !bookPage.hidden && view !== "book";
  bookPage.hidden = view !== "book";
  const hasContent = courseSelect.value === availableCourse;
  const courseLabel = courseSelect.selectedOptions[0].text;
  document.querySelector("#map-view").hidden = view !== "map";
  document.querySelector("#calendar-view").hidden = view !== "calendar";
  document.querySelector("#hero-description").hidden = !hasContent;
  unitSelect.hidden = !hasContent;
  document.querySelector("#course-practice").hidden = !hasContent;
  const practiceUnavailable = document.querySelector("#practice-unavailable");
  practiceUnavailable.hidden = hasContent;
  if (!hasContent) {
    practiceUnavailable.textContent = `${courseLabel}暂无练习题库。`;
  }
  if (view === "map" && hasContent) revealUnit(unitSelect.querySelector(":checked").closest(".unit-option"), "instant");
  if (view === "calendar") practiceCalendar.render();
  if (view === "book") {
    renderBook(hasContent, courseLabel);
    window.scrollTo(0, 0);
    document.querySelector("#book-title").focus({ preventScroll: true });
  } else if (leavingBook && view === "map" && hasContent) {
    document.querySelector("#open-book").focus();
  }
}

courseSelect.addEventListener("change", () => {
  pinyinPlayback.stop();
  renderMissionsTitle();
  renderView();
});
window.addEventListener("hashchange", () => {
  pinyinPlayback.stop();
  renderView();
});
for (const [index, lessons] of textbookUnits.entries()) {
  for (const lesson of lessons) extraLessonWords(index + 1, lesson);
}
renderMap();
renderView();

window.addEventListener("load", () => {
  if (window.requestIdleCallback) window.requestIdleCallback(warmPracticeScripts, { timeout: 2500 });
  else window.setTimeout(warmPracticeScripts, 500);
}, { once: true });

document.querySelector(".hero-rabbit-trigger").addEventListener("click", async () => {
  const rabbit = document.querySelector(".hero-rabbit-guest");
  if (!rabbit.hasAttribute("src")) rabbit.src = "assets/storybook-rabbit-front.webp";
  try {
    await rabbit.decode();
  } catch {
    rabbit.removeAttribute("src");
    return;
  }
  for (const animation of rabbit.getAnimations()) animation.cancel();
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  rabbit.animate(reducedMotion
    ? [{ opacity: 1 }, { opacity: 1 }]
    : [
        { opacity: 0, transform: "translate(220%, -20%) scale(.65)" },
        { opacity: 1, transform: "translate(110%, -46%) rotate(-4deg)", offset: .1 },
        { opacity: 1, transform: "translate(0, 0)", offset: .21 },
        { opacity: 1, transform: "translate(0, 0)", offset: .79, easing: "ease-out" },
        { opacity: 1, transform: "translate(110%, -46%) rotate(4deg)", offset: .9, easing: "ease-in" },
        { opacity: 1, transform: "translate(220%, -20%) scale(.65)" }
      ], { duration: 2200, easing: "linear" });
});
