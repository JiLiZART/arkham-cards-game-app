// Sacred Woods (The Boundary Beyond) — while you are here, each card you play costs 2 more (data). While you are
// investigating it, it gets −1 shroud for each asset you control.
import {
  type CardScript,
  controlled,
  def,
  type GameContext,
  type InstId,
} from "../../../../src/engine/api";
import { investigatorOf } from "./04183";

export default {
  modifiers(game: GameContext, id: InstId) {
    const who = investigatorOf(game, id);
    const assets = who ? controlled(game, who).filter((c) => def(game, c.id).type === "asset") : [];
    return assets.length
      ? [{ target: id, mod: { stat: "shroud" as const, value: -assets.length } }]
      : [];
  },
} satisfies CardScript;
