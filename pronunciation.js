"use strict";

const pinyinPlayback = (() => {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  const toneMarks = { "\u0304": 1, "\u0301": 2, "\u030c": 3, "\u0300": 4 };
  const buffers = new Map();
  let context;
  let playing = [];
  let generation = 0;

  function syllableCode(token) {
    const numeric = token.match(/^([a-züv]+)([0-5])(r?)$/);
    if (numeric) return `${numeric[1].replaceAll("ü", "v")}${numeric[3]}${numeric[2] === "0" ? "5" : numeric[2]}`;

    const decomposed = token.normalize("NFD");
    const mark = [...decomposed].find(character => toneMarks[character]);
    const letters = decomposed.replace(/[\u0304\u0301\u030c\u0300]/g, "").normalize("NFC").replaceAll("ü", "v");
    return /^[a-z]+$/.test(letters) ? `${letters}${toneMarks[mark] || 5}` : "";
  }

  function codes(pinyin) {
    return (pinyin || "").trim().toLowerCase()
      .split(/[\s'’·，、]+|(?<=[0-5])(?=\p{L})/u)
      .map(syllableCode);
  }

  function prepare() {
    if (!AudioContextClass) return Promise.reject(new Error("no-audio-context"));
    context ||= new AudioContextClass();
    return context.state === "running" ? Promise.resolve() : context.resume();
  }

  function decodeBlock(index) {
    const cached = buffers.get(index);
    if (cached) {
      buffers.delete(index);
      buffers.set(index, cached);
      return cached;
    }
    const binary = Uint8Array.from(atob(pinyinAudioBank.blocks[index]), char => char.charCodeAt(0));
    const pending = context.decodeAudioData(binary.buffer).catch(error => {
      buffers.delete(index);
      throw error;
    });
    buffers.set(index, pending);
    if (buffers.size > 6) buffers.delete(buffers.keys().next().value);
    return pending;
  }

  function stop() {
    generation += 1;
    for (const node of playing) node.stop();
    playing = [];
  }

  async function play(pinyin, onEnd) {
    stop();
    const request = generation;
    await Promise.all([prepare(), loadPracticeAsset("audio")]);
    if (request !== generation) return;
    const audio = codes(pinyin).map(code => pinyinAudioBank.index[code]);
    if (audio.some(clip => !clip)) throw new Error("missing-pinyin");
    const decoded = await Promise.all(audio.map(([block]) => decodeBlock(block)));
    if (request !== generation) return;

    const rate = pinyinAudioBank.sampleRate;
    let startTime = context.currentTime + 0.035;
    audio.forEach(([, offset, length], index) => {
      const source = context.createBufferSource();
      source.buffer = decoded[index];
      source.connect(context.destination);
      source.onended = () => {
        source.disconnect();
        if (request !== generation) return;
        playing = playing.filter(node => node !== source);
        if (index === audio.length - 1) onEnd?.();
      };
      source.start(startTime, offset / rate, length / rate);
      startTime += length / rate + 0.025;
      playing.push(source);
    });
  }

  return { codes, prepare, play, stop };
})();
