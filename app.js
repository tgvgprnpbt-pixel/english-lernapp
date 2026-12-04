// ---------- Daten ----------
const DATA = {
  "Begrüßung": [
    { en: "Hello", de: "Hallo", ex: "Hello, how are you?" },
    { en: "Goodbye", de: "Auf Wiedersehen", ex: "Goodbye, see you tomorrow." },
    { en: "Please", de: "Bitte", ex: "Can I have a coffee, please?" },
    { en: "Thank you", de: "Danke", ex: "Thank you very much." },
    { en: "Sorry", de: "Entschuldigung", ex: "Sorry, I am late." }
  ],
  "Essen & Trinken": [
    { en: "Water", de: "Wasser", ex: "I would like a glass of water." },
    { en: "Bread", de: "Brot", ex: "I eat bread for breakfast." },
    { en: "Coffee", de: "Kaffee", ex: "I drink coffee in the morning." },
    { en: "Apple", de: "Apfel", ex: "The apple is red." },
    { en: "Breakfast", de: "Frühstück", ex: "Breakfast is at eight o'clock." }
  ],
  "Alltag": [
    { en: "House", de: "Haus", ex: "My house is small." },
    { en: "Work", de: "Arbeit", ex: "I go to work by bus." },
    { en: "Friend", de: "Freund/in", ex: "She is my friend." },
    { en: "Today", de: "Heute", ex: "Today is Monday." },
    { en: "Tomorrow", de: "Morgen", ex: "See you tomorrow." }
  ],
  "Zahlen": [
    { en: "One", de: "Eins", ex: "I have one brother." },
    { en: "Two", de: "Zwei", ex: "Two coffees, please." },
    { en: "Three", de: "Drei", ex: "I have three books." },
    { en: "Ten", de: "Zehn", ex: "It costs ten euros." },
    { en: "Hundred", de: "Hundert", ex: "There are a hundred people." }
  ]
};

const PHRASES = [
  { en: "My name is ...", de: "Mein Name ist ..." },
  { en: "How are you?", de: "Wie geht es dir?" },
  { en: "I don't understand.", de: "Ich verstehe nicht." },
  { en: "Can you repeat that, please?", de: "Kannst du das bitte wiederholen?" },
  { en: "Where is the station?", de: "Wo ist der Bahnhof?" },
  { en: "How much is this?", de: "Wie viel kostet das?" },
  { en: "I would like a coffee.", de: "Ich hätte gern einen Kaffee." },
  { en: "Nice to meet you.", de: "Schön, dich kennenzulernen." }
];

// ---------- Zustand (localStorage) ----------
const KEY = "english_starter_state";
let state = JSON.parse(localStorage.getItem(KEY)) || {
  score: 0, streak: 0, lastDay: null, known: {}
};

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

function updateStats() {
  document.getElementById("streak").textContent = state.streak;
  document.getElementById("score").textContent = state.score;
}

// ---------- Hilfsfunktionen ----------
function speak(text) {
  if (!("speechSynthesis" in window)) {
    alert("Dein Browser unterstützt keine Sprachausgabe.");
    return;
  }
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-US";
  u.rate = 0.9;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}

function shuffle(arr) {
  return [...arr].sort(() => Math.random() - 0.5);
}

// ---------- Tabs ----------
document.querySelectorAll(".tab-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
    document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(btn.dataset.tab).classList.add("active");
    if (btn.dataset.tab === "quiz") newQuestion();
  });
});

// ---------- Karteikarten ----------
const categorySelect = document.getElementById("category");
const cardEl = document.getElementById("card");
const cardText = document.getElementById("card-text");
const cardExample = document.getElementById("card-example");
const cardProgress = document.getElementById("card-progress");

let current = null;
let flipped = false;

Object.keys(DATA).forEach(cat => {
  const opt = document.createElement("option");
  opt.value = cat;
  opt.textContent = cat;
  categorySelect.appendChild(opt);
});

function pool() {
  return DATA[categorySelect.value].filter(w => !state.known[w.en]);
}

function renderCard() {
  if (!current) {
    cardText.textContent = "🎉 Alle Karten gelernt!";
    cardExample.textContent = "Wähle eine andere Kategorie.";
  } else if (flipped) {
    cardText.textContent = current.de;
    cardExample.textContent = "";
  } else {
    cardText.textContent = current.en;
    cardExample.textContent = current.ex;
  }
  const list = DATA[categorySelect.value];
  const knownCount = list.filter(w => state.known[w.en]).length;
  cardProgress.textContent = `${knownCount} / ${list.length} gelernt`;
}

function nextCard() {
  const p = pool();
  current = p.length ? p[Math.floor(Math.random() * p.length)] : null;
  flipped = false;
  renderCard();
}

cardEl.addEventListener("click", () => {
  if (!current) return;
  flipped = !flipped;
  renderCard();
});

document.getElementById("speak-card").addEventListener("click", () => {
  if (current) speak(current.en);
});
document.getElementById("again").addEventListener("click", nextCard);
document.getElementById("known").addEventListener("click", () => {
  if (!current) return;
  state.known[current.en] = true;
  state.score += 5;
  save();
  nextCard();
});
categorySelect.addEventListener("change", nextCard);

// ---------- Quiz ----------
const qEl = document.getElementById("quiz-question");
const optEl = document.getElementById("quiz-options");
const fbEl = document.getElementById("quiz-feedback");

function newQuestion() {
  const all = Object.values(DATA).flat();
  const q = all[Math.floor(Math.random() * all.length)];
  const wrong = shuffle(all.filter(w => w.en !== q.en)).slice(0, 3);
  const options = shuffle([q, ...wrong]);

  qEl.textContent = `Was bedeutet „${q.en}“?`;
  fbEl.textContent = "";
  optEl.innerHTML = "";
  speak(q.en);

  options.forEach(o => {
    const b = document.createElement("button");
    b.textContent = o.de;
    b.addEventListener("click", () => {
      optEl.querySelectorAll("button").forEach(x => (x.disabled = true));
      if (o.en === q.en) {
        b.classList.add("correct");
        fbEl.textContent = "✅ Richtig! +10 Punkte";
        state.score +=