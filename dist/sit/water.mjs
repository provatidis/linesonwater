import { voice } from './bell.mjs';
import { LINES_STAY } from './link.mjs';
import { carried } from '../water/river.mjs';

const TAU = Math.PI * 2;
const LETTERS = 'Commissioner, Optima, Candara, sans-serif';
const YOU = 'you';
// As on the first page: a little water on both sides, and never wider than a line can be read.
const MARGIN = 24;
const WIDEST = 720;

// Everyone in a sit as lines on the water. Yours is the middle one, and the others lie around it.
// Before you take your seat it only waits for you, faintly, unless it is `lit`.
export function createWater(container, canvas, { lit = false } = {}) {
  const paint = canvas.getContext('2d');
  const stillness = matchMedia('(prefers-reduced-motion: reduce)');
  const lines = new Map();
  const pool = { spacing: 40, half: 1, centre: 0, width: 0 };
  let order = [YOU];
  let ages = new Map();
  let size = { width: 0, height: 0 };
  let rungAt = -Infinity;
  let felt = null;
  let feltShown = false;
  let feltMix = 0;
  let met = false; // after the sit the lines lie calmer, with room for words between them
  let calm = 0;
  let drawn; // your own line while you draw it: a share of the width, or null until you begin
  let drawnLength = 0;
  let drawnMix = 0;
  let beside = null; // while a sit is being made, a second line follows yours this share of the width later
  let besideMix = 0;
  let besideLater = 0;
  let waiting = lit ? 0 : 1;
  let due = 0; // how much of the sit has gone by, and how far the river has carried the lines
  let gone = 0;
  let lastFrame = performance.now();

  function createLine(seat) {
    const { frequency, ring } = voice(seat === YOU ? 0 : seat);
    return {
      seed: ((seat === YOU ? 0 : seat) * 2.399) % TAU,
      waves: Math.round(7 + 3 * Math.log2(frequency / 264)),
      ring, delay: 0, offset: null, presence: 0, stir: 1, length: null, here: true,
    };
  }
  lines.set(YOU, createLine(YOU));

  new ResizeObserver(([{ contentRect }]) => {
    const density = Math.min(2, devicePixelRatio || 1);
    size = { width: contentRect.width, height: contentRect.height };
    canvas.width = Math.round(size.width * density);
    canvas.height = Math.round(size.height * density);
    paint.setTransform(density, 0, 0, density, 0, 0);
  }).observe(container);

  const placeOf = index => Math.ceil(index / 2) * (index % 2 ? -1 : 1);
  // Where along its line a word floats, as a share of the width.
  const acrossOf = seat => (28 + (seat * 61.8) % 44) / 100;
  const poolFor = (count, { width, height }) => ({
    spacing: Math.min(40, (height - 44) / (count + 1)),
    centre: count % 2 ? 0 : .5,
    half: count / 2 + .5,
    width: Math.min(width - 24, 330 + count * 18),
  });

  // How far the river has already taken the line of someone who sat here before.
  const aheadOf = (seat, width) => ages.has(seat) ? width * (.07 + .2 * ages.get(seat) / LINES_STAY) : 0;
  const lengthAt = (offset, shape) => shape.width * Math.sqrt(1 - Math.min(1, Math.abs(offset) / shape.half) ** 2 * .86);
  // The middle of some words `wide` across, so that they lie over the line of whoever left them.
  function overLine(seat, wide, area, shape, edge) {
    const length = lengthAt(placeOf(Math.max(0, order.indexOf(seat))) + shape.centre, shape);
    const left = (area.width - length) / 2;
    const at = wide >= length ? area.width / 2 : Math.max(left + wide / 2, Math.min(left + length - wide / 2, left + length * acrossOf(seat)));
    return Math.max(wide / 2 + edge, Math.min(area.width - wide / 2 - edge, at + aheadOf(seat, area.width)));
  }

  function settle(elapsed, still) {
    const ease = seconds => still ? 1 : 1 - Math.exp(-elapsed / seconds);
    const target = poolFor(order.length, size);
    for (const key of Object.keys(target)) {
      // Lines draw closer quickly, so that a crowd arriving at once never spills out of the water.
      const closing = key === 'spacing' && target.spacing < pool.spacing;
      pool[key] += (target[key] - pool[key]) * (pool.width ? ease(closing ? .06 : .7) : 1);
    }
    feltMix += ((feltShown ? 1 : 0) - feltMix) * ease(1.1);
    calm += ((met || feltShown ? 1 : 0) - calm) * ease(1.6);
    // A line follows the finger closely, and gives way slowly to what comes after it.
    drawnMix += ((drawn == null ? 0 : 1) - drawnMix) * ease(drawn == null ? 1.1 : .12);
    if (drawn != null) drawnLength += (drawn - drawnLength) * (drawnMix < .05 ? 1 : ease(.05));
    besideMix += ((beside === null ? 0 : 1) - besideMix) * ease(1.2);
    besideLater += ((beside ?? 0) - besideLater) * ease(1.2);
    gone += (due - gone) * (gone < 0 ? ease(1.3) : Math.abs(due - gone) > .3 ? ease(1) : ease(.4));
    waiting += ((drawn === null || (order[0] === YOU && !lit) ? 1 : 0) - waiting) * ease(.5);
    for (const [seat, line] of lines) {
      const index = order.indexOf(seat);
      line.here = index >= 0;
      if (line.here) {
        const place = placeOf(index);
        line.offset = line.offset === null ? place : line.offset + (place - line.offset) * ease(.9);
      }
      line.presence += ((line.here ? 1 : 0) - line.presence) * ease(line.here ? .5 : 1.6);
      line.stir *= Math.exp(-elapsed / 2.1);
      const answer = felt?.answers.get(seat) ?? felt?.actual ?? null;
      if (answer !== null) line.length = line.length === null ? answer : line.length + (answer - line.length) * ease(.9);
      if (!line.here && line.presence < .01) lines.delete(seat);
    }
  }

  // Each line ripples from the moment its own tone sounds until that tone has faded.
  function energy(line, now) {
    const since = (now - rungAt) / 1000 - line.delay;
    return since < 0 ? 0 : Math.min(1, since / .12) * Math.exp(-since * 4.2 / line.ring);
  }

  function draw(context, area, shape, { now, still, mix, light, soft, scale = 1, river = 0, rest = calm }) {
    const time = still ? 0 : now / 1000;
    const bottom = 26 * scale * mix;
    const middle = (area.height - bottom) / 2;
    const span = Math.min(area.width - MARGIN * 2 * scale, WIDEST * scale);
    const edge = (area.width - span) / 2;
    const longest = felt ? Math.max(felt.actual, ...felt.answers.values()) * 1.06 : 1;
    const swell = Math.min(11 * scale, shape.spacing * .4) * (1 - .45 * rest);
    context.lineCap = 'round';
    context.lineJoin = 'round';

    if (mix > .01 && felt) {
      // The time it was stands as a row of small lights, because every line here is a person.
      const x = edge + felt.actual / longest * span;
      context.globalAlpha = mix * .8;
      context.strokeStyle = light;
      context.lineWidth = 2.4 * scale;
      context.setLineDash([0, 9 * scale]);
      context.beginPath();
      context.moveTo(x, 6 * scale);
      context.lineTo(x, area.height - bottom);
      context.stroke();
      context.setLineDash([]);
      context.globalAlpha = mix;
      context.fillStyle = soft;
      context.font = `${15 * scale}px ${LETTERS}`;
      const half = context.measureText(felt.label).width / 2;
      context.textAlign = 'center';
      context.fillText(felt.label, Math.max(half + 8 * scale, Math.min(x, area.width - half - 8 * scale)), area.height - 5 * scale);
    }

    context.strokeStyle = light;
    const swellAt = (u, phase, seed) => swell * (Math.sin(u * TAU / 230 + phase + time * .38) * .72 + Math.sin(u * TAU / 131 - time * .24 + seed) * .28);
    if (besideMix > .01) {
      // It is faint, because it is nobody yet, and as long as yours, because you all sit as long.
      context.lineWidth = 2.6 * scale;
      context.globalAlpha = .42 * besideMix * drawnMix;
      context.beginPath();
      for (let along = 0; along <= drawnLength * span; along += 4) {
        const x = edge + along + (besideLater + (1 - besideMix) * .2) * span;
        context.lineTo(x, middle - Math.min(36, area.height * .22) * scale + swellAt(along / scale, 1.7, 2.4));
      }
      context.stroke();
    }
    for (const [seat, line] of lines) {
      if (line.presence < .01 || line.offset === null) continue;
      const you = seat === order[0];
      const offset = line.offset + shape.centre;
      const calmLength = lengthAt(offset, shape) * (.7 + .3 * line.presence);
      const calmLeft = (area.width - calmLength) / 2 + Math.sin(line.seed * 3) * Math.min(9 * scale, shape.width * .02);
      const own = you ? drawnMix : 0;
      const before = calmLength + (drawnLength * span - calmLength) * own;
      const length = before + ((line.length ?? 0) / longest * span - before) * mix;
      const settled = calmLeft + (edge - calmLeft) * Math.max(own, mix);
      // While you sit the river carries everyone along. Those who sat before you are a little
      // ahead on it, further the longer ago it was. What each of you felt is told in the sea.
      const ahead = aheadOf(seat, area.width);
      // Afterwards it brings you all together again: yours comes first, and then the others beside it.
      const away = (river < 0 ? river * (1 + Math.abs(line.offset) * .45) * (area.width + 8 - settled)
        : settled - carried({ from: settled, to: settled + length }, river).from) + ahead;
      const left = settled - away * (1 - Math.max(own, mix));
      const base = middle + offset * shape.spacing;
      const ringing = energy(line, now);
      const chop = still ? 0 : line.stir * Math.min(9 * scale, 2 + shape.spacing * .4);
      const hum = still ? 0 : ringing * Math.min(9 * scale, 2 + shape.spacing * .45) * Math.cos(time * (1.6 + line.waves * .16));
      const phase = line.offset * .42 + Math.sin(line.seed) * .35;
      context.beginPath();
      if (left + length < 0) continue;
      for (let along = 0; along <= length; along += 4) {
        const x = left + along;
        const u = (settled + along) / scale;
        const y = base
          + swellAt(u, phase, line.seed)
          + chop * Math.sin(u * TAU / 44 + time * 4.6 + line.seed) * Math.sin(u * TAU / 170 - time * 1.7)
          + hum * Math.sin(along / length * Math.PI * line.waves);
        if (along) context.lineTo(x, y); else context.moveTo(x, y);
      }
      const strength = Math.min(1, (you ? 1 - .72 * waiting : .56 * (1 - .6 * (ages.get(seat) ?? 0) / LINES_STAY)) + ringing * .4 + line.stir * .25);
      const silent = felt && !felt.answers.has(seat) ? 1 - .75 * mix : 1;
      const answered = felt && felt.answers.has(seat) && !you ? 1 + .3 * mix : 1;
      context.lineWidth = you ? 4.2 * scale : Math.max(1.6 * scale, Math.min(2.6 * scale, shape.spacing * .1));
      context.globalAlpha = Math.min(1, line.presence * strength * silent * answered);
      context.stroke();
    }
    context.globalAlpha = 1;
  }

  const colour = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

  function frame() {
    const now = performance.now();
    const elapsed = Math.min(.1, (now - lastFrame) / 1000);
    lastFrame = now;
    if (size.width && size.height) {
      settle(elapsed, stillness.matches);
      paint.clearRect(0, 0, size.width, size.height);
      draw(paint, size, pool, { now, still: stillness.matches, mix: feltMix, light: colour('--light'), soft: colour('--soft'), river: gone });
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  return {
    // `mine` is null until you have a seat. Everyone else keeps their place as others come and go.
    // `echoes` holds the lines of people who sat here before, with their age in days. They lie
    // calmly from the start, and are fainter the longer ago it was.
    gather(seats, mine, echoes = new Map()) {
      ages = echoes;
      const you = mine ?? YOU;
      if (you !== order[0]) {
        const line = lines.get(order[0]);
        lines.delete(order[0]);
        lines.delete(you);
        lines.set(you, { ...createLine(you), offset: line?.offset ?? 0, presence: line?.presence ?? 0 });
      }
      const others = seats.filter(seat => seat !== mine);
      const staying = order.slice(1).filter(seat => others.includes(seat));
      const arriving = others.filter(seat => !staying.includes(seat));
      order = [you, ...staying, ...arriving];
      for (const seat of arriving) {
        const line = createLine(seat);
        lines.set(seat, line);
        if (echoes.has(seat)) { line.stir = 0; continue; }
        for (const [other, near] of lines) if (other !== seat) near.stir = Math.max(near.stir, .16);
      }
    },
    // Seats in the order they lie on the water, yours first.
    seats: () => order.filter(seat => seat !== YOU),
    ring(tones) {
      order.filter(seat => seat !== YOU).forEach((seat, index) => { lines.get(seat).delay = tones[index]?.delay ?? 0; });
      rungAt = performance.now();
    },
    // How much of the sit has gone by, from 0 to 1. The river carries the lines that far.
    carry(share) { due = share; },
    // Brings everyone's lines in again from upstream, once the sit is over.
    reunite() { gone = -1; due = 0; },
    meet() { met = true; },
    // Lets every line take the length that the sit felt, until the people are shown again.
    showFelt(answers, actual, label) { felt = { answers, actual, label }; feltShown = true; },
    showPeople() { feltShown = false; },
    // How high the water has to be for everyone's words to have a place above their line.
    roomFor: count => 44 + (count + 1) * (count > 9 ? 30 : 36),
    // Your own line as you draw it, from the left. null waits for you to begin, and without a share
    // the line goes back among the others.
    draw(share) { drawn = share; },
    // A second line beside yours for whoever you are about to invite, or none.
    beside(later) { beside = later; },
    shareAt: x => (x - (size.width - Math.min(size.width - MARGIN * 2, WIDEST)) / 2) / Math.min(size.width - MARGIN * 2, WIDEST),
    acrossOf,
    middleOf: (seat, wide) => overLine(seat, wide, size, poolFor(order.length, size), 16),
    heightOf(seat) {
      const index = Math.max(0, order.indexOf(seat));
      const shape = poolFor(order.length, size);
      return size.height / 2 + (placeOf(index) + shape.centre) * shape.spacing;
    },
    // Everyone's lines with the words on them. `backdrop` paints the sky of that hour and says which
    // light it gives.
    picture({ title, detail, words = [], backdrop }) {
      const scale = 2;
      const card = document.createElement('canvas');
      card.width = 1080;
      card.height = 1350;
      const context = card.getContext('2d');
      context.save();
      context.scale(2.5, 2.5);
      const { light, water } = backdrop(context, { width: 432, height: 540, horizon: 112, near: 440 });
      context.restore();
      const area = { width: 1080, height: 790 };
      const shape = poolFor(order.length, { width: area.width / scale - 50, height: area.height / scale });
      context.save();
      context.translate(0, 310);
      const scaled = { spacing: shape.spacing * scale, centre: shape.centre, half: shape.half, width: shape.width * scale };
      draw(context, area, scaled, { now: performance.now(), still: true, mix: 0, rest: 1, light, soft: '#dbe7e4', scale });
      context.textAlign = 'center';
      context.lineJoin = 'round';
      context.lineWidth = Math.min(12, scaled.spacing * .3);
      context.strokeStyle = water;
      context.fillStyle = '#f4f9f6';
      context.font = `${Math.max(17, Math.min(36, scaled.spacing * .8))}px ${LETTERS}`;
      for (const [seat, word] of words) {
        const y = area.height / 2 + (placeOf(order.indexOf(seat)) + shape.centre) * scaled.spacing - Math.min(20, scaled.spacing * .3);
        const x = overLine(seat, context.measureText(word).width, area, scaled, 30);
        context.strokeText(word, x, y);
        context.fillText(word, x, y);
      }
      context.restore();
      context.textAlign = 'center';
      context.fillStyle = '#f4f9f6';
      let titleSize = 56;
      do context.font = `300 ${titleSize}px ${LETTERS}`; while (context.measureText(title).width > 940 && (titleSize -= 2) > 24);
      context.fillText(title, 540, 1180);
      context.fillStyle = '#dbe7e4';
      context.font = `31px ${LETTERS}`;
      context.fillText(detail, 540, 1236);
      return card;
    },
  };
}
