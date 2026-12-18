// Yig, The Father of Serpents (The Depths of Yoth) — Hunter, Massive (data); +6 [per_investigator] health and "cannot be
// damaged while another ready [[Serpent]] enemy is at its location" (data, the condition here). Each other Serpent
// enemy at its location gains alert and retaliate.
import {
  type CardScript,
  card,
  def,
  type EffCtx,
  enemies,
  type GameContext,
  ZONE,
} from "../../../../src/engine/api";

const otherSerpentsHere = (game: GameContext, yig: string) => {
  const at = card(game, yig).location;
  return enemies(game).filter(
    (e) => e.id !== yig && !!at && e.location === at && def(game, e.id).traits.includes("Serpent"),
  );
};

export default {
  conditions: {
    readySerpentWithYig(game: GameContext, ctx: EffCtx) {
      return !!ctx.source && otherSerpentsHere(game, ctx.source).some((e) => !e.exhausted);
    },
  },
  modifiers(game: GameContext, cardId: string) {
    if (card(game, cardId).zone !== ZONE.Enemy) return [];
    return otherSerpentsHere(game, cardId).flatMap((e) => [
      { target: e.id, mod: { keyword: "alert" as const } },
      { target: e.id, mod: { keyword: "retaliate" as const } },
    ]);
  },
} satisfies CardScript;
