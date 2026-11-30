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

export const RESTORED_PAVING: RestoredPaving = {
  parkPlaza: 'granite-setts',
  parkWalks: 'sandstone-slabs',
  backstreets: 'cobbles',
  lanes: 'crazy-paving',
  regions: {
    mastRow: 'herringbone-brick',
    oldMarket: 'sandstone-slabs',
    saltwind: 'timber-decking',
    elderGrove: 'stepping-stones',
    cistern: 'slate',
    clockPlaza: 'granite-setts',
    terraces: 'terracotta-tiles',
    glasshouse: 'crazy-paving',
    observatory: 'basketweave-brick',
    spireHeights: 'slate',
  },
  types: {
    park: 'sandstone-slabs',
    street: 'herringbone-brick',
    plaza: 'granite-setts',
    market: 'sandstone-slabs',
    reservoir: 'slate',
    grove: 'stepping-stones',
    rooftops: 'terracotta-tiles',
    beach: 'timber-decking',
    downtown: 'slate',
  },
};
