// Emit the same word keys used by the browser, including teacher and exercise words.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const context = vm.createContext({ window: {} });
for (const file of ["textbook.js", "dictionary.js", "exercises.js", "pronunciation.js"]) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", file), "utf8"), context);
}
const entries = vm.runInContext(`
  const words = textbookUnits.flat().flatMap(lesson => [...lesson.words, ...lesson.homeworkWords]);
  for (const examples of Object.values(pronunciationWords)) {
    for (const example of examples) {
      const [text, pinyin] = example.split("|");
      words.push({ text, pinyin });
    }
  }
  for (const [text, pinyin] of Object.values(readingCues)) words.push({ text, pinyin });
  const unique = new Map();
  for (const { text, pinyin } of words) {
    const codes = pinyinPlayback.codes(pinyin);
    if (codes.length > 1 && codes.some(code => code.endsWith("5"))) {
      unique.set(text + "|" + codes.join(" "), { text, pinyin, codes });
    }
  }
  [...unique.values()]
`, context);
console.log(JSON.stringify(entries));
