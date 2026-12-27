import { freshState, restore, begin, pause, resume, end, finish, advance, elapsed, remaining, deadline, settled, lineOf, spentText } from '../timer.mjs';
import { readLines, othersIn } from '../sea/lines.mjs';
import { savePicture } from '../sit/page.mjs';
import { coloursAt, css, skyHour, ownPlace, moonAge } from './hours.mjs';
import { OPEN, STEPS, stepOf, share, drawnLength, drawnFelt, lengthText, minutesOf, spanOf, reach, feltText, memoryOf } from './measure.mjs';
import { drawSky, drawSea, drawLine, drawNote, lightPlace, lineAt } from './scene.mjs';
import { carried, drawBank, drawCurrent } from './river.mjs';
import { leaveLight, takeLight, wayTo, dawnIsNear } from './light.mjs';
import * as sound from './sound.mjs';

const $ = id => document.getElementById(id);
const stage = $('water');
const canvas = $('scene');
const paint = canvas.getContext('2d');
const stillness = matchMedia('(prefers-reduced-motion: reduce)');

// What this browser remembers

const KEY = 'in-flow-water';
const SEA = 'in-flow-sea';
const read = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
const saved = read(KEY);
const due = saved?.session?.phase === 'running' && saved.session.mode === 'timed' ? saved.session.startedAt + saved.session.minutes * 60000 - saved.session.elapsedMs : null;
let session = { ...(saved?.session?.version === 3 ? restore(saved.session, null) : { ...freshState(), minutes: 20, chime: true }), softEnd: false, hideTime: true };
let known = saved?.known === true;
let withSea = saved?.withSea === true;
// The light follows the sky outside until somebody asks for the day or the night.
let light = ['day', 'night'].includes(saved?.light) ? saved.light : null;
let keeps = true;
function save() {
  try { localStorage.setItem(KEY, JSON.stringify({ session, known, withSea, light })); } catch { keeps = false; }
}

let lines = [];
function readSea() { try { lines = readLines(localStorage.getItem(SEA)); } catch { lines = []; } }
readSea();

const shared = () => lines.filter(line => othersIn(line) > 0);
function writeSea(change) {
  const all = read(SEA);
  const next = change(Array.isArray(all) ? all : []);
  try { if (next.length) localStorage.setItem(SEA, JSON.stringify(next.slice(-1000))); else localStorage.removeItem(SEA); } catch { keeps = false; }
  readSea();
}
// Every stay leaves a line at once. An answer that comes afterwards joins the line it belongs to.
function keepLine(line) {
  if (line) writeSea(all => [...all.filter(one => one.id || one.startsAt !== line.startsAt), line]);
}

// Where you are

let place = 'here'; // or 'together', or 'lines' for your sea
let told = null; // how long it was and how long it felt, once both are known
let felt = null; // what has been drawn so far as an answer, in minutes
let chosen = null; // the line being remembered
let releasing = false;
let peek = false;
let looked = false;
let brief = false;
let landed = false; // the river has just brought a line into the sea
let lit = 0; // until when to say what the light has done
let lent = null; // the day or the night somebody asked for while they stay
let touchedAt = -Infinity;
const view = () => told ? 'told' : { setup: place, running: 'staying', paused: 'paused', complete: 'felt', felt: 'felt' }[session.phase];

const minutes = () => session.mode === 'open' ? OPEN : session.minutes;
function setMinutes(length) {
  session = { ...session, mode: length === OPEN ? 'open' : 'timed', minutes: length === OPEN ? session.minutes : length };
  known = true;
  brief = false;
  save();
  tell();
}
const real = () => minutesOf(session.elapsedMs / 1000);
const resting = () => ['running', 'paused'].includes(session.phase);
function leftText() {
  if (session.mode === 'open') return `${spentText(elapsed(session))} so far`;
  const left = remaining(session);
  return left < 60 ? 'Less than a minute left' : `${lengthText(Math.round(left / 60))} left`;
}
const sounds = () => withSea || (session.chime && session.mode === 'timed');
const needsSound = () => session.phase === 'running' && sounds() && !sound.ready();

