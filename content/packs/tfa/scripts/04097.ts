// Words of Power (Pnakotic Brotherhood) — into your threat area. While an enemy with doom is at your location, you cannot
// discover clues and cannot attack those enemies (the engine's "cannot attack" stands in for "cannot damage": an
// attack is how an investigator damages an enemy). [action][action]: discard it.
import {
  card,
  type CardScript,
  enemiesAt,
  type GameContext,
  type InstId,
  inv,
  ZONE,
} from "../../../../src/engine/api";

export default {
  abilities: [
    { kind: "revelation", effects: [{ op: "putInThreatArea" }] },
    {
      kind: "action",
      actionCost: 2,
      label: "Words of Power: discard it",
      effects: [{ op: "discardSelf" }],
    },
  ],
  modifiers(game: GameContext, cardId: InstId) {
    const c = card(game, cardId);
    if (c.zone !== ZONE.Threat || !c.controller) return [];
    const doomed = enemiesAt(game, inv(game, c.controller).location).filter((e) => e.doom > 0);
    if (!doomed.length) return [];
    return [
      { target: c.controller, mod: { flag: "cannotDiscoverClues" as const } },
      ...doomed.map((e) => ({
        target: c.controller!,
        mod: { flag: "cannotAttack" as const, filter: { code: e.code } },
      })),
    ];
  },
} satisfies CardScript;
