// Forked Path (The Depths of Yoth) — Forced: when you explore while here with a map, cards are drawn from the
// exploration deck until 2 connecting locations are drawn (if able); both are put into play and you move to the one you
// choose. The others go back and the deck is shuffled. Without a map you explore as usual.
import {
  cancelEvent,
  type CardScript,
  connectsBySymbol,
  def,
  emit,
  type GameContext,
  type InstId,
  inv,
  moveCard,
  moveInvestigator,
  pile,
  queue,
  revealLocation,
  type ScriptRun,
  shuffleDeck,
  EVENT,
  ZONE,
} from "../../../../src/engine/api";

export default {
  abilities: [
    {
      kind: "forced",
      trigger: "wouldExplore",
      condition: {
        all: [{ eventAtThisLocation: true }, { hasSupply: { supply: "map", who: "you" } }],
      },
      effects: [{ op: "script", fn: "fork" }],
    },
  ],
  fns: {
    fork(game: GameContext, run: ScriptRun) {
      const here = inv(game, run.you).location;
      if (!here) return;
      const deck = pile(game, "exploration").slice();
      const found: InstId[] = [];
      let k = 0;
      for (; k < deck.length && found.length < 2; k++)
        if (def(game, deck[k]).type === "location" && connectsBySymbol(game, here, deck[k]))
          found.push(deck[k]);
      if (!found.length) return; // nothing to find: the exploration goes on as usual
      const to =
        found.length === 1
          ? found[0]
          : run.chooseCard(found, { text: "Move to which location?", key: "forkedPath" });
      if (run.ctx.key) cancelEvent(game, run.ctx.key);
      for (const l of found) {
        moveCard(game, l, ZONE.Location);
        emit(game, EVENT.Location, `${def(game, l).name} is put into play`, {
          card: l,
        });
      }
      shuffleDeck(game, "exploration");
      queue(game, ...found.map((l) => revealLocation(l)), moveInvestigator({ inv: run.you, to }));
    },
  },
} satisfies CardScript;
