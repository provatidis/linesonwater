import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { leaveLight, takeLight, wayTo, dawnIsNear } from '../dist/water/light.mjs';
import { coloursAt, brightness, skyHour, moonAge, moonlight } from '../dist/water/hours.mjs';
import { OPEN, STEPS, stepOf, share, neat, drawnLength, drawnFelt, lengthText, spanOf, reach, feltText, memoryOf, whenText } from '../dist/water/measure.mjs';
import { placeInSea, lineAt, breath, moonInWater } from '../dist/water/scene.mjs';
import { carried } from '../dist/water/river.mjs';
import { sunrise, noonNear, placeOf, dawnOn } from '../dist/sit/dawn.mjs';

const MINUTE = 60000;
const DAY = 1440 * MINUTE;

// Every word can be read at every minute of the day, on the water and on the sky.
const contrast = (a, b) => { const [low, high] = [brightness(a), brightness(b)].sort((x, y) => x - y); return (high + .05) / (low + .05); };
const parts = hex => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16));
const css = readFileSync(new URL('../dist/water/water.css', import.meta.url), 'utf8');
const [ink, soft] = ['ink', 'soft'].map(name => parts(css.match(new RegExp(`--${name}: (#\\w{6})`))[1]));
for (let hour = 0; hour < 24; hour += 1 / 60) {
  const { high, water, deep, light, over } = coloursAt(hour);
  assert.ok(contrast(ink, water) >= 4.5 && contrast(soft, water) >= 4.5, `Words on the water at ${hour}`);
  assert.ok(contrast(deep, light) >= 7, `The button at ${hour}`);
  assert.ok(contrast(light, water) >= 4.5, `The line at ${hour}`);
  assert.ok(contrast(over, high) >= 4, `The name on the sky at ${hour}: ${contrast(over, high)}`);
}

// The sun on the page rises and sets with the real one, in every season, and never jumps.
for (const zone of ['Europe/Athens', 'America/New_York', 'Asia/Tokyo', 'Pacific/Auckland', 'America/Sao_Paulo', 'Europe/Oslo', 'Arctic/Longyearbyen', 'Nowhere/Known']) {
  const place = placeOf(zone, Date.UTC(2026, 0, 1));
  for (let month = 0; month < 12; month += 1) {
    const start = Date.UTC(2026, month, 21);
    const { time, sun } = sunrise(place, start + DAY / 2);
    if (sun === 'rises') {
      const noon = noonNear(time + 3 * 60 * MINUTE, place.east);
      assert.ok(Math.abs(skyHour(time, place) - 6) < .1, `${zone} ${month} rises ${skyHour(time, place)}`);
      assert.ok(Math.abs(skyHour(noon, place) - 12.3) < .1, `${zone} ${month} noon`);
      assert.ok(Math.abs(skyHour(noon * 2 - time, place) - 18.6) < .1, `${zone} ${month} sets`);
    }
    let before = null;
    for (let at = start; at < start + DAY; at += 5 * MINUTE) {
      const hour = skyHour(at, place);
      assert.ok(hour >= 0 && hour < 24, `${zone} ${hour}`);
      if (before !== null) { const step = Math.abs(hour - before); assert.ok(Math.min(step, 24 - step) < .75, `${zone} ${month} jumps from ${before} to ${hour}`); }
      before = hour;
    }
  }
}

// The moon is the one outside.
assert.ok(moonlight(moonAge(Date.UTC(2026, 11, 24, 1, 28))) > .98, 'Full on 24 December 2026');
assert.ok(moonlight(moonAge(Date.UTC(2026, 7, 12, 17, 37))) < .02, 'New for the eclipse of 12 August 2026');

// The sun and the moon breathe in and out about six times a minute, longer out than in, and without a jolt.
assert.ok(breath(0) < .001 && breath(4.5) > .999 && breath(10.5) < .001 && breath(-6) > .999);
for (let time = 0; time < 30; time += .03) assert.ok(Math.abs(breath(time + .03) - breath(time)) < .012, `A jolt at ${time}`);

// Half the line is half the time, wherever it is drawn.
for (const minutes of [10, 20, 30]) assert.ok(Math.abs(share(minutes * 2) - share(minutes) * 2) < 1e-9);
for (const minutes of STEPS.filter(step => step <= 60)) assert.equal(drawnLength(share(minutes)), minutes === 1 ? 2 : minutes);
assert.equal(drawnLength(-.2), 1);
assert.equal(drawnLength(1), 60);
assert.equal(drawnLength(1.03), OPEN);
assert.ok(STEPS.every((step, i) => stepOf(step) === i) && stepOf(37) === STEPS.indexOf(40));
assert.deepEqual([1, 25, 60, 75, 120, 205, OPEN].map(lengthText), ['1 minute', '25 minutes', '1 hour', '1 hour 15', '2 hours', '3 hours 25 minutes', 'As long as you like']);

