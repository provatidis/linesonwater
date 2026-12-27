// A phone with a dark screen soon puts silent pages to sleep, and their bell with them. So a page
// that has a bell to ring keeps sounding: forty hertz, sixty decibels below full, which no phone
// speaker can play and no ear would notice.
export function createHum(audio) {
  let tone = null;
  return {
    // Goes on until a little after the bell, or until it is stopped when no time was chosen.
    last(seconds) {
      if (!tone) {
        const own = tone = audio.createOscillator();
        const level = audio.createGain();
        own.frequency.value = 40;
        level.gain.setValueAtTime(0, audio.currentTime);
        level.gain.linearRampToValueAtTime(.0015, audio.currentTime + 1);
        own.connect(level).connect(audio.destination);
        own.start();
        own.addEventListener('ended', () => { if (tone === own) tone = null; });
      }
      tone.stop(audio.currentTime + (Number.isFinite(seconds) ? seconds + 30 : 864000));
    },
    stop() { tone?.stop(audio.currentTime + 1); },
  };
}
