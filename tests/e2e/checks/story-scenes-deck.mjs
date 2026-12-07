// #976: the conversation scene checks (story-scenes.mjs) on the Steam Deck: 1280 × 800, its graphics (?gfx=deck)
// and the interface at 150%.
import { storyScenes } from './story-scenes.mjs';

export default storyScenes({
  topic: 'story-scenes-deck',
  about: 'Meeting Pylon on the Steam Deck preset: 1280 × 800, Deck graphics, the interface at 150%.',
  viewport: { width: 1280, height: 800 },
  query: 'gfx=deck',
  settings: { uiScale: 150 },
});
