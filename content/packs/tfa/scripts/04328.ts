// Shores of R'lyeh (Shattered Aeons) — +1 shroud for each doom on each card in it, itself included. Forced, after it
// enters play: 1 doom on it (data).
import {
  allCards,
  cardIf,
  type CardScript,
  type GameContext,
  type InstId,
  ZONE,
} from "../../../../src/engine/api";

/** the doom on a location and on each card at it (enemies, attachments) */
export const doomIn = (game: GameContext, loc: InstId) =>
  (cardIf(game, loc)?.doom ?? 0) +
  allCards(game)
    .filter((c) => (c.zone === ZONE.Enemy || c.zone === ZONE.Attached) && c.location === loc)
    .reduce((n, c) => n + c.doom, 0);

export default {
  modifiers: (game: GameContext, id: InstId) => {
    const n = cardIf(game, id)?.zone === ZONE.Location ? doomIn(game, id) : 0;
    return n ? [{ target: id, mod: { stat: "shroud" as const, value: n } }] : [];
  },
} satisfies CardScript;
