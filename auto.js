const AutoVocab = {
  KEY: "vocab_auto",

  load() {
    try { return JSON.parse(localStorage.getItem(this.KEY)) || []; }
    catch (e) { return []; }
  },

  save(list) { localStorage.setItem(this.KEY, JSON.stringify(list)); },

  async getJson(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error("HTTP " + response.status);
    return response.json();
  },

  async fetchNew(count = 5, onStatus = () => {}, grade = 5) {
    const known = new Set((typeof STARTER !== "undefined" ? STARTER : []).concat(this.load()).map(word => word[0].toLowerCase()));
    const found = [];

    let minLength = 4;
    let maxLength = 8;
    if (grade <= 6) { minLength = 4; maxLength = 6; }
    else if (grade <= 8) { minLength = 5; maxLength = 7; }
    else if (grade <= 10) { minLength = 6; maxLength = 8; }
    else { minLength = 7; maxLength = 10; }

    let rounds = 0;
    while (found.length < count && rounds < 4) {
      rounds++;
      let words = [];
      try {
        const length = minLength + Math.floor(Math.random() * (maxLength - minLength + 1));
        words = await this.getJson("https://random-word-api.herokuapp.com/word?number=15&length=" + length);
      } catch (e) { break; }

      for (const word of words) {
        if (found.length >= count) break;
        if (!/^[a-z]+$/i.test(word) || known.has(word.toLowerCase())) continue;

        try {
          const dictionary = await this.getJson("https://api.dictionaryapi.dev/api/v2/entries/en/" + encodeURIComponent(word));
          let example = "";
          exampleLoop:
          for (const entry of dictionary) {
            for (const meaning of entry.meanings || []) {
              for (const definition of meaning.definitions || []) {
                if (definition.example) { example = definition.example; break exampleLoop; }
              }
            }
          }
          if (!example) continue;

          const translation = await this.getJson("https://api.mymemory.translated.net/get?q=" + encodeURIComponent(word) + "&langpair=en|de");
          const german = translation && translation.responseData && translation.responseData.translatedText;
          if (!german || /MYMEMORY/i.test(german) || german.toLowerCase() === word.toLowerCase()) continue;

          const english = word.charAt(0).toUpperCase() + word.slice(1);
          found.push([english, german, example, grade]);
          known.add(word.toLowerCase());
          onStatus("Neues Wort gefunden: " + english + " (" + found.length + "/" + count + ")");
        } catch (e) { continue; }
      }
    }

    if (found.length) this.save(this.load().concat(found));
    return found;
  }
};
