// Arrows from the Trees (Guardians of Time) — take 1 damage plus 1 for each [[Ally]] asset you control; each other
// investigator at an [[Ancient]] location resolves it too. The Untamed Wilds' act 3a: "Search for the Ruins" ignores its
// effects, "The Guarded Ruins" gives it surge.
import {
  activeInvs,
  type CardScript,
  controlled,
  currentAct,
  cardIf,
  def,
  type GameContext,
  inv,
  queue,
  resolveEffect,
  type ScriptRun,
  dealDamage,
} from "../../../../src/engine/api";

const actCode = (game: GameContext) => cardIf(game, currentAct(game))?.code;

export default {
  abilities: [{ kind: "revelation", effects: [{ op: "script", fn: "arrows" }] }],
  fns: {
    arrows(game: GameContext, run: ScriptRun) {
      if (actCode(game) === "04048") return;
      const allies = (i: string) =>
        controlled(game, i).filter(
          (c) => def(game, c.id).type === "asset" && def(game, c.id).traits.includes("Ally"),
        ).length;
      const ancient = (i: string) => {
        const loc = inv(game, i).location;
        return !!loc && def(game, loc).traits.includes("Ancient");
      };
      const hit = [run.you, ...activeInvs(game).filter((i) => i !== run.you && ancient(i))];
      queue(
        game,
        ...hit.map((i) =>
          dealDamage({
            inv: i,
            damage: 1 + allies(i),
            horror: 0,
            direct: false,
            source: run.source,
          }),
        ),
        ...(actCode(game) === "04049"
          ? [resolveEffect({ effect: { op: "surge" }, ctx: { you: run.you, source: run.source } })]
          : []),
      );
    },
  },
} satisfies CardScript;
