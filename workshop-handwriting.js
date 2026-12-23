"use strict";

const pinyinGuideLines = [8, 34, 60, 86];
const pinyinTemplateLines = [12, 40, 76, 96];

function toPinyinTemplateY(y) {
  const next = pinyinGuideLines.findIndex(line => y <= line);
  const index = next < 0 ? pinyinGuideLines.length - 2 : Math.max(0, next - 1);
  const fraction = (y - pinyinGuideLines[index]) / (pinyinGuideLines[index + 1] - pinyinGuideLines[index]);
  return pinyinTemplateLines[index] + fraction * (pinyinTemplateLines[index + 1] - pinyinTemplateLines[index]);
}

function mountWorkshopHandwriting(panel, word, onCheck, onCancel) {
  panel.innerHTML = `
    <fieldset>
      <legend>汉字 · 田字格</legend>
      <div class="workshop-square handwriting-hanzi" aria-label="汉字手写田字格"></div>
      <p class="feedback handwriting-hanzi-status" role="status"></p>
      <button class="secondary handwriting-reset-hanzi" type="button">重写汉字</button>
    </fieldset>
    <fieldset>
      <legend>拼音 · 四线三格</legend>
      <p class="handwriting-instructions">每个圆点上方写一个小写字母，声调标在相应字母上。</p>
      <div class="handwriting-pinyin" role="group" aria-label="拼音手写四线三格"></div>
      <button class="secondary handwriting-undo" type="button" disabled>撤销一笔</button>
      <button class="secondary handwriting-reset-pinyin" type="button" disabled>清空拼音</button>
    </fieldset>
    <div class="workshop-actions">
      <button class="secondary handwriting-cancel" type="button">返回纸笔</button>
      <button class="primary handwriting-check" type="button" disabled>核对手写</button>
    </div>`;

  const hanzi = panel.querySelector(".handwriting-hanzi");
  const hanziStatus = panel.querySelector(".handwriting-hanzi-status");
  const pinyin = panel.querySelector(".handwriting-pinyin");
  const undo = panel.querySelector(".handwriting-undo");
  const reset = panel.querySelector(".handwriting-reset-pinyin");
  const check = panel.querySelector(".handwriting-check");
  const count = [...word.pinyin.normalize("NFC")].length;
  pinyin.style.setProperty("--letters", count);
  const cells = Array.from({ length: count }, () => []);
  const ink = [];
  const strokeData = typeof workshopStrokes !== "undefined" && workshopStrokes[word.text];
  let writer;
  let hanziEntered = false;
  let hanziMatch = false;
  let stopped = false;

  function updateControls() {
    undo.disabled = reset.disabled = ink.length === 0;
    check.disabled = !hanziEntered && !ink.length;
  }

  function startHanzi() {
    hanziEntered = hanziMatch = false;
    hanziStatus.textContent = "按笔顺写本题的汉字。";
    writer.quiz({
      showHintAfterMisses: 2,
      leniency: 1.15,
      onCorrectStroke() {
        hanziEntered = true;
        hanziStatus.textContent = "";
        updateControls();
      },
      onMistake() {
        hanziEntered = true;
        hanziStatus.textContent = "这一笔还没匹配，再试一下。";
        updateControls();
      },
      onComplete() {
        hanziMatch = true;
        hanziStatus.textContent = "汉字笔顺核对通过。";
      }
    });
    updateControls();
  }

  const resetHanzi = panel.querySelector(".handwriting-reset-hanzi");
  if (globalThis.HanziWriter && strokeData) {
    writer = HanziWriter.create(hanzi, word.text, {
      width: hanzi.clientWidth,
      height: hanzi.clientHeight,
      padding: 14,
      showCharacter: false,
      showOutline: false,
      strokeColor: "#215342",
      drawingColor: "#215342",
      charDataLoader: (_character, loaded) => loaded(strokeData)
    });
    startHanzi();
    resetHanzi.addEventListener("click", startHanzi);
  } else {
    resetHanzi.disabled = true;
    hanziStatus.textContent = "这题暂时无法核对汉字笔顺，可以继续写拼音。";
  }

  const svgNS = "http://www.w3.org/2000/svg";
  const { width, height } = pinyinHandwriting;
  for (const [index, strokes] of cells.entries()) {
    const surface = document.createElementNS(svgNS, "svg");
    surface.classList.add("handwriting-cell");
    surface.setAttribute("viewBox", `0 0 ${width} ${height}`);
    surface.setAttribute("preserveAspectRatio", "none");
    surface.setAttribute("aria-label", `第 ${index + 1} 个拼音字母`);
    for (const y of pinyinGuideLines) {
      const guide = document.createElementNS(svgNS, "path");
      guide.classList.add("handwriting-guide");
      guide.setAttribute("d", `M 0 ${y} H ${width}`);
      surface.append(guide);
    }
    const position = document.createElementNS(svgNS, "circle");
    position.classList.add("handwriting-position");
    position.setAttribute("cx", width / 2);
    position.setAttribute("cy", 96);
    position.setAttribute("r", 1.6);
    surface.append(position);
    let pointer;
    let points;
    let line;

    function recordPoint(event) {
      const box = surface.getBoundingClientRect();
      const x = Math.max(0, Math.min(width, (event.clientX - box.left) / box.width * width));
      const y = Math.max(0, Math.min(height, (event.clientY - box.top) / box.height * height));
      const last = points.at(-1);
      if (last && Math.hypot(x - last[0], y - last[1]) < 1.5) return;
      points.push([x, y]);
      const visible = points.length > 1 ? points : [...points, [x + 0.01, y]];
      line.setAttribute("points", visible.map(point => point.join(",")).join(" "));
    }

    surface.addEventListener("pointerdown", event => {
      if (stopped || pointer !== undefined || !event.isPrimary || event.button !== 0) return;
      event.preventDefault();
      pointer = event.pointerId;
      points = [];
      line = document.createElementNS(svgNS, "polyline");
      line.classList.add("handwriting-ink");
      surface.append(line);
      surface.setPointerCapture(pointer);
      recordPoint(event);
    });
    surface.addEventListener("pointermove", event => {
      if (event.pointerId === pointer) recordPoint(event);
    });
    surface.addEventListener("pointerup", event => {
      if (event.pointerId !== pointer) return;
      recordPoint(event);
      strokes.push(points);
      ink.push({ line, strokes });
      pointer = undefined;
      updateControls();
    });
    surface.addEventListener("lostpointercapture", event => {
      if (event.pointerId !== pointer) return;
      line.remove();
      pointer = undefined;
    });
    surface.addEventListener("pointercancel", event => {
      if (event.pointerId !== pointer) return;
      line.remove();
      pointer = undefined;
    });
    pinyin.append(surface);
  }

  undo.addEventListener("click", () => {
    const last = ink.pop();
    last.line.remove();
    last.strokes.pop();
    updateControls();
  });
  reset.addEventListener("click", () => {
    for (const { line } of ink) line.remove();
    ink.length = 0;
    for (const strokes of cells) strokes.length = 0;
    updateControls();
  });
  panel.querySelector(".handwriting-cancel").addEventListener("click", onCancel);
  check.addEventListener("click", () => {
    onCheck({
      hanzi: hanziMatch ? "match" : hanziEntered ? "uncertain" : "empty",
      pinyin: pinyinHandwriting.check(
        cells.map(strokes => strokes.map(stroke => stroke.map(([x, y]) => [x, toPinyinTemplateY(y)]))),
        word.pinyin
      ),
      pinyinDrawing: ink.length ? pinyin.cloneNode(true) : undefined
    });
  });

  return () => {
    stopped = true;
    writer?.cancelQuiz();
    panel.replaceChildren();
  };
}
