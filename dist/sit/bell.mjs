import { RATE, prepare } from './hall.mjs';

export const SEATS = 30;

// Everyone brings a small bronze bowl, and all the bowls belong to one very low note, so that any
// group is in tune together. The first ten seats each have a tone of their own.
const ROOT = 264;
const BOWLS = [
  { ratio: 1, level: 1 },
  { ratio: 2, level: .55 },
  { ratio: 1.5, level: .5 },
  { ratio: 3, level: .3 },
  { ratio: .5, level: .9 },
  { ratio: 2.5, level: .24 },
  { ratio: 4, level: .2 },
  { ratio: 5, level: .11 },
  { ratio: .75, level: .2 },
  { ratio: 6, level: .09 },
];

// Every seat after the tenth pairs with an earlier one, a fraction of a hertz away, and the two
// shimmer together. `ring` is how many seconds the tone takes to fade: the lower the longer.
export function voice(seat) {
  const place = seat % BOWLS.length;
  const round = Math.floor(seat / BOWLS.length);
  const { ratio, level } = BOWLS[place];
  const beat = .28 + place * .09;
  const drift = round === 0 ? 0 : round === 1 ? beat : -beat * .62;
  return {
    frequency: ROOT * ratio + drift,
    level: level * (round === 0 ? 1 : .7),
    ring: 30 * Math.min(1.25, ratio ** -.55),
  };
}

// What sounds when a bowl is struck: its own tone, and above it the overtones of bronze, which are
// weaker and fade sooner. They are tuned to meet the tones of the other bowls.
const OVERTONES = [
  { ratio: 1, level: 1, ring: 1 },
  { ratio: 2.995, level: .38, ring: .5 },
  { ratio: 5.03, level: .11, ring: .26 },
  { ratio: 8.2, level: .03, ring: .1 },
];
const HIGHEST = 4200;

// No bowl is perfectly round, so each of its tones is two, a little apart, and they sway. The second
// starts against the first, which lets the bowl open after the strike instead of falling away.
// In a larger group the overtones step back, and the pairs among the seats do the swaying.
function bowl(seat, people) {
  const { frequency, ring } = voice(seat);
  const parts = [];
  OVERTONES.slice(0, people > 12 ? 2 : 4).forEach((tone, index) => {
    const middle = frequency * tone.ratio;
    if (middle > HIGHEST) return;
    const level = tone.level / (index ? (1 + (middle / 1500) ** 2) * (1 + (people - 1) * .06) : 1);
    const sway = (.31 + .11 * ((seat * 5 + index * 3) % 7)) * (1 + index * .5);
    const attack = .055 / (1 + index * .7);
    parts.push({ frequency: middle - sway / 2, level, ring: ring * tone.ring, attack });
    if (people <= 12 || !index) parts.push({ frequency: middle + sway / 2, level: level * -.32, ring: ring * tone.ring * .8, attack });
  });
  return parts;
}

// The combined strength of the bell, the same for one person as for thirty.
export const STRENGTH = .162;

// How long the bell takes to pass through everyone: about a second for any group,
// and less for the first few people, so that two never sound like an echo.
export function spread(people) {
  return 1.1 * (1 - Math.exp(-(people - 1) / 6));
}

// Takes the seats in the order they lie on the water, yours first. Your tone rings first and
// the others follow outwards, alternating sides, slightly uneven, as people would be.
export function voices(seats) {
  const all = seats.map(seat => ({ ...voice(seat), parts: bowl(seat, seats.length) }));
  const scale = STRENGTH / Math.hypot(...all.flatMap(({ level, parts }) => parts.map(part => part.level * level)));
  const step = seats.length > 1 ? spread(seats.length) / (seats.length - 1) : 0;
  return all.map((tone, index) => ({
    ...tone,
    level: tone.level * scale,
    delay: index * step + (index ? Math.sin(index * 2.4) * step * .25 : 0),
    pan: index === 0 ? 0 : (index % 2 ? -1 : 1) * Math.min(.75, .15 + Math.ceil(index / 2) * .05),
  }));
}

// The same bell from further away, for the end of a sit without the sea: half as strong, and
// slower to open.
export function closing(seats) {
  return voices(seats).map(tone => ({ ...tone, level: tone.level * .5, slow: 2 }));
}

// One person's bowl on its own, barely touched, for when they arrive.
export function greeting(seat, pan = 0) {
  const tone = voice(seat);
  const parts = bowl(seat, 1).map(part => ({ ...part, ring: Math.min(5, part.ring) }));
  return { ...tone, level: .03 + tone.level * .04, ring: 5, parts, slow: 1.5, delay: 0, pan };
}

// Where the bells meet on their way out. The hall around them is already in their sound.
export function createRoom(context, destination) {
  const room = context.createGain();
  room.connect(destination);
  return room;
}

// The last few bells, ready to ring again.
const ready = new Map();
async function bellOf(context, tones, needed) {
  const key = JSON.stringify(tones);
  const known = ready.get(key);
  if (known) return known;
  const sides = await prepare(tones, needed);
  if (!sides) return null;
  const buffer = context.createBuffer(2, sides[0].length, RATE);
  sides.forEach((samples, side) => buffer.getChannelData(side).set(samples));
  ready.set(key, buffer);
  if (ready.size > 3) ready.delete(ready.keys().next().value);
  return buffer;
}

// Prepares the bell at once and lets it ring at its time, or as soon as it is ready. Returns a
// handle that can fade it early, or take it back.
export function strike(context, destination, tones, at) {
  const way = context.createGain();
  way.connect(destination);
  let source = null;
  let wanted = true;
  if (tones.length) bellOf(context, tones, () => wanted).then(buffer => {
    if (!wanted || !buffer) return;
    source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(way);
    source.start(Math.max(at, context.currentTime));
  });
  return {
    fade(seconds = .5) {
      wanted = false;
      const now = context.currentTime;
      way.gain.setValueAtTime(1, now);
      way.gain.linearRampToValueAtTime(0, now + seconds);
      source?.stop(now + seconds + .05);
    },
  };
}
