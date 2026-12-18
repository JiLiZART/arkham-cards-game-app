// Chamber of Time (The Doom of Eztli) — Forced, after it enters play: the set-aside Relic of Ages is attached to it, and
// 1 doom is placed on it (data).
import {
  type CardScript,
  emit,
  findByCode,
  type GameContext,
  moveCard,
  type ScriptRun,
  setController,
  EVENT,
  ZONE,
} from "../../../../src/engine/api";
import { RELIC } from "./04058";

export default {
  fns: {
    relicAttached(game: GameContext, run: ScriptRun) {
      const relic = findByCode(game, RELIC, [ZONE.SetAside]);
      if (!relic) return;
      moveCard(game, relic.id, ZONE.Attached, { location: run.source });
      setController(game, relic.id, null);
      emit(game, EVENT.Attach, "The Relic of Ages lies in the Chamber of Time", { card: relic.id });
    },
  },
} satisfies CardScript;
