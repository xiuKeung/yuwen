"use strict";

// A few lessons have no two disjoint words in the printed vocabulary lists.
const wordPathExtraWords = readWordRow(
  "冻雾:dòng wù/雷暴:léi bào/贫富:pín fù/虚假:xū jiǎ/钢琴:gāng qín/滑梯:huá tī/" +
  "瀑布:pù bù/紫烟:zǐ yān/卧铺:wò pù/改签:gǎi qiān/科考:kē kǎo/渔货:yú huò/" +
  "蜜蜂:mì fēng/爆炒:bào chǎo/苍茫:cāng máng/独钓:dú diào/饥饿:jī è/杠杆:gàng gǎn/" +
  "蚯蚓:qiū yǐn/骆驼:luò tuo"
);

// Accepted alternatives use the four dealt tiles. They never seed or reorder levels.
const wordPathAlternateWords = new Map(readWordRow(
  "哪边:nǎ biān/两边:liǎng biān/哪个:nǎ ge/两里:liǎng lǐ/升空:shēng kōng/升天:shēng tiān/" +
  "天田:tiān tián/上田:shàng tián/田上:tián shàng/地上:dì shàng/天地:tiān dì/" +
  "春月:chūn yuè/春光:chūn guāng/风月:fēng yuè/回门:huí mén/玩乐:wán lè/笑乐:xiào lè/" +
  "亮过:liàng guo/过亮:guò liàng/来过:lái guo/过来:guò lái/明冬:míng dōng/" +
  "多个:duō ge/树虫:shù chóng/大野:dà yě/远大:yuǎn dà/远田:yuǎn tián"
).map(word => [word.text, word]));

// The lesson bank determines coverage; the larger dictionary only validates plays.
const wordPathDictionary = new Map(
  [...workshopWordPool, ...wordPathExtraWords, ...wordPathAlternateWords.values()]
    .map(word => [word.text, word])
);

function wordPathLessonBank(lesson, vocabulary) {
  const bank = new Map();
  const covered = new Set();
  const add = word => {
    bank.set(word.text, word);
    for (const char of word.text) covered.add(char);
  };
  for (const word of vocabulary) if ([...word.text].length >= 2) add(word);
  for (const entry of [...lesson.writing, ...lesson.recognition, ...vocabulary]) {
    if (covered.has(entry.text) || [...entry.text].length !== 1) continue;
    const [example] = workshopExamples(lesson, entry);
    if (example) add(example);
  }
  return bank;
}

function wordPathPieces(text, dictionary) {
  const chars = [...text];
  const cut = chars.length === 3 && dictionary.has(chars.slice(0, 2).join(""))
    ? 2 : Math.floor(chars.length / 2);
  return [chars.slice(0, cut).join(""), chars.slice(cut).join("")];
}

function wordPathRound(first, second, dictionary) {
  const tiles = [...wordPathPieces(first, dictionary), ...wordPathPieces(second, dictionary)];
  const words = new Map();
  // In each partition either both bridges can be built, or neither can.
  for (let i = 1; i < 4; i++) {
    const [a, b] = tiles.filter((_, index) => index !== 0 && index !== i);
    const pair = [tiles[0] + tiles[i], tiles[i] + tiles[0]].filter(text => dictionary.has(text));
    const rest = [a + b, b + a].filter(text => dictionary.has(text));
    if (Boolean(pair.length) !== Boolean(rest.length)) return null;
    for (const text of [...pair, ...rest]) words.set(text, dictionary.get(text));
  }
  return { tiles, words };
}

