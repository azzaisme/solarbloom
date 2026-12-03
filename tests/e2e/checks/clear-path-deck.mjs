// The clear-path checks (tests/e2e/checks/clear-path.mjs) on the Deck: 1280 × 800, its graphics (?gfx=deck), and the
// interface at 150%.
import { clearPath } from './clear-path.mjs';

export default clearPath({
  topic: 'clear-path-deck',
  about: 'The clear-path goal card, guide line and counts on the Deck at 150% interface size, clear of the rest of the screen.',
  viewport: { width: 1280, height: 800 },
  query: 'gfx=deck',
  pct: 150,
});
