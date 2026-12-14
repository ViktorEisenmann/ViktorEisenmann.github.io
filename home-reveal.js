/* Progressive enhancement: the complete linked copy remains in the static HTML. */
(() => {
  'use strict';
  const copy = document.querySelector('.impact-copy');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!copy || reduced.matches || !window.requestAnimationFrame) return;
  const words = [];
  let pending = new Set();
  let frame = 0;
  function revealWord(word, delay = 0) {
    word.style.setProperty('--reveal-delay', delay + 'ms');
    word.classList.add('is-revealed');
    pending.delete(word);
  }
  function revealVisible() {
    frame = 0;
    const cutoff = window.innerHeight * 0.95;
    const visible = [];
    // Read all positions before changing styles. Include anything scrolled past.
    for (const word of pending) {
      if (word.getBoundingClientRect().top < cutoff) visible.push(word);
    }
    visible.forEach((word, index) => revealWord(word, Math.min(index * 24, 216)));
    if (!pending.size) stopWatching();
  }
  function schedule() {
    if (!frame && pending.size) frame = requestAnimationFrame(revealVisible);
  }
  function stopWatching() {
    window.removeEventListener('scroll', schedule);
    window.removeEventListener('resize', schedule);
    window.removeEventListener('load', schedule);
  }
  function revealAll() {
    copy.classList.remove('reveal-ready');
    pending.clear();
    stopWatching();
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  }
  try {
    for (const link of copy.querySelectorAll('a.impact-link')) {
      const fragment = document.createDocumentFragment();
      for (const segment of link.textContent.split(/(\s+)/)) {
        if (!segment) continue;
        if (/^\s+$/.test(segment)) {
          fragment.appendChild(document.createTextNode(segment));
        } else {
          const word = document.createElement('span');
          word.className = 'reveal-word';
          word.textContent = segment;
          fragment.appendChild(word);
          words.push(word);
        }
      }
      link.replaceChildren(fragment);
    }
    pending = new Set(words);
    copy.classList.add('reveal-ready');
    // Keyboard navigation must never land on invisible linked text.
    copy.addEventListener('focusin', event => {
      const link = event.target.closest('a.impact-link');
      if (link) link.querySelectorAll('.reveal-word').forEach(word => revealWord(word));
    });
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    window.addEventListener('load', schedule, { once: true });
    window.addEventListener('beforeprint', revealAll);
    if (reduced.addEventListener) reduced.addEventListener('change', event => {
      if (event.matches) revealAll();
    });
    // Give the hidden starting state a paint before the first reveal.
    requestAnimationFrame(schedule);
  } catch (error) {
    revealAll();
  }
})();