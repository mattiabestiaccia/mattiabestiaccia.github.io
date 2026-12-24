import { Fish } from './fish';
import { Gaze } from './gaze';
import { Glitch } from './glitch';
import { keys } from './keys';
import './controls';
import { Portrait } from './portrait';
import { type as write } from './typing';

const menu = document.querySelector<HTMLElement>('.menu')!;
const index = [...menu.querySelectorAll<HTMLAnchorElement>('li a')];
const links = index.filter((link) => link.dataset.section); // le sezioni di questa pagina
const sections = links.map((link) => document.getElementById(link.dataset.section!)!);
const pane = document.querySelector<HTMLElement>('.det')!;
const flow = document.querySelector<HTMLElement>('.flow');
const wide = matchMedia('(min-width: 1101px)');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let chosen = false; // dopo un clic o una freccia il menu resta sulla voce scelta

function reveal(link: HTMLAnchorElement) {
  const { top, bottom } = link.getBoundingClientRect();
  const start = menu.getBoundingClientRect().top + menu.clientTop;
  const end = start + menu.clientHeight;
  if (top < start) menu.scrollTop += Math.floor(top - start);
  else if (bottom > end) menu.scrollTop += Math.ceil(bottom - end);
}

function show(link: HTMLAnchorElement) {
  const strip = link.closest<HTMLElement>('.area > ul')!;
  if (wide.matches) reveal(link);
  else strip.scrollTo({ left: link.offsetLeft - strip.offsetLeft - 60 });
}

function mark(now: number) {
  const link = links[now];
  if (!link) return;
  if (!flow?.contains(sections[now]) && !link.hasAttribute('aria-current')) glitch.on(sections[now].querySelector<HTMLElement>('.t')!);
  links.forEach((link, i) => {
    if (i === now) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  });
  show(link);
}

const diver = document.querySelector<HTMLElement>('.diver');
const swimmer = diver && new Fish(diver.querySelector<SVGGElement>('.fish')!, calm);
const stage = document.querySelector<HTMLElement>('.stage');
const words: string[] = JSON.parse(document.querySelector<HTMLElement>('.app')!.dataset.shouts!);
swimmer?.speak(words, diver!);
swimmer?.breathe();
if (stage) {
  const scene = new Fish(stage.querySelector<SVGGElement>('.scena .fish')!, calm);
  scene.speak(words, stage);
  scene.perform();
}
const self = new Portrait(document.querySelector<SVGElement>('.io')!, calm);
const gaze = new Gaze(document.querySelector<SVGElement>('.io')!, calm);
const glitch = new Glitch(calm);
new Glitch(calm).always(document.querySelector<HTMLElement>('.id .ink')!);
write([...document.querySelectorAll<HTMLElement>('.typed')], calm);

// Le fermate: ogni voce con un nodo, i titoli e gli elementi che riempiono i tratti lunghi.
interface Stop { y: number; lane: string; title?: HTMLElement }
let stops: Stop[] = [];
let at = -1;

function measure() {
  if (!flow) return;
  const rect = flow.getBoundingClientRect();
  const box = wide.matches ? pane : document.documentElement;
  const half = box.clientHeight / 2;
  const middle = (el: Element) => { const r = el.getBoundingClientRect(); return r.top + r.height / 2 - rect.top; };
  const nodes = [...flow.querySelectorAll('.row:not([hidden]) .n:not(details:not([open]) *)')].map((el) => ({
    y: middle(el), lane: ['w', 'r', 'p'].find((lane) => el.classList.contains(lane))!,
  }));
  const list: Stop[] = [...nodes];
  for (const el of flow.querySelectorAll<HTMLElement>('.t')) {
    const y = middle(el.querySelector('.ink')!);
    if (y > nodes[0].y + 60) list.push({ y, lane: 'w', title: el });
    else list[0] = { ...list[0], title: el };
  }
  for (const el of flow.querySelectorAll('.scena, .steps li, dl div')) {
    const y = middle(el);
    if (y > nodes[0].y && list.every((stop) => Math.abs(stop.y - y) > 110)) list.push({ y, lane: 'w' });
  }
  list.sort((a, b) => a.y - b.y);
  // Chi all'apertura è già sopra il centro non può arrivarci: il pesce parte dal primo nodo, se resta in vista.
  const offset = rect.top - (wide.matches ? pane.getBoundingClientRect().top : 0) + box.scrollTop;
  const next = list.findIndex((stop, i) => i > 0 && stop.y + offset > half);
  if (next > 1) list.splice(list[next].y + offset - half < list[0].y + offset ? 1 : 0, next - 1);
  // Nessun salto più lungo di quanto il pesce resti visibile.
  stops = list.flatMap((stop, i) => {
    const gap = i ? stop.y - list[i - 1].y : 0;
    const parts = Math.max(1, Math.ceil(gap / (half * 0.75)));
    return [...Array(parts)].map((_, k) => (k === parts - 1 ? stop : { y: stop.y - (gap * (parts - 1 - k)) / parts, lane: 'w' }));
  }).filter((stop, i) => !i || stop.y + offset > half);
  at = -1;
  advance();
  if (wide.matches && chosen) reveal(links.find((link) => link.hasAttribute('aria-current'))!);
}

