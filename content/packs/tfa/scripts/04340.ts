// Between Worlds (Shattered Aeons) — Revelation: into play as an [[Otherworld]] location with 3 shroud and 1 clue
// (`flags.treatedAs` reads it so while it is a location), connected to the Nexus of N'kai, and you move to it (from the
// exploration deck the exploration still fails: the engine's). Forced, at the end of the round: each investigator here
// takes 1 damage and 1 horror; with none here it is discarded and each enemy here moves to the Nexus.
import {
  cardIf,
  type CardScript,
  def,
  discard,
  type EffCtx,
  emit,
  enemiesAt,
  findByCode,
  flags,
  type GameContext,
  invsAt,
  link,
  moveCard,
  moveInvestigator,
  queue,
  resolveEffects,
  revealLocation,
  type ScriptRun,
  setCardLocation,
  EVENT,
  ZONE,
} from "../../../../src/engine/api";
import { NEXUS } from "./04314";

const AS_LOCATION = {
  type: "location",
  traits: ["Otherworld"],
  shroud: 3,
  clues: 1,
  cluesPerInvestigator: false,
} as const;

export default {
  conditions: {
    betweenWorldsInPlay(game: GameContext, ctx: EffCtx) {
      return !!ctx.source && cardIf(game, ctx.source)?.zone === ZONE.Location;
    },
  },
  fns: {
    betweenWorlds(game: GameContext, run: ScriptRun) {
      const id = run.source;
      flags.treatedAs.set(game, {
        ...flags.treatedAs.get(game),
        [id]: { zone: ZONE.Location, def: { ...AS_LOCATION, traits: ["Otherworld"] } },
      });
      moveCard(game, id, ZONE.Location);
      const nexus = findByCode(game, NEXUS, [ZONE.Location]);
      if (nexus) link(game, id, nexus.id);
      emit(game, EVENT.Location, `${def(game, id).name} enters play as a location`, { card: id });
      queue(game, revealLocation(id), moveInvestigator({ inv: run.you, to: id }));
    },
    betweenWorldsEnds(game: GameContext, run: ScriptRun) {
      const here = run.source;
      const invs = invsAt(game, here);
      if (invs.length) {
        queue(
          game,
          ...invs.map((i) =>
            resolveEffects({
              effects: [
                { op: "takeDamage", amount: 1 },
                { op: "takeHorror", amount: 1 },
              ],
              ctx: { you: i, source: here },
            }),
          ),
        );
        return;
      }
      const nexus = findByCode(game, NEXUS, [ZONE.Location]);
      for (const e of enemiesAt(game, here)) if (nexus) setCardLocation(game, e.id, nexus.id);
      discard(game, here);
    },
  },
} satisfies CardScript;
