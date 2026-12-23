"use strict";

const pinyinHandwriting = (() => {
  // Lowercase school handwriting. Each template uses the same four guide lines
  // as the input grid, at y=12, 40, 76 and 96. Dots and tones are checked separately.
  const forms = {
    a: ["45,49 37,41 23,42 15,51 15,65 23,75 36,75 45,65 | 45,42 45,76"],
    b: ["16,13 16,76 | 16,52 24,43 38,41 48,48 51,59 47,70 37,76 24,75 16,67"],
    c: ["48,48 40,42 26,42 17,48 13,59 17,70 26,75 39,75 48,69"],
    d: ["46,49 38,42 24,42 15,50 14,64 21,73 34,76 46,68 | 46,13 46,76"],
    e: ["15,58 49,58 47,48 39,42 27,42 17,49 13,61 18,70 29,75 43,74 49,68"],
    f: ["43,16 35,13 28,17 24,26 24,76 | 12,43 43,43"],
    g: ["45,49 38,42 24,42 15,50 14,64 21,73 34,76 45,67 | 45,42 45,82 41,92 31,96 20,94 14,89"],
    h: ["16,13 16,76 | 16,54 25,44 36,42 45,48 48,58 48,76"],
    i: ["30,42 30,76"],
    j: ["34,42 34,83 31,92 25,96 17,93", "33,42 33,93"],
    k: ["16,13 16,76 | 45,42 16,63 | 29,54 48,76"],
    l: ["30,13 30,76", "29,13 29,66 33,75 39,75"],
    m: ["10,42 10,76 | 10,53 18,44 24,42 31,46 32,54 32,76 | 32,53 41,44 49,42 55,49 55,76"],
    n: ["16,42 16,76 | 16,54 25,44 36,42 45,48 48,58 48,76"],
    o: ["47,48 38,42 24,42 15,49 12,60 16,70 25,75 38,75 47,68 51,57 47,48"],
    p: ["16,42 16,96 | 16,51 24,43 37,42 48,50 50,61 45,71 35,76 24,74 16,67"],
    q: ["46,49 37,42 24,42 15,50 14,63 21,73 33,76 46,68 | 46,42 46,96"],
    r: ["18,42 18,76 | 18,54 27,45 36,42 44,44"],
    s: ["47,47 39,42 27,42 17,48 18,55 27,59 40,61 48,67 44,73 32,76 20,74 14,69"],
    t: ["26,24 26,67 30,74 37,76 43,73 | 14,43 44,43"],
    u: ["15,42 15,64 19,72 28,76 39,74 47,65 | 47,42 47,76"],
    v: ["14,42 32,76 50,42"],
    w: ["9,42 20,76 32,48 44,76 55,42"],
    x: ["15,42 49,76 | 49,42 15,76"],
    y: ["14,42 33,74 | 49,42 35,73 24,96", "14,42 19,67 28,75 39,69 47,55 | 47,42 40,78 34,90 26,96 17,93"],
    z: ["15,43 49,43 15,75 49,75"]
  };
  const toneMarks = ["", "\u0304", "\u0301", "\u030c", "\u0300"];
  const width = 64;
  const height = 100;

  function bounds(points) {
    const xs = points.map(point => point[0]);
    const ys = points.map(point => point[1]);
    return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
  }

  function describe(strokes) {
    const points = strokes.flatMap(stroke => stroke.flatMap(([x, y], index) => {
      if (index === 0) return [[x, y]];
      const [previousX, previousY] = stroke[index - 1];
      const steps = Math.ceil(Math.hypot(x - previousX, y - previousY) / 3);
      return Array.from({ length: steps }, (_, step) => {
        const fraction = (step + 1) / steps;
        return [previousX + (x - previousX) * fraction, previousY + (y - previousY) * fraction];
      });
    }));
    const { left, right, top, bottom } = bounds(points);
    const sizeX = right - left;
    const sizeY = bottom - top;
    return {
      top, bottom, span: sizeY, center: (left + right) / 2, sizeX,
      aspect: sizeX / Math.max(1, sizeY),
      points: points.map(([x, y]) => [
        sizeX < 6 ? (x - left) / 12 + 0.25 : (x - left) / sizeX,
        (y - top) / Math.max(1, sizeY)
      ])
    };
  }

  const templates = Object.entries(forms).flatMap(([letter, variants]) => variants.map(form => ({
    letter,
    ...describe(form.split(" | ").map(stroke => stroke.split(" ").map(pair => pair.split(",").map(Number))))
  })));

  function distance(from, to) {
    let total = 0;
    for (const [x, y] of from) {
      let nearest = Infinity;
      for (const [otherX, otherY] of to) {
        const value = (x - otherX) ** 2 + (y - otherY) ** 2;
        if (value < nearest) nearest = value;
      }
      total += Math.sqrt(nearest);
    }
    return total / from.length;
  }

  function identifyLetter(body) {
    const scores = new Map();
    for (const template of templates) {
      const difference = (distance(body.points, template.points) + distance(template.points, body.points)) / 2
        + Math.min(Math.abs(body.aspect - template.aspect), 1) * 0.1
        + (Math.abs(body.top - template.top) + Math.abs(body.bottom - template.bottom)) / 250;
      scores.set(template.letter, Math.min(difference, scores.get(template.letter) ?? Infinity));
    }
    const [[letter, score], [, alternate]] = [...scores].sort((a, b) => a[1] - b[1]);
    return score <= 0.165 && alternate - score >= 0.018 ? letter : "";
  }

  function identifyMark(stroke) {
    const { left, right, top, bottom } = bounds(stroke);
    const span = right - left;
    const rise = bottom - top;
    if (span <= 8 && rise <= 8) return "dot";
    if (span < 9) return "";
    const first = stroke[0];
    const last = stroke.at(-1);
    const [start, end] = first[0] < last[0] ? [first, last] : [last, first];
    if (end[0] - start[0] < span * 0.65) return "";
    if (rise <= 5 || rise <= span * 0.2) return toneMarks[1];
    const valley = stroke.find(([x, y]) => y >= bottom - 1 && x > left + span * 0.2 && x < right - span * 0.2);
    if (valley && bottom - Math.max(start[1], end[1]) >= Math.max(4, rise * 0.4)) return toneMarks[3];
    if (start[1] - end[1] >= rise * 0.68) return toneMarks[2];
    if (end[1] - start[1] >= rise * 0.68) return toneMarks[4];
    return "";
  }

  function identifyCell(strokes) {
    const bodyStrokes = [];
    const markStrokes = [];
    for (const stroke of strokes) {
      const limits = bounds(stroke);
      if (limits.bottom <= 41 && limits.top < 37 && limits.bottom - limits.top <= 26) markStrokes.push(stroke);
      else bodyStrokes.push(stroke);
    }
    if (!bodyStrokes.length) return "";
    const body = describe(bodyStrokes);
    if (body.span < 18) return "";
    const letter = identifyLetter(body);
    if (!letter) return "";
    const marks = [];
    for (const stroke of markStrokes) {
      const { left, right } = bounds(stroke);
      if (Math.abs((left + right) / 2 - body.center) > Math.max(12, body.sizeX / 2 + 4)) return "";
      const mark = identifyMark(stroke);
      if (!mark) return "";
      marks.push(mark);
    }
    const dots = marks.filter(mark => mark === "dot").length;
    const tones = marks.filter(mark => mark !== "dot");
    if (tones.length > 1 || (tones.length && !"aeiou".includes(letter)) ||
      (letter === "i" ? dots !== (tones.length ? 0 : 1) :
        letter === "j" ? dots !== 1 : letter === "u" ? dots !== 0 && dots !== 2 : dots !== 0)) return "";
    return (letter + (letter === "u" && dots === 2 ? "\u0308" : "") + (tones[0] || "")).normalize("NFC");
  }

  function check(cells, expected) {
    if (!cells.some(strokes => strokes.length)) return { status: "empty" };
    const letters = cells.map(identifyCell);
    const text = letters.map(letter => letter || "□").join("");
    if (letters.some(letter => !letter)) return { status: "uncertain", text };
    return { status: text === expected.normalize("NFC") ? "match" : "different", text };
  }

  return { width, height, check };
})();
