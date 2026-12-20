/** Seed packet illustrations for the three empty save slots. No garden type is selected here. */
export function gardenStamp(slot: number): string {
  const flower = (x: number, y: number, scale: number, petals: number, tint: string, light: string) =>
    `<g transform="translate(${x} ${y}) scale(${scale})">
      ${Array.from({length: petals}, (_, i) => `<ellipse cy="-12" rx="${petals > 9 ? 4.5 : 7}" ry="11" fill="${i % 2 ? light : tint}" transform="rotate(${360*i/petals})"/>`).join('')}
      <circle r="8" fill="var(--sun-edge)"/><circle cy="-1.5" r="6.5" fill="var(--sun)"/>
      <path d="M-4 -3q3 -3 7 -2" fill="none" stroke="var(--sun-soft)" stroke-width="2" stroke-linecap="round"/></g>`;
  const heads = [
    flower(83, 43, 1.18, 13, 'var(--sun)', 'var(--sun-soft)') + flower(50, 66, .56, 10, 'var(--paper)', 'var(--paper)'),
    flower(75, 48, .95, 8, 'var(--bloom)', 'var(--clay-soft)') + flower(113, 62, .75, 7, 'var(--bloom)', 'var(--clay-soft)'),
    flower(66, 49, .86, 6, 'var(--sky)', 'var(--sky-soft)') + flower(105, 57, .97, 7, 'var(--sky)', 'var(--sky-soft)') + flower(88, 29, .47, 6, 'var(--sky)', 'var(--sky-soft)'),
  ];
  const stems = ['M85 106Q92 87 83 43M85 106Q80 82 50 66','M85 106Q66 76 75 48M85 106Q89 72 113 62','M85 106Q82 67 66 49M85 106L105 57M85 106Q101 70 88 29'];
  return `<svg aria-hidden="true" class="t-garden-stamp" viewBox="0 0 170 140">
    <circle cx="85" cy="70" r="61" fill="var(--leaf-soft)"/>
    <circle cx="85" cy="70" r="55" fill="none" stroke="var(--paper)" stroke-width="2"/>
    <ellipse cx="85" cy="111" rx="45" ry="6" fill="var(--leaf)" opacity=".17"/>
    <path d="${stems[slot-1]}" fill="none" stroke="var(--leaf-ink)" stroke-width="3"/>
    <path d="M85 108Q64 109 39 85Q74 79 85 108M85 107Q90 81 135 77Q124 110 85 107" fill="var(--leaf)"/>
    <path d="M85 108Q63 104 39 85Q62 92 85 108M85 107Q104 90 135 77Q113 97 85 107" fill="var(--leaf-hi)"/>
    ${heads[slot-1]}
    <path d="M85 98q10 -7 22 2l-4 10H67l-5 -10q10 -7 23 -2" fill="var(--clay)"/>
    <path d="M59 100L85 97L110 100" fill="none" stroke="var(--low)" stroke-width="5" stroke-linecap="round"/>
    <path d="M27 41l2 7 6 2-6 2-2 7-2-7-6-2 6-2zM141 47l2 8 6 2-6 2-2 8-2-8-6-2 6-2z" fill="var(--sun)"/>
  </svg>`;
}
