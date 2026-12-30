// Halde One entry point: wires store, audio clock, smooth scroll, and all section modules
import {
  registerMotionPlugins,
  createStore,
  initReveals,
  initPlayControls,
  initAddButtons,
} from './core/motion.js';
import { initScroll } from './core/scroll.js';
import { createHaldeSound } from './audio/sound.js';

import { initNav } from './sections/nav.js';
import { initStory } from './sections/story.js';
import { initBuy } from './sections/buy.js';
import { initOwners } from './sections/owners.js';
import { initFooter } from './sections/footer.js';

registerMotionPlugins();

const store = createStore({
  sound: false,
  finish: 'chalk',
  quantity: 1,
  bagCount: 0,
  voicing: 'shelf',
});

const sound = createHaldeSound();
sound.subscribe((s) => {
  store.set({ sound: s.playing });
});

// Single clock: gsap.ticker drives the visual beat envelope
gsap.ticker.add(() => {
  sound.tick();
});

const scroll = initScroll();
const deps = { store, sound, scroll };

initReveals(document);
initPlayControls(document, deps);
initAddButtons(document, deps);

initNav(document.getElementById('site-nav'), deps);
initStory(document.getElementById('design'), deps);
initBuy(document.getElementById('buy'), deps);
initOwners(document.getElementById('owners'), deps);
initFooter(document.querySelector('.footer'), deps);

// Refresh ScrollTrigger once web fonts settle
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => {
    scroll.refresh();
  });
}
