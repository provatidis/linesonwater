import { piecesOf, othersIn } from '../sea/lines.mjs';
import { css, lightAt, moonlight } from './hours.mjs';
import { share } from './measure.mjs';

const TAU = Math.PI * 2;
// The same scattered numbers every time, so that light and stars keep their places.
const scatter = (i, by) => Math.abs(Math.sin(i * by + by / 37) * 43758.5) % 1;

// The sun and the moon breathe, a little more slowly than most people do: in for four and a half
// seconds, out for six. Nobody is told. It is there for whoever notices.
const IN = 4.5;
const OUT = 6;
export function breath(time) {
  const at = (time % (IN + OUT) + IN + OUT) % (IN + OUT);
  return (1 - Math.cos(Math.PI * (at < IN ? at / IN : 1 + (at - IN) / OUT))) / 2;
}

// The sky, the sun or the moon, and their light on the water. The light lies there as light and
// never as strokes, because every line on this water is a person. `touched` is how many seconds
// ago somebody touched the sun or the moon, which answers at once with a widening ring. `still` is
// how calm the water is, from 0 to 1, and `moonlit` how clearly the moon lies in it.
export function drawSky(g, { width, height, horizon, near }, { colours, hour, moon, south = false, touched = Infinity, still = .5, moonlit = quiet }, time, quiet = 1) {
  const { high, low, water, light } = colours;
  let paint = g.createLinearGradient(0, 0, 0, horizon);
  paint.addColorStop(0, css(high));
  paint.addColorStop(1, css(low));
  g.fillStyle = paint;
  g.fillRect(0, 0, width, horizon + 1);

  const { day, x, y, radius } = lightPlace({ width, horizon }, hour);
  g.save();
  g.beginPath();
  g.rect(0, 0, width, horizon);
  g.clip();
  const shine = day ? 1 : .2 + .4 * moonlight(moon);
  const full = breath(time);
  const wide = radius * (2.2 + 1.1 * full);
  const glow = g.createRadialGradient(x, y, radius * .9, x, y, wide);
  for (const [at, part] of [[0, 1], [.2, .62], [.45, .28], [.7, .09], [1, 0]]) glow.addColorStop(at, css(light, (.24 + .3 * full) * shine * part));
  g.fillStyle = glow;
  g.fillRect(x - wide, y - wide, wide * 2, wide * 2);
  for (const late of [0, .5]) {
    const gone = (touched - late) / 2.4;
    if (gone <= 0 || gone >= 1) continue;
    g.strokeStyle = css(light, .8 * (1 - gone) ** 1.6);
    g.lineWidth = 1.6;
    g.beginPath();
    g.arc(x, y, radius * (1 + 2.4 * gone * (2 - gone)), 0, TAU);
    g.stroke();
  }
  g.fillStyle = css(light);
  if (day) {
    g.beginPath();
    g.arc(x, y, radius, 0, TAU);
    g.fill();
  } else {
    const deep = Math.min(1, Math.max(0, (hour > 12 ? hour - 19.4 : 5 - hour) / 1.6));
    for (let i = 1; i < 46 && deep; i += 1) {
      g.globalAlpha = deep * (.16 + .4 * scatter(i, 91.7)) * (.8 + .2 * Math.sin(time * (.3 + scatter(i, 17.3)) + i));
      g.beginPath();
      g.arc(scatter(i, 127.1) * width, scatter(i, 311.7) ** 1.3 * horizon * .92, .5 + .7 * scatter(i, 53.9), 0, TAU);
      g.fill();
    }
    drawMoon(g, x, y, radius, moon, south, css(high));
  }
  g.restore();

  paint = g.createLinearGradient(0, horizon, 0, height);
  paint.addColorStop(0, css(water.map((value, i) => value + (low[i] - value) * .14)));
  paint.addColorStop(.3, css(water));
  g.fillStyle = paint;
  g.fillRect(0, horizon, width, height - horizon);

  if (!day) {
    drawMoonInWater(g, { width, height, horizon, near }, { x, y, radius, light, age: moon, south, still, full, strength: moonlit * (.3 + .7 * moonlight(moon)) }, time);
    return;
  }

  // Many glints near the horizon, fewer and wider apart as they come closer.
  g.fillStyle = css(light);
  for (let i = 0; i < 110; i += 1) {
    const aside = scatter(i, 311.7);
    const down = scatter(i, 127.1) ** 1.7;
    g.globalAlpha = (1 - down) ** 1.1 * (.18 + .67 * (.5 + .5 * Math.sin(time * (.7 + aside) + i * 2.4))) * quiet;
    g.beginPath();
    g.arc(x + (aside * 2 - 1) * radius * (.42 + down * 1.35), horizon + 4 + down * (near - horizon) * .86, .8 + down * 1.7, 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;
}

export function lightPlace({ width, horizon }, hour) {
  const { day, way } = lightAt(hour);
  const radius = Math.min(46, width * .085) * (day ? 1 : .62);
  // It comes up from under the horizon and goes down behind it.
  const under = Math.max(0, 1 - Math.min(way, 1 - way) / .03);
  return { day, radius, x: width * (.14 + .72 * way), y: horizon - Math.sin(way * Math.PI) * horizon * .34 + radius * (.25 + under) };
}

// Tonight's own moon. The part without sunlight is only just there.
function drawMoon(g, x, y, radius, age, south, sky) {
  g.save();
  g.translate(x, y);
  if ((age > .5) !== south) g.scale(-1, 1);
  g.globalAlpha = 1;
  const light = g.fillStyle;
  g.fillStyle = sky;
  g.beginPath();
  g.arc(0, 0, radius, 0, TAU);
  g.fill();
  g.fillStyle = light;
  g.globalAlpha = .13;
  g.fill();
  g.globalAlpha = 1;
  const edge = Math.cos(age * TAU);
  g.beginPath();
  g.arc(0, 0, radius, -Math.PI / 2, Math.PI / 2);
  g.ellipse(0, 0, Math.abs(edge) * radius, radius, 0, Math.PI / 2, -Math.PI / 2, edge > 0);
  g.fill();
  g.restore();
}

// Where the moon lies in the water at one height of its reflection, `v` from 0 at the top to 1:
// the left and the right end of its light, in radii from its middle. Slow ripples come towards you
// and part the light. The calmer the water, the thinner the gaps, and in still water the moon is whole.
export function moonInWater(v, age, still, time) {
  const loose = 1 - still;
  const chord = Math.sqrt(Math.max(0, 1 - (v * 2 - 1) ** 2));
  const dark = Math.cos(age * TAU) * chord; // up to here the moon has no light of its own
  const ripple = .5 + .5 * Math.sin(TAU * v * (7.6 - 2.4 * v) - time * .7);
  const parted = Math.min(1, loose * 5) * Math.min(1.3, .25 + (1.6 + loose) * v);
  const half = (chord - dark) / 2 * Math.sqrt(Math.max(0, 1 - parted * ripple ** (1.1 + 6 * still))) * (1 + .3 * loose * v);
  const middle = (chord + dark) / 2;
  const sway = (Math.sin(v * 9 - time * .8) * .7 + Math.sin(v * 17 + time * .5) * .3) * (.012 + .26 * loose * (.15 + v));
  return [middle + sway - half, middle + sway + half];
}

function drawMoonInWater(g, { width, height, horizon, near }, { x, y, radius, light, age, south, still, full, strength }, time) {
  const loose = 1 - still;
  const top = horizon + (horizon - y) * 1.05 - radius * .8;
  const tall = radius * 2.1 * (1 + 1.3 * loose);
  g.save();
  g.beginPath();
  g.rect(0, horizon, width, height - horizon);
  g.clip();

  // The glow around it breathes with the moon.
  const wide = radius * (3 + .85 * full);
  g.save();
  g.translate(x, top + tall / 2);
  g.scale(1, 1 + 1.3 * loose);
  const glow = g.createRadialGradient(0, 0, 0, 0, 0, wide);
  for (const [at, part] of [[0, 1], [.2, .72], [.4, .4], [.6, .17], [.8, .045], [1, 0]]) glow.addColorStop(at, css(light, (.2 + .14 * full) * strength * part));
  g.fillStyle = glow;
  g.fillRect(-wide, -wide, wide * 2, wide * 2);
  g.restore();

  // Glimmers on the way to you. They grow quiet with the water.
  const from = top + tall + 2;
  const way = Math.max(0, near - from);
  const many = Math.min(40, Math.round(way / 5));
  g.fillStyle = css(light);
  for (let i = 0; i < many; i += 1) {
    const down = ((i + scatter(i, 127.1)) / many) ** 1.15;
    const at = from + down * way;
    const close = (at - horizon) / (near - horizon);
    const swell = .5 + .5 * Math.sin(time * (.5 + .4 * scatter(i, 17.3)) + i * 2.4);
    g.globalAlpha = Math.min(1, strength * (1 - down) ** 1.3 * (.12 + .62 * swell) * (.35 + .65 * loose));
    g.beginPath();
    g.ellipse(x + (scatter(i, 311.7) * 2 - 1) * radius * (.27 + 1.2 * down) + Math.sin(time * .4 + i * 1.3) * (1 + 3 * close), at, radius * (.1 + .34 * close) * (.6 + .8 * scatter(i, 53.9)) * (.7 + .3 * swell), .7 + 1.5 * close, 0, 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;

  const fade = g.createLinearGradient(0, top, 0, top + tall);
  for (const [at, clear] of [[0, .86], [.35, .62 + .24 * still], [1, .3 + .5 * still]]) fade.addColorStop(at, css(light, Math.min(1, strength * clear)));
  g.fillStyle = fade;
  const side = (age > .5) !== south ? -1 : 1;
  const steps = Math.ceil(tall * 1.5);
  const back = [];
  g.beginPath();
  for (let k = 0; k <= steps; k += 1) {
    const [near, far] = moonInWater(k / steps, age, still, time);
    const at = top + tall * k / steps;
    g.lineTo(x + radius * 1.05 * side * near, at);
    back.push([x + radius * 1.05 * side * far, at]);
  }
  while (back.length) g.lineTo(...back.pop());
  g.fill();
  g.restore();
}

// One line on the water. `rough` is how unsettled it is, and `pieces` where it is broken.
export function drawLine(g, { from, to, y, size = 1, rough = 0, tall = 1, time, seed = 0, colour, width, pieces = [{ from: 0, to: 1 }] }) {
  const length = to - from;
  const soft = 26 * size;
  const step = Math.max(2.5, 3 * size);
  g.strokeStyle = colour;
  g.lineCap = g.lineJoin = 'round';
  for (const piece of pieces) {
    const last = from + length * piece.to - (piece.closes ? 5 * size : 0);
    const first = from + length * piece.from + (piece.opens ? 5 * size : 0);
    if (last <= first) continue;
    g.beginPath();
    for (let x = first; ; x = Math.min(x + step, last)) {
      const u = (x - from) / size;
      const end = Math.min(1, (x - from) / soft, (to - x) / soft);
      // The waves run the way the river goes.
      const slow = Math.sin(u / 33 + time * .7 + seed);
      const quick = Math.sin(u / 9 + time * 1.3 + seed * 3) * .6 + Math.sin(u / 5.3 - time * 1.7 + seed) * .4;
      g.lineTo(x, y + size * end * end * (3 - 2 * end) * (slow * 6 * tall + quick * rough * 9));
      if (x >= last) break;
    }
    g.lineWidth = width * (piece.beyond ? .55 : 1);
    g.stroke();
  }
}

// Where a line from the past lies. The latest is nearest and the older ones recede towards the
// horizon in the order they came, so time away leaves no gap. From left to right is the day.
export function placeInSea(line, index, { width, horizon, near, edge }) {
  const nearness = 1 / (1 + index * .14);
  const size = .3 + .7 * nearness;
  const full = width - edge * 2;
  const length = Math.max(12 * size, Math.min(1, share(line.seconds / 60)) * full * .86 * size);
  const middle = new Date(line.startsAt + line.seconds * 500);
  const day = ((middle.getHours() + middle.getMinutes() / 60 + 20) % 24) / 24;
  return {
    nearness, size, length,
    left: edge + (full - length) * day,
    y: horizon + 9 + (near - horizon - 9) * nearness,
    // Far out the lines crowd together, so the oldest dissolve into the horizon.
    clear: Math.min(1, (near - horizon) * .14 * nearness ** 2 / 1.2) ** .5,
  };
}

export function drawSea(g, area, lines, { light, time, strength = 1, chosen = null, newest = 1 }) {
  for (let index = lines.length - 1; index >= 0; index -= 1) {
    const line = lines[index];
    const { nearness, size, length, left, y, clear } = placeInSea(line, index, area);
    const alpha = strength * clear * (.45 + .55 * nearness) * (chosen ? (chosen === line ? 1.6 : .3) : 1) * (index ? 1 : newest);
    if (alpha < .012) continue;
    const seed = line.startsAt / 1000 % 97;
    const stroke = { size, time: time * .7, tall: line.felt ? Math.min(1.8, Math.max(.5, line.felt / line.seconds)) ** .7 : 1, rough: .12 };
    // Those who sat with you lie close beside your line.
    for (let other = 0; other < Math.min(6, othersIn(line)); other += 1) {
      const side = other % 2 ? -1 : 1;
      const away = (Math.floor(other / 2) + 1) * 9 * size * side;
      drawLine(g, { ...stroke, from: left + length * .04, to: left + length * .96, y: y + away, seed: seed + other + 1, colour: css(light, Math.min(1, alpha * .42)), width: .6 + 1.1 * size });
    }
    drawLine(g, { ...stroke, from: left, to: left + length, y, seed, colour: css(light, Math.min(1, alpha)), width: .8 + 2.4 * size, pieces: piecesOf(line) });
  }
}

// The line nearest to a touch, if there is one close by.
export function lineAt(x, y, area, lines) {
  let nearest = null;
  let least = 34;
  lines.forEach((line, index) => {
    const place = placeInSea(line, index, area);
    const distance = Math.abs(y - place.y) + Math.max(0, place.left - x, x - place.left - place.length) * .5;
    if (distance < least) { least = distance; nearest = line; }
  });
  return nearest;
}

export function drawNote(g, text, x, y, width, colour) {
  g.font = '16px Commissioner, sans-serif';
  g.fillStyle = colour;
  g.textBaseline = 'middle';
  const wide = g.measureText(text).width;
  const fits = x + 12 + wide < width - 10;
  g.fillText(text, fits ? x + 12 : width - wide - 12, fits ? y : y - 20);
}
