import { decorSize } from '../data/cozy';
import { LIGHT } from '../data/lights';
import { isWallPiece } from '../data/wallDecor';
import { decorType, edgingTool, furnitureType, laidTool, type Tool } from '../ui/Hud';

/**
 * Build mode's drag: can what is in hand be laid as a run (or, with Fill on, a patch) by holding Place and moving?
 * A pipe, a footpath, road or grass, edging (#920: along the edges of squares), a one-square decoration, or Remove. Pure, so the game and the tests agree.
 *
 * #854: nor a piece for a wall (it hangs on one stretch of wall, aimed at a wall, not across the floor).
 *
 * #875: a piece of the house's furniture never drags, Fill or not. There is only one of each piece, so a run of it
 * means nothing: Place puts it down whole on the square aimed at, as a single press, and the hand is free again.
 */
export function dragsAsRun(tool: Tool, rot: number): boolean {
  if (furnitureType(tool)) return false;
  if (tool === 'pipe' || tool === 'remove' || laidTool(tool) || edgingTool(tool)) return true;
  const dk = decorType(tool);
  if (!dk || LIGHT[dk]?.line || isWallPiece(dk)) return false; // #854: a wall piece hangs one at a time, never a run
  const [w, d] = decorSize(dk, rot);
  return w === 1 && d === 1;
}
