// Snake Bite (Serpents) — test [agility] (3); a failure: deal 5 damage to an [[Ally]] asset you control, or take 1
// direct damage and, if you are not poisoned, a set-aside Poisoned into your threat area.
import {
  type CardScript,
  controlled,
  def,
  type GameContext,
  queue,
  resolveEffects,
  type ScriptRun,
  addCounter,
  checkAssetDefeat,
  emit,
  EVENT,
} from "../../../../src/engine/api";

const allies = (game: GameContext, i: string) =>
  controlled(game, i)
    .filter((c) => def(game, c.id).type === "asset" && def(game, c.id).traits.includes("Ally"))
    .map((c) => c.id);

export default {
  abilities: [
    {
      kind: "revelation",
      effects: [
        {
          op: "skillTest",
          skill: "agility",
          difficulty: 3,
          onFail: [{ op: "script", fn: "bite" }],
        },
      ],
    },
  ],
  fns: {
    bite(game: GameContext, run: ScriptRun) {
      const mine = allies(game, run.you);
      const ally = run.choose<string>(
        [
          ...mine.map((id) => ({
            id,
            label: `Deal 5 damage to ${def(game, id).name}`,
            card: id,
            value: id,
            key: "option.snakeBiteAlly",
          })),
          {
            id: "you",
            label: "Take 1 direct damage and be poisoned",
            value: "you",
            key: "option.snakeBiteYou",
          },
        ],
        { text: "Snake Bite: choose one", key: "chooseOne" },
      );
      if (ally !== "you") {
        addCounter(game, ally, "damage", 5);
        emit(game, EVENT.AssetDamage, `${def(game, ally).name} takes 5 damage, 0 horror`, {
          card: ally,
          inv: run.you,
          data: { damage: 5, horror: 0 },
        });
        queue(game, checkAssetDefeat(run.you));
        return;
      }
      queue(
        game,
        resolveEffects({
          effects: [{ op: "takeDamage", amount: 1, direct: true }, { op: "poison" }],
          ctx: { you: run.you, source: run.source },
        }),
      );
    },
  },
} satisfies CardScript;
