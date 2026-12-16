/* Native scroll controls the reading progress; no wheel or touch interception. */
(() => {
  'use strict';
  const copy = document.querySelector('.impact-copy');
  const main = copy?.closest('main');
  const stage = main?.querySelector('.reading-stage');
  const header = document.querySelector('.site-header');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!copy || !main || !stage || reduced.matches || !window.requestAnimationFrame) return;
  const words = [];
  let lines = [], frame = 0, enabled = true, distance = 1;
  let progress = 0, peak = 0, previousTime = 0;
  let maxShift = 0, readingOffset = 0, lineHeight = 32;
  const curve = [1, .60, .40, .10, 0];
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  function opacityAt(ahead) {
    if (ahead <= 0) return 1;
    if (ahead >= 4) return 0;
    const i = Math.floor(ahead);
    return curve[i] + (curve[i + 1] - curve[i]) * (ahead - i);
  }
  function target() {
    const start = main.getBoundingClientRect().top + window.scrollY - (header?.offsetHeight || 0);
    return clamp((window.scrollY - start) / distance, 0, 1) * Math.max(0, lines.length - 1);
  }
  function render() {
    peak = Math.max(peak, progress);
    const last = lines.length - 1;
    // On smaller screens the text follows the reading frontier, not the wheel.
    const i = Math.min(last, Math.floor(progress));
    const next = Math.min(last, i + 1);
    const frontier = lines[i].top + (lines[next].top - lines[i].top) * (progress - i);
    const shift = clamp(frontier - readingOffset, 0, maxShift);
    copy.style.setProperty('--reading-shift', (-shift).toFixed(2) + 'px');
    lines.forEach((line, index) => {
      const opacity = opacityAt(index - peak).toFixed(3);
      if (line.opacity === opacity) return;
      line.opacity = opacity;
      line.words.forEach(word => word.style.setProperty('--reading-opacity', opacity));
    });
  }
  function tick(time) {
    frame = 0;
    if (!enabled || !lines.length) return;
    const goal = target();
    const dt = previousTime ? clamp((time - previousTime) / 1000, .001, .05) : 1 / 60;
    previousTime = time;
    const delta = goal - progress;
    // Limit animation speed independently of wheel acceleration or trackpad flings.
    const maxRate = window.matchMedia('(max-width: 650px)').matches ? 10 : 7;
    const step = Math.min(Math.abs(delta), maxRate * dt);
    progress += Math.sign(delta) * step;
    if (Math.abs(goal - progress) < .002) progress = goal;
    render();
    if (progress !== goal) frame = requestAnimationFrame(tick);
    else previousTime = 0;
  }
  function schedule() {
    if (enabled && !frame) frame = requestAnimationFrame(tick);
  }
  function layout(initial = false) {
    if (!enabled) return;
    const oldCount = Math.max(1, lines.length - 1);
    const previousPeak = peak / oldCount;
    const viewport = window.innerHeight;
    const headerHeight = header?.offsetHeight || 0;
    const height = Math.max(120, viewport - headerHeight);
    main.style.setProperty('--reading-header', headerHeight + 'px');
    main.style.setProperty('--reading-height', height + 'px');
    copy.style.setProperty('--reading-shift', '0px');
    lineHeight = parseFloat(getComputedStyle(copy).lineHeight) || 32;
    const origin = copy.getBoundingClientRect().top;
    const measured = [];
    for (const word of words) {
      const top = word.getBoundingClientRect().top - origin;
      let line = measured[measured.length - 1];
      if (!line || Math.abs(top - line.top) > 3) {
        line = {top, words: [], opacity: null};
        measured.push(line);
      }
      line.words.push(word);
    }
    if (!measured.length) return disable();
    lines = measured;
    const narrow = window.matchMedia('(max-width: 650px)').matches;
    // More physical scroll distance per line; a normal mouse step no longer skips cases.
    const perLine = narrow ? Math.max(105, lineHeight * 2.8) : Math.max(165, lineHeight * 3.5);
    distance = Math.max(1, (lines.length - 1) * perLine);
    main.style.setProperty('--reading-distance', distance + 'px');
    const inset = parseFloat(getComputedStyle(stage).paddingTop) || 0;
    maxShift = Math.max(0, copy.offsetHeight + inset + 28 - height);
    readingOffset = Math.max(0, Math.min(height * .48 - inset, height - inset - lineHeight * 4));
    progress = target();
    peak = initial ? progress : Math.max(progress, clamp(previousPeak, 0, 1) * Math.max(0, lines.length - 1));
    render();
  }
  function resize() { layout(false); }
  function disable() {
    enabled = false;
    main.classList.remove('reveal-active');
    copy.style.removeProperty('--reading-shift');
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    window.removeEventListener('scroll', schedule);
    window.removeEventListener('resize', resize);
  }
  try {
    for (const link of copy.querySelectorAll('a.impact-link')) {
      const fragment = document.createDocumentFragment();
      for (const segment of link.textContent.split(/(\s+)/)) {
        if (!segment) continue;
        if (/^\s+$/.test(segment)) fragment.appendChild(document.createTextNode(segment));
        else {
          const word = document.createElement('span');
          word.className = 'reveal-word';
          word.textContent = segment;
          fragment.appendChild(word);
          words.push(word);
        }
      }
      link.replaceChildren(fragment);
    }
    main.classList.add('reveal-active');
    layout(true);
    window.addEventListener('scroll', schedule, {passive:true});
    window.addEventListener('resize', resize, {passive:true});
    copy.addEventListener('focusin', event => {
      const link = event.target.closest('a.impact-link');
      if (enabled && link && link.matches(':focus-visible')) {
        disable();
        link.scrollIntoView({block:'nearest', behavior:'instant'});
      }
    });
    window.addEventListener('beforeprint', disable);
    reduced.addEventListener?.('change', event => { if (event.matches) disable(); });
  } catch (error) { disable(); }
})();