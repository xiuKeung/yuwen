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
      .replace(/([0-5])r(?=$|[\s'’·，、])/gu, "r$1")
      .split(/[\s'’·，、]+|(?<=[0-5])(?=\p{L})/u)
      .map(syllableCode);
  }

  function prepare() {
    if (!AudioContextClass) return Promise.reject(new Error("no-audio-context"));
    context ||= new AudioContextClass();
    return context.state === "running" ? Promise.resolve() : context.resume();
  }

  function decodeBlock(index, encoded) {
    const cached = buffers.get(index);
    if (cached) {
      buffers.delete(index);
      buffers.set(index, cached);
      return cached;
    }
    const binary = Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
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

  async function clipsFor(pinyin, text = "") {
    const syllables = codes(pinyin).flatMap(code => {
      // Read an erhua suffix as a separate er2 for every textbook (nar3 → na3, er2).
      // Standalone er (儿、耳、二…) is already one complete syllable.
      const erhua = !/^er[1-5]$/.test(code) && /^([a-z]+)r([1-5])$/.exec(code);
      return erhua ? [erhua[1] + erhua[2], "er2"] : [code];
    });
    const phrase = syllables.join(" ");
    const key = text + "|" + phrase;
    const wordFile = shtookaWordFiles[key];
    if (wordFile) {
      await loadPracticeScript(wordFile);
      const buffer = await decodeBlock(key, shtookaWordAudio[key]);
      return [{ buffer, offset: 0, duration: buffer.duration }];
    }

    await loadPracticeAsset("audio");
    const clips = syllables.map(code => {
      const clip = pinyinAudioBank.index[code];
      if (!clip && code.endsWith("5")) return pinyinAudioBank.index[code.slice(0, -1) + "1"];
      return clip;
    });
    if (clips.some(clip => !clip)) throw new Error("missing-pinyin");
    const blocks = new Set(clips.map(([block]) => block));
    await Promise.all([...blocks].map(block => loadPracticeScript(pinyinBlockFiles[block])));
    return Promise.all(clips.map(async ([block, start, length]) => ({
      buffer: await decodeBlock(block, pinyinAudioBank.blocks[block]),
      offset: start / pinyinAudioBank.sampleRate,
      duration: length / pinyinAudioBank.sampleRate
    })));
  }

  async function play(pinyin, onEnd, text) {
    stop();
    const request = generation;
    await prepare();
    if (request !== generation) return;
    // A writing cue contains the example word followed by a separate position instruction.
    const parts = pinyin.split("，");
    const clips = (await Promise.all(parts.map((part, index) => clipsFor(part, index === 0 ? text : "")))).flat();
    if (request !== generation) return;

    let startTime = context.currentTime + 0.035;
    clips.forEach(({ buffer, offset, duration }, index) => {
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      source.onended = () => {
        source.disconnect();
        if (request !== generation) return;
        playing = playing.filter(node => node !== source);
        if (index === clips.length - 1) onEnd?.();
      };
      source.start(startTime, offset, duration);
      startTime += duration + 0.030;
      playing.push(source);
    });
  }

  async function playBubbleShot() {
    const request = generation;
    await prepare();
    if (request !== generation) return;

    const tone = context.createOscillator();
    const volume = context.createGain();
    const start = context.currentTime;
    const end = start + 0.09;
    tone.type = "triangle";
    tone.frequency.setValueAtTime(740, start);
    tone.frequency.exponentialRampToValueAtTime(220, end);
    volume.gain.setValueAtTime(0, start);
    volume.gain.linearRampToValueAtTime(0.18, start + 0.005);
    volume.gain.exponentialRampToValueAtTime(0.001, end);
    tone.connect(volume);
    volume.connect(context.destination);
    tone.onended = () => {
      tone.disconnect();
      volume.disconnect();
    };
    tone.start(start);
    tone.stop(end);
  }

  return { codes, prepare, play, stop, playBubbleShot };
})();
