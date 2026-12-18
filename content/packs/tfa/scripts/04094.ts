// Deep Dark (Forgotten Ruins) — next to the agenda deck: no more than 1 clue may be discovered from each location by each
// investigator each round. Forced: at the end of the round, 1 copy of Deep Dark leaves play (once per round).
import {
  activeInvs,
  card,
  type CardScript,
  currentRound,
  def,
  discard,
  emit,
  flags,
  type GameContext,
  type InstId,
  moveCard,
  type ScriptRun,
  setController,
  EVENT,
  ZONE,
} from "../../../../src/engine/api";

export default {
  abilities: [
    { kind: "revelation", effects: [{ op: "script", fn: "place" }] },
    { kind: "forced", trigger: "roundEnds", effects: [{ op: "script", fn: "fade" }] },
  ],
  modifiers(game: GameContext, cardId: InstId) {
    if (card(game, cardId).zone !== ZONE.Play) return [];
    return activeInvs(game).map((i) => ({
      target: i,
      mod: { flag: "oneCluePerLocationPerRound" as const },
    }));
  },
  fns: {
    place(game: GameContext, run: ScriptRun) {
      moveCard(game, run.source, ZONE.Play);
      setController(game, run.source, null);
      emit(game, EVENT.Place, `${def(game, run.source).name} is put into play`, {
        card: run.source,
      });
    },
    fade(game: GameContext, run: ScriptRun) {
      const once = `deepDark:${currentRound(game)}`;
      if (flags.named(game, once)) return;
      flags.setNamed(game, once, true);
      discard(game, run.source);
    },
  },
} satisfies CardScript;
