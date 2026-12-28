import { SEATS, voices, closing, greeting, strike } from './bell.mjs';
import { createSea } from './sea.mjs';
import { createHum } from './hum.mjs';
import { createWater } from './water.mjs?6';
import { createSky } from './sky.mjs?6';
import { STEPS, drawnLength, share } from '../water/measure.mjs';
import { joinRelay } from './relay.mjs';
import { receive } from './gift.mjs?6';
import { ownDawn, keepDawn, dawnOn, dawnNow, journeyOf } from './dawn.mjs';
import { makeSit, makeDawn, noonOn, toHash, fromHash, toGift, fromGift, isName, isWord, endsAt, phaseAt, untilText, lengthText, numberText, peopleText, feltRange, LINES_STAY } from './link.mjs';
import { $, write, show, dayText, openSound, float, share as send, remind, savePicture } from './page.mjs';

const sit = fromHash(location.hash);
const gift = fromGift(location.hash);
const page = location.origin + location.pathname;
addEventListener('hashchange', () => location.reload());

if (gift) receive(gift); else if (sit) attend(sit); else make();

// Making a sit

function make() {
  // The width of the water is an hour, as on the first page.
  const lengths = STEPS.filter(step => step <= 60);
  let minutes = 20;
  let start = '10';
  let dawn = false;
  const sky = createSky();
  const water = createWater($('water'), $('lines'), { lit: true });
  show('making');
  $('length').max = lengths.length - 1;
  function choose(length) {
    minutes = length;
    water.draw(share(minutes));
    write('heading', lengthText(minutes * 60));
    $('length').value = lengths.indexOf(minutes);
    $('length').setAttribute('aria-valuetext', lengthText(minutes * 60));
  }
  const by = steps => choose(lengths[Math.min(lengths.length - 1, Math.max(0, lengths.indexOf(minutes) + steps))]);
  choose(minutes);
  $('less').addEventListener('click', () => by(-1));
  $('more').addEventListener('click', () => by(1));
  $('length').addEventListener('input', () => choose(lengths[Number($('length').value)]));
  onWater(water, () => true, across => choose(drawnLength(Math.min(1, across))));
  const press = (group, chosen) => group.querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', String(button === chosen)));
  function forSomeone() {
    $('for-field').hidden = false;
    $('for').hidden = true;
    $('name').focus();
  }
  $('for').addEventListener('click', forSomeone);
  $('starts').addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    start = button.dataset.start;
    press($('starts'), button);
    $('time-field').hidden = start !== 'time';
    $('time-error').textContent = '';
    if (start === 'time') {
      if (!$('time').value) {
        const next = new Date(Math.ceil((Date.now() + 300000) / 3600000) * 3600000);
        $('time').value = new Date(next - next.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
      }
      $('time').focus();
    }
  });

  // The next sunrise is today's until the sun is up. After it come the one that follows and any other.
  const dayAfter = days => { const day = new Date(); day.setDate(day.getDate() + days); return isoDay(day); };
  const next = ownDawn('', dayAfter(0)).time > Date.now() ? 0 : 1;
  const mornings = $('mornings').querySelectorAll('button');
  mornings[0].textContent = next ? 'Tomorrow' : 'This morning';
  mornings[1].textContent = next ? weekday(noonOn(dayAfter(2))) : 'Tomorrow';
  $('morning').value = dayAfter(next);
  function chooseMorning() {
    $('time-error').textContent = '';
    write('rises', $('morning').value ? risesText($('morning').value) : '');
  }
  chooseMorning();
  $('morning').addEventListener('input', chooseMorning);
  $('mornings').addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    press($('mornings'), button);
    const other = button === mornings[2];
    $('morning').hidden = !other;
    if (other) $('morning').focus(); else $('morning').value = dayAfter(next + [...mornings].indexOf(button));
    chooseMorning();
  });

  // The two ways to sit together. At sunrise the sun comes up here, and the second line follows
  // yours down the river, because the light reaches everyone at their own time.
  function begins(atSunrise) {
    dawn = atSunrise;
    write('detail', dawn ? 'Everyone at their own sunrise, so the sit follows the light around the world.' : 'Everyone at the same time, each in their own home. One river, one bell.');
    write('starts-label', dawn ? 'Which morning?' : 'When does it begin?');
    write('other-way', dawn ? 'At the same time' : 'Each at sunrise');
    $('starts').hidden = dawn;
    $('time-field').hidden = dawn || start !== 'time';
    $('dawn-field').hidden = !dawn;
    $('time-error').textContent = '';
    if (!sky.past) water.beside(dawn ? .16 : 0);
    sky.showSunrise(dawn);
  }
  begins(location.hash === '#dawn');
  $('other-way').addEventListener('click', () => {
    begins(!dawn);
    history.replaceState(null, '', dawn ? '#dawn' : location.pathname);
    write('announcement', $('detail').textContent);
  });
  $('make').addEventListener('submit', event => {
    event.preventDefault();
    const startsAt = dawn ? ($('morning').value ? ownDawn('', $('morning').value).time : NaN)
      : start === 'time' ? new Date($('time').value).getTime() : Date.now() + Number(start) * 60000;
    if (!(startsAt > Date.now()) || startsAt > Date.now() + 60 * 86400000) {
      $('time-error').textContent = !dawn ? 'Choose a time in the next two months.'
        : $('morning').value === isoDay(new Date()) ? 'Today the sun has already risen where you are. Choose another morning.' : 'Choose a morning in the next two months.';
      if (dawn) { press($('mornings'), mornings[2]); $('morning').hidden = false; }
      $(dawn ? 'morning' : 'time').focus();
      return;
    }
    const name = $('name').value.trim().replace(/\s+/g, ' ');
    if (name && !isName(name)) {
      $('name-note').textContent = 'Just a name, beginning with a letter.';
      $('name').focus();
      return;
    }
    location.hash = toHash(dawn ? makeDawn($('morning').value, minutes, name) : makeSit(startsAt, minutes, name));
  });
  if (location.hash === '#for') forSomeone();
}

