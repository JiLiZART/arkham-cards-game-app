// Lake Xochimilco (The Boundary Beyond) — Forced, after it enters play: each investigator here loses all of their
// remaining actions (data). While you are investigating it, it gets +2 shroud for each action you have remaining.
import { type CardScript, type GameContext, type InstId, inv } from "../../../../src/engine/api";
import { investigatorOf } from "./04183";

export default {
  modifiers(game: GameContext, id: InstId) {
    const who = investigatorOf(game, id);
    const left = who ? inv(game, who).actionsLeft : 0;
    return left > 0 ? [{ target: id, mod: { stat: "shroud" as const, value: 2 * left } }] : [];
  },
} satisfies CardScript;