// La riga di lettura è il centro dello schermo; nell'ultimo mezzo schermo scende fino all'ultimo nodo.
function advance() {
  if (!flow || !stops.length) return;
  const box = wide.matches ? pane : document.documentElement;
  const top = wide.matches ? pane.getBoundingClientRect().top : 0;
  const half = box.clientHeight / 2;
  const max = Math.max(1, box.scrollHeight - box.clientHeight);
  const flowTop = flow.getBoundingClientRect().top;
  const centre = top + half - flowTop;
  const missing = Math.max(0, stops[stops.length - 1].y - (centre + max - box.scrollTop) + 1);
  const line = centre + missing * Math.max(0, Math.min(1, 1 - (max - box.scrollTop) / Math.min(half, max)));

  const before = at;
  if (at < 0) at = Math.max(0, stops.findLastIndex((stop) => stop.y <= line));
  while (at < stops.length - 1 && line >= stops[at + 1].y) at++;
  while (at > 0 && line <= stops[at - 1].y) at--;
  if (box.scrollTop <= 2) at = 0; // in cima si torna ad «adesso»
  // Il pesce non esce mai di vista: se sta per farlo, scatta prima.
  const seen = (stop: Stop) => stop.y + flowTop - top;
  while (at < stops.length - 1 && line > stops[at].y && seen(stops[at]) < 24) at++;
  while (at > 0 && line < stops[at].y && seen(stops[at]) > half * 2 - 24) at--;
  const here = stops[at];
  const goal = stops[line >= here.y ? at + 1 : at - 1];
  if (at !== before) {
    flow.style.setProperty('--head', `${Math.round(here.y)}px`);
    diver!.className = `diver ${here.lane}`;
    if (before >= 0) swimmer!.leap();
    glitch.on(here.title);
  }
  // All'apertura il centro è già oltre il primo nodo: l'attesa si conta da lì.
  const from = at === 0 ? Math.max(here.y, centre - box.scrollTop) : here.y;
  swimmer!.excite(goal ? Math.max(0, (line - from) / (goal.y - from)) : 0);

  if (chosen) return;
  let now = 0;
  if (box.scrollTop > 2) sections.forEach((section, i) => { if (section.getBoundingClientRect().top - flowTop <= line) now = i; });
  mark(now);
}

function go(now: number, focus = false) {
  chosen = true;
  mark(now);
  sections[now].scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'start' });
  history.replaceState(null, '', links[now].hash);
  if (focus) links[now].focus({ preventScroll: true });
}

function adjacentLink(step: number) {
  // L'indice è uno solo: dopo l'ultima sezione della pagina viene la pagina seguente.
  return index[index.findIndex((link) => link.hasAttribute('aria-current')) + step];
}

function move(step: number) {
  const now = index.findIndex((link) => link.hasAttribute('aria-current'));
  const link = index[Math.max(0, Math.min(index.length - 1, now + step))];
  if (!link || link === index[now]) return;
  if (link.dataset.section) go(links.indexOf(link));
  else location.assign(link.href);
}

