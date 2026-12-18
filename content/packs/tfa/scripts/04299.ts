// Children of Valusia (The Depths of Yoth) — put into play next to the agenda deck: each [[Serpent]] enemy gets +1
// fight and +1 evade (each copy). Forced: at the end of the round, 1 copy is discarded (once per round).
import {
  card,
  type CardScript,
  currentRound,
  def,
  discard,
  emit,
  enemies,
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
    return enemies(game)
      .filter((e) => def(game, e.id).traits.includes("Serpent"))
      .flatMap((e) => [
        { target: e.id, mod: { stat: "fight" as const, value: 1 } },
        { target: e.id, mod: { stat: "evade" as const, value: 1 } },
      ]);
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
      const once = `childrenOfValusia:${currentRound(game)}`;
      if (flags.named(game, once)) return;
      flags.setNamed(game, once, true);
      discard(game, run.source);
    },
  },
} satisfies CardScript;
