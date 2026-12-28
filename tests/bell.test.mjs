import assert from 'node:assert/strict';
import { SEATS, STRENGTH, voice, voices, closing, greeting, spread } from '../dist/sit/bell.mjs';

const seats = Array.from({ length: SEATS }, (_, seat) => seat);
assert.equal(new Set(seats.map(seat => voice(seat).frequency)).size, SEATS, 'No two seats share exactly the same tone');

const strength = tones => Math.hypot(...tones.flatMap(({ level, parts }) => parts.map(part => part.level * level)));

for (let people = 1; people <= SEATS; people += 1) {
  const tones = voices(seats.slice(0, people));
  assert.equal(tones.length, people);
  // More people make the bell fuller, never stronger.
  assert.ok(Math.abs(strength(tones) - STRENGTH) < 1e-9);
  // Never more tones at once than a phone can carry easily.
  assert.ok(tones.flatMap(({ parts }) => parts).length <= 90);
  // Your tone rings at once and the others follow in turn, never two at the same moment.
  assert.equal(tones[0].delay, 0);
  tones.slice(1).forEach((tone, index) => assert.ok(tone.delay > tones[index].delay));
}

// The bell that ends a sit without the sea is the same one, half as strong.
const last = closing([7, 0, 3]);
assert.deepEqual(last.map(({ frequency, delay }) => [frequency, delay]), voices([7, 0, 3]).map(({ frequency, delay }) => [frequency, delay]));
assert.ok(Math.abs(strength(last) - STRENGTH / 2) < 1e-9);
assert.deepEqual(closing([]), []);

// The bell passes through any real group in about a second.
for (const people of [10, 12, 20, 30]) assert.ok(Math.abs(spread(people) - 1) < .2);

// Your tone belongs to your seat, wherever the others are.
assert.equal(voices([7, 0, 3])[0].frequency, voice(7).frequency);
assert.equal(voices([7])[0].frequency, voices([7, 1, 2, 4])[0].frequency);

// Later seats pair closely with an earlier one, which is what makes the bell shimmer.
for (let seat = 10; seat < SEATS; seat += 1) {
  const apart = Math.abs(voice(seat).frequency - voice(seat % 10).frequency);
  assert.ok(apart > .1 && apart < 1.5);
}
// The first ten bowls all belong to one low note, so that nobody's tone is at odds with another's.
for (let seat = 0; seat < 10; seat += 1) assert.equal(voice(seat).frequency % 66, 0);

// A bowl's own tone is always its strongest, and nothing in it is shrill.
for (const tone of voices(seats.slice(0, 10))) {
  assert.ok(Math.abs(tone.parts[0].frequency - tone.frequency) < 1);
  for (const { frequency, level } of tone.parts) assert.ok(frequency < 4300 && Math.abs(level) <= tone.parts[0].level);
}

// Someone arriving barely touches their own bowl, far softer than the bell.
for (const seat of seats) {
  const tone = greeting(seat);
  assert.equal(tone.frequency, voice(seat).frequency);
  assert.ok(strength([tone]) < STRENGTH * .6 && tone.parts.every(({ ring }) => ring <= 5));
}
console.log('Passed: one tone per seat, equal strength for any group, tones in turn over about a second, and paired voices.');
