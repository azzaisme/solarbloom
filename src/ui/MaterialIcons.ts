import type { ItemId } from '../core/types';

/**
 * E22.6 (#343): material icons for the backpack and the build menu. Each has its own shape as well as its own
 * colour (nothing is told by colour alone): a brick stack, a seed, a coil, a log, a pane, a pot, a cog, a star, a beam.
 * Inline SVG on a 32-unit grid; colours are classes styled from tokens (and a colour-safe set, E22.8).
 */
const BODY: Record<ItemId | 'biomass' | 'unknown', string> = {
  // Scrap: three stacked bricks
  scrap: `<rect x="4" y="18" width="11" height="8" rx="1.5"/><rect x="17" y="18" width="11" height="8" rx="1.5"/><rect x="10" y="8" width="12" height="8" rx="1.5"/>`,
  // Seeds: a seed with a sprout
  seeds: `<path d="M16 28 C8 28 6 20 10 14 C13 10 19 10 22 14 C26 20 24 28 16 28 Z"/><path d="M16 12 C16 6 20 3 26 4 C26 9 22 12 16 12 Z" class="mi-hi"/>`,
  // Copper: a coil of wire
  copper: `<ellipse cx="16" cy="9" rx="10" ry="4" class="mi-ring"/><ellipse cx="16" cy="16" rx="10" ry="4" class="mi-ring"/><ellipse cx="16" cy="23" rx="10" ry="4" class="mi-ring"/>`,
  // Timber: a log, end on
  timber: `<rect x="3" y="10" width="22" height="12" rx="6"/><circle cx="24" cy="16" r="6" class="mi-hi"/><circle cx="24" cy="16" r="2.4" class="mi-cut"/>`,
  // Glass: a pane, with a glint
  glass: `<path d="M16 3 L28 16 L16 29 L4 16 Z"/><path d="M11 13 L16 8 M9 17 L12 14" class="mi-line"/>`,
  // Clay: a pot
  clay: `<path d="M11 5 H21 V8 C27 11 28 22 22 27 H10 C4 22 5 11 11 8 Z"/><path d="M10 5 H22" class="mi-line"/>`,
  // Gears: a cog
  gears: `<path d="M14 3 h4 l1 4 l3 1.4 l3.6 -2 l2.8 2.8 l-2 3.6 l1.4 3 l4 1 v4 l-4 1 l-1.4 3 l2 3.6 l-2.8 2.8 l-3.6 -2 l-3 1.4 l-1 4 h-4 l-1 -4 l-3 -1.4 l-3.6 2 l-2.8 -2.8 l2 -3.6 l-1.4 -3 l-4 -1 v-4 l4 -1 l1.4 -3 l-2 -3.6 l2.8 -2.8 l3.6 2 l3 -1.4 Z" transform="translate(1.6 1.6) scale(.9)"/><circle cx="16" cy="16" r="4.5" class="mi-cut"/>`,
  // Sunstone: an eight-point star
  sunstone: `<path d="M16 2 L19 11 L28 8 L22 16 L28 24 L19 21 L16 30 L13 21 L4 24 L10 16 L4 8 L13 11 Z"/><circle cx="16" cy="16" r="3.4" class="mi-hi"/>`,
  // Steel (E23.8.3.2, mainland only): an I-beam, end on
  steel: `<path d="M5 4 H27 V10 H19.5 V22 H27 V28 H5 V22 H12.5 V10 H5 Z"/><path d="M8 7 H24" class="mi-line"/>`,
  // #925 Stone: two rough stones, one leaning on the other
  stone: `<path d="M3 26 L6 17 L13 14 L19 18 L20 26 Z"/><path d="M15 26 L17 12 L23 7 L29 13 L29 26 Z" class="mi-hi"/><path d="M8 21 L12 19 M21 14 L25 12" class="mi-line"/>`,
  // #925 Sand: a little heap with a scoop in it
  sand: `<path d="M2 27 C6 18 11 13 16 13 C21 13 26 18 30 27 Z"/><circle cx="11" cy="22" r="1" class="mi-dot"/><circle cx="17" cy="19" r="1" class="mi-dot"/><circle cx="21" cy="24" r="1" class="mi-dot"/><path d="M20 4 L16 15" class="mi-line"/><path d="M18 3 C21 1 25 3 23 6 Z" class="mi-hi"/>`,
  // Greens (biomass): a leaf
  biomass: `<path d="M6 26 C4 12 14 4 28 4 C28 18 20 28 6 26 Z"/><path d="M7 25 C13 19 19 13 26 6" class="mi-line"/>`,
  // E23.6.1 components, each its own shape too
  // Wire: a spool with a loose end
  wire: `<rect x="8" y="5" width="16" height="22" rx="3"/><path d="M8 11 H24 M8 16 H24 M8 21 H24" class="mi-line"/><path d="M24 24 C28 24 29 28 26 30" class="mi-line"/>`,
  // Planks: two boards, one across the other
  planks: `<rect x="3" y="8" width="26" height="7" rx="1.5"/><rect x="3" y="18" width="26" height="7" rx="1.5"/><path d="M8 11.5 H13 M18 21.5 H24" class="mi-line"/>`,
  // Glass pane: a framed square with a glint
  glassPane: `<rect x="5" y="5" width="22" height="22" rx="2"/><rect x="9" y="9" width="14" height="14" class="mi-hi"/><path d="M12 19 L19 12" class="mi-line"/>`,
  // Pipe: an elbow
  pipe: `<path d="M4 9 H20 C25 9 26 12 26 16 V28 H18 V18 C18 17 17 17 16 17 H4 Z"/><path d="M4 9 V17 M18 28 H26" class="mi-line"/>`,
  // Motor: a body with a shaft and fins
  motor: `<rect x="4" y="9" width="18" height="16" rx="3"/><rect x="22" y="15" width="7" height="4" class="mi-hi"/><path d="M9 9 V25 M13 9 V25 M17 9 V25" class="mi-line"/>`,
  // Battery cell: a cell with a cap and a plus
  batteryCell: `<rect x="8" y="7" width="16" height="22" rx="3"/><rect x="13" y="3" width="6" height="4" class="mi-hi"/><path d="M16 13 V21 M12 17 H20" class="mi-line"/>`,
  // Sun cell: a gridded cell with a small sun
  sunCell: `<rect x="3" y="9" width="26" height="18" rx="2"/><path d="M12 9 V27 M20 9 V27 M3 18 H29" class="mi-line"/><circle cx="25" cy="7" r="4" class="mi-hi"/>`,
  // E23.5.1 Food: a carrot with its leaves
  food: `<path d="M9 27 C7 25 9 20 13 15 L19 9 L23 13 L17 19 C12 23 11 29 9 27 Z"/><path d="M20 8 C19 4 21 2 23 2 M22 10 C25 8 28 9 30 11 M21 9 C24 5 27 5 28 6" class="mi-line"/><path d="M12 20 L15 21 M15 16 L17 18" class="mi-line"/>`,
  // #785 Apple: an apple with its stalk and a leaf
  apple: `<path d="M16 11 C11 7 4 9 4 17 C4 24 9 29 13 29 C14.5 29 15 28 16 28 C17 28 17.5 29 19 29 C23 29 28 24 28 17 C28 9 21 7 16 11 Z"/><path d="M16 11 C16 8 17 5 19 3" class="mi-line"/><path d="M18 7 C20 3 25 3 26 5 C24 8 20 8 18 7 Z" class="mi-hi"/><circle cx="10" cy="16" r="2" class="mi-hi"/>`,
  // #785 Pear: a pear, narrow at the top, with its stalk and a leaf
  pear: `<path d="M16 6 C13 6 12.5 9 12.5 12 C12.5 15 7 17 7 23 C7 27.5 11 30 16 30 C21 30 25 27.5 25 23 C25 17 19.5 15 19.5 12 C19.5 9 19 6 16 6 Z"/><path d="M16 6 C16 4.5 16.5 3 18 2" class="mi-line"/><path d="M17.5 4.5 C19.5 1.5 24 2 24.5 3.5 C22.5 6 19.5 6 17.5 4.5 Z" class="mi-hi"/><circle cx="11.5" cy="22" r="1.8" class="mi-hi"/>`,
  // #785 Peach: a round peach with its crease and a leaf
  peach: `<path d="M16 8 C9 8 4 13 4 19 C4 25 9.5 29 16 29 C22.5 29 28 25 28 19 C28 13 23 8 16 8 Z"/><path d="M16 9 C13.5 14 13.5 23 16 28.5" class="mi-line"/><path d="M16 8 C17 5 20 3.5 24 4 C23 7.5 19.5 8.5 16 8 Z" class="mi-hi"/><circle cx="9.5" cy="15.5" r="2" class="mi-hi"/>`,
  // #785 Lemon: a lemon, pointed at both ends, with a leaf
  lemon: `<path d="M3.5 18 C5.5 12 10 8 16 8 C22 8 26.5 12 28.5 18 C26.5 24 22 28 16 28 C10 28 5.5 24 3.5 18 Z"/><path d="M3.5 18 L2 18 M28.5 18 L30 18" class="mi-line"/><path d="M16 8 C17 5 20 3.5 24 4 C23 7.5 19.5 8.5 16 8 Z" class="mi-hi"/><circle cx="10" cy="15" r="2" class="mi-hi"/>`,
  // Compost: a heap with crumbs
  compost: `<path d="M3 26 C5 16 11 10 16 10 C21 10 27 16 29 26 Z"/><circle cx="12" cy="19" r="1.6" class="mi-hi"/><circle cx="19" cy="16" r="1.4" class="mi-hi"/><circle cx="21" cy="22" r="1.6" class="mi-hi"/><path d="M16 10 C16 7 18 5 21 5" class="mi-line"/>`,
  // Fertiliser: a tied sack with a drop on it
  fertiliser: `<path d="M11 6 H21 L19 10 C26 13 27 24 23 28 H9 C5 24 6 13 13 10 Z"/><path d="M12 10 H20" class="mi-line"/><path d="M16 15 C18 18 19 20 19 21.5 a3 3 0 0 1 -6 0 C13 20 14 18 16 15 Z" class="mi-hi"/>`,
  // E23.5.4.1 Honey: a round pot with a dipper
  honey: `<path d="M7 12 C5 20 8 28 16 28 C24 28 27 20 25 12 Z"/><path d="M6 12 H26" class="mi-line"/><path d="M19 4 L14 14" class="mi-line"/><circle cx="12" cy="20" r="2" class="mi-hi"/>`,
  // #874 meals from the stove, each its own shape: a steaming bowl, a bowl of leaves and tomatoes, a baking dish, a pie
  soup: `<path d="M3 15 H29 C29 23 23 28 16 28 C9 28 3 23 3 15 Z"/><path d="M3 15 H29" class="mi-line"/><path d="M11 11 C9 8 13 7 11 4 M16 11 C14 8 18 7 16 4 M21 11 C19 8 23 7 21 4" class="mi-line"/><circle cx="10" cy="20" r="1.8" class="mi-hi"/>`,
  salad: `<path d="M3 17 H29 C29 24 23 28 16 28 C9 28 3 24 3 17 Z"/><path d="M5 17 C5 11 10 9 13 12 C14 7 20 7 21 12 C24 9 28 12 27 17" class="mi-hi"/><circle cx="12" cy="15" r="2.6" class="mi-cut"/><circle cx="20" cy="14.5" r="2.6" class="mi-cut"/>`,
  cornBake: `<rect x="3" y="11" width="26" height="15" rx="3"/><rect x="6" y="13.5" width="20" height="10" rx="2" class="mi-hi"/><path d="M10 14 V23 M14 14 V23 M18 14 V23 M22 14 V23" class="mi-line"/><path d="M1 15 H3 M29 15 H31" class="mi-line"/>`,
  pie: `<path d="M2 18 C2 11 9 7 16 7 C23 7 30 11 30 18 L28 24 H4 Z"/><path d="M5 15 L27 15 M5 19 L27 19 M11 9 L9 24 M16 7.5 V24 M21 9 L23 24" class="mi-line"/><path d="M2 22 H30" class="mi-line"/>`,
  // not found yet
  unknown: `<circle cx="16" cy="16" r="12" class="mi-ghost"/><path d="M12 13 a4 4 0 1 1 6 3.4 c-1.6 1 -2 1.8 -2 3.4" class="mi-line"/><circle cx="16" cy="24" r="1.4" class="mi-dot"/>`,
};

export type MaterialIconId = keyof typeof BODY;

/** A material's icon (decorative: the name is always beside it in text). */
export function materialIcon(id: MaterialIconId, size = 32): string {
  return `<svg class="mi mi-${id}" viewBox="0 0 32 32" width="${size}" height="${size}" aria-hidden="true" focusable="false">${BODY[id]}</svg>`;
}

export const MATERIAL_ICON_IDS = Object.keys(BODY) as MaterialIconId[];
