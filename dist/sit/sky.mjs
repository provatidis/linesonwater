import { coloursAt, css, skyHour, ownPlace, moonAge } from '../water/hours.mjs';
import { drawSky, drawSea, lightPlace } from '../water/scene.mjs';
import { readLines, othersIn } from '../sea/lines.mjs';
import { $ } from './page.mjs';

const NIGHT = 22.6;
const DAY = 12.3;
const BEFORE_DAWN = 4.6;
const SUNRISE = 6;
const RISEN = 6.5;
const stored = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };

// The sky of the first page over a sit. It follows the sky outside, goes dark when the bell rings,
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
  // The people from earlier sits, faintly, while a new one is being made.
  let past = [];
  try { past = readLines(localStorage.getItem('in-flow-sea')).filter(line => othersIn(line) > 0); } catch {}
  let shift = 0;
  let lent = null;
  let course = null; // where the light goes during a sit: { dawn, from, to }
  let risen = false; // a sun that rose during a sit never sinks back
  let touchedAt = -Infinity;

  const outside = () => (skyHour(Date.now(), where) + shift + 24) % 24;
  function aim() {
    const morning = Math.abs(outside() - SUNRISE) < 1.4;
    if (!course) return lent ?? chosen ?? (risen && morning ? Math.max(outside(), RISEN) : outside());
    if (!course.dawn) return NIGHT;
    // The first half is the dusk before, and in the second half the sun comes up. It ends at the
    // light there really is by then, or a little after sunrise for whoever sits later.
    const end = morning ? Math.max(outside(), RISEN) : RISEN;
    const gone = Math.min(1, Math.max(0, (Date.now() - course.from) / (course.to - course.from)));
    return gone < .5 ? BEFORE_DAWN + (SUNRISE - BEFORE_DAWN) * gone * 2 : SUNRISE + (end - SUNRISE) * (gone * 2 - 1);
  }

  let hour = aim();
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
    sweep = { from: hour, way: ((aim() - hour + 36) % 24) - 12, since: performance.now(), seconds };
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
  function frame(at) {
    requestAnimationFrame(frame);
    // Behind the dark there is nothing to see, so the sky rests there, and at dawn it moves slowly.
    const pace = !course || sweep ? 30 : course.dawn ? 90 : Infinity;
    if (at - last < (stillness.matches && !sweep ? Infinity : pace) && !dirty) return;
    last = at;
    if (sweep) {
      const gone = stillness.matches ? 1 : Math.min(1, Math.max(0, at - sweep.since) / sweep.seconds / 1000);
      shine(sweep.from + sweep.way * gone * gone * (3 - 2 * gone));
      if (gone >= 1) { sweep = null; label(); }
    }
    dirty = false;
    draw(at / 1000);
  }
  function draw(clock) {
    const water = area();
    const { width, height, horizon } = water;
    const density = Math.min(2, devicePixelRatio || 1);
    if (canvas.width !== Math.round(width * density) || canvas.height !== Math.round(height * density)) {
      canvas.width = Math.round(width * density);
      canvas.height = Math.round(height * density);
    }
    paint.setTransform(density, 0, 0, density, 0, 0);
    const time = stillness.matches ? 2 : clock;
    drawSky(paint, water, { colours, hour, moon: moonAge(then?.time ?? Date.now()), south: where.north < 0, touched: stillness.matches ? Infinity : clock - touchedAt / 1000 }, time, .8);
    if (document.body.dataset.view === 'making') drawSea(paint, water, past, { light: colours.light, time, strength: .22 });
    const { x, y } = lightPlace(water, hour);
    $('light').style.left = `${Math.round(x)}px`;
    $('light').style.top = `${Math.round(Math.min(y, horizon - 14))}px`;
  }

  shine(hour);
  label();
  new ResizeObserver(() => { dirty = true; }).observe(canvas);
  new ResizeObserver(() => { dirty = true; }).observe($('water'));
  setInterval(() => { if (!sweep && Math.abs(aim() - hour) > (course ? .003 : .02)) shine(aim()); }, 500);
  // The next page begins in the colour of this one.
  addEventListener('pagehide', () => { try { sessionStorage.setItem('in-flow-hue', css(colours.water)); } catch {} });
  requestAnimationFrame(at => { frame(at); stage.classList.add('ready'); });

  return {
    past: past.length > 0,
    // The time zone only guesses the sunrise. When it is known better, the sky keeps to it.
    risesAt(time) {
      const by = SUNRISE - skyHour(time, where);
      shift = Math.abs(by) < 4 ? by : 0;
    },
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
      drawSky(context, water, { colours: painted, hour: at, moon: moonAge(sit.time), south: where.north < 0 }, 2, .55);
      return { light: css(painted.light), water: css(painted.water) };
    },
  };
}
