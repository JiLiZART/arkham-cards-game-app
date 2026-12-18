// Recover the Relic (Threads of Fate, act 3a) — while the Relic of Ages is attached to an enemy, that enemy gets +2
// [per_investigator] health. Objective (the scenario's check): that enemy leaves play. Back, The Relic Is Recovered: the
// investigator nearest to where it was takes control of the relic; the "a/b" deck is done (04113).
import { type CardScript, type GameContext } from "../../../../src/engine/api";
import { RELIC, storyOnEnemy } from "./04113";

export default {
  modifiers: (game: GameContext) => storyOnEnemy(game, RELIC),
} satisfies CardScript;
