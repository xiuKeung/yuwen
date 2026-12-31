"use strict";

const practiceCalendar = (() => {
  const keyPrefix = "zizidao.practice-history.v1:";
  const unsaved = new Map();
  const sessions = new WeakMap();
  const activityLabels = { "word-path": "组词搭桥", bubbles: "汉字泡泡", repair: "汉字修理铺", dictionary: "查字典闯关", dictation: "听写", review: "复习", pronunciation: "多音字", recognition: "生字工坊 · 识字", writing: "生字工坊 · 写字" };
  const dateLabel = new Intl.DateTimeFormat("zh-CN", { month: "long", day: "numeric", weekday: "short" });
  const monthLabel = new Intl.DateTimeFormat("zh-CN", { year: "numeric", month: "long" });
  const daysContainer = document.querySelector("#calendar-days");
  const recordsContainer = document.querySelector("#calendar-records");
  let selected = new Date();
  let month = firstOfMonth(selected);
  let recordSequence = 0;

  function firstOfMonth(date, offset = 0) {
    return new Date(date.getFullYear(), date.getMonth() + offset, 1, 12);
  }

  function dateKey(date) {
    const parts = [date.getFullYear(), date.getMonth() + 1, date.getDate()];
    return parts.map(value => String(value).padStart(2, "0")).join("-");
  }

  function records() {
    const entries = [...unsaved.values()];
    try {
      for (const key of Object.keys(localStorage)) {
        if (!key.startsWith(keyPrefix) || unsaved.has(key)) continue;
        try {
          const entry = JSON.parse(localStorage.getItem(key));
          if (entry && activityLabels[entry.activity] && Array.isArray(entry.lessons)) entries.push(entry);
        } catch {
          // A damaged entry should not hide other records.
        }
      }
    } catch {
      // Keep records made in this session visible when browser storage is unavailable.
    }
    return entries.sort((left, right) => right.completedAt - left.completedAt);
  }

  function add(activity) {
    let session = sessions.get(activity);
    if (!session) {
      const now = new Date();
      const suffix = window.crypto?.randomUUID?.() || `${++recordSequence}-${Math.random().toString(36).slice(2)}`;
      session = {
        key: `${keyPrefix}${now.getTime()}:${suffix}`,
        timestamp: {
          day: dateKey(now),
          time: new Intl.DateTimeFormat("zh-CN", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now),
          completedAt: now.getTime()
        }
      };
      sessions.set(activity, session);
    }
    const entry = { ...activity, ...session.timestamp };
    try {
      localStorage.setItem(session.key, JSON.stringify(entry));
      unsaved.delete(session.key);
      return true;
    } catch {
      unsaved.set(session.key, entry);
      return false;
    }
  }

  function appendResult(item, entry) {
    if (!Array.isArray(entry.mistakes) || !entry.count) return;
    const correct = entry.count - entry.mistakes.length;
    const accuracy = Math.round(correct / entry.count * 100);
    const score = document.createElement("span");
    score.className = "calendar-score";
    const label = ["dictation", "writing"].includes(entry.activity) ? "首轮自评正确率" : "首轮正确率";
    score.textContent = `${label} ${accuracy}%（${correct}/${entry.count} 题）`;
    item.append(score);
    if (!entry.mistakes.length) return;
    const details = document.createElement("details");
    details.className = "calendar-mistakes";
    const summary = document.createElement("summary");
    summary.textContent = `查看错题（${entry.mistakes.length}）`;
    const mistakes = document.createElement("ul");
    for (const mistake of entry.mistakes) {
      const row = document.createElement("li");
      const question = document.createElement("strong");
      question.textContent = mistake.text;
      const answer = document.createElement("span");
      row.append(question);
      if (Array.isArray(mistake.characters)) {
        answer.textContent = `正确拼音：${mistake.pinyin}`;
        row.append(answer);
        for (const character of mistake.characters) {
          const detail = document.createElement("span");
          detail.textContent = `第 ${character.index + 1} 个字「${character.character}」· ${character.kinds.join("、")}写错${character.pinyin ? ` · ${character.pinyin}` : ""}`;
          row.append(detail);
        }
      } else {
        if (Array.isArray(mistake.kinds)) {
          answer.textContent = `${mistake.kinds.join("、")}写错 · 正确拼音：${mistake.pinyin}`;
        } else if (entry.activity === "repair" && !entry.charactersPracticed) {
          answer.textContent = `拼成过「${mistake.choices.join("、")}」，最后修成「${mistake.answer}」。`;
        } else if (["recognition", "dictionary", "repair", "bubbles"].includes(entry.activity)) {
          answer.textContent = `选了 ${mistake.choices.join("、")}，正确答案是 ${mistake.answer}`;
        } else {
          answer.textContent = `「${mistake.character}」选了 ${mistake.choices.join("、")}，正确读音是 ${mistake.pinyin}`;
        }
        row.append(answer);
      }
      mistakes.append(row);
    }
    details.append(summary, mistakes);
    item.append(details);
  }

  function render() {
    const recordsByDay = new Map();
    for (const entry of records()) {
      if (!recordsByDay.has(entry.day)) recordsByDay.set(entry.day, []);
      recordsByDay.get(entry.day).push(entry);
    }
    const activeDay = dateKey(selected);
    const today = dateKey(new Date());
    const year = month.getFullYear();
    const monthIndex = month.getMonth();
    const dayCount = new Date(year, monthIndex + 1, 0, 12).getDate();

    document.querySelector("#calendar-month").textContent = monthLabel.format(month);
    daysContainer.replaceChildren();
    const firstColumn = (month.getDay() + 6) % 7;
    for (let offset = 0; offset < firstColumn; offset += 1) {
      daysContainer.append(document.createElement("span"));
    }
    for (let day = 1; day <= dayCount; day += 1) {
      const date = new Date(year, monthIndex, day, 12);
      const key = dateKey(date);
      const count = recordsByDay.get(key)?.length || 0;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "calendar-date";
      button.dataset.date = key;
      button.setAttribute("aria-label", `${dateLabel.format(date)}，${count ? `${count} 次练习` : "无练习记录"}`);
      button.setAttribute("aria-pressed", String(key === activeDay));
      if (key === today) button.setAttribute("aria-current", "date");
      button.textContent = day;
      if (count) {
        const marker = document.createElement("span");
        marker.className = "calendar-count";
        marker.setAttribute("aria-hidden", "true");
        marker.textContent = count > 99 ? "99+" : count;
        button.append(marker);
      }
      button.addEventListener("click", () => {
        selected = date;
        render();
        daysContainer.querySelector(`[data-date="${key}"]`).focus();
      });
      daysContainer.append(button);
    }

    document.querySelector("#calendar-day-title").textContent = dateLabel.format(selected);
    recordsContainer.replaceChildren();
    const daily = recordsByDay.get(activeDay) || [];
    if (!daily.length) {
      const empty = document.createElement("p");
      empty.className = "calendar-empty";
      empty.textContent = "这一天暂无练习记录。";
      recordsContainer.append(empty);
      return;
    }
    const groups = new Map();
    for (const [activity, label] of Object.entries(activityLabels)) {
      for (const entry of daily.filter(record => record.activity === activity)) {
        const isRecognitionMode = activity === "recognition" && ["学一遍", "复习本课"].includes(entry.source);
        const groupLabel = isRecognitionMode ? `生字工坊 · ${entry.source}` : label;
        if (!groups.has(groupLabel)) groups.set(groupLabel, []);
        groups.get(groupLabel).push(entry);
      }
    }
    for (const [label, group] of groups) {
      const heading = document.createElement("h3");
      heading.textContent = `${label} · ${group.length} 次`;
      const list = document.createElement("ul");
      for (const entry of group) {
        const item = document.createElement("li");
        const title = document.createElement("strong");
        title.textContent = [entry.unit, entry.lessons.join("、")].filter(Boolean).join(" · ");
        const detail = document.createElement("span");
        const source = label === `生字工坊 · ${entry.source}` ? "" : entry.source;
        const count = entry.activity === "word-path" ? `完成 ${entry.count} 关` : `${entry.count} 题`;
        detail.textContent = [entry.time, entry.course, source, count].filter(Boolean).join(" · ");
        item.append(title, detail);
        if (entry.charactersPracticed?.length) {
          const words = document.createElement("span");
          words.textContent = `练习字：${entry.charactersPracticed.join("、")}`;
          item.append(words);
        }
        if (entry.wordsPracticed?.length) {
          const words = document.createElement("span");
          words.textContent = `拼出的词：${entry.wordsPracticed.join("、")}`;
          item.append(words);
        }
        appendResult(item, entry);
        list.append(item);
      }
      recordsContainer.append(heading, list);
    }
  }

  function changeMonth(offset) {
    month = firstOfMonth(month, offset);
    const now = new Date();
    selected = dateKey(firstOfMonth(now)) === dateKey(month) ? now : month;
    render();
  }

  document.querySelector("#calendar-previous").addEventListener("click", () => changeMonth(-1));
  document.querySelector("#calendar-next").addEventListener("click", () => changeMonth(1));
  document.querySelector("#calendar-today").addEventListener("click", () => {
    selected = new Date();
    month = firstOfMonth(selected);
    render();
  });
  window.addEventListener("storage", event => {
    if ((!event.key || event.key.startsWith(keyPrefix)) && !document.querySelector("#calendar-view").hidden) render();
  });

  return { add, render };
})();