function planSound() {
  const at = deadline(session);
  sound.plan(at === null ? Infinity : (at - Date.now()) / 1000, { withSea, withBell: session.chime });
}
async function wakeSound() {
  if (!sounds()) return;
  if (await sound.open() && session.phase === 'running') planSound();
  tell();
}

// Each moment has its words, and at most two things to do.
function moment() {
  switch (view()) {
    case 'here': return !known
      ? { words: 'Draw a line on the water', hint: 'The longer the line, the longer it takes to go by.', other: ['Or choose a time', () => { setMinutes(20); $('go').focus(); }] }
      : { words: lengthText(minutes()), hint: brief ? 'That was only a moment, so it leaves no line.' : 'To sit, to read, to work.', choices: true, go: ['Begin', start] };
    case 'staying': return !peek
      ? { words: '', hint: needsSound() ? 'Touch the water once, so that its sound can come back.' : looked ? '' : session.mode === 'open' ? 'Touch the water when you want to stop.' : 'What you still see is what is left. Touch the water to pause.', mute: needsSound() }
      : { words: leftText(), hint: '', go: ['Pause', rest], other: ['Stop here', stop] };
    case 'paused': return { words: 'Paused', hint: `${leftText()}.`, go: ['Go on', goOn], other: ['Stop here', stop] };
    case 'felt': return felt === null
      ? { words: 'How long did that feel?', hint: 'Draw a line as long as it felt.', other: ['Skip', () => leave()] }
      : { words: lengthText(felt), hint: 'Draw it again if you like.', go: ['That’s how it felt', answer] };
    case 'told': return { words: `It was ${lengthText(told.real)}`, hint: feltText(told.felt, told.real), go: ['Leave it on the water', () => leave()] };
    case 'together': {
      const all = shared();
      const [words, hint] = chosen ? memoryOf(chosen, Date.now()) : ['Sit together', all.length ? 'These people sat with you. Touch a line to remember when.' : 'Everyone at home, on one river. One link is all it takes, even days apart.'];
      return { words, hint, equal: true, go: ['At the same time', () => visit('sit/')], other: ['Each at sunrise', () => visit('sit/#dawn')] };
    }
    default: {
      if (!lines.length) return { words: 'Your sea', hint: 'The river runs into it. Each time you stay, your line ends up here.' };
      if (!chosen) return { words: 'Your sea', hint: keeps && landed && lines.length > 1 ? 'All the rivers run into it, and it is never full.' : keeps ? 'Touch a line to remember it. They stay in this browser, just for you.' : 'This browser doesn’t let the page remember, so these lines go when you close it.', other: ['Keep a picture', keepPicture] };
      if (releasing) return { words: 'Let this line go?', hint: 'It can’t be brought back.', go: ['Keep it', () => { releasing = false; tell(); }], other: ['Let it go', letGo] };
      const [words, hint] = memoryOf(chosen, Date.now());
      return { words, hint, other: ['Let it go', () => { releasing = true; tell(); $('go').focus(); }] };
    }
  }
}

