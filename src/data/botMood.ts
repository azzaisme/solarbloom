// Bloombot's battery mood (1 Dec 2026, owner: "make bloombots mood and face colour decrease with battery percentage.
// So 0% is a red sad face"). Its visor face follows its charge in four steps, and the eyes' colour blends smoothly
// from its normal leaf green through amber to red. Eyes only (no mouth), the owner's pick. All data and pure rules:
// BloombotVisuals draws it, BotController feeds it the charge share every frame.

/** the battery moods, fullest first; each is a frame of the visor face sheet (BloombotVisuals FACES) */
export const MOODS = ['happy', 'content', 'tired', 'sad'] as const;
export type BotMood = (typeof MOODS)[number];

export const BOT_MOOD = {
  /**
   * where one mood gives way to the next, as a share of a full charge: happy above 70%, content down to 45%, tired
   * down to 20% (where the charge meter starts to show it is running low, CHARGE.lowShare), sad below that
   */
  below: [0.7, 0.45, 0.2] as readonly number[],
  /** how far past a step the charge must go before the face changes, so it never flickers at a step */
  hold: 0.03,
  /**
   * the eyes' colour by charge share, emptiest first (blended between neighbours): normal leaf green (PALETTE.botGlow)
   * from 60% up, amber at 35%, red when empty
   */
  colours: [
    { at: 0, hex: '#ff3a2e' },
    { at: 0.35, hex: '#ffb43a' },
    { at: 0.6, hex: '#94ff6e' },
  ] as readonly { at: number; hex: string }[],
};

/** The mood for a charge share with no history (the step it falls in). */
export function moodOf(share: number): BotMood {
  const s = Math.max(0, Math.min(1, share));
  const i = BOT_MOOD.below.findIndex((t) => s >= t);
  return MOODS[i < 0 ? MOODS.length - 1 : i];
}

/**
 * The mood for a charge share, given the mood shown now: it changes only once the charge is `hold` past the step
 * (down or up), so a charge sitting on a step keeps one face. Empty is always sad and full always happy.
 */
export function moodFor(share: number, now?: BotMood): BotMood {
  if (!now) return moodOf(share);
  const at = MOODS.indexOf(now);
  const worse = MOODS.indexOf(moodOf(share + BOT_MOOD.hold));
  const better = MOODS.indexOf(moodOf(share - BOT_MOOD.hold));
  if (worse > at) return MOODS[worse];
  if (better < at) return MOODS[better];
  return now;
}

const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];

/** The eyes' colour for a charge share, as 0..1 sRGB: blended between the nearest two of BOT_MOOD.colours. */
export function moodColour(share: number): [number, number, number] {
  const c = BOT_MOOD.colours;
  const s = Math.max(0, Math.min(1, share));
  if (s <= c[0].at) return rgb(c[0].hex);
  for (let i = 1; i < c.length; i++) {
    if (s <= c[i].at) {
      const t = (s - c[i - 1].at) / (c[i].at - c[i - 1].at);
      const a = rgb(c[i - 1].hex);
      const b = rgb(c[i].hex);
      return [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * t) as [number, number, number];
    }
  }
  return rgb(c[c.length - 1].hex);
}
