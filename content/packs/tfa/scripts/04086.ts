// Eztli Guardian (Guardians of Time) — Spawn: any empty location, [[Ancient]] if able; Alert, Aloof (data). Forced:
// when enemies attack in the enemy phase, if it is ready and unengaged, it attacks each investigator at each connecting
// location. The card says nothing of exhausting: it stays ready (an attack made outside the engaged attacks).
import {
  attackKey,
  card,
  type CardScript,
  connections,
  type GameContext,
  invsAt,
  queue,
  type ScriptRun,
  enemyAttacks,
} from "../../../../src/engine/api";

export default {
  abilities: [
    { kind: "forced", trigger: "enemiesAttack", effects: [{ op: "script", fn: "volley" }] },
  ],
  fns: {
    volley(game: GameContext, run: ScriptRun) {
      const g = card(game, run.source);
      if (g.zone !== "enemy" || g.exhausted || g.engagedWith || !g.location) return;
      const targets = connections(game, g.location).flatMap((l) => invsAt(game, l));
      queue(
        game,
        ...targets.map((i) =>
          enemyAttacks({ enemy: g.id, inv: i, aoo: false, key: attackKey(game) }),
        ),
      );
    },
  },
} satisfies CardScript;