let shown = 1;
let dirty = true;
let now = {};
function put(element, text) { if (element.textContent !== text) element.textContent = text; }
function tell() {
  const here = view();
  now = moment();
  stage.className = ['ready', here, known && 'known', peek && 'peek', now.mute && 'mute', now.equal && 'equal'].filter(Boolean).join(' ');
  put($('words'), now.words);
  const saying = Date.now() < lit && !['staying', 'paused'].includes(here);
  put($('hint'), saying ? light === 'night' ? 'It stays night here. Touch the moon to follow the sky again.' : light === 'day' ? 'It stays day here. Touch the sun to follow the sky again.' : 'The light follows the sky outside again.' : now.hint);
  $('choices').hidden = !now.choices || saying;
  const open = session.mode === 'open';
  put($('under'), withSea ? 'The sea' : 'Silence');
  put($('then'), open ? ' until you say so' : session.chime ? ', then ' : ', and ');
  put($('ending'), session.chime ? 'a soft bell' : 'no bell');
  $('ending').hidden = open;
  $('under').setAttribute('aria-label', withSea ? 'The sea sounds while you stay. Change to silence' : 'Silence while you stay. Change to the sound of the sea');
  $('ending').setAttribute('aria-label', session.chime ? 'A soft bell at the end. Change to no bell' : 'No bell at the end. Change to a soft bell');
  for (const [id, act] of [['go', now.go], ['other', now.other]]) { $(id).hidden = !act; put($(id), act?.[0] ?? ''); }
  $('light').setAttribute('aria-pressed', String(Boolean(lent ?? light)));
  $('light').setAttribute('aria-label', lent ? 'Let the light come back' : light && !resting() ? 'Let the light follow the sky again' : hour >= 6 && hour < 18.6 ? 'Make it night here' : 'Make it day here');
  // Where you are needs no name, and the sea is there once something lies in it.
  for (const button of $('places').children) {
    const { to } = button.dataset;
    button.hidden = to === place || to === 'lines' && !lines.length;
    put(button, { here: 'Sit alone', together: atDawn ? 'Sit together at dawn' : 'Sit together', lines: 'Your sea' }[to]);
  }

  const range = $('length');
  const among = here === 'together' ? shared() : lines;
  const remembering = ['lines', 'together'].includes(here);
  range.disabled = !(remembering ? among.length : ['here', 'felt'].includes(here));
  range.min = here === 'felt' ? 1 : 0;
  range.max = here === 'felt' ? spanOf(real()) : remembering ? among.length : STEPS.length - 1;
  range.value = here === 'felt' ? felt ?? 1 : remembering ? among.indexOf(chosen) + 1 : stepOf(minutes());
  range.setAttribute('aria-label', here === 'felt' ? 'How long it felt' : remembering ? 'Lines, the latest first' : 'How long to stay');
  range.setAttribute('aria-valuetext', here === 'felt' ? felt === null ? 'Not drawn yet' : lengthText(felt) : remembering ? chosen ? `${now.words}. ${now.hint}` : 'No line touched' : known ? lengthText(minutes()) : 'Not drawn yet');
  dirty = true;
}
// Into another moment. Whoever moves by keyboard keeps their place.
function turn(focus = document.activeElement !== document.body) {
  shown = 0;
  peek = releasing = looked = landed = false;
  chosen = null;
  save();
  tell();
  if (!focus) return;
  if (view() === 'staying') $('look').focus({ preventScroll: true });
  else if (!$('go').hidden) $('go').focus({ preventScroll: true });
  else if (!$('length').disabled) $('length').focus({ preventScroll: true });
}

async function start() {
  known = true;
  brief = false;
  session = begin(session);
  letGoAt = performance.now();
  turn();
  sound.hushTastes();
  await wakeSound();
}
function rest() {
  session = pause(session);
  sound.stop();
  turn();
}
async function goOn() {
  session = resume(session);
  turn();
  await wakeSound();
}
function stop() {
  sound.stop();
  over();
}
// The line is safe on the water before anything is asked.
function over() {
  const line = lineOf(session);
  keepLine(line);
  felt = null;
  gone = session.mode === 'open' ? 0 : Math.min(1, elapsed(session) / session.total);
  session = end(session);
  brief = !line;
  place = 'here';
  if (lent) { lent = null; turnLight(9); }
  turn();
}
function answer() {
  session = { ...session, felt };
  keepLine(lineOf(session));
  told = { real: real(), felt };
  session = finish(session);
  turn();
}
function leave() {
  if (!told) session = finish(session);
  told = felt = null;
  place = 'lines';
  turn();
  landed = true;
  tell();
}
function letGo() {
  const gone = chosen;
  writeSea(all => all.filter(one => !(one?.startsAt === gone.startsAt && one.id === gone.id)));
  turn();
}
function visit(address) { location.href = address; }

