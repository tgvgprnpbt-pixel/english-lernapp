(function () {
  const APP_VERSION = "1.0.1";
  const $ = function (id) {
    return document.getElementById(id);
  };
  const STATE_KEY = "vocab_state_grade_";
  const KNOWN_KEY = "vocab_known_grade_";
  const DAILY_KEY = "vocab_daily";
  const THEME_KEY = "vocab_theme";
  const DAILY_GOAL = 10;

  let grade = Number(localStorage.getItem("vocab_grade")) || 5;
  let dir = localStorage.getItem("vocab_dir") || "en-de";

  function getInitialTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "dark" || saved === "light") return saved;
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }

  let theme = getInitialTheme();
  let mode = "cards";
  let current = null;
  let currentQuizEn = "";
  let currentWriteWord = null;
  let flipped = false;
  let loading = false;
  let locked = false;
  let reviewQueue = [];

  const enOf = w => w[0];
  const deOf = w => w[1];
  const exOf = w => w[2];
  const grOf = w => w[3];

  function renderVersion() {
    if ($("version")) {
      $("version").textContent = "Version: " + APP_VERSION;
    }
  }

  function applyTheme(nextTheme) {
    theme = nextTheme === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem(THEME_KEY, theme);
    if ($("btnTheme")) {
      $("btnTheme").textContent = theme === "dark" ? "☀️" : "🌙";
      $("btnTheme").setAttribute(
        "aria-label",
        theme === "dark" ? "Hellmodus aktivieren" : "Dark Mode aktivieren"
      );
    }
  }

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
    try {
      return JSON.parse(localStorage.getItem(STATE_KEY + grade)) || { points: 0, streak: 0 };
    } catch (e) {
      return { points: 0, streak: 0 };
    }
  }
  let state = loadState();

  function getKnown() {
    try {
      return new Set(JSON.parse(localStorage.getItem(KNOWN_KEY + grade)) || []);
    } catch (e) {
      return new Set();
    }
  }

  function saveKnown(set) {
    localStorage.setItem(KNOWN_KEY + grade, JSON.stringify([...set]));
  }

  function saveState() {
    localStorage.setItem(STATE_KEY + grade, JSON.stringify(state));
  }

  function all() {
    let words = typeof STARTER !== "undefined"
      ? STARTER.filter(w => (grOf(w) || 5) <= grade).map(w => w.slice())
      : [];
    if (typeof AutoVocab !== "undefined") {
      words = words.concat(AutoVocab.load().filter(w => (grOf(w) || grade) <= grade));
    }
    return words;
  }

  function unknown() {
    const known = getKnown();
    return all().filter(w => !known.has(String(enOf(w) || "").toLowerCase()));
  }

  const rnd = a => a[Math.floor(Math.random() * a.length)];
  const shuffle = a => a.slice().sort(() => Math.random() - 0.5);
  const level = () => Math.floor(state.points / 50) + 1;
  const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  let toastTimer = null;
  function toast(text) {
    if (!$("toast")) return;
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
    if ($("points")) $("points").textContent = state.points;
    if ($("level")) $("level").textContent = level();
    if ($("streak")) $("streak").textContent = state.streak;
    if ($("daily")) {
      $("daily").textContent = daily.count + "/" + DAILY_GOAL + (daily.count >= DAILY_GOAL ? " 🏆" : "");
    }
    if ($("barFill")) {
      $("barFill").style.width = ((state.points % 50) / 50 * 100) + "%";
    }
    const reviewHint = reviewQueue.length ? " • 🔁 " + reviewQueue.length + " zur Wiederholung" : "";
    if ($("stats")) {
      $("stats").textContent = "Klasse " + grade + ": " + getKnown().size + " von " + all().length + " Wörtern gelernt" + reviewHint;
    }
  }

  function addPoints(points) {
    const oldLevel = level();
    state.points += points;
    saveState();
    hud();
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
    if (state.streak % 3 === 0) {
      points += 5;
      toast("🔥 Serie von " + state.streak + "! +5 Bonus");
    }
    addPoints(points);
    recordDailyProgress();
  }

  function bad() {
    state.streak = 0;
    saveState();
    hud();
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
      $("en").textContent = enOf(current);
      $("de").textContent = deOf(current);
    } else {
      $("en").textContent = deOf(current);
      $("de").textContent = enOf(current);
    }
    $("ex").textContent = exOf(current) || "";
  }

  function showCard() {
    const open = unknown();
    flipped = false;
    if ($("back")) $("back").classList.add("hidden");
    if ($("hint")) $("hint").style.display = "";

    if (!open.length && !reviewQueue.length) {
      current = null;
      if ($("en")) $("en").textContent = "Alles gelernt! 🎉";
      if ($("hint")) $("hint").style.display = "none";
      hud();
      loadMore();
      return;
    }

    if (reviewQueue.length > 0 && (Math.random() < 0.4 || !open.length)) {
      const nextReview = reviewQueue.shift();
      if (!current || enOf(nextReview) !== enOf(current) || reviewQueue.length === 0) {
        current = nextReview;
      } else {
        reviewQueue.push(nextReview);
        current = rnd(open);
      }
    } else {
      let pool = open;
      if (current && open.length > 1) {
        pool = open.filter(w => enOf(w).toLowerCase() !== enOf(current).toLowerCase());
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
    if ($("back")) $("back").classList.toggle("hidden", !flipped);
    if ($("hint")) $("hint").style.display = flipped ? "none" : "";
  }

  function known() {
    if (!current) return;
    const set = getKnown();
    const key = enOf(current).toLowerCase();
    reviewQueue = reviewQueue.filter(w => enOf(w).toLowerCase() !== key);
    if (!set.has(key)) {
      set.add(key);
      saveKnown(set);
      good(5);
    }
    showCard();
  }

  function again() {
    if (!current) return;
    const key = enOf(current).toLowerCase();
    if (!reviewQueue.some(w => enOf(w).toLowerCase() === key)) {
      reviewQueue.push(current);
    }
    bad();
    showCard();
  }

  function speak() {
    if (!current) return;
    speakText(enOf(current));
  }

  function fillOptions(box, options, correct, fb, next, points, wordObj) {
    box.innerHTML = "";
    options.forEach(option => {
      const button = document.createElement("button");
      button.type = "button";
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
          [...box.children].forEach(c => {
            if (c.textContent === correct) c.classList.add("ok");
          });
          if (wordObj && !reviewQueue.some(w => enOf(w).toLowerCase() === enOf(wordObj).toLowerCase())) {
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
    currentQuizEn = enOf(word);

    const hintEl = $("secQuiz").querySelector(".hint");
    if (dir === "en-de") {
      if (hintEl) hintEl.textContent = "Was heißt das auf Deutsch?";
      $("qWord").textContent = enOf(word);
      const wrong = shuffle(list.filter(x => deOf(x) !== deOf(word))).slice(0, 3).map(x => deOf(x));
      fillOptions($("qOpts"), shuffle([deOf(word)].concat(wrong)), deOf(word), $("qFb"), $("qNext"), 10, word);
    } else {
      if (hintEl) hintEl.textContent = "Was heißt das auf Englisch?";
      $("qWord").textContent = deOf(word);
      const wrong = shuffle(list.filter(x => enOf(x) !== enOf(word))).slice(0, 3).map(x => enOf(x));
      fillOptions($("qOpts"), shuffle([enOf(word)].concat(wrong)), enOf(word), $("qFb"), $("qNext"), 10, word);
    }
  }

  function normalizeText(str) {
    return String(str)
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
    const parts = String(targetString).split(/[,;/]/).map(p => normalizeText(p)).filter(Boolean);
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
      $("wWord").textContent = enOf(word);
      $("wSpeakIcon").style.display = "";
    } else {
      $("wPrompt").textContent = "Schreibe das englische Wort:";
      $("wWord").textContent = deOf(word);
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
    const expected = dir === "en-de" ? deOf(currentWriteWord) : enOf(currentWriteWord);
    if (isAnswerMatch(val, expected)) {
      input.classList.add("ok");
      $("wFb").textContent = "Richtig! 🎉 (" + expected + ")";
      good(15);
    } else {
      input.classList.add("bad");
      $("wFb").textContent = "Leider falsch. Richtig: " + expected;
      if (!reviewQueue.some(w => enOf(w).toLowerCase() === enOf(currentWriteWord).toLowerCase())) {
        reviewQueue.push(currentWriteWord);
      }
      bad();
    }
    speakText(enOf(currentWriteWord));
  }

  function sentence() {
    locked = false;
    $("sFb").textContent = "";
    $("sNext").classList.add("hidden");

    const exactRegex = word => new RegExp("\\b" + esc(word) + "\\b", "i");
    const stemRegex = word => {
      const clean = String(word).trim();
      if (clean.length < 4) return null;
      const stem = clean.replace(/(s|es|ed|ing)$/i, "");
      if (stem.length < 3) return null;
      return new RegExp("\\b" + esc(stem) + "[a-z]*\\b", "i");
    };

    const allWords = all();
    const candidates = allWords
      .map(w => {
        const ex = exOf(w);
        const target = enOf(w);
        if (typeof ex !== "string" || !ex.trim() || !target) return null;
        if (exactRegex(target).test(ex)) {
          return { word: w, ex: ex, matcher: exactRegex(target) };
        }
        const sRe = stemRegex(target);
        if (sRe && sRe.test(ex)) {
          return { word: w, ex: ex, matcher: sRe };
        }
        return null;
      })
      .filter(Boolean);

    if (!candidates.length) {
      $("sText").textContent = "Noch keine passenden Beispielsätze.";
      $("sHint").textContent = "Tipp: Wechsle die Klasse oder lade neue Wörter.";
      $("sOpts").innerHTML = "";
      return;
    }

    const reviewMatches = candidates.filter(c =>
      reviewQueue.some(r => enOf(r).toLowerCase() === enOf(c.word).toLowerCase())
    );
    const chosen = (reviewMatches.length > 0 && Math.random() < 0.4)
      ? rnd(reviewMatches)
      : rnd(candidates);

    $("sText").textContent = chosen.ex.replace(chosen.matcher, "___");
    $("sHint").textContent = "Tipp: " + deOf(chosen.word);

    const wrongPool = shuffle(
      allWords.filter(x => enOf(x).toLowerCase() !== enOf(chosen.word).toLowerCase())
    );
    const wrong = [];
    const seen = new Set([enOf(chosen.word).toLowerCase()]);
    for (const item of wrongPool) {
      const cand = enOf(item);
      const key = cand.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        wrong.push(cand);
        if (wrong.length === 3) break;
      }
    }

    fillOptions(
      $("sOpts"),
      shuffle([enOf(chosen.word)].concat(wrong)),
      enOf(chosen.word),
      $("sFb"),
      $("sNext"),
      15,
      chosen.word
    );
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
    if ($("status")) $("status").textContent = "Suche passende Wörter für Klasse " + grade + " …";
    try {
      const found = await AutoVocab.fetchNew(5, message => {
        if ($("status")) $("status").textContent = message;
      }, grade);
      if ($("status")) {
        $("status").textContent = found.length
          ? found.length + " neue Wörter für Klasse " + grade + " hinzugefügt."
          : "Keine neuen Wörter gefunden. Bitte später erneut versuchen.";
      }
    } catch (e) {
      if ($("status")) $("status").textContent = "Neue Wörter konnten nicht geladen werden.";
    }
    loading = false;
    hud();
    if (!current && mode === "cards" && unknown().length > 0) showCard();
  }

  const gradeSelect = $("grade-select");
  if (gradeSelect) {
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
  }

  renderVersion();
  applyTheme(theme);

  if ($("btnTheme")) {
    $("btnTheme").onclick = () => {
      applyTheme(theme === "dark" ? "light" : "dark");
      toast(theme === "dark" ? "🌙 Dark Mode aktiviert" : "☀️ Hellmodus aktiviert");
    };
  }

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
        if ($("back")) $("back").classList.add("hidden");
        if ($("hint")) $("hint").style.display = "";
        renderCardContent();
      } else if (mode === "quiz") {
        quiz();
      } else if (mode === "write") {
        writeMode();
      } else if (mode === "sent") {
        sentence();
      }
    };
  }

  if ($("qWordWrap")) {
    $("qWordWrap").onclick = () => speakText(currentQuizEn);
  }
  if ($("wWordWrap")) {
    $("wWordWrap").onclick = () => {
      if (dir === "en-de" && currentWriteWord) speakText(enOf(currentWriteWord));
    };
  }
  if ($("card")) $("card").onclick = flip;
  if ($("btnKnown")) $("btnKnown").onclick = known;
  if ($("btnAgain")) $("btnAgain").onclick = again;
  if ($("btnSpeak")) $("btnSpeak").onclick = speak;
  if ($("btnMore")) $("btnMore").onclick = loadMore;
  if ($("qNext")) $("qNext").onclick = quiz;
  if ($("wCheck")) $("wCheck").onclick = checkWrite;
  if ($("wNext")) $("wNext").onclick = writeMode;
  if ($("sNext")) $("sNext").onclick = sentence;

  document.querySelectorAll(".tab").forEach(tab => {
    tab.onclick = () => setMode(tab.dataset.mode);
  });

  document.addEventListener("keydown", e => {
    if (mode === "write" && e.key === "Enter") {
      e.preventDefault();
      if (!locked) checkWrite();
      else writeMode();
      return;
    }
    if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;
    if (mode !== "cards") return;
    if (e.code === "Space") {
      e.preventDefault();
      flip();
    } else if (e.code === "ArrowLeft") {
      again();
    } else if (e.code === "ArrowRight") {
      known();
    } else if (e.key.toLowerCase() === "a") {
      speak();
    }
  });

  hud();
  showCard();
  loadMore();
})();
