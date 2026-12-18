// The Untamed Wilds: act 2's objectives. Ichtaca defeated, or 1 [per_investigator] clues on her (she goes to the
// victory display): the act advances, its back reading which it was from what is remembered. The exploration, the
// Ruins (act 2's back), act 3's version (act 2's back) and the resolutions are the cards'; the vengeance in the victory
// display is recorded by the engine as the scenario ends (ScenarioRecord.vengeance, Yig's Fury in the flow).
import {
  cardIf,
  type CardScript,
  currentAct,
  emit,
  findByCode,
  flags,
  type GameContext,
  moveCard,
  playerCount,
  queue,
  advanceAct,
  EVENT,
  ZONE,
} from "../../../../src/engine/api";
import { FOUGHT, LEADING } from "../../../packs/tfa/scripts/04047";

const HUNTRESS = "04047";
const ICHTACA = "04052";

export default {
  hooks: {
    checkObjectives(game: GameContext) {
      if (cardIf(game, currentAct(game))?.code !== HUNTRESS) return;
      if (flags.rememberedFact.get(game, LEADING) || flags.rememberedFact.get(game, FOUGHT)) return;
      const ichtaca = findByCode(game, ICHTACA, [ZONE.Enemy]);
      if (ichtaca && ichtaca.clues >= playerCount(game)) {
        moveCard(game, ichtaca.id, ZONE.Victory);
        emit(game, EVENT.Victory, "Ichtaca is placed in the victory display", { card: ichtaca.id });
        flags.rememberedFact.set(game, LEADING, true);
        queue(game, advanceAct({ by: "objective" }));
        return;
      }
      if (flags.defeated.get(game, ICHTACA)) {
        flags.rememberedFact.set(game, FOUGHT, true);
        queue(game, advanceAct({ by: "objective" }));
      }
    },
  },
} satisfies CardScript;