// The river carries a line past without changing it. What is still there is what is left of the
// time, and when the time is over there is nothing left to see.
for (const line of [{ from: 0, to: 366 }, { from: 24, to: 131 }, { from: 390, to: 790 }]) {
  assert.deepEqual(carried(line, 0), line);
  assert.ok(carried(line, 1).to < 0 && carried(line, 2).to === carried(line, 1).to && carried(line, .999).to > -9);
  for (let gone = 0; gone < 1; gone += .1) {
    const { from, to } = carried(line, gone);
    assert.ok(Math.abs(to - from - (line.to - line.from)) < 1e-9 && to > carried(line, gone + .1).to, `Carried evenly at ${gone}`);
    assert.ok(Math.abs(to / line.to - (1 - gone)) < .07, `What is left at ${gone}`);
  }
}

// In still water the moon lies whole, with as much light as it has in the sky, and moving water
// parts it. Whatever the water does, its light stays close to where the moon is.
const heights = Array.from({ length: 200 }, (_, i) => (i + .5) / 200);
for (const age of [.03, .12, .25, .4, .5, .6, .75, .97]) {
  for (const time of [0, 3.7, 60, 4321]) {
    const wide = still => heights.map(v => moonInWater(v, age, still, time)).map(([near, far]) => far - near);
    const lit = wide(1).reduce((sum, width) => sum + width, 0) / 200 / (Math.PI / 2);
    assert.ok(Math.abs(lit - (1 - Math.cos(age * Math.PI * 2)) / 2) < .01, `Light of the moon at ${age}`);
    assert.ok(wide(1).every(width => width > 0) && wide(.25).some(width => width === 0), `Whole or parted at ${age}`);
    for (const still of [0, .25, .6, .9, 1]) {
      for (const v of heights) {
        const [near, far] = moonInWater(v, age, still, time);
        assert.ok(near <= far && near > -1.8 && far < 1.8, `The moon keeps its place at ${age}, ${still}`);
      }
    }
  }
}

// Afterwards there is room to answer longer than it was, and any length can be answered truthfully.
for (let real = 1; real <= 1440; real += 1) {
  assert.ok(reach(real, real) < .75, `${real} has room beside it`);
  assert.equal(feltText(drawnFelt(reach(neat(real), real), real), real), 'You and the clock kept the same time.');
}
assert.equal(drawnFelt(-1, 20), 1);
assert.equal(drawnFelt(2, 20), spanOf(20));
assert.equal(feltText(8, 10), 'It felt like 8. The rest slipped by unnoticed.');
assert.equal(feltText(90, 60), 'It felt like 1 hour 30. It held more than the clock could count.');

// What a line remembers.
const now = new Date(2026, 11, 25, 12).getTime();
const at = (day, hour, year = 2026) => new Date(year, 11, day, hour).getTime();
assert.equal(whenText(at(25, 7), now), 'Today in the morning');
assert.equal(whenText(at(24, 23), now), 'Yesterday at night');
assert.equal(whenText(at(3, 18), now), '3 December in the evening');
assert.equal(whenText(at(3, 14, 2025), now), '3 December 2025 in the afternoon');
assert.deepEqual(memoryOf({ startsAt: at(25, 7), seconds: 600, rests: [300], felt: 420 }, now), ['10 minutes', 'Today in the morning, with a pause. It felt like 7 minutes.']);
assert.deepEqual(memoryOf({ startsAt: at(24, 19), seconds: 1200, id: 'x', people: [[0], [1], [2]], name: 'Maria' }, now), ['20 minutes', 'Yesterday in the evening, together with two others, for Maria.']);
assert.deepEqual(memoryOf({ startsAt: at(25, 7), seconds: 5400 }, now), ['1 hour 30 minutes', 'Today in the morning.']);

// Every line lies on the water, and a touch finds the one it means.
for (const area of [{ width: 390, horizon: 156, near: 490, edge: 24 }, { width: 844, horizon: 78, near: 250, edge: 62 }]) {
  const lines = Array.from({ length: 1000 }, (_, i) => ({ startsAt: now - i * 7.3 * 3600000, seconds: 60 + i * 97 % 9000 }));
  lines.forEach((line, i) => {
    const { left, length, y } = placeInSea(line, i, area);
    assert.ok(left >= area.edge - .1 && left + length <= area.width - area.edge + .1 && y > area.horizon && y <= area.near);
  });
  for (const i of [0, 1, 2, 3]) { const { left, length, y } = placeInSea(lines[i], i, area); assert.equal(lineAt(left + length / 2, y, area, lines), lines[i]); }
  assert.equal(lineAt(area.width / 2, -200, area, lines), null);
}

