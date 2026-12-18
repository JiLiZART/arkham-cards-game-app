// Serpent's Ire (The Depths of Yoth) — Revelation: with no [[Serpent]] enemy in pursuit it gains surge; otherwise the
// Serpent in pursuit with the highest fight spawns engaged with you, and you test [agility] (X), X its fight: on a
// failure it attacks you.
import {
  afterTest,
  attackKey,
  type CardScript,
  enemyAttacks,
  enemyStat,
  flags,
  type GameContext,
  inv,
  resolveEffects,
  type ScriptRun,
} from "../../../../src/engine/api";
import { bestInPursuit, fromPursuit } from "./04277";

export default {
  abilities: [{ kind: "revelation", effects: [{ op: "script", fn: "ire" }] }],
  fns: {
    ire(game: GameContext, run: ScriptRun) {
      const among = bestInPursuit(game, "fight", true);
      if (!among.length) {
        flags.surge.set(game, run.source, true);
        return;
      }
      const e =
        among.length === 1
          ? among[0]
          : run.chooseCard(among, { text: "Which Serpent spawns?", key: "pursuitSpawns" });
      fromPursuit(
        game,
        e,
        inv(game, run.you).location ?? null,
        run.you,
        resolveEffects({
          effects: [
            {
              op: "skillTest",
              skill: "agility",
              difficulty: enemyStat(game, e, "fight"),
              onFail: [{ op: "script", fn: "attack", args: e }],
            },
          ],
          ctx: { you: run.you, source: run.source },
        }),
      );
    },
    attack(game: GameContext, run: ScriptRun) {
      const e = typeof run.args === "string" ? run.args : null;
      if (e)
        afterTest(game, enemyAttacks({ enemy: e, inv: run.you, aoo: false, key: attackKey(game) }));
    },
  },
} satisfies CardScript;
