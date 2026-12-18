// Intruders (The Untamed Wilds, agenda 2) — [action] Explore (data). Back, Endless Meandering: each investigator is
// defeated; each one not poisoned adds a set-aside Poisoned to their deck. A Poisoned in a threat area as the scenario
// ends stays in its owner's deck (engine/campaign/campaign.ts), so it goes there before the defeats.
import {
  activeInvs,
  type CardScript,
  type GameContext,
  queue,
  defeatInvestigator,
  resolveEffect,
} from "../../../../src/engine/api";

export default {
  fns: {
    endlessMeandering(game: GameContext) {
      const all = activeInvs(game);
      queue(
        game,
        ...all.map((i) => resolveEffect({ effect: { op: "poison" }, ctx: { you: i } })),
        ...all.map((i) => defeatInvestigator({ inv: i, by: "effect" })),
      );
    },
  },
} satisfies CardScript;
