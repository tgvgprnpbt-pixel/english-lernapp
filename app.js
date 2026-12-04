(function () {
  const $ = id => document.getElementById(id);
  const KN = "vocab_known", ST = "vocab_state";
  let state = null;
  try { state = JSON.parse(localStorage.getItem(ST)); } catch (e) {}
  state = state || { points: 0, streak: 0 };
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
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  function toast(t) {
    const e = $("toast");
    e.textContent = t;
    e.classList.remove("hidden");
    setTimeout(() => e.classList.add("hidden"), 2500);
  }
  function save() { localStorage.setItem(ST, JSON.stringify(state)); }
  function hud() {
    $("points").textContent = state.points;
    $("level").textContent = level();
    $("streak").textContent = state.streak;
    $("barFill").style.width = ((state.points % 50) / 50 * 100) + "%";
    $("stats").textContent = "Gelernt: " + getKnown().size + " von " + all().length + " Wörtern";
  }
  function addPoints(n) {
    const old = level();
    state.points += n;
    save(); hud();
    if (level() > old) toast("🎉 Level " + level() + " erreicht!");
  }
  function good(base) {
    state.streak++;
    let p = base;
    if (state.streak % 3 === 0) { p += 5; toast("🔥 Serie von " + state.streak + "! +5 Bonus"); }
    addPoints(p);
  }
  function bad() { state.streak = 0; save(); hud(); }

  /* ---------- Karteikarten ---------- */
  function showCard() {
    const open = unknown();
    flipped = false;
    $("back").classList.add("hidden");
    $("hint").style.display = "";
    if (!open.length) {
      current = null;
      $("en").textContent = "Alles gelernt! 🎉";
      $("hint").style.display = "none";
      hud();
      loadMore();
      return;
    }
    let pool = open;
    if (current && open.length > 1) pool = open.filter(w => w[0] !== current[0]);
    current = rnd(pool);
    $("en").textContent = current[0];
    $("de").textContent = current[1];
    $("ex").textContent = current[2] || "";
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
    const k = getKnown();
    if (!k.has(current[0])) { k.add(current[0]); saveKnown(k); good(5); }
    showCard();
  }
  function speak() {
    if (!current || !("speechSynthesis" in window)) return;
    const u = new SpeechSynthesisUtterance(current[0]);
    u.lang = "en-US";
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  }

  /* ---------- Quiz ---------- */
  function fillOptions(box, options, correct, fb, next, points) {
    box.innerHTML = "";
    options.forEach(o => {
      const b = document.createElement("button");
      b.className = "opt";
      b.textContent = o;
      b.onclick = () => {
        if (locked) return;
        locked = true;
        if (o === correct) {
          b.classList.add("ok");
          fb.textContent = "Richtig! 🎉";
          good(points);
        } else {
          b.classList.add("bad");
          fb.textContent = "Leider falsch. Richtig: " + correct;
          [...box.children].forEach(c => { if (c.textContent === correct) c.classList.add("ok"); });
          bad();
        }
        next.classList.remove("hidden");
      };
      box.appendChild(b);
    });
  }
  function quiz() {
    locked = false;
    $("qFb").textContent = "";
    $("qNext").classList.add("hidden");
    const list = all();
    if (list.length < 2) { $("qWord").textContent = "Noch zu wenige Wörter."; $("qOpts").innerHTML = ""; return; }
    const w = rnd(list);
    $("qWord").textContent = w[0];
    const wrong = shuffle(list.filter(x => x[1] !== w[1])).slice(0, 3).map(x => x[1]);
    fillOptions($("qOpts"), shuffle([w[1]].concat(wrong)), w[1], $("qFb"), $("qNext"), 10);
  }

  /* ---------
