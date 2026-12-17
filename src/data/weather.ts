/**
 * E23.7.2 (#396): the weather. Every kind helps one part of the farm and challenges another; nothing it does ever
 * destroys anything. Starting values for tuning (E23 rule 9). Replaces E21.21's "rain doubles water income".
 *
 * The weather is one kind per game day, chosen at dawn from the seed and the day, so the forecast at the house is
 * always right about tomorrow.
 */
export type WeatherKind = 'sunny' | 'cloudy' | 'rain' | 'wind' | 'storm' | 'fog' | 'snow';
export const WEATHER_KINDS: readonly WeatherKind[] = ['sunny', 'cloudy', 'rain', 'wind', 'storm', 'fog', 'snow'];

export interface WeatherEffects {
  /** share of solar output (times the time of day) */
  solar: number;
  /** wind turbine share, 0 … 1: turbines turn only on windy days and in storms (E23.3 uses it as given) */
  wind: number;
  /** rain falling: water into ponds and reservoirs, and planters watered, in units of a day's steady rain (0 = dry) */
  rain: number;
  /** how fast planters dry out (1 = normal) */
  planterDrying: number;
  /** share of a pond's water lost to the sun over a game day */
  evaporation: number;
  /** how fast restoring ground blooms (1 = normal) */
  bloomSpeed: number;
  /** biomass gathered per take (1 = normal): blown leaves on windy days */
  gatherBonus: number;
  /** salvage piles blown full at once at the start of the day (storms) */
  blowsInSalvage: boolean;
  /** chances over the day that lightning trips a power pole (reset with one press; nothing is lost) */
  lightning: number;
  /** how far the view reaches (1 = normal) */
  view: number;
  /** fog-only finds and fauna are out */
  fogFinds: boolean;
  /** how grey the sky is, 0 clear … 1 storm (presentation) */
  overcast: number;
}

export const WEATHER: Record<WeatherKind, WeatherEffects> = {
  sunny: { solar: 1, wind: 0, rain: 0, planterDrying: 1.5, evaporation: 0.05, bloomSpeed: 1, gatherBonus: 1, blowsInSalvage: false, lightning: 0, view: 1, fogFinds: false, overcast: 0 },
  cloudy: { solar: 0.8, wind: 0, rain: 0, planterDrying: 1, evaporation: 0, bloomSpeed: 1, gatherBonus: 1, blowsInSalvage: false, lightning: 0, view: 1, fogFinds: false, overcast: 0.45 },
  rain: { solar: 0.35, wind: 0, rain: 1, planterDrying: 0, evaporation: 0, bloomSpeed: 1.5, gatherBonus: 1, blowsInSalvage: false, lightning: 0, view: 0.8, fogFinds: false, overcast: 0.7 },
  wind: { solar: 0.9, wind: 0.85, rain: 0, planterDrying: 1.2, evaporation: 0, bloomSpeed: 1, gatherBonus: 2, blowsInSalvage: false, lightning: 0, view: 1, fogFinds: false, overcast: 0.2 },
  storm: { solar: 0, wind: 1, rain: 2, planterDrying: 0, evaporation: 0, bloomSpeed: 1.25, gatherBonus: 1.5, blowsInSalvage: true, lightning: 2, view: 0.65, fogFinds: false, overcast: 1 },
  fog: { solar: 0.6, wind: 0, rain: 0, planterDrying: 0.7, evaporation: 0, bloomSpeed: 1, gatherBonus: 1, blowsInSalvage: false, lightning: 0, view: 0.32, fogFinds: true, overcast: 0.85 },
  // #830: winter's light snow. Gentle by design: as much sun as a cloudy day, the planters stay damp (they never dry
  // out under snow) and the melt trickles a little into the ponds; ground blooms at its usual pace.
  snow: { solar: 0.8, wind: 0, rain: 0.3, planterDrying: 0, evaporation: 0, bloomSpeed: 1, gatherBonus: 1, blowsInSalvage: false, lightning: 0, view: 0.85, fogFinds: false, overcast: 0.5 },
};

/**
 * How often each kind comes up over a whole year (weights). Day 1 is always sunny: the first morning is a gentle one.
 * #830: each day's weather is picked with its season's own weights (data/seasons SEASON_WEATHER_ODDS); this is the
 * year's average, kept for anything that wants the overall picture.
 */
export const WEATHER_ODDS: Record<WeatherKind, number> = { sunny: 34, cloudy: 22, rain: 18, wind: 12, storm: 6, fog: 8, snow: 8 };

/** A storm never follows a storm (and never comes in the first days, before bloombot has a home). */
export const WEATHER_RULES = { firstDay: 'sunny' as WeatherKind, noStormBeforeDay: 4 };

/**
 * #981 (owner's pick A, 17 Dec 2026): a light shower the story calls up, once in a save. As the last of Sluice's
 * spillway turns green (the script's scene 26: "the spillway in light rain, a thin stream running back into the basin")
 * the weather turns to rain for `seconds` of game time, the real rain, so it waters and fills as rain does; then the
 * day's own weather carries on. While it rains a thin stream runs down the spillway into the basin (ShowerStream):
 * `stream` is its course, cell coordinates, on the island (its pond fed by the stone flume) and elsewhere (along the
 * spillway itself).
 */
export interface ShowerDef {
  /** the Keeper whose patch, turning green, calls it */
  keeper: string;
  seconds: number;
  stream: { island: readonly (readonly [number, number])[]; standard: readonly (readonly [number, number])[] };
}
export const SHOWERS: Record<string, ShowerDef> = {
  spillway: {
    keeper: 'sluice',
    seconds: 300,
    stream: {
      // down the middle of the green spillway, across to the stone flume's head and along it into the deep pond
      island: [
        [46, 58],
        [46, 53.5],
        [49, 51],
        [53, 48.5],
        [57, 47.5],
        [64.2, 47.5],
      ],
      standard: [
        [46, 58],
        [46, 52],
      ],
    },
  },
};

/** Words for the forecast and the minimap rim. */
export const WEATHER_WORDS: Record<WeatherKind, { name: string; forecast: string }> = {
  sunny: { name: 'Sunny', forecast: 'Tomorrow: sunshine. Full sun for the panels; crops will be thirsty.' },
  cloudy: { name: 'Cloudy', forecast: 'Tomorrow: cloud. The panels will run a little low.' },
  rain: { name: 'Rain', forecast: 'Tomorrow: rain. Ponds fill and the planters water themselves.' },
  wind: { name: 'Windy', forecast: 'Tomorrow: wind. Turbines will spin, and leaves will blow about.' },
  storm: { name: 'Storm', forecast: 'Tomorrow: a storm. The turbines will spin their hardest, there will be no sun, and the wind may wash new things up on the beach.' },
  fog: { name: 'Fog', forecast: 'Tomorrow: fog. You won’t see far, and strange things will be about.' },
  snow: { name: 'Snow', forecast: 'Tomorrow: light snow. The planters stay damp, and the panels still catch the light.' },
};
