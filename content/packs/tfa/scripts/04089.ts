// Entombed (Deadly Traps) — into your threat area: you cannot disengage from enemies or move. [action]: test
// [agility] (4) or [combat] (4); a success discards it, a failure lowers this test's difficulty by 1 until the end of
// the round.
import {
  type CardScript,
  currentRound,
  flags,
  type GameContext,
  type InstId,
  queue,
  resolveEffects,
  type ScriptRun,
} from "../../../../src/engine/api";

const key = (game: GameContext, id: InstId) => `entombed:${id}:${currentRound(game)}`;

export default {
  abilities: [
    { kind: "revelation", effects: [{ op: "putInThreatArea" }] },
    {
      kind: "constant",
      modifiers: [
        { flag: "cannotMove", scope: "controller" },
        { flag: "cannotDisengage", scope: "controller" },
      ],
    },
    {
      kind: "action",
      label: "Entombed: test agility or combat (4) to escape",
      effects: [{ op: "script", fn: "escape" }],
    },
  ],
  fns: {
    escape(game: GameContext, run: ScriptRun) {
      const fails = flags.scenarioCounter.get(game, key(game, run.source)) ?? 0;
      queue(
        game,
        resolveEffects({
          effects: [
            {
              op: "skillTest",
              skill: ["agility", "combat"],
              difficulty: Math.max(0, 4 - fails),
              onSuccess: [{ op: "discardSelf" }],
              onFail: [{ op: "script", fn: "slip" }],
            },
          ],
          ctx: { ...run.ctx, you: run.you, source: run.source },
        }),
      );
    },
    slip(game: GameContext, run: ScriptRun) {
      const k = key(game, run.source);
      flags.scenarioCounter.set(game, k, (flags.scenarioCounter.get(game, k) ?? 0) + 1);
    },
  },
} satisfies CardScript;
