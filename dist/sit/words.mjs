// A few words that someone leaves on their line: as many as fit on it, in letters, emoji and simple
// signs, and nothing that could be an address. The relay checks the same.
export const ROOM = 40;
export const isWords = text => /^(?=.*[\p{L}\p{N}\p{Extended_Pictographic}])[\p{L}\p{M}\p{N}\p{Extended_Pictographic}\p{Emoji_Modifier}\u200d\ufe0f .,;:!?'’"“”«»()·…–—+&-]{1,40}$/u.test(text);
export const tidy = text => text.trim().replace(/\s+/g, ' ');

// Writes words above the lines they belong to, where they stay for as long as the page is open.
export function createWriting(water, container) {
  const written = new Map();

  function place() {
    for (const [seat, span] of written) {
      span.style.top = `${water.heightOf(seat)}px`;
      span.style.left = `${water.middleOf(seat, span.offsetWidth)}px`;
    }
  }
  new ResizeObserver(place).observe(container);

  return {
    // `words` holds what each seat has left. Somebody's words come up slowly, once, and then stay.
    show(words) {
      for (const [seat, span] of written) if (words.get(seat) !== span.textContent) { span.remove(); written.delete(seat); }
      for (const [seat, text] of words) {
        if (written.has(seat)) continue;
        const span = document.createElement('span');
        span.className = 'stays';
        span.textContent = text;
        container.append(span);
        written.set(seat, span);
      }
      place();
    },
  };
}
