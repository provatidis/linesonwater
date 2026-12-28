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
    felt: STRENGTH * .175 / Math.sqrt(seats.length),
    delay: index * step + (index ? Math.sin(index * 2.4) * step * .25 : 0),
    pan: index === 0 ? 0 : (index % 2 ? -1 : 1) * Math.min(.75, .15 + Math.ceil(index / 2) * .05),
  }));
}

// The same bell from further away, for the end of a sit without the sea: half as strong, and
// slower to open.
export function closing(seats) {
  return voices(seats).map(tone => ({ ...tone, level: tone.level * .5, felt: 0, slow: 2 }));
}

// One person's bowl on its own, barely touched, for when they arrive.
export function greeting(seat, pan = 0) {
  const tone = voice(seat);
  const parts = bowl(seat, 1).map(part => ({ ...part, ring: Math.min(5, part.ring) }));
  return { ...tone, level: .03 + tone.level * .04, ring: 5, parts, felt: 0, slow: 1.5, delay: 0, pan };
}

// A quiet hall around the bowls. It answers slowly and darkens as it fades. Its noise is always the
// same, because every other noise would favour other tones and make another bell.
export function createRoom(context, destination) {
  const seconds = 5.5;
  const rate = context.sampleRate;
  const length = Math.floor(rate * seconds);
  const darken = Math.exp(-.9 / rate);
  const opening = Math.exp(-1 / (.045 * rate));
  const fading = Math.exp(-7.5 / (seconds * rate));
  const impulse = context.createBuffer(2, length, rate);
  for (let channel = 0; channel < 2; channel += 1) {
    const samples = impulse.getChannelData(channel);
    let seed = 77 + channel * 1009;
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
      samples[i] = lower * (1 - shut) * level * Math.min(1, (length - i) / (rate * .4));
      energy += samples[i] * samples[i];
      bright *= darken;
      shut *= opening;
      level *= fading;
    }
    const share = 1 / Math.sqrt(energy);
    for (let i = 0; i < length; i += 1) samples[i] *= share;
  }
  const input = context.createGain();
  const reverb = context.createConvolver();
  const wet = context.createGain();
  reverb.normalize = false;
  reverb.buffer = impulse;
  wet.gain.value = .3;
  input.connect(destination);
  input.connect(reverb).connect(wet).connect(destination);
  return input;
}

// The touch of the felt on the bronze, a short breath of low noise.
const touches = new WeakMap();
function touch(context) {
  if (!touches.has(context)) {
    const buffer = context.createBuffer(1, Math.floor(context.sampleRate * .16), context.sampleRate);
    const samples = buffer.getChannelData(0);
    let low = 0;
    for (let i = 0; i < samples.length; i += 1) {
      const time = i / context.sampleRate;
      low += (Math.random() * 2 - 1 - low) * .06;
      samples[i] = low * Math.sin(Math.min(1, time / .012) * Math.PI / 2) ** 2 * Math.exp(-time / .022);
    }
    touches.set(context, buffer);
  }
  return touches.get(context);
}

// A strike never begins at an edge: it leaves silence slowly and slows down again at the top.
const OPENING = Array.from({ length: 12 }, (_, i) => (i + 1) / 12).map(share => [share, Math.sin(share * Math.PI / 2) ** 2]);

// Strikes each bowl after its own delay and returns a handle that can fade them early.
export function strike(context, destination, tones, at) {
  const bus = context.createGain();
  bus.connect(destination);
  const sources = [];
  for (const { level, pan, parts, felt = 0, slow = 1, delay = 0 } of tones) {
    const start = at + delay;
    let way = bus;
    if (context.createStereoPanner) {
      way = context.createStereoPanner();
      way.pan.value = pan;
      way.connect(bus);
    }
    for (const part of parts) {
      const osc = context.createOscillator();
      const gain = context.createGain();
      const top = level * part.level;
      const full = start + part.attack * slow;
      osc.frequency.value = part.frequency;
      gain.gain.setValueAtTime(0, start);
      for (const [share, height] of OPENING) gain.gain.linearRampToValueAtTime(top * height, start + part.attack * slow * share);
      gain.gain.exponentialRampToValueAtTime(top * .001, full + part.ring);
      osc.connect(gain).connect(way);
      osc.start(start);
      osc.stop(full + part.ring);
      sources.push(osc);
    }
    if (felt) {
      const noise = context.createBufferSource();
      const gain = context.createGain();
      noise.buffer = touch(context);
      gain.gain.value = felt;
      noise.connect(gain).connect(way);
      noise.start(start);
      sources.push(noise);
    }
  }
  return {
    fade(seconds = .5) {
      const now = context.currentTime;
      bus.gain.setValueAtTime(1, now);
      bus.gain.linearRampToValueAtTime(0, now + seconds);
      for (const source of sources) {
        try { source.stop(now + seconds + .05); } catch {}
      }
    },
  };
}
