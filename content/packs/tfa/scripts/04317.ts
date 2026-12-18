// Snapped Threads (Shattered Aeons, agenda 3) — Forced: the Relic's holder eliminated ends the scenario at agenda 3b
// (`relicHolderEliminated`, 04314). Back, Shattered Aeons: R4 (data).
import type { CardScript } from "../../../../src/engine/api";
import { relicHolderEliminated } from "./04314";

export default {
  hooks: {
    eliminated: (game, _run, i) => relicHolderEliminated(game, i),
  },
} satisfies CardScript;
