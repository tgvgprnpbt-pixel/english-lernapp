const DATA = {
  "Begrüßung": [
    { en: "Hello", de: "Hallo", ex: "Hello, how are you?" },
    { en: "Goodbye", de: "Auf Wiedersehen", ex: "Goodbye, see you tomorrow." },
    { en: "Thank you", de: "Danke", ex: "Thank you very much." }
  ],
  "Essen & Trinken": [
    { en: "Water", de: "Wasser", ex: "I would like a glass of water." },
    { en: "Bread", de: "Brot", ex: "I eat bread for breakfast." },
    { en: "Coffee", de: "Kaffee", ex: "I drink coffee in the morning." }
  ],
  "Alltag": [
    { en: "House", de: "Haus", ex: "My house is small." },
    { en: "Work", de: "Arbeit", ex: "I go to work by bus." },
    { en: "Friend", de: "Freund/in", ex: "She is my friend." }
  ],
  "Zahlen": [
    { en: "One", de: "Eins", ex: "I have one brother." },
    { en: "Two", de: "Zwei", ex: "Two coffees, please." },
    { en: "Three", de: "Drei", ex: "I have three books." }
  ]
};

const PHRASES = [
  { en: "My name is ...", de: "Mein Name ist ..." },
  { en: "How are you?", de: "Wie geht es dir?" },
  { en: "I don't understand.", de: "Ich verstehe nicht." },
  { en: "Where is the station?", de: "Wo ist der Bahnhof?" },
  { en: "Nice to meet you.", de: "Schön, dich kennenzulernen." }
];

const $ = id => document.getElementById(id);
const KEY = "english_starter_state";
let state = null;
try { state = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
if (!state) state = { score: 0, streak: 0, lastDay: null, known: {} };

function updateStats() {
  $("streak").textContent = state.streak;
  $("score").textContent = state.score;
}
function save() {
  localStorage.setItem(KEY, JSON.stringify(state));
  updateStats();
}
function updateStreak() {
  const today = new Date().toDateString();
  if (state.lastDay === today) return;
  const yesterday = new Date(Date.now() - 86400000).toDateString();
  state.streak = state.lastDay === yesterday ? state.streak + 1 : 1;
  state.lastDay = today;
  save();
}
function speak(text) {
  if (!("speechSynthesis" in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-US";
  u.rate = 0.9;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}
function shuffle(arr) {
  return [...arr].sort(() => Math.random() - 0.5);
}

// Karteikarten
const cat = $("category");
let current = null;
let flipped = false;

Object.keys(DATA).forEach(name => {
  const o = document.createElement("option");
  o.value = name;
  o.textContent = name;
  cat.appendChild(o);
});

function renderCard() {
  if (!current) {
    $("card-text").textContent = "🎉 Alle Karten gelernt!";
    $("card-example").textContent = "Wähle eine andere Kategorie.";
  } else if (flipped) {
    $("card-text").textContent = current.de;
    $("card-example").textContent = "";
  } else {
    $("card-text").textContent = current.en;
    $("card-example").textContent = current.ex;
  }
  const list = DATA[cat.value];
  const n = list.filter(w => state.known[w.en]).length;
  $("card-progress").textContent = n + " / " + list.length + " gelernt";
}
function nextCard() {
  const p = DATA[cat.value].filter(w => !state.known[w.en]);
  current = p.length ? p[Math.floor(Math.random() * p.length)] : null;
  flipped = false;
  renderCard();
}
$("card").addEventListener("click", () => {
  if (current) { flipped = !flipped; renderCard(); }
});
$("speak-card").addEventListener("click", () => {
  if (current) speak(current.en);
});
$("again").addEventListener("click", nextCard);
$("known").addEventListener("click", () => {
  if (!current) return;
  state.known[current.en] = true;
  state.score += 5;
  save();
  nextCard();
});
cat.addEventListener("change", nextCard);

// Quiz
function newQuestion() {
  const words = Object.values(DATA).flat();
  const q = words[Math.floor(Math.random() * words.length)];
  const wrong = shuffle(words.filter(w => w.en !== q.en)).slice(0, 3);
  const box = $("quiz-options");
  $("quiz-question").textContent = "Was bedeutet „" + q.en + "“?";
  $("quiz-feedback").textContent = "";
  box.innerHTML = "";
  speak(q.en);
  shuffle([q, ...wrong]).forEach(o => {
    const b = document.createElement("button");
    b.textContent = o.de;
    b.addEventListener("click", () => {
      const btns = box.querySelectorAll("button");
      btns.forEach(x => (x.disabled = true));
      if (o.en === q.en) {
        b.classList.add("correct");
        $("quiz-feedback").textContent = "✅ Richtig! +10 Punkte";
        state.score += 10;
        save();
      } else {
        b.classList.add("wrong");
        $("quiz-feedback").textContent = "❌ Falsch. Richtig ist: " + q.de;
        btns.forEach(x => { if (x.textContent === q.de) x.classList.add("correct"); });
      }
    });
    box.appendChild(b);
  });
}
$("quiz-next").addEventListener("click", newQuestion);

// Tabs
document.querySelectorAll(".tab-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
    document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
    btn.classList.add("active");
    $(btn.dataset.tab).classList.add("active");
    if (btn.dataset.tab === "quiz") newQuestion();
  });
});

// Sätze
PHRASES.forEach(p => {
  const li = document.createElement("li");
  const text = document.createElement("div");
  text.innerHTML = "<strong></strong><br><small></small>";
  text.querySelector("strong").textContent = p.en;
  text.querySelector("small").textContent = p.de;
  const b = document.createElement("button");
  b.textContent = "🔊";
  b.addEventListener("click", () => speak(p.en));
  li.appendChild(text);
  li.appendChild(b);
  $("phrase-list").appendChild(li);
});

// Dark Mode
const themeBtn = $("theme-toggle");
function updateThemeIcon() {
  const dark = document.documentElement.getAttribute("data-theme") === "dark";
  themeBtn.textContent = dark ? "☀️" : "🌙";
}
themeBtn.addEventListener("click", () => {
  const dark = document.documentElement.getAttribute("data-theme") === "dark";
  const next = dark ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem("english_starter_theme", next);
  updateThemeIcon();
});

// Start
updateStats();
updateStreak();
nextCard();
updateThemeIcon();
