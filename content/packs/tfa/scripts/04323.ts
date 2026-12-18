// Timelock (Shattered Aeons, act 4 by "I accept." on Another Way) — the act 4 action and its objective are the reference
// card's (04314); while it is the act, [[Cultist]] enemies neither engage nor attack the investigators. Its back is R3
// (data).
import type { CardScript, GameContext } from "../../../../src/engine/api";
import { spared } from "./04314";

export default {
  modifiers: (game: GameContext) => spared(game, "Cultist"),
} satisfies CardScript;
