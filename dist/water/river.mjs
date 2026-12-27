import { css } from './hours.mjs';

const TAU = Math.PI * 2;
const LAMP = [255, 208, 146];
const scatter = (i, by) => Math.abs(Math.sin(i * by + by / 37) * 43758.5) % 1;
const between = value => Math.min(1, Math.max(0, value));

// The water is a river that flows from right to left, past whoever sits on this bank, and into the
// sea. A line that has been let go is carried along with it. What can still be seen of it is what
// is left of the time, and when all of it has gone by, the time is over.
const BEYOND = 8;
export function carried({ from, to }, gone) {
  const by = between(gone) * (to + BEYOND);
  return { from: from - by, to: to - by };
}

// What the current carries: small lights, slower the further out they are. `flow` is how far the
// water at `middle` has come. The light of the sun stays where it is while the water moves on.
export function drawCurrent(g, { width, horizon, near }, { middle, flow, colour, time, strength = 1 }) {
  const wide = width + 40;
  const many = Math.min(300, Math.round(90 + width * .12));
  g.fillStyle = css(colour);
  for (let i = 0; i < many; i += 1) {
    const down = .03 + .97 * scatter(i, 219.3) ** 1.15;
    const y = horizon + down * (near - horizon) * 1.25;
    const speed = .1 + .9 * (y - horizon) / (middle - horizon);
    const x = ((scatter(i, 83.1) * wide - flow * speed) % wide + wide) % wide - 20;
    g.globalAlpha = Math.min(1, strength * (.13 + .39 * scatter(i, 47.9)) * (.75 + .25 * Math.sin(time * .9 + i)));
    g.beginPath();
    g.ellipse(x, y + Math.sin(time * .5 + i) * 1.5, .9 + down * 2.4, .6 + down * .7, 0, 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;
}

// The far bank, low and soft, with its shadow on the water. `open` is how far the river has come
// into the sea, from 0 to 1: the bank sinks away downstream first. After dark there are homes on
// it, one light for each, and `homes` says how many are lit.
export function drawBank(g, { width, height, horizon }, { low, water, deep }, { open = 0, homes = 0, hour = 12, time = 0 } = {}) {
  if (open >= 1) return;
  const tall = Math.min(21, Math.max(9, height * .025));
  const stands = x => 1 - between(open * 2.2 - 1.1 * x / width);
  const rise = (x, by) => Math.max(0, stands(x) * tall * (.55 + .27 * Math.sin(x / 71 + by) + .18 * Math.sin(x / 29 + by * 2.3)));
  const ridge = (by, size, base) => {
    g.beginPath();
    g.moveTo(-2, base);
    for (let x = -2; x <= width + 4; x += 4) g.lineTo(x, base + rise(x, by) * size);
    g.lineTo(width + 4, base);
    g.fill();
  };
  for (const [by, mix, size] of [[1.4, .46, -1], [4.2, .16, -.58]]) {
    g.fillStyle = css(water.map((value, i) => value + (low[i] - value) * mix));
    ridge(by, size, horizon + 1);
  }
  g.fillStyle = css(deep, .28);
  ridge(1.4, .6, horizon);

  const dark = between(hour > 12 ? (hour - 19) / 1.4 : (5.5 - hour) / .8);
  if (!dark) return;
  for (let i = 0; i < Math.ceil(homes); i += 1) {
    const x = width * (.1 + .8 * ((.72 + i * .618) % 1));
    const y = horizon - rise(x, 4.2) * .3;
    const glow = dark * between(homes - i) * stands(x);
    const warm = g.createRadialGradient(x, y, 0, x, y, 9);
    warm.addColorStop(0, css(LAMP, .5 * glow));
    warm.addColorStop(1, css(LAMP, 0));
    g.fillStyle = warm;
    g.fillRect(x - 9, y - 9, 18, 18);
    g.fillStyle = css(LAMP, glow);
    g.beginPath();
    g.arc(x, y, 1.4, 0, TAU);
    g.fill();
    for (let down = 1; down < 5; down += 1) {
      g.fillStyle = css(LAMP, glow * (.5 - down * .09) * (.7 + .3 * Math.sin(time * 1.1 + down * 2 + i)));
      g.beginPath();
      g.ellipse(x + Math.sin(time * .6 + down * 1.7 + i) * .8, horizon + 1 + down * 4.2, 1.5, .8, 0, 0, TAU);
      g.fill();
    }
  }
}
