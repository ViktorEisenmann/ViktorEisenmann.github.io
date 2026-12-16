/* Progressive enhancement: the complete linked copy remains in the static HTML. */
(() => {
  'use strict';
  const copy = document.querySelector('.impact-copy');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!copy || reduced.matches || !window.requestAnimationFrame) return;
  const words = [];
  const main = copy.closest('main');
  let pending = new Set();
  let frame = 0;
  function revealWord(word, delay = 0) {
    word.style.setProperty('--reveal-delay', delay + 'ms');
    word.classList.add('is-revealed');
    pending.delete(word);
  }
  function revealVisible() {
    frame = 0;
    const viewport = window.innerHeight;
    const headerBottom = document.querySelector('.site-header')?.getBoundingClientRect().bottom || 0;
    const lineHeight = parseFloat(getComputedStyle(copy).lineHeight) || 32;
    const narrow = window.matchMedia('(max-width: 650px)').matches;
    const cutoff = Math.max(viewport * (narrow ? 0.36 : 0.255), headerBottom + lineHeight * 1.1, copy.getBoundingClientRect().top + lineHeight * 0.65);
    const atEnd = window.scrollY + viewport >= document.documentElement.scrollHeight - 2;
    // Keep just a short continuation hint below the reading line.
    const fadeRange = Math.min(viewport * 0.24, lineHeight * 1.9);
    const visible = [];
    const previews = [];
    // Read positions before writing styles; ignore animation transforms.
    for (const word of pending) {
      const rect = word.getBoundingClientRect();
      const top = (rect.top + rect.bottom) / 2;
      if (atEnd || top < cutoff) {
        visible.push(word);
      } else {
        const t = Math.max(0, Math.min(1, (top - cutoff) / fadeRange));
        const opacity = 1 - t * t * (3 - 2 * t);
        previews.push([word, opacity]);
      }
    }
    for (const [word, opacity] of previews) {
      word.style.setProperty('--preview-opacity', opacity.toFixed(3));
    }
    visible.forEach((word, index) => revealWord(word, Math.min(index * 24, 168)));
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
    if (main) main.classList.remove('reveal-runway');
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
    if (main) main.classList.add('reveal-runway');
    // Keyboard navigation must never land on invisible linked text.
    copy.addEventListener('focusin', event => {
      const link = event.target.closest('a.impact-link');
      if (link && link.matches(':focus-visible')) link.querySelectorAll('.reveal-word').forEach(word => revealWord(word));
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