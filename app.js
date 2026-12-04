(function () {
  const PROG_KEY = "vocab_known";
  const $ = id => document.getElementById(id);

  const elEn = $("en"), elDe = $("de"), elEx = $("ex");
  const elBack = $("back"), elHint = $("hint");
  const elStats = $("stats"), elStatus = $("status");

  let current = null;
  let flipped = false;
  let loading = false;

  function getKnown() {
    try { return new Set(JSON.parse(localStorage.getItem(PROG_KEY)) || []); }
    catch (e) { return new Set(); }
  }
  function saveKnown(set) {
    localStorage.setItem(PROG_KEY, JSON.stringify([...set]));
  }

  function allWords() {
    let list = (typeof STARTER !== "undefined") ? STARTER.slice() : [];
    if (typeof AutoVocab !== "undefined") list = list.concat(AutoVocab.load());
    return list;
  }

  function unknownWords() {
    const known = getKnown();
    return allWords().filter(w => !known.has(w[0]));
  }

  function updateStats() {
    const total = allWords().length;
    const known = getKnown().size;
    elStats.textContent = "Gelernt: " + known + " von " + total + " Wörtern";
  }

  function showCard() {
    const open = unknownWords();
    flipped = false;
    elBack.classList.add("hidden");
    elHint.style.display = "";

    if (open.length === 0) {
      current = null;
      elEn.textContent = "Alles gelernt! 🎉";
      elHint.style.display = "none";
      updateStats();
      loadMore();
      return;
    }

    let pool = open;
    if (current && open.length > 1) {
      pool = open.filter(w => w[0] !== current[0]);
    }
    current = pool[Math.floor(Math.random() * pool.length)];

    elEn.textContent = current[0];
    elDe.textContent = current[1];
    elEx.textContent = current[2] || "";
    updateStats();

    if (open.length < 5) loadMore();
  }

  function flip() {
    if (!current) return;
    flipped = !flipped;
    elBack.classList.toggle("hidden", !flipped);
    elHint.style.display = flipped ? "none" : "";
  }

  function markKnown() {
    if (!current) return;
    const known = getKnown();
    known.add(current[0]);
    saveKnown(known);
    showCard();
  }

  function again() {
    if (!current) return;
    showCard();
  }

  function speak() {
    if (!current || !("speechSynthesis" in window)) return;
    const u = new SpeechSynthesisUtterance(current[0]);
    u.lang = "en-US";
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  }

  async function loadMore() {
    if (loading || typeof AutoVocab === "undefined") return;
    loading = true;
    elStatus.textContent = "Suche neue Wörter…";
    try {
      const found = await AutoVocab.fetchNew(5, msg => { elStatus.textContent = msg; });
      elStatus.textContent = found.length
        ? found.length + " neue Wörter hinzugefügt."
        : "Keine neuen Wörter gefunden. Bitte später erneut versuchen.";
    } catch (e) {
      elStatus.textContent = "Neue Wörter konnten nicht geladen werden (keine Verbindung?).";
    }
    loading = false;
    updateStats();
    if (!current) showCard();
  }

  $("card").addEventListener("click", flip);
  $("btnKnown").addEventListener("click", markKnown);
  $("btnAgain").addEventListener("click", again);
  $("btnSpeak").addEventListener("click", speak);
  $("btnMore").addEventListener("click", loadMore);

  showCard();
})();
