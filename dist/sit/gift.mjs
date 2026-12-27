import { voices, strike } from './bell.mjs';
import { createSky } from './sky.mjs?5';
import { createWater } from './water.mjs?5';
import { lengthText, peopleText, noonOn } from './link.mjs';
import { $, write, show, dayText, openSound, float, savePicture } from './page.mjs';

const FIRST_LINE = 1200;
const BETWEEN_WORDS = 2400;

// What someone finds when others have sat for them. The bright line is theirs, and everyone
// who sat gathers around it.
export function receive({ startsAt, dawn, minutes, people }) {
  const seats = people.map(([seat]) => seat);
  const words = people.filter(([, word]) => word);
  const length = lengthText(minutes * 60);
  const together = `${peopleText(seats.length)} sat for you`;
  if (dawn) startsAt = noonOn(dawn);
  const day = dayText(startsAt).replaceAll(' ', '\u00a0');

  document.title = 'For you — Lines on Water';
  write('heading', together);
  write('detail', `${length} of silence, ${dawn ? 'around the dawn of' : 'on'} ${day}. The bright line is you.`);
  show('gift');
  // It opens in the light of the hour in which they sat.
  const sky = createSky({ time: startsAt, dawn });

  const water = createWater($('water'), $('lines'), { lit: true });
  const pause = Math.min(700, 6000 / seats.length);
  seats.forEach((_, index) => setTimeout(() => water.gather(seats.slice(0, index + 1), null), FIRST_LINE + index * pause));

  // The words keep coming, a few at a time and well apart, for as long as the page is open.
  function release() {
    if (!document.hidden) words.forEach(([seat, word], index) => setTimeout(() => float(water, seat, word, .18 + (index * .618 % 1) * .64), index * BETWEEN_WORDS));
    setTimeout(release, Math.max(words.length * BETWEEN_WORDS, 20000));
  }
  if (words.length) {
    setTimeout(release, FIRST_LINE + seats.length * pause + 600);
    $('announcement').textContent = `Words they left for you: ${words.map(([, word]) => word).join(', ')}.`;
  }

  let bell = null;
  $('hear').addEventListener('click', async () => {
    const sound = await openSound();
    const tones = voices(seats);
    if (sound) {
      bell?.fade(1.5);
      bell = strike(sound.audio, sound.room, tones, sound.audio.currentTime + .05);
    } else write('note', 'Sound is unavailable in this browser.');
    water.ring(tones);
  });
  $('save-gift').addEventListener('click', () => savePicture(water.picture({ title: together, detail: `${length}, ${dawn ? 'around the dawn of ' : ''}${dayText(startsAt)}`, words, backdrop: (context, place) => sky.backdrop(context, place, { time: startsAt, dawn }) }), startsAt, '#dbe7e4'));
  $('pass-on').addEventListener('click', () => { location.hash = 'for'; });
}