// Without the internet everything the page needs has to be there, so the list may not fall behind.
const base = new URL('../dist/', import.meta.url);
const read = path => readFileSync(new URL(path, base), 'utf8');
const needed = new Set(['./']);
const follow = path => {
  if (needed.has(path)) return;
  needed.add(path);
  for (const [, to] of read(path).matchAll(/from '([^']+)'/g)) follow(new URL(to, new URL(path, 'http://x/')).pathname.slice(1));
};
const html = read('index.html');
follow('water/water.mjs');
for (const [, path] of html.matchAll(/(?:href|src)="([\w./-]+\.\w+)"/g)) needed.add(path);
for (const [, path] of css.matchAll(/url\(([^)]+)\)/g)) needed.add(`water/${path}`);
for (const { src } of JSON.parse(read('manifest.webmanifest')).icons) needed.add(src);
const kept = [...read('sw.js').match(/FILES = \[([\s\S]*?)\]/)[1].matchAll(/'([^']+)'/g)].map(([, path]) => path);
assert.deepEqual([...kept].sort(), [...needed].sort());
for (const path of kept) assert.ok(existsSync(new URL(path, base)), path);

// The page asks nobody else for anything, and finds every part of itself.
for (const path of kept.filter(name => /^water\/.*\.(mjs|css)$/.test(name)).concat('index.html', 'sw.js')) assert.ok(!/https?:\/\/(?!www\.w3\.org|linesonwater\.com\/)/.test(read(path)), `${path} reaches outside`);
const ids = new Set([...html.matchAll(/ id="(\w+)"/g)].map(([, id]) => id));
for (const [, id] of read('water/water.mjs').matchAll(/\$\('(\w+)'\)/g)) assert.ok(ids.has(id), `#${id}`);

// It is the first page, and the sit page beside it leads back to it.
assert.ok(!html.includes('noindex'));
assert.match(read('sit/index.html'), /href="\.\.\/"/, 'The sit page leads back');