/** Completa subito un salto ancora in corso, e da lì l'indice torna a seguire la pagina. */
function settle() {
  const section = chosen ? sections[links.findIndex((link) => link.hasAttribute('aria-current'))] : undefined;
  section?.scrollIntoView({ behavior: 'instant', block: 'start' });
  chosen = false;
  return section;
}

function scrollPage(by: number, box: Element = pane) {
  const section = settle();
  const top = box.scrollTop + by;
  const land = () => box.scrollTo({ top, behavior: 'instant' });
  // Il browser può ancora applicare uno spostamento dell'animazione appena interrotta.
  if (section) requestAnimationFrame(() => { if (!chosen) land(); });
  else land();
}

let waiting = false;
function refresh() {
  if (waiting) return;
  waiting = true;
  requestAnimationFrame(() => {
    waiting = false;
    advance();
    if (self.watch()) gaze.wake();
    gaze.follow();
  });
}
pane.addEventListener('scroll', refresh, { passive: true });
addEventListener('scroll', refresh, { passive: true });
if (flow) new ResizeObserver(measure).observe(flow);
flow?.addEventListener('toggle', measure, true);
addEventListener('resize', measure);
for (const type of ['wheel', 'touchmove', 'pointerdown']) {
  pane.addEventListener(type, () => { chosen = false; }, { passive: true });
}

pane.addEventListener('focusin', () => { chosen = false; });

document.querySelector('.write')!.addEventListener('click', (event) => {
  if (!document.querySelector('.note')) return; // il modulo sta nella pagina principale
  event.preventDefault();
  chosen = false;
  document.querySelector('.note')!.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'center' });
  document.querySelector<HTMLInputElement>('.note input')!.focus({ preventScroll: true });
});

links.forEach((link, now) => link.addEventListener('click', (event) => {
  if (event.ctrlKey || event.metaKey || event.shiftKey) return;
  event.preventDefault();
  go(now);
}));

document.addEventListener('keydown', (event) => {
  const { key } = event;
  const target = event.target as Element;
  const space = key === ' ';
  // Se la pagina scorre da sola, il menu torna a seguirla.
  if (['PageDown', 'PageUp', 'Home', 'End'].includes(key) || (!wide.matches && ['ArrowUp', 'ArrowDown'].includes(key))) chosen = false;
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || (event.shiftKey && !space)) return;
  if (target.closest('input, textarea, dialog') || (space && target.closest('button'))) return;
  if (space || ['PageDown', 'PageUp', 'Home', 'End'].includes(key)) {
    chosen = false;
    if (!wide.matches || pane.contains(target)) return;
    event.preventDefault();
    if (key === 'Home') pane.scrollTop = 0;
    else if (key === 'End') pane.scrollTop = pane.scrollHeight;
    else {
      const direction = key === 'PageUp' || event.shiftKey ? -1 : 1;
      pane.scrollTop += direction * pane.clientHeight * 0.9;
    }
    return;
  }
  // Le frecce seguono l'orientamento dell'indice e saltano solo a sezioni della pagina aperta.
  const steps: Partial<Record<string, number>> = wide.matches ? { ArrowDown: 1, ArrowUp: -1 } : { ArrowRight: 1, ArrowLeft: -1 };
  const step = steps[key];
  if (!step) return;
  const link = adjacentLink(step);
  if (link?.dataset.section) {
    event.preventDefault();
    go(links.indexOf(link), true);
    return;
  }
  if (!wide.matches) return;
  if (pane.contains(target)) {
    settle(); // da qui scorre il browser
    return;
  }
  event.preventDefault();
  scrollPage(step * 40);
});

document.querySelectorAll<HTMLButtonElement>('.kb button').forEach((button) => {
  button.addEventListener('click', () => move(Number(button.dataset.step)));
});

const start = links.findIndex((link) => link.hash === location.hash);
if (start > 0) { chosen = true; mark(start); }
else if (!links.length) show(menu.querySelector<HTMLAnchorElement>('[aria-current]')!);
measure();
const scroller = () => (wide.matches ? pane : document.documentElement);
keys({ box: scroller, scroll: (by) => scrollPage(by, scroller()), step: move });
