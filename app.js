(function () {
  const $ = id => document.getElementById(id);
  const KN = "vocab_known", ST = "vocab_state";
  let state = JSON.parse(localStorage.getItem(ST) || "null") || { points: 0, streak: 0 };
  let mode = "cards", current = null, flipped = false, loading = false, locked = false;

  const getKnown = () => { try { return new Set(JSON.parse(localStorage.getItem(KN)) || []); } catch (e) { return new Set(); } };
  const saveKnown = s => localStorage.setItem(KN, JSON.stringify([...s]));
  const all = () => {
    let l = typeof STARTER !== "undefined" ? STARTER.slice() : [];
    if (typeof AutoVocab !== "undefined") l = l.concat(AutoVocab.load());
    return l;
  };
  const unknown = () => { const k = getKnown(); return all().filter(w => !k.has(w[0])); };
  const rnd = a => a[Math.floor(Math.random() * a.length)];
  const shuffle = a => a.slice().sort(() => Math.random() - 0.5);
  const level = () => Math.floor(state.points / 50) + 1;

  function toast(t) {
    const e = $("toast"); e.textContent = t; e.classList.remove("hidden");
    setTimeout(() => e.classList.add("hidden"), 2500);
  }
  function hud() {
    $("points").textContent = state.points;
    $("level").textContent = level();
    $("streak").textContent = state.stre
