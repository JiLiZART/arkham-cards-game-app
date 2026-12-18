// Serpent's Haven (Rainforest) — each [[Serpent]] enemy here gets +1 fight. Forced: after you investigate or explore
// while here, if you are poisoned, take 1 damage.
import {
  type CardScript,
  def,
  type EffCtx,
  enemiesAt,
  type GameContext,
  inv,
} from "../../../../src/engine/api";

const investigatedHere = {
  all: [
    { testKind: "investigate" as const },
    { eventAtThisLocation: true as const },
    { poisoned: true as const },
  ],
};
const hurt = [{ op: "takeDamage" as const, amount: 1 }];

export default {
  abilities: [
    { kind: "forced", trigger: "skillTestSucceeded", condition: investigatedHere, effects: hurt },
    { kind: "forced", trigger: "skillTestFailed", condition: investigatedHere, effects: hurt },
    {
      kind: "forced",
      trigger: "explored",
      condition: { all: [{ script: "exploredHere" }, { poisoned: true }] },
      effects: hurt,
    },
  ],
  conditions: {
    /** the exploration was made from here (a successful one moved the investigator on) */
    exploredHere: (game: GameContext, ctx: EffCtx) =>
      !!ctx.source &&
      (ctx.from === ctx.source ||
        (!ctx.from && !!ctx.inv && inv(game, ctx.inv).location === ctx.source)),
  },
  modifiers(game: GameContext, cardId: string) {
    return enemiesAt(game, cardId)
      .filter((e) => def(game, e.id).traits.includes("Serpent"))
      .map((e) => ({ target: e.id, mod: { stat: "fight" as const, value: 1 } }));
  },
} satisfies CardScript;
