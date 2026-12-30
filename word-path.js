"use strict";

const wordPathTextbookWords = textbookUnits.flat().flatMap(lesson => lesson.words);

// A few lessons have no two disjoint words in the printed vocabulary lists.
const wordPathExtraWords = readWordRow(
  "冻雾:dòng wù/雷暴:léi bào/贫富:pín fù/虚假:xū jiǎ/钢琴:gāng qín/滑梯:huá tī/" +
  "瀑布:pù bù/紫烟:zǐ yān/卧铺:wò pù/改签:gǎi qiān/科考:kē kǎo/渔货:yú huò/" +
  "蜜蜂:mì fēng/爆炒:bào chǎo/苍茫:cāng máng/独钓:dú diào/饥饿:jī è/杠杆:gàng gǎn/" +
  "蚯蚓:qiū yǐn/骆驼:luò tuo"
);

function makeWordPathLevels(lesson, vocabulary) {
  const letters = new Set([...lesson.recognition, ...lesson.writing, ...vocabulary].flatMap(entry => [...entry.text]));
  const words = new Map();
  for (const word of [...vocabulary, ...wordPathTextbookWords, ...wordPathExtraWords]) {
    const chars = [...word.text];
    if (chars.length === 2 && chars[0] !== chars[1] && chars.every(char => letters.has(char)) && !words.has(word.text)) {
      words.set(word.text, word);
    }
  }
  const local = new Set(vocabulary.map(word => word.text));
  const candidates = [...words.keys()];
  const combinations = new Map();
  for (const [index, first] of candidates.entries()) {
    for (const second of candidates.slice(index + 1)) {
      const tiles = [...first, ...second];
      if (new Set(tiles).size !== 4) continue;
      const key = tiles.slice().sort().join("");
      const score = Number(local.has(first)) + Number(local.has(second));
      if ((combinations.get(key)?.score ?? -1) < score) combinations.set(key, { tiles, score });
    }
  }
  const remaining = [...combinations.values()].sort((a, b) => b.score - a.score);
  const levels = [];
  const appearances = new Map();
  let previous = new Set();
  while (remaining.length) {
    let bestIndex = 0;
    let bestOverlap = Infinity;
    let bestAppearances = Infinity;
    for (const [index, candidate] of remaining.entries()) {
      if (candidate.score !== remaining[0].score) break;
      const overlap = candidate.tiles.filter(tile => previous.has(tile)).length;
      const count = candidate.tiles.reduce((sum, tile) => sum + (appearances.get(tile) || 0), 0);
      if (overlap > bestOverlap || (overlap === bestOverlap && count >= bestAppearances)) continue;
      bestIndex = index;
      bestOverlap = overlap;
      bestAppearances = count;
    }
    const [{ tiles }] = remaining.splice(bestIndex, 1);
    levels.push({ tiles, words });
    previous = new Set(tiles);
    for (const tile of tiles) appearances.set(tile, (appearances.get(tile) || 0) + 1);
  }
  return levels;
}

function renderWordPathSetup(unit) {
  setFinishAvailable(false);
  body.innerHTML = `
    <form class="workshop-setup">
      <div class="dictation-field" id="word-path-level-field">
        <span id="word-path-level-label">选关</span>
        <details class="dictation-picker">
          <summary aria-labelledby="word-path-level-label word-path-level-value"><span id="word-path-level-value"></span></summary>
          <ul aria-labelledby="word-path-level-label"></ul>
        </details>
      </div>
      <p class="workshop-progress"></p>
      <button class="primary" type="submit">开始铺路</button>
    </form>`;
  const form = body.querySelector("form");
  const start = form.querySelector(".primary");
  const selected = addLessonPicker(form, unit.lessons, updatePreview);
  const field = form.querySelector("#word-path-level-field");
  const lessonPicker = form.querySelector("#workshop-lesson");
  lessonPicker.setAttribute("name", "word-path-setup");
  field.querySelector("details").setAttribute("name", "word-path-setup");
  const selectionKey = () => `word-path:${selectedUnitId()}:${selected().id}`;
  const levelPicker = dictationPicker(field.querySelector("details"), () => {
    savePracticeSelection(selectionKey(), levelPicker.value);
  });
  let levels;
  let choices;
  function updatePreview() {
    const lesson = selected();
    levels = makeWordPathLevels(lesson, lessonWords(selectedUnitId(), lesson));
    choices = levels.map((_, index) => ({ value: String(index), label: `第 ${index + 1} 关` }));
    field.hidden = !levels.length;
    if (levels.length) levelPicker.setChoices(choices, readPracticeSelection(selectionKey()));
    form.querySelector("p").textContent = levels.length
      ? `本课共 ${levels.length} 关。每关用四张字牌搭两段桥。`
      : "本课暂无能组成两段桥的词语，请换一课。";
    start.disabled = !levels.length;
  }
  updatePreview();
  form.onsubmit = event => {
    event.preventDefault();
    if (!levels.length) return;
    enterStationPractice(start);
    const lesson = selected();
    document.querySelector("#station-type").textContent = `${unit.name} · ${lessonLabel(lesson)}`;
    pinyinPlayback.prepare().catch(() => {});
    function play(index) {
      pinyinPlayback.stop();
      levelPicker.setChoices(choices, String(index));
      savePracticeSelection(selectionKey(), String(index));
      renderWordPath(levels[index], index + 1, levels.length,
        index + 1 < levels.length ? () => play(index + 1) : undefined);
    }
    play(Number(levelPicker.value));
  };
}

