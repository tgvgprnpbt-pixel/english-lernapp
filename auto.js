const AutoVocab = {
  KEY: "vocab_auto",

  load() {
    try {
      const raw = JSON.parse(localStorage.getItem(this.KEY));
      return Array.isArray(raw) ? raw : [];
    } catch (e) {
      return [];
    }
  },

  save(list) {
    try {
      localStorage.setItem(this.KEY, JSON.stringify(list));
    } catch (e) {
      // Speicherlimit oder Blockierung ignorieren, damit die App nicht abstürzt
    }
  },

  decodeHtml(str) {
    if (typeof str !== "string") return "";
    return str
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .trim();
  },

  hasTargetInExample(word, example) {
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const exact = new RegExp("\\b" + escaped + "\\b", "i");
    if (exact.test(example)) return true;

    if (word.length >= 4) {
      const stem = word.replace(/(s|es|ed|ing)$/i, "");
      if (stem.length >= 3) {
        return new RegExp("\\b" + stem.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "[a-z]*\\b", "i").test(example);
      }
    }
    return false;
  },

  async getJson(url, timeoutMs = 6000) {
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const response = await fetch(url, controller ? { signal: controller.signal } : undefined);
      if (!response.ok) throw new Error("HTTP " + response.status);
      return await response.json();
    } finally {
      if (timer) clearTimeout(timer);
    }
  },

  async fetchNew(count = 5, onStatus = () => {}, grade = 5) {
    const existing = this.load();
    const known = new Set(
      (typeof STARTER !== "undefined" ? STARTER : [])
        .concat(existing)
        .map(word => String(word[0] || "").toLowerCase())
    );
    const found = [];

    let minLength = 4;
    let maxLength = 8;
    if (grade <= 6) { minLength = 4; maxLength = 6; }
    else if (grade <= 8) { minLength = 5; maxLength = 7; }
    else if (grade <= 10) { minLength = 6; maxLength = 8; }
    else { minLength = 7; maxLength = 10; }

    let rounds = 0;
    while (found.length < count && rounds < 3) {
      rounds++;
      let words = [];
      try {
        const length = minLength + Math.floor(Math.random() * (maxLength - minLength + 1));
        words = await this.getJson(
          "https://random-word-api.herokuapp.com/word?number=12&length=" + length
        );
      } catch (e) {
        break;
      }

      if (!Array.isArray(words)) break;

      for (const rawWord of words) {
        if (found.length >= count) break;
        const word = String(rawWord || "").trim().toLowerCase();
        if (!/^[a-z]+$/.test(word) || known.has(word)) continue;

        try {
          const dictionary = await this.getJson(
            "https://api.dictionaryapi.dev/api/v2/entries/en/" + encodeURIComponent(word)
          );
          let example = "";
          if (Array.isArray(dictionary)) {
            exampleLoop:
            for (const entry of dictionary) {
              for (const meaning of entry.meanings || []) {
                for (const definition of meaning.definitions || []) {
                  const candidateEx = this.decodeHtml(definition.example || "");
                  if (candidateEx && this.hasTargetInExample(word, candidateEx)) {
                    example = candidateEx;
                    break exampleLoop;
                  }
                }
              }
            }
          }
          if (!example) continue;

          const translation = await this.getJson(
            "https://api.mymemory.translated.net/get?q=" + encodeURIComponent(word) + "&langpair=en|de"
          );
          const german = this.decodeHtml(
            translation && translation.responseData && translation.responseData.translatedText
          );
          if (
            !german ||
            /MYMEMORY|QUERY LENGTH LIMIT|INVALID LANGUAGE PAIR/i.test(german) ||
            german.toLowerCase() === word
          ) {
            continue;
          }

          const english = word.charAt(0).toUpperCase() + word.slice(1);
          found.push([english, german, example, grade]);
          known.add(word);
          onStatus("Neues Wort gefunden: " + english + " (" + found.length + "/" + count + ")");
        } catch (e) {
          continue;
        }
      }
    }

    if (found.length) {
      this.save(existing.concat(found));
    }
    return found;
  }
};