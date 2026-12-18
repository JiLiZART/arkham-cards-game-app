// Alejandro's Plight (Threads of Fate, act 3c) — while Alejandro Vela is attached to an enemy, that enemy gets +2
// [per_investigator] health. Objective (the scenario's check): that enemy leaves play. Back, Alejandro Is Rescued: the
// investigator nearest to where it was takes control of him; the "c/d" deck is done (04113).
import { type CardScript, type GameContext } from "../../../../src/engine/api";
import { ALEJANDRO, storyOnEnemy } from "./04113";

export default {
  modifiers: (game: GameContext) => storyOnEnemy(game, ALEJANDRO),
} satisfies CardScript;
