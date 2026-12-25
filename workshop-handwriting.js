"use strict";

const pinyinGuideLines = [8, 34, 60, 86];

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
      <p class="handwriting-instructions">每个字母位置写一个小写字母，声调标在相应字母上。</p>
      <div class="handwriting-pinyin" role="group" aria-label="拼音手写四线三格"></div>
      <button class="secondary handwriting-undo" type="button" disabled>撤销一笔</button>
      <button class="secondary handwriting-reset-pinyin" type="button" disabled>清空拼音</button>
    </fieldset>
    <div class="workshop-actions">
      <button class="secondary handwriting-cancel" type="button">返回范字</button>
      <button class="primary handwriting-check" type="button" disabled>写完了</button>
    </div>
    <p class="handwriting-next-hint" role="status"></p>`;

  const hanzi = panel.querySelector(".handwriting-hanzi");
  const hanziStatus = panel.querySelector(".handwriting-hanzi-status");
  const pinyin = panel.querySelector(".handwriting-pinyin");
  const undo = panel.querySelector(".handwriting-undo");
  const reset = panel.querySelector(".handwriting-reset-pinyin");
  const check = panel.querySelector(".handwriting-check");
  const hint = panel.querySelector(".handwriting-next-hint");
  const count = [...word.pinyin.normalize("NFC")].length;
  pinyin.style.setProperty("--letters", count);
  const ink = [];
  const strokeData = typeof workshopStrokes !== "undefined" && workshopStrokes[word.text];
  let writer;
  let hanziEntered = false;
  let hanziMatch = false;
  let stopped = false;

  function updateControls() {
    undo.disabled = reset.disabled = ink.length === 0;
    const needsHanzi = Boolean(writer) && !hanziEntered;
    const needsPinyin = !ink.length;
    check.disabled = needsHanzi || needsPinyin;
    hint.textContent = needsHanzi && needsPinyin ? "写好汉字和拼音后，点「写完了」。" :
      needsHanzi ? "还需要在田字格里写汉字。" :
        needsPinyin ? "还需要在四线三格里写拼音。" : "点「写完了」查看结果。";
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
      drawingWidth: 24,
      charDataLoader: (_character, loaded) => loaded(strokeData)
    });
    startHanzi();
    resetHanzi.addEventListener("click", startHanzi);
  } else {
    resetHanzi.disabled = true;
    hanziStatus.textContent = "这题暂时无法核对汉字笔顺，可以继续写拼音。";
    updateControls();
  }

  const svgNS = "http://www.w3.org/2000/svg";
  const width = 64;
  const height = 100;
  for (let index = 0; index < count; index++) {
    const cell = document.createElement("div");
    cell.className = "handwriting-cell";
    cell.setAttribute("aria-label", `第 ${index + 1} 个拼音字母`);
    const surface = document.createElementNS(svgNS, "svg");
    surface.setAttribute("viewBox", `0 0 ${width} ${height}`);
    surface.setAttribute("preserveAspectRatio", "none");
    surface.setAttribute("aria-hidden", "true");
    for (const y of pinyinGuideLines) {
      const guide = document.createElementNS(svgNS, "path");
      guide.classList.add("handwriting-guide");
      guide.setAttribute("d", `M 0 ${y} H ${width}`);
      surface.append(guide);
    }
    if (index > 0) {
      const divider = document.createElementNS(svgNS, "path");
      divider.classList.add("handwriting-divider");
      divider.setAttribute("d", `M 1 ${pinyinGuideLines[0]} V ${pinyinGuideLines.at(-1)}`);
      surface.append(divider);
    }
    let pointer;
    let points;
    let line;

    function recordPoint(event) {
      const box = cell.getBoundingClientRect();
      const x = Math.max(0, Math.min(width, (event.clientX - box.left) / box.width * width));
      const y = Math.max(0, Math.min(height, (event.clientY - box.top) / box.height * height));
      const last = points.at(-1);
      if (last && Math.hypot(x - last[0], y - last[1]) < 1.5) return;
      points.push([x, y]);
      if (points.length === 1) {
        line = document.createElementNS(svgNS, "circle");
        line.classList.add("handwriting-ink");
        line.setAttribute("cx", x);
        line.setAttribute("cy", y);
        line.setAttribute("r", 1);
        surface.append(line);
        return;
      }
      if (points.length === 2) {
        const path = document.createElementNS(svgNS, "polyline");
        path.classList.add("handwriting-ink");
        line.replaceWith(path);
        line = path;
      }
      line.setAttribute("points", points.map(point => point.join(",")).join(" "));
    }

    function finishStroke(event) {
      if (event.pointerId !== pointer) return;
      if (event.type === "pointerup") recordPoint(event);
      ink.push(line);
      pointer = undefined;
      updateControls();
    }

    cell.addEventListener("pointerdown", event => {
      if (stopped || pointer !== undefined || !event.isPrimary || event.button !== 0) return;
      event.preventDefault();
      pointer = event.pointerId;
      points = [];
      recordPoint(event);
      if (!cell.hasPointerCapture(pointer)) cell.setPointerCapture(pointer);
    });
    cell.addEventListener("pointermove", event => {
      if (event.pointerId !== pointer) return;
      const samples = event.getCoalescedEvents?.();
      for (const sample of samples?.length ? samples : [event]) recordPoint(sample);
    });
    cell.addEventListener("pointerup", finishStroke);
    cell.addEventListener("lostpointercapture", finishStroke);
    cell.addEventListener("pointercancel", finishStroke);
    cell.append(surface);
    pinyin.append(cell);
  }

  undo.addEventListener("click", () => {
    ink.pop().remove();
    updateControls();
  });
  reset.addEventListener("click", () => {
    for (const line of ink) line.remove();
    ink.length = 0;
    updateControls();
  });
  panel.querySelector(".handwriting-cancel").addEventListener("click", onCancel);
  check.addEventListener("click", () => {
    onCheck({
      hanzi: hanziMatch ? "match" : hanziEntered ? "uncertain" : "empty",
      pinyinDrawing: ink.length ? pinyin.cloneNode(true) : undefined
    });
  });

  return () => {
    stopped = true;
    writer?.cancelQuiz();
    panel.replaceChildren();
  };
}
