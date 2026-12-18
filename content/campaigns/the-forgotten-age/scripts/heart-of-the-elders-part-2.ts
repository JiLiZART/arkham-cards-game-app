// Heart of the Elders, Part 2. Setup: the cards the jungle watches (the log's `jungle_watches`, codes Part 1 wrote)
// into the victory display. Act 2's objective: each surviving investigator at the Descent to Yoth with no doom on it
// (advanced as soon as it holds). To Yoth (act 2's back) is R1 if Alejandro was rescued (`rescuedAlejandro`), else R2;
// everyone out is no resolution (the guide then reads R1 or R2 by the same entry: the flow's). The end records the
// Harbinger's damage or death (`recordHarbinger`, 04161).
import {
  activeInvs,
  advanceAct,
  campaignLogOf,
  cardIf,
  type CardScript,
  createCard,
  currentAct,
  type GameContext,
  inv,
  locations,
  queue,
  ZONE,
} from "../../../../src/engine/api";
import { recordHarbinger } from "../../../packs/tfa/scripts/04161";
import { DESCENT_TO_YOTH } from "../../../packs/tfa/scripts/04205";

const DESCENT_INTO_DARK = "04214";

export default {
  fns: {
    jungleWatches(game: GameContext) {
      const codes = campaignLogOf(game).jungle_watches;
      if (!Array.isArray(codes)) return;
      for (const code of codes)
        if (typeof code === "string" && game.db.cards[code]) createCard(game, code, ZONE.Victory);
    },
  },
  hooks: {
    checkObjectives(game: GameContext) {
      if (cardIf(game, currentAct(game))?.code !== DESCENT_INTO_DARK) return;
      const descent = locations(game).find((l) => l.code === DESCENT_TO_YOTH);
      const invs = activeInvs(game);
      if (!descent || descent.doom > 0 || !invs.length) return;
      if (invs.every((i) => inv(game, i).location === descent.id))
        queue(game, advanceAct({ by: "objective" }));
    },
    ended(game: GameContext) {
      recordHarbinger(game);
    },
  },
} satisfies CardScript;
