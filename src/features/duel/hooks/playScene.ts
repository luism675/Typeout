/** Runs `next` when the scene is over or the player skips it. */
export function playScene(seconds: number, next: () => void) {
  const timer = setTimeout(next, seconds * 1000);
  // Letters don't skip: whoever just lost a round may still be typing its word.
  const onKey = (event: KeyboardEvent) => {
    if (event.repeat || ![' ', 'Enter', 'Escape'].includes(event.key)) return;
    event.preventDefault();
    next();
  };
  window.addEventListener('keydown', onKey);
  return () => {
    clearTimeout(timer);
    window.removeEventListener('keydown', onKey);
  };
}
