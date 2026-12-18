// Into the Ruins Once Again (Turn Back Time, act 1) — [action] Explore (data). Back, Sleeping Corridors: the set-aside
// Chamber of Time is shuffled into the exploration deck; the act goes to the victory display with Vengeance 2 (a copy:
// the act deck's own card leaves as the act advances).
import {
  type CardScript,
  createCard,
  emit,
  findByCode,
  flags,
  type GameContext,
  moveCard,
  shuffleDeck,
  EVENT,
  ZONE,
} from "../../../../src/engine/api";

export const CHAMBER_OF_TIME = "04068";

/** a Turn Back Time act's copy in the victory display, with Vengeance 2 */
export function actToVictory(game: GameContext, code: string) {
  const copy = createCard(game, code, ZONE.Victory);
  flags.gainedVengeance.set(game, copy, 2);
  emit(
    game,
    EVENT.Victory,
    `${game.db.cards[code].name} is placed in the victory display (Vengeance 2)`,
    {
      card: copy,
    },
  );
}

export default {
  fns: {
    sleepingCorridors(game: GameContext) {
      const chamber = findByCode(game, CHAMBER_OF_TIME, [ZONE.SetAside]);
      if (chamber) {
        moveCard(game, chamber.id, ZONE.Exploration);
        shuffleDeck(game, "exploration");
      }
      actToVictory(game, "04345");
    },
  },
} satisfies CardScript;