function makeWordPathLevels(lesson, vocabulary) {
  const bank = wordPathLessonBank(lesson, vocabulary);
  const dictionary = new Map([...wordPathDictionary, ...bank]);
  const pending = [...bank.keys()];
  const pairs = [];
  const leftovers = [];
  while (pending.length) {
    const first = pending.shift();
    const index = pending.findIndex(second => wordPathRound(first, second, dictionary));
    if (index >= 0) pairs.push([first, pending.splice(index, 1)[0]]);
    else leftovers.push(first);
  }
  // Swap partners if an earlier pairing left two incompatible words at the end.
  while (leftovers.length >= 2) {
    const [first, second] = leftovers;
    const index = pairs.findIndex(([a, b]) =>
      (wordPathRound(first, a, dictionary) && wordPathRound(second, b, dictionary)) ||
      (wordPathRound(first, b, dictionary) && wordPathRound(second, a, dictionary)));
    if (index < 0) break;
    const [a, b] = pairs.splice(index, 1)[0];
    if (wordPathRound(first, a, dictionary) && wordPathRound(second, b, dictionary))
      pairs.push([first, a], [second, b]);
    else pairs.push([first, b], [second, a]);
    leftovers.splice(0, 2);
  }
  const levels = pairs.map(([a, b]) => wordPathRound(a, b, dictionary));
  for (const last of leftovers) {
    const partner = shuffleWorkshopOptions(pairs.flat()).find(word => wordPathRound(last, word, dictionary));
    if (partner) levels.push(wordPathRound(last, partner, dictionary));
    else levels.push({ tiles: wordPathPieces(last, dictionary), words: new Map([[last, bank.get(last)]]) });
  }
  return levels;
}

function renderWordPathSetup(unit) {
  setFinishAvailable(false);
  body.innerHTML = `
    <form class="workshop-setup">
      <p class="workshop-progress"></p>
      <button class="primary" type="submit">开始搭桥</button>
    </form>`;
  const form = body.querySelector("form");
  const start = form.querySelector(".primary");
  const selected = addLessonPicker(form, unit.lessons, updatePreview);
  let levels;
  function updatePreview() {
    const lesson = selected();
    levels = makeWordPathLevels(lesson, lessonWords(selectedUnitId(), lesson));
    form.querySelector("p").textContent = levels.length
      ? `本课共 ${levels.length} 关。`
      : "本课暂无能组成两段桥的词语，请换一课。";
    start.disabled = !levels.length;
  }
  updatePreview();
  form.onsubmit = event => {
    event.preventDefault();
    if (!levels.length) return;
    enterStationPractice(start);
    const lesson = selected();
    startPracticeRecord("word-path", [lesson], levels.length);
    activePractice.wordsPracticed = [];
    document.querySelector("#station-type").textContent = `${unit.name} · ${lessonLabel(lesson)}`;
    pinyinPlayback.prepare().catch(() => {});
    function play(index) {
      pinyinPlayback.stop();
      renderWordPath(levels[index], index + 1, levels.length,
        index + 1 < levels.length ? () => play(index + 1) : undefined,
        words => {
          activePractice.wordsPracticed.push(...words);
          if (index + 1 === levels.length) {
            document.querySelector("#announcement").textContent = `本课搭桥完成。${finishPracticeRecord()}`;
          }
        });
    }
    play(0);
  };
}

