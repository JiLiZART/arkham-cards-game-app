// Temporal Devourer (Shattered Aeons) — Spawn at the farthest [[Shattered]] or [[Extradimensional]] location, else it
// gains surge: the scenario's `spawnRedirect` (shattered-aeons.ts, `devourerSpawn` here). Hunter is data. Forced, after it
// enters a Shattered or Extradimensional location: 1 clue there from the token pool.
import {
  addCounter,
  cardIf,
  type CardScript,
  def,
  distances,
  type EffCtx,
  emit,
  flags,
  type GameContext,
  type InstId,
  invIf,
  type InvId,
  locations,
  type ScriptRun,
  EVENT,
} from "../../../../src/engine/api";

export const TEMPORAL_DEVOURER = "04338";
const traitsOk = (game: GameContext, l: InstId) =>
  def(game, l).traits.some((t) => t === "Shattered" || t === "Extradimensional");

/** where it spawns: the farthest such locations from the drawer; with none in play it surges, spawning as by default */
export function devourerSpawn(game: GameContext, enemy: InstId, drawer?: InvId | null) {
  const from = (drawer && invIf(game, drawer)?.location) || null;
  const ls = locations(game)
    .map((l) => l.id)
    .filter((l) => traitsOk(game, l));
  if (!ls.length) {
    flags.surge.set(game, enemy, true);
    emit(
      game,
      EVENT.Spawn,
      "No Shattered or Extradimensional location: Temporal Devourer gains surge",
      {
        card: enemy,
      },
    );
    return from;
  }
  if (!from) return ls;
  const d = distances(game, from);
  const gap = (l: InstId) => d.get(l) ?? -1;
  const far = Math.max(...ls.map(gap));
  return ls.filter((l) => gap(l) === far);
}

export default {
  conditions: {
    intoShatteredOrExtradimensional(game: GameContext, ctx: EffCtx) {
      return (
        ctx.enemy === ctx.source &&
        !!ctx.location &&
        cardIf(game, ctx.location)?.zone === "location" &&
        traitsOk(game, ctx.location)
      );
    },
  },
  fns: {
    clueFromThePool(game: GameContext, run: ScriptRun) {
      const l = run.ctx.location;
      if (!l) return;
      addCounter(game, l, "clues", 1);
      emit(game, EVENT.Clues, `1 clue is placed on ${def(game, l).name}`, { card: l });
    },
  },
} satisfies CardScript;
