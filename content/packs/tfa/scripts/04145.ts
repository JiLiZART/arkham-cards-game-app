// Nobody's Home (Threads of Fate) — attached to your location; with no clues there it gains surge (and, no clues on its
// location, is discarded at once). Investigating that location costs 1 additional action. Forced: once no clues remain
// on it, discard Nobody's Home.
import {
  card,
  cardIf,
  type CardScript,
  discard,
  flags,
  type GameContext,
  type InstId,
  inv,
  type InvId,
  moveCard,
  type ScriptRun,
  setController,
  ZONE,
} from "../../../../src/engine/api";

export default {
  abilities: [
    { kind: "revelation", effects: [{ op: "script", fn: "attach" }] },
    {
      kind: "forced",
      trigger: "cluesDiscovered",
      condition: { cluesOnThisLocation: "none" },
      effects: [{ op: "discardSelf" }],
    },
  ],
  extraActionCost(game: GameContext, id: InstId, i: InvId, designator: string) {
    const c = card(game, id);
    return designator === "investigate" &&
      c.zone === ZONE.Attached &&
      inv(game, i).location === c.location
      ? 1
      : 0;
  },
  fns: {
    attach(game: GameContext, run: ScriptRun) {
      const here = inv(game, run.you).location;
      if (!here) return;
      moveCard(game, run.source, ZONE.Attached, { location: here });
      setController(game, run.source, null);
      if ((cardIf(game, here)?.clues ?? 0) > 0) return;
      flags.surge.set(game, run.source, true);
      discard(game, run.source);
    },
  },
} satisfies CardScript;
