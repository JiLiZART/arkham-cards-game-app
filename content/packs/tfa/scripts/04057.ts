// Into the Ruins (The Doom of Eztli, act 1) — [action] Explore (data). Back, Hidden Corridors: the set-aside Chamber of
// Time is shuffled into the exploration deck; then, if any investigator has chalk, this act leaves the game, else it goes
// to the victory display with Vengeance 1 (the act deck's own card leaves as the act advances: a copy of it stays).
import {
  type CardScript,
  checkCondition,
  createCard,
  emit,
  findByCode,
  flags,
  type GameContext,
  moveCard,
  type ScriptRun,
  shuffleDeck,
  EVENT,
  ZONE,
} from "../../../../src/engine/api";

const CHAMBER = "04068";
const INTO_THE_RUINS = "04057";

export default {
  fns: {
    hiddenCorridors(game: GameContext, run: ScriptRun) {
      const chamber = findByCode(game, CHAMBER, [ZONE.SetAside]);
      if (chamber) {
        moveCard(game, chamber.id, ZONE.Exploration);
        shuffleDeck(game, "exploration");
      }
      if (checkCondition(game, { hasSupply: { supply: "chalk", who: "any" } }, { you: run.you })) {
        emit(game, EVENT.Remove, "The chalk restores the glyphs: Into the Ruins leaves the game");
        return;
      }
      const copy = createCard(game, INTO_THE_RUINS, ZONE.Victory);
      flags.gainedVengeance.set(game, copy, 1);
      emit(game, EVENT.Victory, "Into the Ruins is placed in the victory display (Vengeance 1)", {
        card: copy,
      });
    },
  },
} satisfies CardScript;