// A finger or a mouse draws on the water, and one touch is enough for a line up to there.
function onWater(water, may, draw) {
  const zone = $('water');
  const to = event => draw(water.shareAt(event.clientX - zone.getBoundingClientRect().left));
  let from = null;
  zone.addEventListener('pointerdown', event => { from = [event.clientX, event.clientY]; });
  zone.addEventListener('pointermove', event => {
    if (!from || !may()) return;
    if (from !== true && Math.abs(event.clientX - from[0]) > 6) { from = true; zone.setPointerCapture(event.pointerId); }
    if (from === true) to(event);
  });
  zone.addEventListener('pointerup', event => { if (from && from !== true && may()) to(event); from = null; });
  zone.addEventListener('pointercancel', () => { from = null; });
}

// A day as a date field writes it, on the local calendar.
function isoDay(date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(part => String(part).padStart(2, '0')).join('-');
}

// Attending a sit, or sitting later with the lines of those who did

const SETTLING = 16000;

function attend({ id, startsAt: start, dawn, minutes, name }) {
  // A sit at dawn has no single start. It begins for each person at their own sunrise.
  let sunrise = dawn ? ownDawn(id, dawn) : null;
  let firstStart = dawn ? sunrise.time : start;
  let firstEnding = endsAt({ startsAt: firstStart, minutes });
  let startsAt = firstStart;
  let ending = firstEnding;
  const length = lengthText(minutes * 60);
  const together = name ? `for ${name}` : 'together';
  const seconds = minutes * 60;
  const recede = Math.min(40, seconds * .3);
  let clockOffset = 0;
  let view = '';
  let seated = false;
  let seatedAt = 0;
  let stoodUp = false;
  let mine = null;
  let present = [];
  let reached = null;
  let full = false;
  let felt = null;
  let answers = new Map();
  let waitingWords = [];
  const words = new Map();
  // Everyone who was there when the silence came. They stay on the water when they close the page.
  let sitters = null;
  let slept = false; // whether this phone may have missed who came and went before the end
  // The lines left by everyone who has sat here, with their age in days.
  let echoes = new Map();
  let echoing = false;
  const newcomer = !pastSits().length;
  const cameLater = () => startsAt > firstStart;
  const clock = () => Date.now() + clockOffset;
  const journey = dawn ? journeyOf(dawn) : null;
  const passing = () => Boolean(dawn) && clock() < journey.ends;
  // At dawn nobody's time runs on without you, so you always get the full length.
  const missed = () => clock() >= (dawn ? firstStart : firstEnding);

  const sky = createSky();
  if (sunrise?.sun === 'rises') sky.risesAt(sunrise.time);
  const water = createWater($('water'), $('lines'));

  let token;
  try { token = sessionStorage.getItem(`in-flow-seat-${id}`); } catch {}
  token ||= crypto.randomUUID();
  try { sessionStorage.setItem(`in-flow-seat-${id}`, token); } catch {}

  // A phone that runs short of memory may close a sleeping page. Whoever sat there still sat.
  const SITTING = `in-flow-sitting-${id}`;
  let unfinished = null;
  try { unfinished = JSON.parse(sessionStorage.getItem(SITTING)); } catch {}
  function rememberSitting(sitting) {
    unfinished = sitting;
    try { if (sitting) sessionStorage.setItem(SITTING, JSON.stringify(sitting)); else sessionStorage.removeItem(SITTING); } catch {}
  }

  // Afterwards the page can be closed and opened again, and the sit is still there.
  const kept = recall(id);
  if (kept) {
    seated = true;
    ({ seat: mine, seatedAt, startsAt, felt } = kept);
    ending = endsAt({ startsAt, minutes });
    sitters = kept.people.map(([seat]) => seat);
    for (const [seat, long, word] of kept.people) {
      if (long !== null) answers.set(seat, long);
      if (word) words.set(seat, word);
    }
  }

  // Sound. Everything is placed ahead of time on the audio clock, so that the bell and the
  // silence arrive when they should even if the page is slow to wake.

  let audio = null;
  let room = null;
  let sea = null;
  let bell = null;
  let lastBell = null;
  let lateBell = null;
  let hum = null;
  let anchor = 0;
  let nextGreeting = 0;

  async function readyAudio() {
    const sound = await openSound();
    if (sound) ({ audio, room } = sound);
    return Boolean(sound);
  }
  const onAudio = moment => audio.currentTime + (moment - clock()) / 1000;
  const drift = () => audio.currentTime - clock() / 1000;

  // While you sit you hear the sea, and the silence after it is the end. Or you hear nothing but the
  // bell, which then comes back softly to end the sit.
  let withSea = true;
  try { withSea = localStorage.getItem('in-flow-sit-sound') !== 'bell'; } catch {}
  function renderSound() {
    $('with-sea').setAttribute('aria-pressed', String(withSea));
    $('bell-only').setAttribute('aria-pressed', String(!withSea));
    write('quiet-sea', withSea ? 'Quiet the sea' : 'Bring back the sea');
    $('sounds').hidden = !audio || view !== 'here';
    $('quiet-sea').hidden = !audio;
  }
  function chooseSound(sea) {
    withSea = sea;
    try { localStorage.setItem('in-flow-sit-sound', sea ? 'sea' : 'bell'); } catch {}
    renderSound();
    // Brought back in the middle of a sit, the sea returns soon after the touch that asked for it.
    compose(clock() < startsAt ? undefined : 3);
    update();
  }
  $('with-sea').addEventListener('click', () => {
    chooseSound(true);
    // A few seconds of it, unless the bell is about to ring.
    if (startsAt - clock() > 8000) sea?.listen();
  });
  $('bell-only').addEventListener('click', () => chooseSound(false));
  $('quiet-sea').addEventListener('click', () => { chooseSound(!withSea); stir(); });

  function compose(riseFor = Math.min(14, seconds * .2)) {
    if (!seated || kept || audio?.state !== 'running') return;
    const now = clock();
    anchor = drift();
    if (now < startsAt) {
      bell?.fade(.05);
      bell = strike(audio, room, voices(water.seats()), onAudio(startsAt));
    }
    if (now < ending) {
      lastBell?.fade(.05);
      lastBell = null;
      if (withSea) {
        sea ??= createSea(audio, audio.destination);
        sea.gather(water.seats(), now < startsAt ? .5 : 5);
        sea.plan({ riseAt: onAudio(startsAt + 3000), riseFor, fallAt: onAudio(ending) - recede, fallFor: recede });
      } else {
        sea?.hush(2);
        lastBell = strike(audio, room, closing(water.seats()), onAudio(ending));
      }
      // If your eyes are still closed well after the end, your own tone calls you softly.
      lateBell?.fade(.05);
      lateBell = strike(audio, room, [greeting(mine)], onAudio(ending + 45000));
      (hum ??= createHum(audio)).last((ending + 45000 - now) / 1000);
    }
  }

  function greet(seat) {
    if (audio?.state !== 'running') return;
    const order = water.seats();
    const index = Math.max(0, order.indexOf(seat));
    const at = Math.max(audio.currentTime + .02, nextGreeting);
    nextGreeting = at + .13;
    strike(audio, room, [greeting(seat, index ? voices(order)[index].pan : 0)], at);
  }

  function hush() {
    bell?.fade(1);
    lastBell?.fade(.05);
    lateBell?.fade(.05);
    sea?.hush(2);
    hum?.stop();
    bell = lastBell = lateBell = null;
  }

  let wakeLock = null;
  async function stayAwake() {
    try { wakeLock ??= await navigator.wakeLock?.request('screen'); wakeLock?.addEventListener('release', () => { wakeLock = null; }); } catch {}
  }
  function mayRest() { wakeLock?.release().catch(() => {}); wakeLock = null; }
  // While you sit your phone may sleep, where that has been tried: in Chrome and its relatives on
  // Android, and in Safari on an iPhone that lets a page say its sound is meant to go on. Elsewhere,
  // as in a page opened inside another app, the page may be stopped with the screen, and its bell
  // with it. A sit at dawn keeps the screen on for its light.
  const onAndroid = /Android.*Chrome\//.test(navigator.userAgent);
  const onIPhone = /iPhone.*Version\/[\d.]+ Mobile\/\w+ Safari\/[\d.]+$/.test(navigator.userAgent) && Boolean(navigator.audioSession);
  const sleeps = (onAndroid || onIPhone) && !dawn;
  const mayDarken = () => sleeps && view === 'sitting' && audio?.state === 'running';

  // The others

  function gather() {
    const shown = new Set(sitters ?? present);
    if (mine !== null) shown.add(mine);
    if (felt !== null) for (const seat of answers.keys()) shown.add(seat);
    const before = new Map([...echoes].filter(([seat]) => !shown.has(seat)));
    water.gather([...shown, ...before.keys()], mine, before);
    sky.homes(present.filter(seat => seat !== mine).length);
  }

  const relay = joinRelay(id, {
    // A phone that is half asleep hears the time late, so during a sit the clock is left alone.
    clock(offset) { if (view !== 'sitting') clockOffset = offset; },
    reach(now) {
      reached = now;
      if (view === 'telling') $('stay-note').hidden = !now;
      update();
    },
    echoes(lines) {
      echoes = new Map(lines);
      gather();
      compose();
      if (kept) tell();
      if (name && view === 'telling') offer();
      update();
    },
    seats(seats, afresh) {
      const before = present;
      present = seats;
      if (afresh && slept && sitters) {
        slept = false;
        sitters = [...new Set([...sitters.filter(seat => echoes.has(seat)), ...seats])];
      }
      gather();
      const phase = phaseAt({ startsAt, minutes }, clock());
      if (seated && phase === 'arriving') {
        const arrived = seats.filter(seat => !before.includes(seat) && seat !== mine);
        arrived.forEach(greet);
        if (arrived.length) $('announcement').textContent = 'Someone has arrived.';
        compose();
      } else if (seated && phase === 'sitting') {
        if (withSea) sea?.gather(water.seats(), 6); else compose();
      }
      update();
    },
    seat(seat) {
      const first = mine === null;
      mine = seat;
      gather();
      if (first && view === 'here') greet(seat);
      compose();
    },
    full() {
      full = true;
      seated = false;
      mine = null;
      hush();
      mayRest();
      gather();
      update();
    },
    felt(all) {
      answers = new Map(all.map(({ seat, seconds: long }) => [seat, long]));
      if (felt !== null) { gather(); tell(); }
    },
    word(seat, word) {
      hear(seat, word);
    },
  });

  function hear(seat, word) {
    // While you still sit, a word belongs to the people it was left among.
    if (seated && !kept && clock() < ending) return;
    if (name) words.set(seat, word);
    if (view !== 'telling') {
      if (view === 'asking') waitingWords.push([seat, word]);
      return;
    }
    float(water, seat, word);
    if (name) { offer(); keep(); }
  }

  // Taking and leaving a seat

  $('take-seat').addEventListener('click', async () => {
    await readyAudio();
    renderSound();
    stayAwake();
    if (missed()) settleAmongEchoes();
    seated = true;
    stoodUp = false;
    seatedAt = unfinished?.startsAt === startsAt ? unfinished.seatedAt : clock();
    rememberSitting({ startsAt, seatedAt });
    takeSeat();
  });
  function takeSeat() {
    relay.sit(token);
    update(true);
    // Without the others, you still have a seat of your own.
    setTimeout(() => {
      if (!seated || mine !== null) return;
      mine = Array.from({ length: SEATS }, (_, seat) => seat).find(seat => !echoes.has(seat)) ?? 0;
      gather();
      if (view === 'here') greet(mine);
      compose();
    }, 1500);
  }
  // The sit is over, but its lines are still here: you get the same length, beginning shortly.
  function settleAmongEchoes() {
    echoing = true;
    startsAt = clock() + SETTLING;
    ending = endsAt({ startsAt, minutes });
    token = crypto.randomUUID();
    try { sessionStorage.setItem(`in-flow-seat-${id}`, token); } catch {}
    rippling = slept = false;
    sitters = null;
  }
  function stand() {
    echoing = false;
    startsAt = firstStart;
    ending = firstEnding;
    seated = false;
    stoodUp = true;
    mine = null;
    rememberSitting(null);
    relay.rise();
    hush();
    mayRest();
    gather();
    update(true);
  }
  $('stand').addEventListener('click', stand);
  $('leave').addEventListener('click', stand);

  let settling;
  function stir() {
    $('night').classList.add('stirred');
    clearTimeout(settling);
    settling = setTimeout(() => $('night').classList.remove('stirred'), 5000);
  }
  $('night').addEventListener('pointerup', event => { if (event.target === $('night')) stir(); });
  for (const type of ['pointerdown', 'keydown']) {
    addEventListener(type, () => {
      if (clock() >= ending) { lateBell?.fade(.05); lateBell = null; }
      if (seated && audio && audio.state !== 'running') readyAudio().then(ready => ready && compose());
    });
  }
  document.addEventListener('visibilitychange', () => {
    if (!seated || kept) return;
    if (document.hidden) { if (clock() < ending) relay.hold(); return; }
    if (clock() < ending) {
      if (view === 'sitting') stir();
      if (!mayDarken()) stayAwake();
      audio?.resume().then(compose, () => {});
    } else {
      lateBell?.fade(.05);
      lateBell = null;
    }
  });
  // Closing the page is leaving. A phone that only sleeps never gets here.
  addEventListener('pagehide', () => { rememberSitting(null); relay.goodbye(); });

  for (const button of [$('share'), $('share-again')]) {
    button.addEventListener('click', () => send({
      title: name ? `Sit for ${name}` : 'Sit quietly together',
      // It has to answer "what is that?" for someone who has never been here.
      text: `${passing() ? `Let’s sit quietly ${together}, ${length}, each of us at our own sunrise, on ${dayText(noonOn(dawn))}. One bell to begin and one to end.`
        : !missed() ? `Let’s sit quietly ${together}, ${length}, ${isToday() ? 'today ' : ''}${when()}. Everyone at home, one bell to begin and one to end.`
        : `${length} of quiet ${together}, whenever you like. The lines of those who sat are still there.`} No app, no account.`,
      url: page + location.hash,
    }, button));
  }

  $('remind').addEventListener('click', () => remind({ id, startsAt, minutes, title: `${name ? `Sit for ${name}` : 'Sit together'}${dawn ? ' at dawn' : ''}`, url: page + location.hash }));

  // Your own sunrise

  function riseAt(found) {
    sunrise = keepDawn(id, found);
    if (sunrise.sun === 'rises') sky.risesAt(sunrise.time);
    if (seated) return;
    startsAt = firstStart = found.time;
    ending = firstEnding = endsAt({ startsAt, minutes });
    update();
  }
  // How the search for it is going: 'looking', 'found', 'refused' or 'lost'.
  let search = '';
  function byHand(why) {
    search = why;
    $('own-dawn').value = new Date(firstStart - new Date(firstStart).getTimezoneOffset() * 60000).toISOString().slice(11, 16);
    $('dawn-by-hand').hidden = false;
    update();
    $('dawn-by-hand').scrollIntoView({ block: 'nearest' });
  }
  // The light takes two minutes to fade when the sit begins, and less after a touch. A sit of a few
  // minutes has its own measure.
  for (const [name, time] of [['length', seconds], ['dusk', Math.min(120, seconds * .4)], ['again', Math.min(45, seconds * .25)]]) document.body.style.setProperty(`--${name}`, `${time}s`);
  if (dawn) {
    document.body.classList.add('dawn');
    $('dawn-help').hidden = false;
    $('find-dawn').addEventListener('click', () => {
      if (!navigator.geolocation) { byHand('lost'); return; }
      search = 'looking';
      update();
      navigator.geolocation.getCurrentPosition(({ coords }) => {
        search = 'found';
        $('dawn-by-hand').hidden = true;
        riseAt(dawnOn(dawn, { north: coords.latitude, east: coords.longitude }));
      }, ({ code }) => byHand(code === 1 ? 'refused' : 'lost'), { maximumAge: 86400000, timeout: 15000 });
    });
    $('own-dawn').addEventListener('change', () => {
      const time = new Date(`${dawn}T${$('own-dawn').value}`).getTime();
      if (!Number.isFinite(time)) return;
      search = 'set';
      riseAt({ time, sun: 'rises' });
    });
  }
  const place = () => sunrise.name ? `in ${sunrise.name}` : 'where you are';
  function dawnText(until) {
    const where = place()[0].toUpperCase() + place().slice(1);
    const soon = until === 'in a moment' ? until : `${until}, ${when()}`;
    return sunrise.sun === 'below' ? `${where} the sun stays below the horizon that day. You sit when it comes closest, ${soon}.`
      : sunrise.sun === 'above' ? `${where} the sun never sets that day. You sit when it is lowest, ${soon}.`
      : sunrise.name || sunrise.exact ? `${where} the sun rises ${soon}.`
      : `Your browser doesn't say where you are, so this is a guess: the sun rises ${soon}.`;
  }
  const dawnToday = () => new Date(firstStart).toDateString() === new Date(clock()).toDateString();
  function passedText() {
    if (!dawnToday()) return `This dawn was on ${dayText(noonOn(dawn))}. `;
    if (!sunrise.name && !sunrise.exact) return 'The sun has probably risen where you are. ';
    return sunrise.sun === 'rises' ? `The sun rose ${place()} at ${timeText(firstStart)}. ` : 'Your time in this dawn has passed. ';
  }
  // Where the dawn is at this moment, looked up once a minute.
  let dawnIs = '';
  let lookedAt = -Infinity;
  function whereDawnIs() {
    const now = clock();
    if (Math.abs(now - lookedAt) >= 60000) { lookedAt = now; dawnIs = now < journey.begins ? `This dawn begins over the Pacific ${untilText(journey.begins - now)}.` : dawnNow(now); }
    return dawnIs;
  }

  // Returning

  const range = feltRange(minutes);
  Object.assign($('felt'), { min: range.min, max: range.max, step: range.step });
  $('felt').value = range.min;
  $('felt').setAttribute('aria-valuetext', 'Not answered yet');
  let guess = null;
  $('felt').addEventListener('input', () => {
    guess = Number($('felt').value);
    water.draw(guess / range.max * share(60));
    $('felt').setAttribute('aria-valuetext', lengthText(guess));
    $('answer').disabled = false;
    update();
  });
  onWater(water, () => view === 'asking', across => {
    $('felt').value = across / share(60) * range.max;
    $('felt').dispatchEvent(new Event('input'));
  });
  // Someone who came late sat for less than the others, so their time is theirs alone.
  const late = () => seatedAt > startsAt + 60000;
  const sat = () => late() ? Math.max(range.step, Math.round((ending - seatedAt) / 1000 / range.step) * range.step) : seconds;
  $('ask').addEventListener('submit', event => {
    event.preventDefault();
    if ($('answer').disabled) return;
    felt = Number($('felt').value);
    if (late()) answers = new Map([[mine, felt]]);
    else {
      answers.set(mine, felt);
      relay.felt(felt);
    }
    gather();
    update(true);
    tell();
    waitingWords.splice(0).forEach(([seat, word]) => float(water, seat, word));
  });

  function tell() {
    const actual = lengthText(sat());
    water.showFelt(answers, sat(), actual);
    water.draw();
    const different = new Set(answers.values()).size;
    // Coming back to a sit, the first thing to know is that others have been here since.
    const since = kept ? [...echoes.keys()].filter(seat => !kept.people.some(([one]) => one === seat)).length : 0;
    write('heading', since ? `${peopleText(since)} ${since === 1 ? 'has' : 'have'} sat with your ${kept.people.length === 1 ? 'line' : 'lines'} since` : `It was ${actual}`);
    write('detail', `${since ? `It was ${actual}. ` : ''}It felt like ${lengthText(felt)} to you.` + (answers.size < 2 ? ''
      : different === 1 ? ' It felt the same to everyone here.'
      : ` The same ${sat() === 60 ? 'minute' : actual}, ${numberText(different)} different lengths.`));
    if (name) offer();
    $('stay-note').hidden = !reached;
    write('stay-text', passing() && !cameLater() ? `${whereDawnIs()} Whoever it reaches next will sit with your line too, and it stays for ${LINES_STAY} days.`
      : cameLater() || dawn ? `Whoever comes next will sit with your line too, for ${LINES_STAY} days.`
      : `Someone missed it? The same link stays open, and they can sit with your ${water.seats().length === 1 ? 'line' : 'lines'}. Each line stays for ${LINES_STAY} days.`);
    keep();
  }

  // When the sit was for someone, it can be given to them.

  const people = () => water.seats().map(seat => [seat, answers.get(seat) ?? null, words.get(seat) ?? '']);
  function offer() {
    const all = people();
    const link = page + toGift({ startsAt, dawn: cameLater() ? undefined : dawn, minutes, people: all.map(([seat, , word]) => [seat, word]) });
    $('see-gift').href = link;
    const spoken = all.filter(([, , word]) => word).length;
    const lines = all.length === 1 ? 'your line' : `${numberText(all.length)} lines`;
    const left = spoken ? `, ${numberText(spoken)} ${spoken === 1 ? 'word' : 'words'}` : '';
    write('give-note', all.length === 1 ? `A page with ${lines}${left} and your bell.`
      : `A page with your ${lines}${left} so far, and the bell you make together. ${cameLater() ? `${name} may already have one from before you came.` : "It's enough if one of you sends it."}`);
    return link;
  }
  if (name) {
    $('giving').hidden = false;
    $('give').textContent = `Give it to ${name}`;
    $('save-picture').className = 'plain';
    $('word-label').textContent = `Leave one word for ${name}, if you like`;
    $('word-note').textContent = `It floats for a minute, and goes with what you give ${name}.`;
    $('give').addEventListener('click', () => send({ title: 'For you', text: 'This is for you.', url: offer() }, $('give')));
  }

  // Your own sea stays in this browser, together with everything else the app remembers.
  function keep() {
    if (kept) return;
    try {
      const others = pastSits().filter(one => one.id !== id);
      const lines = [...answers].filter(([seat]) => seat !== mine).map(([, long]) => long);
      const sitting = { id, startsAt, seconds: sat(), felt, lines, seat: mine, seatedAt, people: people(), ...(name && { name }) };
      localStorage.setItem('in-flow-sea', JSON.stringify([...others, sitting].slice(-1000)));
    } catch {}
  }
  $('word-form').addEventListener('submit', event => {
    event.preventDefault();
    const word = $('word').value.trim();
    if (!isWord(word)) {
      $('word-note').textContent = 'Just one word, in letters.';
      $('word').focus();
      return;
    }
    if (reached) relay.word(word); else hear(mine, word);
    $('word-form').hidden = true;
    $('announcement').textContent = `Your word is on the water: ${word}`;
  });

  $('save-picture').addEventListener('click', () => {
    const everyone = water.seats().length;
    const day = dawn && !cameLater() ? `at dawn, ${dayText(startsAt)}` : dayText(startsAt);
    const backdrop = (context, place) => sky.backdrop(context, place, { time: startsAt, dawn: Boolean(dawn) && !cameLater() });
    savePicture(water.picture(name
      ? { title: `${peopleText(everyone)} sat for ${name}`, detail: `${length}, ${day}`, backdrop }
      : { title: `${lengthText(sat())}${everyone > 1 ? ', together' : ''}`, detail: day[0].toUpperCase() + day.slice(1), backdrop }), startsAt, '#dbe7e4');
  });
  $('another').addEventListener('click', () => { location.href = location.pathname; });

  // What is on the page right now

  const isToday = () => new Date(startsAt).toDateString() === new Date().toDateString();
  function when() {
    const date = new Date(startsAt);
    const time = timeText(startsAt);
    return isToday() ? `at ${time}` : `${new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long' }).format(date)} at ${time}`;
  }

  function update(focus = false) {
    const now = clock();
    const phase = kept ? 'over' : phaseAt({ startsAt, minutes }, now);
    const next = phase === 'arriving' ? (seated ? 'here' : 'arriving')
      : phase === 'sitting' ? (seated ? 'sitting' : dawn ? 'over' : 'begun')
      : seated && mine !== null ? (felt === null ? 'asking' : 'telling') : 'over';
    if (phase === 'over' && seated && mine !== null && !sitters) {
      sitters = present;
      slept = document.hidden || !reached;
      gather();
      if (!kept) relay.sat();
    }
    const until = untilText(startsAt - now);
    const ahead = startsAt - now > 900000;
    if (next === 'arriving') {
      write('heading', stoodUp ? 'You left quietly' : 'Your place is waiting');
      write('detail', dawn ? `${length} ${together}, each at your own sunrise. ${dawnText(until)}`
        : `${length} of quiet ${together}, everyone at home. It begins ${until === 'in a moment' ? until : `${until}, ${when()}`}.`);
    } else if (next === 'here') {
      write('heading', 'You’re here');
      write('detail', until === 'in a moment' ? 'The bell rings in a moment. Let your eyes close.' : `Settle in. The bell rings ${sunrise?.sun === 'rises' ? 'with the sunrise, ' : ''}${until}, ${when()}.`);
    } else if (next === 'sitting') {
      write('heading', 'Sitting');
      write('detail', withSea ? 'The silence will tell you when it ends.' : 'The bell will come back softly when it ends.');
    } else if (next === 'begun') {
      write('heading', stoodUp ? 'You left quietly' : 'The sit has begun');
      write('detail', stoodUp ? 'The others are still sitting. Your place is here if you want it.' : `${length} of quiet ${together}. You can still join.`);
    } else if (next === 'asking') {
      write('heading', guess === null ? 'How long did that feel?' : lengthText(guess));
      write('detail', guess === null ? 'Draw a line as long as it felt.' : 'Draw it again if you like.');
    } else if (next === 'over') {
      const before = echoes.size;
      const now = present.filter(seat => !echoes.has(seat)).length;
      write('heading', stoodUp ? 'You left quietly' : before ? `${peopleText(before)} sat here${name ? ` for ${name}` : ''}` : dawn ? 'Your dawn has passed' : 'This sit has ended');
      write('detail', (dawn ? passedText() : '') + (before ? `Their ${before === 1 ? 'line is' : 'lines are'} still on the water. Sit the same ${minutes === 1 ? 'minute' : length}, and yours will come after ${before === 1 ? 'it' : 'them'}.`
        : reached === null ? 'Looking for the lines of those who sat here.'
        : `${reached ? (dawn && dawnToday() ? 'No lines are on the water yet' : 'No lines are left on the water') : "You can't sense those who sat here right now"}, but you can still sit here for ${length}.`)
        + (now === 0 ? '' : now === 1 ? ` Someone is ${dawn ? '' : 'sitting '}here now.` : ` ${peopleText(now)} are ${dawn ? '' : 'sitting '}here now.`));
    }
    // Whoever has sat before knows what this is.
    write('what', !newcomer || stoodUp ? ''
      : next === 'arriving' ? 'One bell begins it, one bell ends it. In between, meditate or just be still. No app, no account.'
      : ['begun', 'over'].includes(next) ? 'Meditate or just be still, until one bell ends it. No app, no account.' : '');
    write('take-seat', next === 'over' ? (echoes.size ? 'Sit with them' : 'Sit here')
      : next === 'begun' ? (stoodUp ? 'Come back quietly' : 'Join quietly') : 'Take your seat');
    $('take-seat').disabled = full;
    if (['arriving', 'here', 'begun', 'over'].includes(next)) {
      write('note', full ? 'Every place in this sit is taken.'
        : next === 'over' ? ''
        : reached === false ? "You can't sense the others right now. The sit still begins on time."
        : next === 'arriving' && ahead && !dawn ? 'You can close this page now, and open the link again a few minutes before.'
        : next === 'here' && !audio ? 'Sound is unavailable in this browser. The sit will still begin and end on time.'
        : next === 'here' && ahead ? 'There’s still time. Open the link again a few minutes before, or keep this page open, with the sound on.'
        : next === 'here' && sleeps ? 'Keep this page open, with the sound on. The light fades slowly, and your phone may go to sleep. Wake it or touch the water to see what is left, to change the sound or to leave.'
        : next === 'here' ? 'Keep this page open, with the sound on. The light fades slowly. Touch the water to see what is left, to change the sound or to leave.' : '');
    }
    $('remind').hidden = next !== 'arriving' || startsAt - now < 1800000;
    if (dawn) {
      const early = echoes.size;
      const where = passing() ? whereDawnIs() : '';
      const about = next === 'arriving' && early ? `${peopleText(early)} ${early === 1 ? 'has' : 'have'} sat with this dawn already.` : '';
      $('wave').hidden = !['arriving', 'here', 'over'].includes(next) || echoing || !(about || where);
      write('wave', [about, where].filter(Boolean).join(' '));
      // Time zones are wide, so your own sunrise may still be ahead when the guess has passed.
      const tooLate = now > firstStart + 10800000;
      write('find-text', {
        looking: 'Looking for where you are…',
        found: `Found it. ${sunrise.sun === 'rises' ? `The sun rises at ${timeText(firstStart)} where you are.` : 'Your time in this dawn is above.'}`,
        refused: "This page isn't allowed to see your location. You can set your sunrise yourself instead.",
        lost: "Your location couldn't be found just now. You can set your sunrise yourself instead.",
        set: 'Your sunrise is set.',
      }[search] ?? (sunrise.exact ? '' : `${sunrise.name ? `Not in ${sunrise.name}? ` : ''}Your location never leaves this page.`));
      write('find-dawn', ['refused', 'lost'].includes(search) ? 'Try again' : sunrise.exact ? 'Find my sunrise again' : 'Find my own sunrise');
      $('find-dawn').hidden = search === 'looking';
      if (tooLate) $('dawn-by-hand').hidden = true;
      $('find-note').hidden = tooLate;
    }
    // The river carries everyone's line past while they sit, and has carried it all by at the bell.
    water.carry(['sitting', 'begun'].includes(next) ? Math.min(1, Math.max(0, (now - startsAt) / (ending - startsAt))) : ['asking', 'telling'].includes(next) ? 1 : 0);
    if (next === view) return;
    const before = view;
    view = next;
    show(view);
    if (echoing) $('share').hidden = true;
    renderSound();
    if (['sitting', 'asking', 'telling'].includes(view) && !kept) write('note', '');
    if (view === 'sitting') {
      if (before === 'begun') compose();
      relay.hold();
      // Once the page is dark there is nothing left to see, and the phone can go to sleep.
      setTimeout(() => { if (mayDarken()) mayRest(); }, 15000);
    }
    if (view === 'sitting') sky.begin(startsAt, ending, Boolean(dawn)); else sky.end();
    if (view === 'asking') { $('night').classList.remove('stirred'); mayRest(); water.draw(null); }
    if (focus || before) $('heading').focus({ preventScroll: true });
    if (before) scrollTo({ top: 0 });
  }

  let rippling = false;
  function tick() {
    const now = clock();
    if (seated && !rippling && startsAt - now < 400 && startsAt > now) {
      rippling = true;
      setTimeout(() => { if (seated) water.ring(voices(water.seats())); }, startsAt - now);
    }
    // After an interruption the audio clock lags behind, and everything ahead has to be placed again.
    if (seated && audio?.state === 'running' && now < ending && Math.abs(drift() - anchor) > .35) compose();
    update();
  }
  if (kept) {
    $('word-form').hidden = true;
    gather();
  }
  const over = unfinished && endsAt({ startsAt: unfinished.startsAt, minutes });
  if (!kept && over && clock() >= over && clock() < over + 21600000) {
    ({ startsAt, seatedAt } = unfinished);
    ending = over;
    echoing = startsAt > firstStart;
    seated = slept = true;
    takeSeat();
  }
  update();
  if (kept) tell();
  setInterval(tick, 200);
}

function weekday(time) {
  return new Intl.DateTimeFormat('en', { weekday: 'long' }).format(time);
}
// The time zone only guesses the sunrise, and so close that everyone knows when to set an alarm.
function risesText(morning) {
  const { time, sun, name } = ownDawn('', morning);
  const noon = noonOn(morning);
  const day = Math.abs(noon - Date.now()) < 6 * 86400000 ? weekday(noon) : dayText(noon);
  const about = `at about ${timeText(time)}`;
  return sun === 'below' ? `On ${day} the sun stays below the horizon where you are. You sit when it comes closest, ${about}.`
    : sun === 'above' ? `On ${day} the sun never sets where you are. You sit when it is lowest, ${about}.`
    : name ? `On ${day} the sun rises ${about} where you are.`
    : `Your browser doesn't say where you are, so this is a guess: on ${day} the sun rises ${about}.`;
}
function timeText(time) {
  return new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' }).format(time);
}
function pastSits() {
  try { return JSON.parse(localStorage.getItem('in-flow-sea')) ?? []; } catch { return []; }
}
function recall(id) {
  return pastSits().find(one => one.id === id && one.people) ?? null;
}
