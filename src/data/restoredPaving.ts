// #921: the clean paving each area of the world gets as it is restored. All data, no rules (core/WorldPaving reads it).
//
// Dead paving keeps its worn look (GroundTex `dead-paving`: worn cream pavers on orange-red earth). When a square of
// the world's own paving is restored, it is drawn in the style its place has here, with the same surface renderer as
// a path Bloombot lays, so the swap spreads square by square with the restoration.
//
// Where the world's paving comes from (core/Generation):
// - the park (chunk 0, 0): the round plaza about the fountain and the four winding walks (data/city PARK_LAYOUT,
//   `parkPath`);
// - Old City regions whose type's ground is paving (data/city AREA_TYPES): Mast Row (street), Old Market (market),
//   Clock Plaza (plaza), the Terraces and the Observatory (rooftops), Spire Heights (downtown);
// - the regions with other ground still have paved cells: a set piece (a Keeper's seat, a region's works, a stash, a
//   lookout, a journal page) on what would be water is paved, and the moving-land roofs are paved (E25 #626):
//   Saltwind Beach, Elder Grove, the Glasshouse, Cistern Basin;
// - the Old City's backstreets (areas with no landmark) are paved all over;
// - the mainland (behind the causeway): its districts with no landmark are paved, by district type;
// - the old city generator (generation 4, still the code path for those areas): its lanes (1-tile paved links between
//   parks and groves) and its street, plaza, market and rooftop areas.
// Not paving, so not here: roads and the causeway (`road`, restored as green avenues), the jetty (a wooden deck model
// over paving cells), sand, lawn, clay and litter.

import type { AreaType } from './city';
import { DEFAULT_STYLE } from './ground';
import type { RegionId } from './oldcity';

/** The style a place's paving takes once restored (a paving style id in data/ground GROUND_STYLES). */
export interface RestoredPaving {
  /** the park's round plaza about the fountain */
  parkPlaza: string;
  /** the park's four winding walks to its gates */
  parkWalks: string;
  /** the Old City's backstreets (and the mainland's plain districts are by type, below) */
  backstreets: string;
  /** the old generator's 1-tile lanes between parks and groves */
  lanes: string;
  /** each Old City region */
  regions: Record<RegionId, string>;
  /** by area type: the mainland's districts and the old generator's areas (and any region missing above) */
  types: Record<AreaType, string>;
}

/** The start style (the park is where the player begins, and the backstreets belong to no one place). */
const START = DEFAULT_STYLE.paving;

/**
 * Owner, 30 Nov (#921, option A): each Old City region turns to its own style, and restoring that region unlocks the
 * same style for laying (its catalogue entry's `unlock: { restore: regionId }`, data/ground). The park and the
 * backstreets use the start style. tests/restored-paving checks the two agree.
 */
export const RESTORED_PAVING: RestoredPaving = {
  parkPlaza: START,
  parkWalks: START,
  backstreets: START,
  lanes: START,
  regions: {
    mastRow: 'herringbone-brick',
    oldMarket: 'market-slabs',
    saltwind: 'timber-decking',
    elderGrove: 'stepping-stones',
    cistern: 'cobbles',
    clockPlaza: 'granite-setts',
    // owner, 16 Dec: the loudest restored stones softened to older ones (terracotta and red basketweave brick read as
    // new tiles laid over the old). Each region's restored stone is still the style restoring it unlocks: the two
    // swapped unlocks with the styles they replaced (data/ground, data/groundPaving).
    terraces: 'rose-flagstones',
    glasshouse: 'crazy-paving',
    observatory: 'blue-flagstones',
    spireHeights: 'slate',
  },
  // the mainland's districts (closed for now) and the old generator's areas, by type: the start style for now, as no
  // unlock goes with them (conductor's review, 1 Dec): a style the world shows should be one the player can get. The
  // mainland ticket gives them their own styles, each with an unlock to match.
  types: {
    park: START,
    street: START,
    plaza: START,
    market: START,
    reservoir: START,
    grove: START,
    rooftops: START,
    beach: START,
    downtown: START,
  },
};
