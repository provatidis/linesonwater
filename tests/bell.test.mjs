import assert from 'node:assert/strict';
import { SEATS, STRENGTH, voice, voices, closing, greeting, spread } from '../dist/sit/bell.mjs';
import { prepare } from '../dist/sit/hall.mjs';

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
// The bell is ready before it rings: from silence to silence, never too loud, and without a click,
// which would show as a step far steeper than its highest tone can make.
for (const tones of [voices([0]), voices([0, 1, 2, 3, 4]), voices(seats), closing([2, 0, 1]), [greeting(4)]]) {
  const sides = await prepare(tones);
  for (const side of sides) {
    let loudest = 0;
    let steepest = 0;
    side.forEach((sample, i) => {
      loudest = Math.max(loudest, Math.abs(sample));
      steepest = Math.max(steepest, Math.abs(sample - 2 * (side[i - 1] ?? 0) + (side[i - 2] ?? 0)));
    });
    assert.ok(loudest > .005 && loudest < .45, `The loudest moment is ${loudest}`);
    assert.ok(steepest < loudest * .25, `A step of ${steepest} beside ${loudest}`);
    assert.ok(Math.abs(side[0]) < 1e-4 && Math.abs(side.at(-1)) < 1e-4);
  }
}
// It stops working on a bell that nobody needs any more.
assert.equal(await prepare(voices(seats), () => false), null);
console.log('Passed: one bowl per seat, equal strength for any group, tones in turn over about a second, paired voices, and a bell without clicks.');
