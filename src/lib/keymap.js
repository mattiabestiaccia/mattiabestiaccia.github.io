// I tasti in stile Neovim: quali sequenze esistono e che cosa vogliono dire. Le azioni le esegue keys.ts.
const MAP = {
  j: 'down', k: 'up', d: 'halfDown', u: 'halfUp', gg: 'top', G: 'bottom',
  J: 'nextSection', K: 'previousSection', ']]': 'nextSection', '[[': 'previousSection',
  H: 'previousBranch', L: 'nextBranch', gT: 'previousBranch', gt: 'nextBranch',
  '/': 'search', n: 'nextResult', N: 'previousResult', ':': 'command', '?': 'help',
};
const starts = (keys) => Object.keys(MAP).some((name) => name !== keys && name.startsWith(keys));

/** Aggiunge un tasto a ciò che è già stato premuto. Torna l'azione con il numero davanti, oppure ciò che resta in attesa. */
export function press(pending, key) {
  const [, count, keys] = /^(\d{0,3})(.*)$/.exec(pending);
  if (!keys && (/^[1-9]$/.test(key) || (key === '0' && count))) return { pending: `${count}${key}`.slice(0, 3) };
  const now = keys + key;
  if (MAP[now]) return { pending: '', action: MAP[now], count: Number(count) || 1 };
  if (starts(now)) return { pending: count + now };
  // Una sequenza che non esiste si scarta; il tasto che l'ha rotta può cominciarne un'altra.
  return keys ? press('', key) : { pending: '' };
}

/** Il segno del tasto anche con una tastiera araba, hindi o cirillica, dove le lettere latine mancano. */
export function letter({ key, code, shiftKey }) {
  if (key.length !== 1 || key.charCodeAt(0) < 128) return key;
  const name = /^Key([A-Z])$/.exec(code)?.[1];
  return name ? (shiftKey ? name : name.toLowerCase()) : key;
}
