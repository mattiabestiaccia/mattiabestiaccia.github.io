// Ricerca tollerante: accenti, maiuscole e trattini non contano, e qualche lettera sbagliata nemmeno.
const plain = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const words = (text) => plain(text).match(/[\p{L}\p{N}]+/gu) ?? [];

/** Gli errori ammessi: nessuno nelle parole corte e nei numeri, uno da quattro lettere, due da otto. */
const allowed = (term) => (/\d/.test(term) || term.length < 4 ? 0 : term.length < 8 ? 1 : 2);

/** Quante lettere cambiano fra il termine e l'inizio della parola; due lettere scambiate contano uno. */
function errors(term, word, max) {
  let older = [];
  let last = Array.from({ length: Math.min(word.length, term.length + max) + 1 }, (_, i) => i);
  for (let i = 1; i <= term.length; i++) {
    const row = [i];
    for (let j = 1; j < last.length; j++) {
      const same = term[i - 1] === word[j - 1];
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (same ? 0 : 1));
      if (i > 1 && j > 1 && term[i - 1] === word[j - 2] && term[i - 2] === word[j - 1]) row[j] = Math.min(row[j], older[j - 2] + 1);
    }
    if (Math.min(...row) > max) return Infinity;
    older = last;
    last = row;
  }
  return Math.min(...last);
}

/** Punteggio per parola intera, prefisso o sottostringa. Gli errori valgono al massimo 0,25 prima del peso del campo. */
function closeness(term, list, joined) {
  let best = 0;
  const max = allowed(term);
  const typoScore = 0.25;
  for (const word of list) {
    if (word === term) return 4;
    if (word.startsWith(term)) best = Math.max(best, 3);
    else if (best < 2 && term.length > 2 && word.includes(term)) best = 2;
    else if (best < typoScore && max) {
      const found = errors(term, word, max);
      if (found <= max) best = Math.max(best, typoScore / found);
    }
  }
  // «postquantum» trova anche «post-quantum».
  return best < 2 && term.length > 5 && joined.includes(term) ? 2 : best;
}

/** Prepara le voci `{ title, summary, text }` una volta sola. */
export const prepare = (entries) => entries.map((entry) => ({
  entry,
  fields: [[entry.title, 4], [entry.summary, 2], [entry.text, 1], [entry.provider?.name, 4]].map(([text, weight]) => {
    const list = [...new Set(words(text ?? ''))];
    return { list, joined: words(text ?? '').join(''), weight };
  }),
}));

/** Le voci che contengono tutte le parole cercate, dalla più vicina; a pari merito resta l'ordine dato. */
export function search(prepared, query) {
  const terms = words(query);
  if (!terms.length) return [];
  return prepared.map(({ entry, fields }) => {
    let score = 0;
    for (const term of terms) {
      const best = Math.max(...fields.map(({ list, joined, weight }) => closeness(term, list, joined) * weight));
      if (!best) return null;
      score += best;
    }
    return { entry, score };
  }).filter(Boolean).sort((a, b) => b.score - a.score).map(({ entry }) => entry);
}