$('go').addEventListener('click', () => now.go?.[1]());
$('other').addEventListener('click', () => now.other?.[1]());
const by = steps => setMinutes(STEPS[Math.min(STEPS.length - 1, Math.max(0, stepOf(minutes()) + steps))]);
$('less').addEventListener('click', () => by(-1));
$('more').addEventListener('click', () => by(1));
$('places').addEventListener('click', ({ target }) => {
  const { to } = target.dataset;
  if (!to) return;
  if (to === 'together' && atDawn) { visit('sit/#dawn'); return; }
  place = to;
  brief = false;
  turn();
});

// The sentence is its own settings: each of its two endings changes with a touch, and lets you hear it.
$('under').addEventListener('click', async () => {
  withSea = !withSea;
  save();
  tell();
  if (!withSea) sound.hushTastes(); else if (await sound.open()) sound.tasteSea();
});
$('ending').addEventListener('click', async () => {
  session = { ...session, chime: !session.chime };
  save();
  tell();
  if (!session.chime) sound.hushTastes(); else if (await sound.open()) sound.tasteBell();
});

// The light

const HOURS = { night: 22.6, day: 12.3 };
const skyNow = () => HOURS[lent ?? light] ?? skyHour(Date.now(), where);
const where = ownPlace(Date.now());
let atDawn = dawnIsNear(Date.now(), where);
let hour = takeLight() ?? skyNow();
let colours = coloursAt(hour);
let sweep = null;
function shine(at) {
  hour = (at + 24) % 24;
  colours = coloursAt(hour);
  for (const name of ['water', 'deep', 'light', 'over']) document.documentElement.style.setProperty(`--${name}`, css(colours[name]));
  document.querySelector('meta[name=theme-color]').content = css(colours.high);
  dirty = true;
}
// The sun goes down or comes up on its way there, whichever is nearer.
function turnLight(seconds) {
  sweep = { from: hour, way: wayTo(skyNow(), hour), since: performance.now(), seconds };
}
// Coming from a page with another light, the sky finds its way back to its own.
const settleLight = () => { if (Math.abs(wayTo(skyNow(), hour)) > .3) turnLight(4); };
// While you stay it does the same without a word, and only until the stay is over.
$('light').addEventListener('click', () => {
  const other = hour >= 6 && hour < 18.6 ? 'night' : 'day';
  if (resting()) lent = lent ? null : other;
  else {
    light = light ? null : other;
    lit = Date.now() + 5000;
    save();
  }
  touchedAt = performance.now();
  turnLight(4);
  if (needsSound()) wakeSound();
  tell();
});

// Touching the water

const edge = () => Math.max(24, (canvas.clientWidth - 720) / 2);
const across = ({ clientX }) => (clientX - canvas.getBoundingClientRect().left - edge()) / (canvas.clientWidth - 2 * edge());
function drawTo(event) {
  if (view() === 'felt') { felt = drawnFelt(across(event), real()); tell(); } else setMinutes(drawnLength(across(event)));
}
const drawable = () => ['here', 'felt'].includes(view());
let from = null;
const zone = $('draw');
zone.addEventListener('pointerdown', event => { from = [event.clientX, event.clientY]; });
zone.addEventListener('pointermove', event => {
  if (!from || !drawable()) return;
  if (from !== true && Math.abs(event.clientX - from[0]) > 6) { from = true; zone.setPointerCapture(event.pointerId); }
  if (from === true) drawTo(event);
});
zone.addEventListener('pointercancel', () => { from = null; });
stage.addEventListener('pointerup', event => {
  const button = event.target.closest('button');
  if (view() === 'staying' && !button) lookAt();
  else if (from && zone.contains(event.target)) {
    if (from !== true && drawable()) drawTo(event);
    if (['lines', 'together'].includes(view()) && !releasing) {
      const box = canvas.getBoundingClientRect();
      chosen = lineAt(event.clientX - box.left, event.clientY - box.top, area(), view() === 'lines' ? lines : shared());
      tell();
    }
  }
  from = null;
});
$('length').addEventListener('input', ({ target }) => {
  const at = Number(target.value);
  if (view() === 'felt') felt = drawnFelt(at / spanOf(real()) * .96, real());
  else if (view() === 'here') { setMinutes(STEPS[at]); return; }
  else { releasing = false; chosen = (view() === 'together' ? shared() : lines)[at - 1] ?? null; }
  tell();
});

