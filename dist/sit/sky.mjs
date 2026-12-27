import { coloursAt, css, skyHour, ownPlace, moonAge } from '../water/hours.mjs';
import { drawSky, lightPlace } from '../water/scene.mjs';
import { drawBank, drawCurrent } from '../water/river.mjs';
import { leaveLight, takeLight, wayTo } from '../water/light.mjs';
import { readLines, othersIn } from '../sea/lines.mjs';
import { $ } from './page.mjs';

const NIGHT = 22.6;
const DAY = 12.3;
const BEFORE_DAWN = 4.6;
const SUNRISE = 6;
const RISEN = 6.5;
const stored = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };

// The sky of the first page over a sit. It follows the sky outside, turns to night when the bell rings,
// and in a sit at dawn the sun rises in it. Over a sit that was `then`, it keeps the light of that hour.
export function createSky(then = null) {
  const stage = document.querySelector('main');
  const canvas = $('scene');
  const paint = canvas.getContext('2d');
  const stillness = matchMedia('(prefers-reduced-motion: reduce)');
  const where = ownPlace(Date.now());
  // Whoever asked for the day or the night on the first page finds it here as well.
  const hourOf = ({ time, dawn }) => dawn ? RISEN : skyHour(time, where);
  const chosen = then ? hourOf(then) : { night: NIGHT, day: DAY }[stored('in-flow-water')?.light] ?? null;
  let past = [];
  try { past = readLines(localStorage.getItem('in-flow-sea')).filter(line => othersIn(line) > 0); } catch {}
  let shift = 0;
  let lent = null;
  let shown = null; // the light of a sit at sunrise while someone is making it
  let course = null; // where the light goes during a sit: { dawn, from, to }
  let risen = false; // a sun that rose during a sit never sinks back
  let touchedAt = -Infinity;

  const outside = () => (skyHour(Date.now(), where) + shift + 24) % 24;
  function aim() {
    const morning = Math.abs(outside() - SUNRISE) < 1.4;
    if (!course) return lent ?? shown ?? chosen ?? (risen && morning ? Math.max(outside(), RISEN) : outside());
    if (!course.dawn) return NIGHT;
    // The first half is the dusk before, and in the second half the sun comes up. It ends at the
    // light there really is by then, or a little after sunrise for whoever sits later.
    const end = morning ? Math.max(outside(), RISEN) : RISEN;
    const gone = Math.min(1, Math.max(0, (Date.now() - course.from) / (course.to - course.from)));
    return gone < .5 ? BEFORE_DAWN + (SUNRISE - BEFORE_DAWN) * gone * 2 : SUNRISE + (end - SUNRISE) * (gone * 2 - 1);
  }

  let hour = takeLight() ?? aim();
  let colours = coloursAt(hour);
  let sweep = null;
  let dirty = true;
  function shine(at) {
    hour = (at + 24) % 24;
    colours = coloursAt(hour);
    for (const name of ['water', 'deep', 'light', 'over']) document.documentElement.style.setProperty(`--${name}`, css(colours[name]));
    document.querySelector('meta[name=theme-color]').content = css(colours.high);
    dirty = true;
  }
  const isDay = () => hour >= SUNRISE && hour < 18.6;
  function turn(seconds) {
    sweep = { from: hour, way: wayTo(aim(), hour), since: performance.now(), seconds };
  }
  function label() {
    $('light').setAttribute('aria-pressed', String(lent !== null));
    $('light').setAttribute('aria-label', lent !== null ? 'Let the light come back' : isDay() ? 'Make it night here' : 'Make it day here');
  }
  $('light').addEventListener('click', () => {
    lent = lent === null ? (isDay() ? NIGHT : DAY) : null;
    touchedAt = performance.now();
    turn(4);
    label();
  });

  function area() {
    const box = $('water').getBoundingClientRect();
    const top = canvas.getBoundingClientRect().top;
    const width = canvas.clientWidth;
    return { width, height: canvas.clientHeight, edge: Math.max(24, (width - 720) / 2), horizon: box.top - top, near: box.bottom - top - 26 };
  }
  let last = 0;
  // You sit by the river, and what everyone felt is told in the sea it runs into. For someone who
  // comes when all is over, it has got there already.
  const inSea = () => ['telling', 'gift'].includes(document.body.dataset.view);
  let open = null;
  let flow = 0;
  let speed = 10;
  let others = 1; // homes on the far bank with a light on: one for each person who is here
  let homes = 1;
  // The water settles while you sit, until the moon lies whole in it. A touch moves it for a moment.
  let still = .4;
  let stir = 0;
  let stirredAt = -Infinity;
  let moonlit = .7;
  for (const id of ['water', 'night']) {
    for (const type of ['pointerdown', 'pointermove']) $(id).addEventListener(type, event => { if (type === 'pointerdown' || event.buttons) stirredAt = performance.now(); });
  }
  function move(seconds, width) {
    const ease = slowness => stillness.matches ? 1 : 1 - Math.exp(-seconds / slowness);
    const stirring = !stillness.matches && performance.now() - stirredAt < 350;
    stir += (Number(stirring) - stir) * ease(stirring ? .2 : 2.4);
    if (course) still = .25 + .75 * Math.min(1, Math.max(0, (Date.now() - course.from) / (course.to - course.from)));
    else still += ((document.body.dataset.view === 'asking' || inSea() ? 1 : .4) - still) * ease(2.5);
    moonlit += ((course || document.body.dataset.view === 'asking' ? .9 : inSea() ? .4 : .7) - moonlit) * ease(1);
    open = open === null ? Number(inSea()) : open + (Number(inSea()) - open) * ease(1);
    if (Math.abs(open - Math.round(open)) < .004) open = Math.round(open);
    homes += (others - homes) * ease(1.5);
    speed += ((inSea() ? .8 : course ? 2 : width / 34) - speed) * ease(3);
    if (!stillness.matches) flow += speed * seconds;
  }
  let told = null;
  function frame(at) {
    requestAnimationFrame(frame);
    if (told !== inSea()) { told = inSea(); dirty = true; }
    // During a sit everything moves so slowly that fewer pictures are enough, and a phone lasts longer.
    const calm = course && !sweep && !$('night').classList.contains('stirred');
    const pace = stillness.matches && !sweep ? (course ? 1000 : Infinity) : calm ? 60 : 30;
    if (at - last < pace && !dirty) return;
    const passed = Math.min(.1, (at - last) / 1000);
    last = at;
    if (sweep) {
      const gone = stillness.matches ? 1 : Math.min(1, Math.max(0, at - sweep.since) / sweep.seconds / 1000);
      shine(sweep.from + sweep.way * gone * gone * (3 - 2 * gone));
      if (gone >= 1) { sweep = null; label(); }
    }
    dirty = false;
    const water = area();
    move(passed, Math.min(720, water.width - 48));
    draw(at / 1000, water);
  }
  function draw(clock, water) {
    const { width, height, horizon, near } = water;
    const density = Math.min(2, devicePixelRatio || 1);
    if (canvas.width !== Math.round(width * density) || canvas.height !== Math.round(height * density)) {
      canvas.width = Math.round(width * density);
      canvas.height = Math.round(height * density);
    }
    paint.setTransform(density, 0, 0, density, 0, 0);
    const time = stillness.matches ? 2 : clock;
    drawSky(paint, water, { colours, hour, moon: moonAge(then?.time ?? Date.now()), south: where.north < 0, touched: stillness.matches ? Infinity : clock - touchedAt / 1000, still: still * (1 - .6 * stir), moonlit }, time, .8);
    drawBank(paint, water, colours, { open, homes, hour, time });
    drawCurrent(paint, water, { middle: horizon + (near - horizon) * .62, flow, colour: colours.light, time, strength: 1 - .65 * open });
    const { x, y } = lightPlace(water, hour);
    $('light').style.left = `${Math.round(x)}px`;
    $('light').style.top = `${Math.round(Math.min(y, horizon - 14))}px`;
  }

  // Coming from a page with another light, the sky finds its way back to its own.
  const settle = () => { if (Math.abs(wayTo(aim(), hour)) > .3) turn(4); };
  shine(hour);
  settle();
  label();
  new ResizeObserver(() => { dirty = true; }).observe(canvas);
  new ResizeObserver(() => { dirty = true; }).observe($('water'));
  setInterval(() => { if (!sweep && Math.abs(aim() - hour) > (course ? .003 : .02)) shine(aim()); }, 500);
  addEventListener('pagehide', () => leaveLight(hour, css(colours.water)));
  // A page that was only put aside, and is opened again as it was, takes the light over as well.
  addEventListener('pageshow', ({ persisted }) => { if (persisted) { shine(takeLight() ?? hour); settle(); } });
  requestAnimationFrame(at => { frame(at); stage.classList.add('ready'); });

  return {
    past: past.length > 0,
    // The time zone only guesses the sunrise. When it is known better, the sky keeps to it.
    risesAt(time) {
      const by = SUNRISE - skyHour(time, where);
      shift = Math.abs(by) < 4 ? by : 0;
    },
    // While you make a sit at sunrise the sun comes up here, and goes back when you choose otherwise.
    showSunrise(on) {
      shown = on ? RISEN : null;
      lent = null;
      turn(5);
      label();
    },
    homes(count) { others = count; dirty = true; },
    begin(from, to, dawn) { course = { dawn, from, to }; turn(10); },
    end() {
      if (!course) return;
      risen = course.dawn;
      course = null;
      turn(9);
    },
    // The same sky on a picture, at the hour of the sit.
    backdrop(context, water, sit) {
      const at = hourOf(sit);
      const painted = coloursAt(at);
      drawSky(context, water, { colours: painted, hour: at, moon: moonAge(sit.time), south: where.north < 0, still: 1, moonlit: .4 }, 2, .55);
      return { light: css(painted.light), water: css(painted.water) };
    },
  };
}
