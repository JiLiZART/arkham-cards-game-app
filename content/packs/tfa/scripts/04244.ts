// Body of a Yithian (The City of Archives) — the investigator card each investigator plays for the scenario (the
// scenario's setup swaps it in; the name, deck and trauma stay). Reaction, after you commit a card to a skill test you
// are performing: its skill icons are doubled (once per test). [elder_sign]: +2, draw 1 card (data).
// "Each of your Ally assets gains the Yithian trait": nothing in this scenario reads an asset's Yithian trait.
import {
  type CardScript,
  def,
  type GameContext,
  queue,
  resolveEffect,
  type ScriptRun,
} from "../../../../src/engine/api";

export default {
  fns: {
    doubleIcons(game: GameContext, run: ScriptRun) {
      const c = run.ctx.card;
      if (c)
        queue(
          game,
          resolveEffect({
            effect: { op: "cardGainsIcons", icons: def(game, c).icons },
            ctx: run.ctx,
          }),
        );
    },
  },
} satisfies CardScript;
