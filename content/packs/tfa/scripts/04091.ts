// Lost in Time (Temporal Flux) — shuffle a non-story asset you control into your deck, its damage and horror moving to
// you; with none to shuffle, choose and discard 3 cards from your hand.
import {
  card,
  type CardScript,
  controlled,
  def,
  type GameContext,
  queue,
  resolveEffect,
  type ScriptRun,
  setCounter,
  shuffleIntoDeck,
  dealDamage,
} from "../../../../src/engine/api";

export default {
  abilities: [{ kind: "revelation", effects: [{ op: "script", fn: "lost" }] }],
  fns: {
    lost(game: GameContext, run: ScriptRun) {
      // a story asset is an encounter card (Alejandro Vela); a player card has no encounter set
      const assets = controlled(game, run.you)
        .filter((c) => def(game, c.id).type === "asset" && !def(game, c.id).encounterSet)
        .map((c) => c.id);
      if (!assets.length) {
        queue(
          game,
          resolveEffect({
            effect: { op: "discardFromHand", amount: 3 },
            ctx: { you: run.you, source: run.source },
          }),
        );
        return;
      }
      const id = run.chooseCard(assets, {
        text: "Shuffle which asset into your deck?",
        key: "lostInTime",
      });
      const { damage, horror } = card(game, id);
      setCounter(game, id, "damage", 0);
      setCounter(game, id, "horror", 0);
      shuffleIntoDeck(game, id, run.you);
      if (damage || horror)
        queue(game, dealDamage({ inv: run.you, damage, horror, direct: true, source: run.source }));
    },
  },
} satisfies CardScript;
