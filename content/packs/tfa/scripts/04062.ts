// Harbinger of Valusia (The Doom of Eztli) — Alert, Hunter, Retaliate (data); it retaliates while exhausted (data).
// Forced, after it is successfully attacked or evaded: 1 resource on it; then with 2 [per_investigator] resources on it,
// it vanishes: set aside, out of play, keeping its damage (its resources go). An enemy leaving Underground Ruins places
// 1 doom there (Underground Ruins' forced ability, for a departure that is no defeat).
import {
  addCounter,
  card,
  cardIf,
  type CardScript,
  currentTest,
  emit,
  type GameContext,
  moveCard,
  placeDoom,
  playerCount,
  queue,
  type ScriptRun,
  setCounter,
  EVENT,
  ZONE,
} from "../../../../src/engine/api";

const UNDERGROUND_RUINS = "04066";

export default {
  fns: {
    sinisterHiss(game: GameContext, run: ScriptRun) {
      const me = cardIf(game, run.source);
      if (me?.zone !== ZONE.Enemy) return;
      // the attack's (or evasion's) enemy is this one
      const t = currentTest(game);
      if (run.ctx.enemy !== run.source && t?.target !== run.source) return;
      addCounter(game, me.id, "resources", 1);
      if (card(game, me.id).resources < 2 * playerCount(game)) return;
      const { damage, location } = card(game, me.id);
      moveCard(game, me.id, ZONE.SetAside);
      setCounter(game, me.id, "damage", damage);
      emit(game, EVENT.Remove, "The Harbinger of Valusia vanishes with a sinister hiss", {
        card: me.id,
      });
      if (location && cardIf(game, location)?.code === UNDERGROUND_RUINS)
        queue(game, placeDoom({ card: location, n: 1 }));
    },
  },
} satisfies CardScript;