function renderWordPath(round, level, total, onNext, onSolved) {
  body.innerHTML = `
    <div class="word-path">
      <p class="workshop-progress">第 ${level} / ${total} 关</p>
      <div class="word-path-board" data-crossed="0" aria-label="过河路线">
        <div class="word-path-bridge" aria-label="第一段桥"><span></span></div>
        <div class="word-path-bridge" aria-label="第二段桥"><span></span></div>
        <span class="word-path-rabbit" aria-hidden="true">
          <img class="rabbit-rest" src="assets/storybook-rabbit-front.webp" alt="" draggable="false">
          <img class="rabbit-hop" src="assets/storybook-rabbit.webp" alt="" draggable="false">
        </span>
      </div>
      <p class="word-path-status" role="status"></p>
      <div class="word-path-tiles" role="group" aria-label="字牌"></div>
      <p class="feedback" role="status"></p>
    </div>`;
  const board = body.querySelector(".word-path-board");
  const rabbit = board.querySelector(".word-path-rabbit");
  let crossing = Promise.resolve();
  function hopAcross(segment) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const banks = [9, 50, 90];
    const start = banks[segment - 1];
    const distance = banks[segment] - start;
    crossing = crossing.then(async () => {
      if (!rabbit.isConnected) return;
      const frames = [{
        offset: 0, left: start + "%", transform: "translate(-50%, -97%)"
      }];
      for (let hop = 0; hop < 2; hop++) {
        for (const [time, travel, lift, squash] of [
          [0, 0, 0, 1], [.12, 0, 0, .92], [.47, .48, 24, 1.04],
          [.84, 1, 0, .91], [1, 1, 0, 1]
        ]) {
          if (hop && !time) continue;
          frames.push({
            offset: .14 + .86 * ((hop + time) / 2),
            left: (start + distance * (hop + travel) / 2) + "%",
            transform: `translate(-50%, -${97 + lift}%) scaleY(${squash})`,
            easing: time === .12 ? "ease-out" : time === .47 ? "ease-in" : "ease-in-out"
          });
        }
      }
      rabbit.classList.add("hopping");
      await rabbit.animate(frames, 960).finished;
      rabbit.classList.remove("hopping");
      await rabbit.animate([
        { left: banks[segment] + "%", transform: "translate(-50%, -97%) scale(1.025, .97)" },
        { left: banks[segment] + "%", transform: "translate(-50%, -97%)" }
      ], { duration: 180, easing: "ease-out" }).finished;
    });
  }
  const bridges = [...body.querySelectorAll(".word-path-bridge")];
  const single = round.tiles.length === 2;
  if (single) {
    bridges.pop().remove();
    board.classList.add("single-bridge");
  }
  const status = body.querySelector(".word-path-status");
  const tray = body.querySelector(".word-path-tiles");
  const feedback = body.querySelector(".feedback");
  const read = createWordReader(feedback);
  const placed = [];
  const used = new Set();
  let first;
  const tiles = shuffleWorkshopOptions(round.tiles).map(char => {
    const tile = document.createElement("button");
    tile.className = "secondary";
    tile.type = "button";
    tile.textContent = char;
    tile.onclick = () => selectTile(tile);
    tray.append(tile);
    return tile;
  });

  function paint(hint) {
    for (const tile of tiles) {
      tile.disabled = used.has(tile);
      tile.setAttribute("aria-pressed", String(tile === first));
    }
    for (const [index, bridge] of bridges.entries()) {
      const word = placed[index];
      bridge.querySelector("span").textContent = word?.text || "待搭桥";
      bridge.classList.toggle("is-built", Boolean(word));
    }
    board.dataset.crossed = single && placed.length ? 2 : placed.length;
    status.textContent = hint;
  }

  function selectTile(tile) {
    if (first === tile) {
      first = undefined;
      paint("按顺序点两张牌，拼出一个词。");
      return;
    }
    if (!first) {
      first = tile;
      paint(`已选「${tile.textContent}」，再点一张牌。`);
      return;
    }
    const startTile = first;
    const text = first.textContent + tile.textContent;
    first = undefined;
    const word = round.words.get(text);
    if (!word) {
      paint(`「${text}」搭不了桥，换个搭配试试。`);
      return;
    }
    used.add(startTile);
    used.add(tile);
    placed.push(word);
    hopAcross(placed.length);
    if (single) hopAcross(2);
    paint(placed.length === bridges.length ? "桥搭好了，小兔到对岸啦！"
      : `「${text}」搭好了第一段桥，再搭一段。`);
    if (placed.length < bridges.length) {
      read(word);
      tiles.find(tile => !tile.disabled).focus({ preventScroll: true });
      return;
    }
    onSolved(placed.map(entry => entry.text));
    const reading = new Promise(resolve => read(word, resolve, resolve));
    Promise.all([reading, crossing]).then(() => {
      if (board.isConnected && dialog.open) (onNext || stationPractice)();
    });
  }

  paint("按顺序点两张牌，拼出一个词。");
  tiles[0].focus();
}
