// Eater of the Depths (The Depths of Yoth) — Hunter, Massive (data). Evade X, X the current depth level (printed evade
// 0 in cards.json). Spawn: a random set-aside location into play, and it spawns there (the scenario's `spawnRedirect`).
import { type CardScript, type GameContext } from "../../../../src/engine/api";
import { depthOf } from "./04277";

export default {
  modifiers(game: GameContext, cardId: string) {
    const n = depthOf(game);
    return n ? [{ target: cardId, mod: { stat: "evade" as const, value: n } }] : [];
  },
} satisfies CardScript;
