(function () {
  const BUILD_NUMBER = 101; // 101 -> 1.0.1 ... 109 -> 1.0.9 -> 110 -> 1.1.0
  const $ = id => document.getElementById(id);
  const STATE_KEY = "vocab_state_grade_", KNOWN_KEY = "vocab_known_grade_", DAILY_KEY = "vocab_daily", THEME_KEY = "vocab_theme";
  const DAILY_GOAL = 10;
  let grade = Number(localStorage.getItem("vocab_grade")) || 5;
  let dir = localStorage.getItem("vocab_dir") || "en-de";

  function formatVersion(build) {
    const safeBuild = Math.max(0, Math.floor(Number(build) || 0));
    const major = Math.floor(safeBuild / 100);
    const minor = Math.floor((safeBuild % 100) / 10);
    const patch = safeBuild % 10;
    return ${major}.${minor}.${patch};
  }

  function getInitialTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "dark" || saved === "light") return saved;
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }
  let theme = getInitialTheme();

  let mode = "cards", current = null, currentQuizEn = "", currentWriteWord = null;
  let flipped = false, loading = false, locked = false;
  let reviewQueue = new Array();

  const enOf = w => w.at(0);
  const deOf = w => w.at(1);
  const exOf = w => w.at(2);
  const grOf = w => w.at(3);

  function renderVersion() {
    if ($("version")) {
      $("version").textContent = "Version: " + formatVersion(BUILD_NUMBER);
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
    try { return JSON.parse(localStorage.getItem(STATE_KEY + grade)) || { points: 0, streak: 0 }; }
    catch (e) { return { points: 0, streak: 0 }; }
  }
  let state = loadState();

  function getKnown() {
    try { return new Set(JSON.parse(localStorage.getItem(KNOWN_KEY + grade)) || new Array()); }
    catch (e) { return new Set(); }
  }
  function saveKnown(set) { localStorage.setItem(KNOWN_KEY + grade, JSON.stringify([...set])); }
  function saveState() { localStorage.setItem(STATE_KEY + grade, JSON.stringify(state)); }

  function all() {
    let words = typeof STARTER !== "undefined"
      ? STARTER.filter(w => (grOf(w) || 5) <= grade).map(w => w.slice())
      : new Array();
    if (typeof AutoVocab !== "undefined") {
      words = words.concat(AutoVocab.load().filter(w => (grOf(w) || grade) <= grade));
    }
    return words;
  }
  function unknown() {
    const known = getKnown();
    return all().filter(w => !known.has(enOf(w).toLowerCase()));
  }

  const rnd = a => a.at(Math.floor(Math.random() * a.length));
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
    $("back").classList.toggle("hidden", !flipped);
    $("hint").style.display = flipped ? "none" : "";
  }

  function known() {
    if (!current) return;
    const set = getKnown();
    const key = enOf(current).toLowerCase();
    reviewQueue = reviewQueue.filter(w => enOf(w).toLowerCase() !== key);
    if (!set.has(key)) { set.add(key); saveKnown(set); good(5); }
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
          [...box.children].forEach(c => { if (c.textContent === correct) c.classList.add("ok"); });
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

    const word = (reviewQueue.length > 0 && Math.random() < 0.4) ? reviewQueue.at(0) : rnd(list);
    currentQuizEn = enOf(word);

    const hintEl = $("secQuiz").querySelector(".hint");
    if (dir === "en-de") {
      if (hintEl) hintEl.textContent = "Was heißt das auf Deutsch?";
      $("qWord").textContent = enOf(word);
      const wrong = shuffle(list.filter(x => deOf(x) !== deOf(word))).slice(0, 3).map(x => deOf(x));
