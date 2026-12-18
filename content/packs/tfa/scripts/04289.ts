// Crumbling Precipice (The Depths of Yoth) — Forced: when you attempt to explore while here, test [willpower] (4); on a
// failure [agility] (3); on a failure [combat] (2); on a failure you fall to your death: killed, and the exploration
// cancelled. A success at any of them explores as usual.
import {
  afterTest,
  cancelEvent,
  type CardScript,
  defeatInvestigator,
  type GameContext,
  queue,
  resolveEffects,
  type ScriptRun,
} from "../../../../src/engine/api";
import type { Skill } from "../../../../src/content/schema";

const CHAIN: [Skill, number][] = [
  ["willpower", 4],
  ["agility", 3],
  ["combat", 2],
];

/** the k-th test; after the first, once the failed one has ended */
function testAt(game: GameContext, run: ScriptRun, k: number, key: string | null) {
  const [skill, difficulty] = CHAIN[k];
  const test = resolveEffects({
    effects: [
      {
        op: "skillTest",
        skill,
        difficulty,
        onFail: [{ op: "script", fn: "slip", args: { k: k + 1, key } }],
      },
    ],
    ctx: { you: run.you, source: run.source },
  });
  if (k) afterTest(game, test);
  else queue(game, test);
}

export default {
  abilities: [
    {
      kind: "forced",
      trigger: "wouldExplore",
      condition: { eventAtThisLocation: true },
      effects: [{ op: "script", fn: "edge" }],
    },
  ],
  fns: {
    edge(game: GameContext, run: ScriptRun) {
      testAt(game, run, 0, run.ctx.key ?? null);
    },
    slip(game: GameContext, run: ScriptRun) {
      const { k, key } = run.args as { k: number; key: string | null };
      if (k < CHAIN.length) {
        testAt(game, run, k, key);
        return;
      }
      if (key) cancelEvent(game, key);
      afterTest(game, defeatInvestigator({ inv: run.you, by: "effect", killed: true }));
    },
  },
} satisfies CardScript;