// While you stay, one touch shows how long is left and never stops anything by itself, so a phone
// that is only put aside keeps your time.
let sinking = null;
let since = 0;
function lookAt(byKeyboard = false) {
  // One touch can arrive twice when a hand is unsteady.
  if (!byKeyboard && performance.now() - since < 500) return;
  since = performance.now();
  if (needsSound()) wakeSound();
  peek = !peek;
  looked = true;
  clearTimeout(sinking);
  if (peek && !byKeyboard) sinking = setTimeout(sink, 7000);
  tell();
  if (byKeyboard) $(peek ? 'go' : 'look').focus({ preventScroll: true });
}
function sink() {
  if (!peek) return;
  peek = false;
  tell();
}
$('look').addEventListener('click', () => lookAt(true));
addEventListener('keydown', event => {
  const nowhere = document.activeElement === document.body && [' ', 'Enter'].includes(event.key);
  if (view() === 'staying' && (event.key === 'Escape' || nowhere)) { event.preventDefault(); lookAt(true); }
  if (releasing && event.key === 'Escape') { releasing = false; tell(); }
});

// Drawing

function area() {
  const box = zone.getBoundingClientRect();
  const top = canvas.getBoundingClientRect().top;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  return { width, height, edge: edge(), horizon: Math.max(box.top - top + 18, height * .2), near: box.bottom - top - 26 };
}
const opened = performance.now() / 1000;
let last = 0;
// The river: how far it has come, how fast it goes, and how far it has opened into the sea.
let flow = 0;
let pace = 10;
let open = 0;
// When you begin, your line is let go and the water comes closer, until the line reaches across the
// whole river. So what is still there is the share of the time that is left, however short it is.
let letGoAt = -Infinity;
let gone = 0;
// How calm the water is. While you stay it settles, and when the bell rings the moon lies whole in
// it. A touch on the water moves it for a moment.
let still = .4;
let stir = 0;
let stirredAt = -Infinity;
let moonlit = 1;
for (const type of ['pointerdown', 'pointermove']) stage.addEventListener(type, event => { if ((type === 'pointerdown' || event.buttons) && !event.target.closest('button')) stirredAt = performance.now(); });
const calmness = here => ({ staying: .25 + .75 * settled(session), paused: .25 + .75 * settled(session), felt: 1, told: .8, lines: 1 }[here] ?? .4);
function move(seconds, here, full) {
  const ease = slowness => stillness.matches ? 1 : 1 - Math.exp(-seconds / slowness);
  const stirring = !stillness.matches && performance.now() - stirredAt < 350;
  stir += (Number(stirring) - stir) * ease(stirring ? .2 : 2.4);
  still += (calmness(here) - still) * ease(2.5);
  // Where lines from the past lie on the water, the moon makes room for them. In the sea it is whole,
  // so that nothing of it could be taken for a line.
  moonlit += (({ lines: .4, together: .6 }[here] ?? 1) - moonlit) * ease(1);
  // While you stay the river slows down to the pace of your line, and a pause holds it.
  pace += (({ staying: 2, paused: 0, lines: .8 }[here] ?? full / 34) - pace) * ease(here === 'paused' ? .5 : 3);
  if (!stillness.matches) flow += pace * seconds;
  open += ((here === 'lines' ? 1 : 0) - open) * ease(1);
  if (Math.abs(open - Math.round(open)) < .004) open = Math.round(open);
}
function frame(at) {
  requestAnimationFrame(frame);
  if (sweep) {
    const gone = stillness.matches ? 1 : Math.min(1, Math.max(0, at - sweep.since) / sweep.seconds / 1000);
    shine(sweep.from + sweep.way * gone * gone * (3 - 2 * gone));
    if (gone >= 1) { sweep = null; tell(); }
  }
  const still = stillness.matches && shown >= 1 && view() !== 'staying';
  if (at - last < 30 && !dirty || still && !dirty) return;
  shown = stillness.matches ? 1 : Math.min(1, shown + (at - last) / 900);
  move(Math.min(.1, (at - last) / 1000), view(), canvas.clientWidth - 2 * edge());
  last = at;
  dirty = false;
  draw(at / 1000);
}
function draw(clock) {
  const water = area();
  const { width, height, horizon, near } = water;
  const density = Math.min(2, devicePixelRatio || 1);
  if (canvas.width !== Math.round(width * density) || canvas.height !== Math.round(height * density)) {
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
  }
  paint.setTransform(density, 0, 0, density, 0, 0);
  const time = stillness.matches ? 2 : clock;
  const here = view();
  const staying = here === 'staying' ? shown : 0;
  const quiet = 1 - .8 * staying;
  const touched = stillness.matches ? Infinity : clock - touchedAt / 1000;
  drawSky(paint, water, { colours, hour, moon: moonAge(Date.now()), south: where.north < 0, touched, still: still * (1 - .6 * stir), moonlit }, time, quiet);
  const { x, y } = lightPlace(water, hour);
  $('light').style.left = `${Math.round(x)}px`;
  $('light').style.top = `${Math.round(Math.min(y, horizon - 14))}px`;

  const { edge: start } = water;
  const full = width - start * 2;
  const middle = horizon + (near - horizon) * .62;
  drawBank(paint, water, colours, { open, homes: 1, hour, time });
  drawCurrent(paint, water, { middle, flow, colour: colours.light, time, strength: 1 - .65 * open });

  // Every line that has gone by lies in the sea.
  if (here === 'together') drawSea(paint, water, shared(), { light: colours.light, time, strength: shown, chosen });
  else if (open) drawSea(paint, water, lines, { light: colours.light, time, chosen, strength: open, newest: here === 'lines' ? shown : 1 });

  const own = { from: start, y: middle, time, colour: css(colours.light), width: 4.5 };
  const ends = length => length > 120 ? width + 20 : start + full * share(length);
  // For sitting together a second line comes down the river and lies beside yours. It is faint,
  // because it is nobody yet, and it is gone once the lines of real people lie here.
  if (here === 'together' && !shared().length) {
    const come = shown * (2 - shown);
    const drift = (1 - come) * 70;
    drawLine(paint, { ...own, to: ends(minutes()), rough: .22, colour: css(colours.light, known ? 1 : come) });
    drawLine(paint, { ...own, y: middle - Math.min(36, (near - horizon) * .16), from: start + drift, to: ends(minutes()) + drift, time: time + 40, rough: .22, width: 2.6, colour: css(colours.light, .42 * come) });
  }
  if (here === 'here' && known) drawLine(paint, { ...own, to: ends(minutes()), rough: .22 });
  if (here === 'here' && !known) {
    // Until you have drawn one, the water shows now and then how it's done, and carries it off.
    const turnOf = stillness.matches ? 2.9 : (clock - opened) % 6.5;
    const grown = Math.min(1, Math.max(0, (turnOf - .9) / 1.9));
    const seen = stillness.matches ? .4 : .55 * (1 - Math.min(1, Math.max(0, (turnOf - 3.3) / 1.5)));
    const off = stillness.matches ? 0 : Math.max(0, turnOf - 2.8) * full / 34;
    if (grown > 0 && seen > 0) drawLine(paint, { ...own, from: start - off, to: start - off + Math.max(8, full * .52 * grown * (2 - grown)), rough: .22, colour: css(colours.light, seen) });
  }
  if (here === 'staying' || here === 'paused') {
    const calm = settled(session);
    const come = stillness.matches ? 1 : Math.min(1, Math.max(0, clock - letGoAt / 1000) / 3);
    const closer = come * come * (3 - 2 * come);
    const endless = session.mode === 'open';
    gone = endless ? 0 : elapsed(session) / session.total;
    const reaches = { from: start * (1 - closer) - (endless ? 20 : 0), to: ends(minutes()) + (endless ? 0 : (width - start - ends(minutes())) * closer) };
    drawLine(paint, { ...own, ...carried(reaches, gone), rough: 1.15 * (1 - calm) ** 1.3, time: here === 'paused' ? 2 : time * (1.1 - .7 * calm) });
  }
  // Whoever stops early lets the rest of the line go.
  if (here === 'felt' && felt === null && shown < 1 && gone < 1) drawLine(paint, { ...own, ...carried({ from: 0, to: width - start }, gone), rough: .1, colour: css(colours.light, 1 - shown) });
  if (here === 'felt' && felt !== null) drawLine(paint, { ...own, y: middle - 15, to: start + full * reach(felt, real()), rough: .06, time: time * .6 });
  if (here === 'told') {
    const answered = start + full * reach(told.felt, told.real);
    const truth = start + full * reach(told.real, told.real);
    drawLine(paint, { ...own, y: middle - 15, to: answered, time: time * .6 });
    drawLine(paint, { ...own, y: middle + 15, to: start + (truth - start) * shown * (2 - shown), time: time * .6, colour: css(colours.light, .62) });
    drawNote(paint, 'it felt', answered, middle - 15, width, css(colours.light));
    drawNote(paint, 'it was', truth, middle + 15, width, css(colours.light, .95 * Math.max(0, shown * 3 - 2)));
  }
}

