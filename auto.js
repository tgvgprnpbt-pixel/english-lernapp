const AutoVocab = {
  KEY: "vocab_auto",

  load() {
    try { return JSON.parse(localStorage.getItem(this.KEY)) || []; }
    catch (e) { return []; }
  },

  save(list) {
    localStorage.setItem(this.KEY, JSON.stringify(list));
  },

  async getJson(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error("HTTP " + r.status);
    return r.json();
  },

  async fetchNew(count = 5, onStatus = () => {}) {
    const known = new Set(
      STARTER.concat(this.load()).map(w => w[0].toLowerCase())
    );
    const found = [];
    let rounds = 0;

    while (found.length < count && rounds < 4) {
      rounds++;
      let words = [];
      try {
        const len = 4 + Math.floor(Math.random() * 5);
        words = await this.getJson(
          "https://random-word-api.herokuapp.com/word?number=15&length=" + len
        );
      } catch (e) { break; }

      for (const word of words) {
        if (found.length >= count) break;
        if (known.has(word.toLowerCase())) continue;
        try {
          // 1) Beispielsatz suchen (Wörter ohne Eintrag werden übersprungen)
          const dict = await this.getJson(
            "https://api.dictionaryapi.dev/api/v2/entries/en/" + encodeURIComponent(word)
          );
          let example = "";
          for (const entry of dict)
            for (const m of entry.mean