// The sit page finds every part of itself too.
const sitPage = read('sit/index.html');
const sitParts = new Set([...sitPage.matchAll(/ id="([\w-]+)"/g)].map(([, id]) => id));
for (const path of ['sit/sit.mjs', 'sit/gift.mjs', 'sit/page.mjs', 'sit/sky.mjs']) {
  for (const [, id] of read(path).matchAll(/(?:\$|write)\('([\w-]+)'/g)) assert.ok(sitParts.has(id), `${path} looks for #${id}`);
}
for (const [, path] of sitPage.matchAll(/(?:href|src)="([\w./-]+\.\w+)(?:\?\w+)?"/g)) assert.ok(existsSync(new URL(path, new URL('sit/', base))), path);
// The first page offers both ways to sit together, and the sit page knows the one it is asked for.
const ways = [...read('water/water.mjs').matchAll(/visit\('sit\/(#?\w*)'\)/g)].map(([, way]) => way);
assert.deepEqual([...new Set(ways)].sort(), ['', '#dawn']);
for (const way of [...ways.filter(Boolean), '#for']) assert.ok(read('sit/sit.mjs').includes(`location.hash === '${way}'`), `The sit page knows ${way}`);

// A page that asked for one file under two addresses would run it twice, or mix an old copy with a new one.
const asked = new Map();
for (const path of ['sit/index.html', 'sit/sit.mjs', 'sit/gift.mjs', 'sit/sky.mjs', 'sit/water.mjs']) {
  for (const [, file, version = ''] of read(path).matchAll(/(?:from '|src=")([\w./-]+\.mjs)(\?\w+)?/g)) {
    const name = new URL(file, new URL(path, 'http://x/')).pathname;
    assert.equal(asked.get(name) ?? version, version, `${path} asks for ${name}${version}`);
    asked.set(name, version);
  }
}

// A shared link shows a picture and a few words. Whoever shares the first page shares its own
// address, but a sit lies in the last part of its link, and nothing may offer another one instead.
const ADDRESS = 'https://linesonwater.com/';
for (const path of ['index.html', 'sit/index.html']) {
  const picture = read(path).match(/property="og:image" content="([^"]+)"/)[1];
  assert.ok(picture.startsWith(ADDRESS) && existsSync(new URL(`../dist/${picture.slice(ADDRESS.length)}`, import.meta.url)), `${path} shows ${picture}`);
}
assert.ok(read('index.html').includes(`rel="canonical" href="${ADDRESS}"`));
assert.ok(!/rel="canonical"|property="og:url"/.test(read('sit/index.html')), 'A sit is shared by its own link');
assert.ok(read('sit/page.mjs').includes("'linesonwater.com'"), 'Pictures say where they come from');

// During a sit the light fades, but never so far that the lines of the others are lost.
{
  const look = read('sit/look.css');
  const dim = Number(look.match(/--dim: ([\d.]+);/)[1]);
  const night = coloursAt(22.6);
  const dimmed = colour => colour.map((part, i) => part * (1 - dim) + [2, 9, 12][i] * dim);
  assert.ok(look.includes('background: #02090c;') && dim > .3);
  const theirs = night.light.map((part, i) => part * .56 + night.water[i] * .44);
  assert.ok(contrast(dimmed(night.light), dimmed(night.water)) >= 3, 'Your own line in the dusk');
  assert.ok(contrast(dimmed(theirs), dimmed(night.water)) >= 1.8, `The lines of the others in the dusk: ${contrast(dimmed(theirs), dimmed(night.water))}`);
  // Everything that covers the water is as deep as that, and nothing is deeper.
  assert.deepEqual([...look.matchAll(/#night::before \{[^}]*?[ ;]opacity: ([^;]+);/g)].map(([, depth]) => depth), ['0', 'var(--dim)']);
}

// A phone may only sleep through a sit where its bell has been heard from a dark screen.
{
  const [android, iphone] = ['onAndroid', 'onIPhone'].map(name => new RegExp(read('sit/sit.mjs').match(new RegExp(`const ${name} = /(.+?)/\\.test`))[1]));
  const phone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
  const maySleep = agent => android.test(agent) || iphone.test(agent);
  assert.ok(maySleep(`${phone} Version/26.1 Mobile/15E148 Safari/604.1`));
  assert.ok(maySleep('Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36'));
  for (const other of [
    `${phone} Mobile/15E148`,
    `${phone} CriOS/143.0.0.0 Mobile/15E148 Safari/604.1`,
    `${phone} FxiOS/146.0 Mobile/15E148 Safari/605.1.15`,
    `${phone} Version/26.0 EdgiOS/143.0.0.0 Mobile/15E148 Safari/605.1.15`,
    `${phone} Mobile/15E148 [FBAN/FBIOS;FBAV/540.0]`,
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15',
    'Mozilla/5.0 (Android 16; Mobile; rv:146.0) Gecko/146.0 Firefox/146.0',
  ]) assert.ok(!maySleep(other), other);
}

// The invitation for this dawn is there in the hour before sunrise, on every day of the year, and
// only where the time zone says where that is.
{
  const minute = 60000;
  for (const zone of ['Europe/Athens', 'America/New_York', 'Asia/Kolkata', 'Australia/Sydney', 'Pacific/Auckland']) {
    for (let day = 0; day < 365; day += 9) {
      const place = placeOf(zone, now);
      const { time } = dawnOn(new Date(2026, 0, 1 + day, 12).toLocaleDateString('sv'), place);
      const near = [-600, -90, -61, -59, -30, -6, -4, 1, 30, 600].filter(minutes => dawnIsNear(time + minutes * minute, place));
      assert.deepEqual(near, [-59, -30, -6], `${zone} on day ${day}`);
    }
  }
  for (let hour = 0; hour < 24; hour += .5) {
    assert.ok(!dawnIsNear(now + hour * 3600000, { name: null, north: 0, east: 30 }), 'Nobody knows where this is');
    assert.ok(!dawnIsNear(new Date(2026, 11, 21).getTime() + hour * 3600000, { name: 'Far north', north: 78, east: 15 }), 'The sun does not rise');
  }
}

// The light goes along to the next page once, and takes the nearer way.
{
  const kept = new Map();
  globalThis.sessionStorage = { getItem: key => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: key => kept.delete(key) };
  assert.equal(takeLight(), null);
  leaveLight(6.5, 'rgba(1,2,3,1)');
  assert.equal(kept.get('in-flow-hue'), 'rgba(1,2,3,1)');
  assert.equal(takeLight(), 6.5);
  assert.equal(takeLight(), null);
  for (const odd of ['', 'x', '24', '-1']) { kept.set('in-flow-hour', odd); assert.ok([null, 0].includes(takeLight()), odd); }
  assert.equal(wayTo(6.5, 22), 8.5);
  assert.equal(wayTo(22, 6.5), -8.5);
  assert.equal(wayTo(12, 6.5), 5.5);
}

console.log('Water checks passed.');
