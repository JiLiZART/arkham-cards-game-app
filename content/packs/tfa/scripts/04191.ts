// Relic of Ages (…Unleashing the Gate's Power, The Boundary Beyond's story asset) — [fast] Exhaust: test [willpower] or
// [intellect] (4). A success removes 1 doom from the current agenda (one success per game); a failure adds 1 doom to the
// Relic.
import {
  addCounter,
  card,
  type CardScript,
  currentAgenda,
  emit,
  flags,
  type GameContext,
  type ScriptRun,
  EVENT,
} from "../../../../src/engine/api";

const SUCCEEDED = "relicOfAgesSucceeded";

export default {
  abilities: [
    {
      kind: "fast",
      label: "Relic of Ages: test willpower or intellect (4) to remove 1 doom from the agenda",
      cost: { exhaust: true },
      condition: { not: { script: "relicSpent" } },
      effects: [
        {
          op: "skillTest",
          skill: ["willpower", "intellect"],
          difficulty: 4,
          onSuccess: [{ op: "script", fn: "relicSucceeds" }],
          onFail: [{ op: "placeTokens", on: "self", doom: 1 }],
        },
      ],
    },
  ],
  conditions: {
    relicSpent: (game: GameContext) => !!flags.scenarioCounter.get(game, SUCCEEDED),
  },
  fns: {
    relicSucceeds(game: GameContext, run: ScriptRun) {
      flags.scenarioCounter.set(game, SUCCEEDED, 1);
      const agenda = currentAgenda(game);
      if (!agenda || card(game, agenda).doom === 0) return;
      addCounter(game, agenda, "doom", -1);
      emit(game, EVENT.Doom, "The Relic of Ages removes 1 doom from the agenda", {
        card: run.source,
      });
    },
  },
} satisfies CardScript;
