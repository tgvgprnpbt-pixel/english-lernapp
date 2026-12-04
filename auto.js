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
          outer:
          for (const entry of dict) {
            for (const m of (entry.meanings || [])) {
              for (const d of (m.definitions || [])) {
                if (d.example) { example = d.example; break outer; }
              }
            }
          }
          if (!example) continue;

          // 2) Deutsche Übersetzung holen
          const tr = await this.getJson(
            "https://api.mymemory.translated.net/get?q=" +
            encodeURIComponent(word) + "&langpair=en|de"
          );
          const de = tr && tr.responseData && tr.responseData.translatedText;
          if (!de || /MYMEMORY/i.test(de)) continue;
          if (de.toLowerCase() === word.toLowerCase()) continue;

          const en = word.charAt(0).toUpperCase() + word.slice(1);
          found.push([en, de, example]);
          known.add(word.toLowerCase());
          onStatus("Neues Wort gefunden: " + en + " (" + found.length + "/" + count + ")");
        } catch (e) {
          continue;
        }
      }
    }

    if (found.length) this.save(this.load().concat(found));
    return found;
  }
};
