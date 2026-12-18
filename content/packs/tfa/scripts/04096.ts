// Shadowed (Pnakotic Brotherhood) — with no [[Cultist]] enemy in play, take 1 horror and it gains surge. Otherwise the
// [[Cultist]] enemy nearest to you takes 1 doom, then you test [willpower] (X), X its fight value; a failure, 2 horror.
import {
  type CardScript,
  def,
  distances,
  enemies,
  enemyStat,
  type GameContext,
  inv,
  queue,
  resolveEffect,
  resolveEffects,
  runScript,
  type ScriptRun,
  dealDamage,
  placeDoom,
} from "../../../../src/engine/api";

export default {
  abilities: [{ kind: "revelation", effects: [{ op: "script", fn: "shadowed" }] }],
  fns: {
    shadowed(game: GameContext, run: ScriptRun) {
      const ctx = { you: run.you, source: run.source };
      const cultists = enemies(game).filter((e) => def(game, e.id).traits.includes("Cultist"));
      if (!cultists.length) {
        queue(
          game,
          dealDamage({ inv: run.you, damage: 0, horror: 1, direct: false, source: run.source }),
          resolveEffect({ effect: { op: "surge" }, ctx }),
        );
        return;
      }
      const here = inv(game, run.you).location;
      const d = here ? distances(game, here) : new Map<string, number>();
      const far = (loc: string | null) => (loc ? (d.get(loc) ?? Infinity) : Infinity);
      const best = Math.min(...cultists.map((e) => far(e.location)));
      const nearest = cultists.filter((e) => far(e.location) === best).map((e) => e.id);
      const pick = run.chooseCard(nearest, { text: "Which Cultist?", key: "nearestCultist" });
      queue(
        game,
        placeDoom({ card: pick, n: 1 }),
        runScript({ code: "04096", fn: "test", ctx: { ...ctx, enemy: pick } }),
      );
    },
    test(game: GameContext, run: ScriptRun) {
      const enemy = run.ctx.enemy;
      if (!enemy) return;
      queue(
        game,
        resolveEffects({
          effects: [
            {
              op: "skillTest",
              skill: "willpower",
              difficulty: enemyStat(game, enemy, "fight") ?? 0,
              onFail: [{ op: "takeHorror", amount: 2 }],
            },
          ],
          ctx: { you: run.you, source: run.source },
        }),
      );
    },
  },
} satisfies CardScript;
