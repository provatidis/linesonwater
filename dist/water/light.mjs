import { sunrise } from '../sit/dawn.mjs';

const MINUTE = 60000;
const KEY = 'in-flow-hour';

// The light goes along from page to page. The next page begins at the hour where this one was, and
// then finds its own.
export function leaveLight(hour, colour) {
  try {
    sessionStorage.setItem(KEY, String(hour));
    sessionStorage.setItem('in-flow-hue', colour);
  } catch {}
}
export function takeLight() {
  try {
    const left = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    const hour = Number(left);
    return left !== null && hour >= 0 && hour < 24 ? hour : null;
  } catch { return null; }
}

// How far the light has to go from one hour to another, whichever way is nearer.
export const wayTo = (hour, from) => ((hour - from + 36) % 24) - 12;

// In the last hour before the sun comes up, sitting together is an invitation for this dawn. The
// last few minutes are too short to send anyone a link, and where the time zone names no place
// nobody can say when the sun rises.
export function dawnIsNear(now, place) {
  const { time, sun } = sunrise(place, now + 30 * MINUTE);
  const left = time - now;
  return Boolean(place.name) && sun === 'rises' && left >= 5 * MINUTE && left <= 60 * MINUTE;
}
