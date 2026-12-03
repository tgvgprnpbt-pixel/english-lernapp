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
  localStorage.setItem
// ---------- Dark Mode ----------
const THEME_KEY = "english_starter_theme";
const themeBtn = document.getElementById("theme-toggle");

function updateThemeIcon() {
  const isDark = document.documentElement.getAttribute("data-theme") === "dark";
  themeBtn.textContent = isDark ? "☀️" : "🌙";
}

themeBtn.addEventListener("click", () => {
  const isDark = document.documentElement.getAttribute("data-theme") === "dark";
  const next = isDark ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem(THEME_KEY, next);
  updateThemeIcon();
});

updateThemeIcon();