function renderWordPath(round, level, total, onNext) {
  body.innerHTML = `
    <div class="word-path">
      <p class="workshop-progress">第 ${level} / ${total} 关</p>
      <div class="word-path-board" data-crossed="0" aria-label="过河路线">
        <div class="word-path-bank" aria-hidden="true"></div>
        <div class="word-path-bridge" aria-label="第一段桥"><span></span></div>
        <div class="word-path-bridge" aria-label="第二段桥"><span></span></div>
        <div class="word-path-bank" aria-hidden="true">⚑</div>
        <span class="word-path-rabbit" aria-hidden="true">🐇</span>
      </div>
      <p class="word-path-status" role="status"></p>
      <div class="word-path-tiles" role="group" aria-label="字牌"></div>
      <p class="feedback" role="status"></p>
      <div class="workshop-actions">
        <button class="secondary" type="button" data-action="undo">拆上一段</button>
        <button class="primary" type="button" data-action="finish" hidden>${onNext ? "下一关" : "返回选关"}</button>
      </div>
    </div>`;
  const board = body.querySelector(".word-path-board");
  const bridges = [...body.querySelectorAll(".word-path-bridge")];
  const status = body.querySelector(".word-path-status");
  const tray = body.querySelector(".word-path-tiles");
  const feedback = body.querySelector(".feedback");
  const read = createWordReader(feedback);
  const undo = body.querySelector('[data-action="undo"]');
  const done = body.querySelector('[data-action="finish"]');
  const placed = [];
  let first;
  const tiles = shuffleWorkshopOptions(round.tiles).map(char => {
    const tile = document.createElement("button");
    tile.className = "secondary";
    tile.type = "button";
    tile.textContent = char;
    tile.onclick = () => selectTile(char);
    tray.append(tile);
    return tile;
  });

  function paint(hint) {
    const used = placed.map(word => word.text).join("");
    for (const tile of tiles) {
      tile.disabled = used.includes(tile.textContent);
      tile.setAttribute("aria-pressed", String(tile.textContent === first));
    }
    for (const [index, bridge] of bridges.entries()) {
      const word = placed[index];
      bridge.querySelector("span").textContent = word?.text || "待搭桥";
      bridge.classList.toggle("is-built", Boolean(word));
    }
    const crossed = Number(board.dataset.crossed);
    if (placed.length !== crossed) {
      board.classList.toggle("is-retreating", placed.length < crossed);
      board.dataset.crossed = placed.length;
    }
    undo.disabled = !placed.length;
    done.hidden = placed.length !== bridges.length;
    status.textContent = hint;
  }

  function selectTile(char) {
    if (first === char) {
      first = undefined;
      paint("按顺序点两个字，拼出一个词。");
      return;
    }
    if (!first) {
      first = char;
      paint(`已选「${char}」，再点一个字。`);
      return;
    }
    const text = first + char;
    first = undefined;
    const word = round.words.get(text);
    if (!word) {
      paint(`「${text}」没有铺成桥，换个搭配试试。`);
      return;
    }
    placed.push(word);
    const remaining = round.tiles.filter(tile => !text.includes(tile));
    const canContinue = round.words.has(remaining.join("")) || round.words.has(remaining.reverse().join(""));
    paint(placed.length === bridges.length ? "两段桥都铺好了，小兔到对岸啦！"
      : canContinue ? `「${text}」铺好了，再搭一段。` : `「${text}」铺好了，剩下的字接不上。拆掉这一段，换个词试试。`);
    read(word);
    (done.hidden ? (canContinue ? tiles.find(tile => !tile.disabled) : undo) : done).focus();
  }

  undo.onclick = () => {
    pinyinPlayback.stop();
    feedback.textContent = "";
    placed.pop();
    first = undefined;
    paint("字牌放回来了，再试一条路。");
    tiles.find(tile => !tile.disabled).focus();
  };
  done.onclick = onNext || stationPractice;
  paint("按顺序点两个字，拼出一个词。");
  tiles[0].focus();
}
