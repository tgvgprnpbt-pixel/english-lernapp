(function () {
  const $ = id => document.getElementById(id);
  const STATE_KEY = "vocab_state_grade_", KNOWN_KEY = "vocab_known_grade_", DAILY_KEY = "vocab_daily";
  const DAILY_GOAL = 10;
  let grade = Number(localStorage.getItem("vocab_grade")) || 5;
  let dir = localStorage.getItem("vocab_dir") || "en-de";
  let mode = "cards", current = null, currentQuizEn = "", currentWriteWord = null;
  let flipped = false, loading = false, locked = false;
  let reviewQueue = [];

  function todayStr() {
    return new Date().toISOString().slice(0, 10);
  }

  function loadDaily() {
    try {
      const data = JSON.parse(localStorage.getItem(DAILY_KEY));
      if (data && data.date === todayStr()) return data;
    } catch (e) {}
    return { date: todayStr(), count: 0, bonusGiven: false };
  }
  let daily = loadDaily();

  function saveDaily() {
    localStorage.setItem(DAILY_KEY, JSON.stringify(daily));
  }

  function loadState() {
    try { return JSON.parse(localStorage.getItem(STATE_KEY + grade)) || { points: 0, streak: 0 }; }
    catch (e) { return { points: 0, streak: 0 }; }
  }
  let state = loadState();

  function getKnown() {
    try { return new Set(JSON.parse(localStorage.getItem(KNOWN_KEY + grade)) || []); }
    catch (e) { return new Set(); }
  }
  function saveKnown(set) { localStorage.setItem(KNOWN_KEY + grade, JSON.stringify([...set])); }
  function saveState() { localStorage.setItem(STATE_KEY + grade, JSON.stringify(state)); }

  function all() {
    let words = typeof STARTER !== "undefined"
      ? STARTER.filter(w => (w[3] || 5) <= grade).map(w => w.slice())
      : [];
    if (typeof AutoVocab !== "undefined") {
      words = words.concat(AutoVocab.load().filter(w => (w[3] || grade) <= grade));
    }
    return words;
  }
  function unknown() {
    const known = getKnown();
    return all().filter(w => !known.has(w[0].toLowerCase()));
  }

  const rnd = a => a[Math.floor(Math.random() * a.length)];
  const shuffle = a => a.slice().sort(() => Math.random() - 0.5);
  const level = () => Math.floor(state.points / 50) + 1;
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  let toastTimer = null;
  function toast(text) {
    $("toast").textContent = text;
    $("toast").classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $("toast").classList.add("hidden"), 2600);
  }

  function hud() {
    if (daily.date !== todayStr()) {
      daily = { date: todayStr(), count: 0, bonusGiven: false };
      saveDaily();
    }
    $("points").textContent = state.points;
    $("level").textContent = level();
    $("streak").textContent = state.streak;
    if ($("daily")) {
      $("daily").textContent = daily.count + "/" + DAILY_GOAL + (daily.count >= DAILY_GOAL ? " 🏆" : "");
    }
    $("barFill").style.width = ((state.points % 50) / 50 * 100) + "%";
    const reviewHint = reviewQueue.length ? " • 🔁 " + reviewQueue.length + " zur Wiederholung" : "";
    $("stats").textContent = "Klasse " + grade + ": " + getKnown().size + " von " + all().length + " Wörtern gelernt" + reviewHint;
  }

  function addPoints(points) {
    const oldLevel = level();
    state.points += points;
    saveState(); hud();
    if (level() > oldLevel) toast("🎉 Level " + level() + " erreicht!");
  }

  function recordDailyProgress() {
    if (daily.date !== todayStr()) {
      daily = { date: todayStr(), count: 0, bonusGiven: false };
    }
    daily.count++;
    if (daily.count >= DAILY_GOAL && !daily.bonusGiven) {
      daily.bonusGiven = true;
      saveDaily();
      state.points += 20;
      saveState();
      hud();
      toast("🏆 Tagesziel erreicht! +20 Bonus");
      return;
    }
    saveDaily();
    hud();
  }

  function good(base) {
    state.streak++;
    let points = base;
    if (state.streak % 3 === 0) { points += 5; toast("🔥 Serie von " + state.streak + "! +5 Bonus"); }
    addPoints(points);
    recordDailyProgress();
  }

  function bad() {
    state.streak = 0;
    saveState(); hud();
  }

  function speakText(text) {
    if (!text || !("speechSynthesis" in window)) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-US";
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  }

  function renderCardContent() {
    if (!current) return;
    if (dir === "en-de") {
      $("en").textContent = current[0];
      $("de").textContent = current[1];
    } else {
      $("en").textContent = current[1];
      $("de").textContent = current[0];
    }
    $("ex").textContent = current[2] || "";
  }

  function showCard() {
    const open = unknown();
    flipped = false;
    $("back").classList.add("hidden");
    $("hint").style.display = "";

    if (!open.length && !reviewQueue.length) {
      current = null;
      $("en").textContent = "Alles gelernt! 🎉";
      $("hint").style.display = "none";
      hud();
      loadMore();
      return;
    }

    if (reviewQueue.length > 0 && (Math.random() < 0.4 || !open.length)) {
      const nextReview = reviewQueue.shift();
      if (!current || nextReview[0] !== current[0] || reviewQueue.length === 0) {
        current = nextReview;
      } else {
        reviewQueue.push(nextReview);
        current = rnd(open);
      }
    } else {
      let pool = open;
      if (current && open.length > 1) {
        pool = open.filter(w => w[0].toLowerCase() !== current[0].toLowerCase());
      }
      current = rnd(pool);
    }

    renderCardContent();
    hud();
    if (open.length < 5) loadMore();
  }

  function flip() {
    if (!current) return;
    flipped = !flipped;
    $("back").classList.toggle("hidden", !flipped);
    $("hint").style.display = flipped ? "none" : "";
  }

  function known() {
    if (!current) return;
    const set = getKnown();
    const key = current[0].toLowerCase();
    reviewQueue = reviewQueue.filter(w => w[0].toLowerCase() !== key);
    if (!set.has(key)) { set.add(key); saveKnown(set); good(5); }
    showCard();
  }

  function again() {
    if (!current) return;
    const key = current[0].toLowerCase();
    if (!reviewQueue.some(w => w[0].toLowerCase() === key)) {
      reviewQueue.push(current);
    }
    bad();
    showCard();
  }

  function speak() {
    if (!current) return;
    speakText(current[0]);
  }

  function fillOptions(box, options, correct, fb, next, points, wordObj) {
    box.innerHTML = "";
    options.forEach(option => {
      const button = document.createElement("button");
      button.className = "opt";
      button.textContent = option;
      button.onclick = () => {
        if (locked) return;
        locked = true;
        if (option === correct) {
          button.classList.add("ok");
          fb.textContent = "Richtig! 🎉";
          good(points);
        } else {
          button.classList.add("bad");
          fb.textContent = "Leider falsch. Richtig: " + correct;
          [...box.children].forEach(c => { if (c.textContent === correct) c.classList.add("ok"); });
          if (wordObj && !reviewQueue.some(w => w[0].toLowerCase() === wordObj[0].toLowerCase())) {
            reviewQueue.push(wordObj);
          }
          bad();
        }
        next.classList.remove("hidden");
      };
      box.appendChild(button);
    });
  }

  function quiz() {
    locked = false;
    $("qFb").textContent = "";
    $("qNext").classList.add("hidden");
    const list = all();
    if (list.length < 2) {
      $("qWord").textContent = "Noch zu wenige Wörter.";
      $("qOpts").innerHTML = "";
      return;
    }

    const word = (reviewQueue.length > 0 && Math.random() < 0.4) ? reviewQueue[0] : rnd(list);
    currentQuizEn = word[0];

    const hintEl = $("secQuiz").querySelector(".hint");
    if (dir === "en-de") {
      if (hintEl) hintEl.textContent = "Was heißt das auf Deutsch?";
      $("qWord").textContent = word[0];
      const wrong = shuffle(list.filter(x => x[1] !== word[1])).slice(0, 3).map(x => x[1]);
      fillOptions($("qOpts"), shuffle([word[1]].concat(wrong)), word[1], $("qFb"), $("qNext"), 10, word);
    } else {
      if (hintEl) hintEl.textContent = "Was heißt das auf Englisch?";
      $("qWord").textContent = word[1];
      const wrong = shuffle(list.filter(x => x[0] !== word[0])).slice(0, 3).map(x => x[0]);
      fillOptions($("qOpts"), shuffle([word[0]].concat(wrong)), word[0], $("qFb"), $("qNext"), 10, word);
    }
  }

  function normalizeText(str) {
    return str
      .toLowerCase()
      .replace(/\(.*?\)/g, "")
      .replace(/[.!?]/g, "")
      .trim()
      .replace(/\s+/g, " ");
  }

  function isAnswerMatch(userInput, targetString) {
    const cleanUser = normalizeText(userInput);
    if (!cleanUser) return false;
    const cleanFull = normalizeText(targetString);
    if (cleanUser === cleanFull) return true;
    const parts = targetString.split(/[,;/]/).map(p => normalizeText(p)).filter(Boolean);
    return parts.includes(cleanUser);
  }

  function writeMode() {
    locked = false;
    const input = $("wInput");
    input.value = "";
    input.className = "";
    input.disabled = false;
    $("wFb").textContent = "";
    $("wCheck").classList.remove("hidden");
    $("wNext").classList.add("hidden");

    const list = all();
    if (list.length < 1) {
      $("wWord").textContent = "Noch keine Wörter.";
      return;
    }

    const word = (reviewQueue.length > 0 && Math.random() < 0.4) ? reviewQueue[0] : rnd(list);
    currentWriteWord = word;

    if (dir === "en-de") {
      $("wPrompt").textContent = "Schreibe die deutsche Übersetzung:";
      $("wWord").textContent = word[0];
      $("wSpeakIcon").style.display = "";
    } else {
      $("wPrompt").textContent = "Schreibe das englische Wort:";
      $("wWord").textContent = word[1];
      $("wSpeakIcon").style.display = "none";
    }
    setTimeout(() => input.focus(), 50);
  }

  function checkWrite() {
    if (locked || !currentWriteWord) return;
    const input = $("wInput");
    const val = input.value.trim();
    if (!val) return;

locked = true;
input.disabled = true;
$("wCheck").classList.add("hidden");
$("wNext").classList.remove("hidden");
const expected = dir === "en-de" ? currentWriteWord[1] : currentWriteWord[0];
if (isAnswerMatch(val, expected)) {
input.classList.add("ok");
$("wFb").textContent = "Richtig! 🎉 (" + expected + ")";
good(15);
} else {
input.classList.add("bad");
$("wFb").textContent = "Leider falsch. Richtig: " + expected;
if (!reviewQueue.some(w => w[0].toLowerCase() === currentWriteWord[0].toLowerCase())) {
reviewQueue.push(currentWriteWord);
}
bad();
}
speakText(currentWriteWord[0]);
}
function sentence() {
locked = false;
$("sFb").textContent = "";
$("sNext").classList.add("hidden");
const re = w => new RegExp("\b" + esc(w[0]) + "\b", "i");
const list = all().filter(w => w[2] && re(w).test(w[2]));
if (list.length < 2) {
$("sText").textContent = "Noch zu wenige Beispielsätze.";
$("sHint").textContent = "";
$("sOpts").innerHTML = "";
return;
}
const word = rnd(list);
$("sText").textContent = word[2].replace(re(word), "___");
$("sHint").textContent = "Tipp: " + word[1];
const wrong = shuffle(list.filter(x => x[0] !== word[0])).slice(0, 3).map(x => x[0]);
fillOptions($("sOpts"), shuffle([word[0]].concat(wrong)), word[0], $("sFb"), $("sNext"), 15, word);
}
function setMode(nextMode) {
mode = nextMode;
document.querySelectorAll(".tab").forEach(tab => tab.classList.toggle("active", tab.dataset.mode === nextMode));
$("secCards").classList.toggle("hidden", nextMode !== "cards");
$("secQuiz").classList.toggle("hidden", nextMode !== "quiz");
$("secWrite").classList.toggle("hidden", nextMode !== "write");
$("secSent").classList.toggle("hidden", nextMode !== "sent");
if (nextMode === "cards") showCard();
else if (nextMode === "quiz") quiz();
else if (nextMode === "write") writeMode();
else sentence();
}
async function loadMore() {
if (loading || typeof AutoVocab === "undefined") return;
loading = true;
$("status").textContent = "Suche passende Wörter für Klasse " + grade + " …";
try {
const found = await AutoVocab.fetchNew(5, message => { $("status").textContent = message; }, grade);
$("status").textContent = found.length ? found.length + " neue Wörter für Klasse " + grade + " hinzugefügt." : "Keine neuen Wörter gefunden. Bitte später erneut versuchen.";
} catch (e) {
$("status").textContent = "Neue Wörter konnten nicht geladen werden.";
}
loading = false;
hud();
if (!current && mode === "cards" && unknown().length > 0) showCard();
}
const gradeSelect = $("grade-select");
for (let g = 5; g <= 13; g++) {
const option = document.createElement("option");
option.value = String(g);
option.textContent = "Klasse " + g;
gradeSelect.appendChild(option);
}
gradeSelect.value = String(grade);
gradeSelect.onchange = () => {
grade = Number(gradeSelect.value);
localStorage.setItem("vocab_grade", String(grade));
state = loadState();
reviewQueue = [];
current = null;
hud();
setMode(mode);
};
const btnDir = $("btnDir");
if (btnDir) {
btnDir.textContent = dir === "en-de" ? "EN ➔ DE" : "DE ➔ EN";
btnDir.onclick = () => {
dir = dir === "en-de" ? "de-en" : "en-de";
localStorage.setItem("vocab_dir", dir);
btnDir.textContent = dir === "en-de" ? "EN ➔ DE" : "DE ➔ EN";
toast("Richtung: " + (dir === "en-de" ? "Englisch ➔ Deutsch" : "Deutsch ➔ Englisch"));
if (mode === "cards") {
flipped = false;
$("back").classList.add("hidden");
$("hint").style.display = "";
renderCardContent();
} else if (mode === "quiz") {
quiz();
} else if (mode === "write") {
writeMode();
}
};
}
if ($("qWordWrap")) {
$("qWordWrap").onclick = () => speakText(currentQuizEn);
}
if ($("wWordWrap")) {
$("wWordWrap").onclick = () => {
if (dir === "en-de" && currentWriteWord) speakText(currentWriteWord[0]);
};
}
$("card").onclick = flip;
$("btnKnown").onclick = known;
$("btnAgain").onclick = again;
$("btnSpeak").onclick = speak;
$("btnMore").onclick = loadMore;
$("qNext").onclick = quiz;
$("wCheck").onclick = checkWrite;
$("wNext").onclick = writeMode;
$("sNext").onclick = sentence;
document.querySelectorAll(".tab").forEach(tab => { tab.onclick = () => setMode(tab.dataset.mode); });
document.addEventListener("keydown", e => {
if (mode === "write" && e.key === "Enter") {
e.preventDefault();
if (!locked) checkWrite();
else writeMode();
return;
}
if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;
if (mode !== "cards") return;
if (e.code === "Space") { e.preventDefault(); flip(); }
else if (e.code === "ArrowLeft") again();
else if (e.code === "ArrowRight") known();
else if (e.key.toLowerCase() === "a") speak();
});
hud();
showCard();
loadMore();
})();
