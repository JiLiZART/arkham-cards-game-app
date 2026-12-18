// Rope Bridge (Rainforest) — Forced: when you attempt to explore while here, test [agility] (2). If you fail, the
// exploration is cancelled, you take 2 damage, lose your remaining actions and end your turn, and you are placed in the
// River Canyon (searched out of the exploration deck and put into play first if it is not in play; the deck shuffled).
import {
  cancelEvent,
  type CardScript,
  emit,
  findByCode,
  type GameContext,
  moveCard,
  placeInvestigator,
  queue,
  resolveEffects,
  revealLocation,
  type ScriptRun,
  shuffleDeck,
  dealDamage,
  EVENT,
  ZONE,
} from "../../../../src/engine/api";

const RIVER_CANYON = "04070";

export default {
  abilities: [
    {
      kind: "forced",
      trigger: "wouldExplore",
      condition: { eventAtThisLocation: true },
      effects: [{ op: "script", fn: "cross" }],
    },
  ],
  fns: {
    cross(game: GameContext, run: ScriptRun) {
      queue(
        game,
        resolveEffects({
          effects: [
            {
              op: "skillTest",
              skill: "agility",
              difficulty: 2,
              onFail: [{ op: "script", fn: "fall", args: run.ctx.key ?? null }],
            },
          ],
          ctx: { ...run.ctx, you: run.you },
        }),
      );
    },
    fall(game: GameContext, run: ScriptRun) {
      if (typeof run.args === "string") cancelEvent(game, run.args);
      let canyon = findByCode(game, RIVER_CANYON, [ZONE.Location]);
      const steps = [];
      if (!canyon) {
        canyon = findByCode(game, RIVER_CANYON, [ZONE.Exploration]);
        if (canyon) {
          moveCard(game, canyon.id, ZONE.Location);
          shuffleDeck(game, "exploration");
          emit(game, EVENT.Location, "The River Canyon is put into play", { card: canyon.id });
          steps.push(revealLocation(canyon.id));
        }
      }
      if (canyon) placeInvestigator(game, run.you, canyon.id);
      queue(
        game,
        ...steps,
        dealDamage({ inv: run.you, damage: 2, horror: 0, direct: false, source: run.source }),
        resolveEffects({
          effects: [{ op: "loseActions", amount: "all" }, { op: "endTurn" }],
          ctx: { you: run.you, source: run.source },
        }),
      );
    },
  },
} satisfies CardScript;
