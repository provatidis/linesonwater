// The sound of struck bowls in a quiet hall, worked out in full before it is needed. A phone that had
// to do this while the bell rang fell behind, and the bell crackled. Once it is ready, ringing it
// asks no more of the phone than playing a recording.

// Nothing in the bell is higher than a third of this, so more would only cost time and memory.
export const RATE = 24000;
const SECONDS = 5.5;
const WET = .3;
// How many samples share one step of the hall's answer.
const STEP = 32;

// The hall answers slowly and darkens as it fades. Its noise is always the same, because every other
// noise would favour other tones and make another bell.
let echoes = null;
function hall() {
  if (echoes) return echoes;
  const fine = RATE * 2;
  const length = fine * SECONDS;
  const darken = Math.exp(-.9 / fine);
  const opening = Math.exp(-1 / (.045 * fine));
  const fading = Math.exp(-7.5 / length);
  echoes = [0, 1].map(side => {
    const samples = new Float32Array(length / 2);
    let seed = 77 + side * 1009;
    let low = 0;
    let lower = 0;
    let energy = 0;
    let bright = .32;
    let shut = 1;
    let level = 1;
    for (let i = 0; i < length; i += 1) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      low += (seed / 2147483648 - 1 - low) * (bright + .03);
      lower += (low - lower) * (bright + .13);
      const sample = lower * (1 - shut) * level * Math.min(1, (length - i) / (fine * .4));
      energy += sample * sample;
      samples[i >> 1] += sample;
      bright *= darken;
      shut *= opening;
      level *= fading;
    }
    const share = WET / Math.sqrt(energy);
    return samples.map(sample => sample * share);
  });
  return echoes;
}

// Adds one fading tone and the hall's answer to it. What a hall answers to a steady tone is the same
// tone, stronger or weaker and a little later on each side, and it settles while the echoes come in.
function add([left, right], { frequency, level, ring, attack, start, pan }) {
  const [near, far] = hall();
  const first = Math.round(start * RATE);
  const rise = Math.round(attack * RATE);
  const length = Math.min(left.length - first, Math.round((attack + Math.max(ring, SECONDS)) * RATE));
  const fade = Math.log(1000) / (ring * RATE);
  const turn = 2 * Math.PI * frequency / RATE;
  const [cos, sin, shrink] = [Math.cos(turn), Math.sin(turn), Math.exp(-fade)];
  const sides = [Math.cos((pan + 1) * Math.PI / 4), Math.sin((pan + 1) * Math.PI / 4)];
  // The tone itself, turning and fading, and its mirror, which gathers what the hall answers.
  let x = level * Math.exp(fade * rise);
  let y = 0;
  let mirrorX = 1;
  let mirrorY = 0;
  let [nearX, nearY, farX, farY] = [1, 0, 1, 0];
  // A soft strike wakes the hall softly, so the answer is smoothed twice, more for a slower strike.
  const ease = 1 - Math.exp(-STEP / (attack * .27 * RATE));
  const once = [1, 0, 1, 0];
  const now = [1, 0, 1, 0];
  for (let from = 0; from < length; from += STEP) {
    for (let i = from; i < from + STEP && i < near.length; i += 1) {
      nearX += near[i] * mirrorX;
      nearY += near[i] * mirrorY;
      farX += far[i] * mirrorX;
      farY += far[i] * mirrorY;
      const next = (mirrorX * cos + mirrorY * sin) / shrink;
      mirrorY = (mirrorY * cos - mirrorX * sin) / shrink;
      mirrorX = next;
    }
    let [leftX, leftY, rightX, rightY] = now;
    [nearX, nearY, farX, farY].forEach((sum, k) => {
      once[k] += (sum - once[k]) * ease;
      now[k] += (once[k] - now[k]) * ease;
    });
    const stepLeftX = (now[0] - leftX) / STEP;
    const stepLeftY = (now[1] - leftY) / STEP;
    const stepRightX = (now[2] - rightX) / STEP;
    const stepRightY = (now[3] - rightY) / STEP;
    for (let i = from; i < from + STEP && i < length; i += 1) {
      const open = Math.min(1, (length - i) / (RATE * .5)) * (i < rise ? Math.sin(i / rise * Math.PI / 2) ** 2 : 1);
      left[first + i] += open * sides[0] * (y * leftX + x * leftY);
      right[first + i] += open * sides[1] * (y * rightX + x * rightY);
      leftX += stepLeftX;
      leftY += stepLeftY;
      rightX += stepRightX;
      rightY += stepRightY;
      const next = (x * cos - y * sin) * shrink;
      y = (y * cos + x * sin) * shrink;
      x = next;
    }
  }
}

const flatten = tones => tones.flatMap(({ level, pan, parts, slow = 1, delay = 0 }) =>
  parts.map(part => ({ ...part, level: part.level * level, attack: part.attack * slow, start: delay, pan })));

// The whole bell, for the left and the right. It lets the page breathe every few milliseconds, and
// gives up when nobody needs it any more.
export async function prepare(tones, needed = () => true) {
  const all = flatten(tones);
  const length = Math.ceil(RATE * Math.max(...all.map(({ start, attack, ring }) => start + attack + Math.max(ring, SECONDS))));
  const sides = [new Float32Array(length), new Float32Array(length)];
  let rested = performance.now();
  for (const tone of all) {
    if (performance.now() - rested > 6) {
      await breathe();
      if (!needed()) return null;
      rested = performance.now();
    }
    add(sides, tone);
  }
  return sides;
}
// A timer would be held back while the screen is dark, and a message is not.
const breathe = () => new Promise(resolve => {
  const { port1, port2 } = new MessageChannel();
  port1.onmessage = () => { port1.close(); resolve(); };
  port2.postMessage(null);
});
