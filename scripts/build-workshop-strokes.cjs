const { readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const vm = require("node:vm");

const source = process.argv[2];
if (!source) throw new Error("用法：node scripts/build-workshop-strokes.cjs <hanzi 项目目录>");
const root = join(__dirname, "..");
const context = vm.createContext({ window: {} });
const load = path => vm.runInContext(readFileSync(path, "utf8"), context, { filename: path });
load(join(root, "textbook.js"));
load(join(source, "data-index.js"));

const characters = vm.runInContext(`
  [...new Set(textbookUnits.flatMap(unit => unit.flatMap(lesson => lesson.writing.map(entry => entry.text))))].sort()
`, context);
const { HANZI_INDEX: index } = context.window;
for (const character of characters) {
  if (!index[character]) throw new Error(`笔顺字库缺少「${character}」`);
}
const packages = new Set(characters.map(character => index[character]));
for (const id of packages) {
  load(join(source, "data", "chunks", `${id}.js`));
}
const data = Object.fromEntries(characters.map(character => {
  const entry = context.window.HANZI_CHUNK_DATA[character];
  if (!entry?.strokes?.length || entry.strokes.length !== entry.medians?.length) {
    throw new Error(`「${character}」的笔画数据不完整`);
  }
  return [character, entry];
}));
writeFileSync(join(root, "vendor", "workshop-strokes.js"),
  `// Generated from hanzi/data/chunks. See ARPHICPL.TXT.\nconst workshopStrokes = ${JSON.stringify(data)};\n`);
