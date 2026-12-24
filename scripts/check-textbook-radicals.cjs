const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const context = vm.createContext({});
for (const file of ["textbook.js", "radicals.js", "dictionary.js", "exercises.js"]) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", file), "utf8"), context, { filename: file });
}
const { units, records, rowCount, examples } = vm.runInContext(
  "({ units: textbookUnits, records: radicalRecords, rowCount: radicalRows.length, examples: [pronunciationContexts, pronunciationWords, readingCues] })",
  context
);

assert.equal(records.size, rowCount, "归部表有重复的字形");
const texts = units.flat().flatMap(lesson =>
  [...lesson.recognition, ...lesson.writing, ...lesson.words, ...lesson.homeworkWords].map(entry => entry.text)
);
texts.push(JSON.stringify(examples));
const characters = new Set(texts.join("").match(/\p{Script=Han}/gu));
const missing = [...characters].filter(character => !records.has(character));
assert.equal(missing.length, 0, "待核对原页的字：" + missing.join("、"));

for (const [character, { radical, form, remaining, page, column }] of records) {
  for (const value of [character, radical, form]) assert.equal([...value].length, 1, character);
  assert.ok(Number.isInteger(remaining) && remaining >= 0, character);
  assert.ok(Number.isInteger(page) && page >= 3 && page <= 123, character);
  assert.ok(Number.isInteger(column) && column >= 1 && column <= 6, character);
}
for (const [char, radical, form, count, page, column] of [
  ["条", "夂", "夂", 4, 31, 3],
  ["正", "一", "一", 4, 3, 2],
  ["海", "水", "氵", 7, 56, 6],
  ["愿", "厂", "厂", 12, 5, 4]
]) {
  const entry = records.get(char);
  assert.deepEqual([entry.radical, entry.form, entry.remaining, entry.page, entry.column],
    [radical, form, count, page, column], char);
}
console.log(`已检查 ${records.size} 条归部记录，教材和练习资料涉及的 ${characters.size} 个字形均有记录。`);