function keepPicture() {
  const card = document.createElement('canvas');
  card.width = 1600;
  card.height = 2000;
  const context = card.getContext('2d');
  context.scale(4, 4);
  const water = { width: 400, height: 500, edge: 26, horizon: 130, near: 420 };
  drawSky(context, water, { colours, hour, moon: moonAge(Date.now()), south: where.north < 0, still: 1, moonlit: .4 }, 2);
  drawSea(context, water, lines, { light: colours.light, time: 2 });
  context.setTransform(1, 0, 0, 1, 0, 0);
  savePicture(card, Date.now(), css(colours.light, .7));
}

// Keeping time

function tick() {
  const at = Date.now();
  if (lit && at >= lit) { lit = 0; tell(); }
  if (!sweep && Math.abs(skyNow() - hour) > .02) shine(skyNow());
  if (dawnIsNear(at, where) !== atDawn) { atDawn = !atDawn; tell(); }
  if (session.phase !== 'running') return;
  const ending = deadline(session);
  session = advance(session, at);
  if (session.phase === 'complete') { sound.arrive((at - ending) / 1000); over(); return; }
  if (sound.lagging()) planSound();
  if (peek) tell();
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  tick();
  if (needsSound()) wakeSound();
});
addEventListener('storage', event => {
  if (event.key !== SEA && event.key !== null) return;
  readSea();
  chosen = null;
  releasing = false;
  tell();
});
new ResizeObserver(() => { dirty = true; }).observe(canvas);
addEventListener('pagehide', () => leaveLight(hour, css(colours.water)));
// A page that was only put aside, and is opened again as it was, takes the light over as well.
addEventListener('pageshow', ({ persisted }) => { if (persisted) { shine(takeLight() ?? hour); settleLight(); } });

// A stay that ended while the page was closed keeps its line. Only a fresh one is asked about.
if (session.phase === 'complete') {
  keepLine(lineOf(session));
  session = due !== null && Date.now() - due > 3 * 3600000 ? finish(session) : end(session);
}
shine(hour);
settleLight();
save();
tell();
requestAnimationFrame(frame);
setInterval(tick, 500);
document.fonts?.load('16px Commissioner').catch(() => {});
navigator.serviceWorker?.register('sw.js').catch(() => {});
