// Ancient Hall (The Doom of Eztli) — Forced, at the end of the round: 1 of its clues flips to its doom side, unless an
// investigator at Ancient Hall spends 3 resources to cancel it (the lead decides who, if anyone, pays).
import {
  addCounter,
  card,
  type CardScript,
  emit,
  type GameContext,
  inv,
  invName,
  invsAt,
  leadInvestigator,
  queue,
  resolveEffect,
  type ScriptRun,
  EVENT,
} from "../../../../src/engine/api";

const FLIP = "flip";

export default {
  fns: {
    crumble(game: GameContext, run: ScriptRun) {
      if (!card(game, run.source).clues) return;
      const payers = invsAt(game, run.source).filter((i) => inv(game, i).resources >= 3);
      const pick = payers.length
        ? run.choose<string>(
            [
              { id: FLIP, label: "Flip 1 clue on Ancient Hall to its doom side", value: FLIP },
              ...payers.map((i) => ({
                id: i,
                label: `${invName(game, i)} spends 3 resources to cancel it`,
                value: i,
              })),
            ],
            { text: "Ancient Hall crumbles", key: "ancientHall" },
            { who: leadInvestigator(game) },
          )
        : FLIP;
      if (pick !== FLIP) {
        addCounter(game, pick, "resources", -3);
        emit(game, EVENT.Resource, `${invName(game, pick)} spends 3 resources`, { inv: pick });
        return;
      }
      queue(
        game,
        resolveEffect({
          effect: { op: "flipClueToDoom", at: "self" },
          ctx: { source: run.source },
        }),
      );
    },
  },
} satisfies CardScript;
