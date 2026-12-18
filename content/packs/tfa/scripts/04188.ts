// Hand of the Brotherhood (The Boundary Beyond) — Spawn: any empty location (data).
// "While Hand of the Brotherhood is ready, [action] and [reaction] abilities on its location and connecting locations
// cannot be triggered": the condition `handOfTheBrotherhood`, which every [action] and [reaction] ability of the
// scenario's locations names (`not`).
// "Forced - After the last clue is discovered from an [[Ancient]] location, if Hand of the Brotherhood is ready: place 1
// doom on it": an enemy's forced ability hears only events about itself, so the scenario's agendas carry it
// (`handsTakeDoom` on each agenda's data). The reference card's script (04161) re-exports both.
import {
  cardIf,
  type CardScript,
  connections,
  def,
  type EffCtx,
  enemies,
  type GameContext,
  placeDoom,
  queue,
  type ScriptRun,
  ZONE,
} from "../../../../src/engine/api";

export const HAND_OF_THE_BROTHERHOOD = "04188";

const ready = (game: GameContext) =>
  enemies(game).filter((e) => e.code === HAND_OF_THE_BROTHERHOOD && !e.exhausted);

export const handConditions = {
  handOfTheBrotherhood(game: GameContext, ctx: EffCtx) {
    const loc = ctx.source && cardIf(game, ctx.source)?.zone === ZONE.Location ? ctx.source : null;
    if (!loc) return false;
    const near = new Set([loc, ...connections(game, loc)]);
    return ready(game).some((e) => near.has(e.location ?? ""));
  },
};

export const handFns = {
  handsTakeDoom(game: GameContext, run: ScriptRun) {
    const l = run.ctx.location ? cardIf(game, run.ctx.location) : undefined;
    if (!l || l.zone !== ZONE.Location || l.clues > 0) return;
    if (!def(game, l.id).traits.includes("Ancient")) return;
    queue(game, ...ready(game).map((e) => placeDoom({ card: e.id, n: 1 })));
  },
};

export default { conditions: handConditions, fns: handFns } satisfies CardScript;
