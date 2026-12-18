// Relic of Ages, Unleash the Timestream (Shattered Aeons) — Forced, after you resolve a treachery while exploring: it is
// shuffled back into the exploration deck instead of discarded. The treachery the exploration drew is remembered as it is
// drawn; once the exploration is over, the remembered one, if it was discarded, goes back.
import {
  cardIf,
  type CardScript,
  def,
  type EffCtx,
  emit,
  flags,
  type GameContext,
  moveCard,
  shuffleDeck,
  EVENT,
  ZONE,
} from "../../../../src/engine/api";

const DRAWN = "saRelicTreachery";

export default {
  conditions: {
    treacheryFromExploration(game: GameContext, ctx: EffCtx) {
      return (
        !!ctx.card &&
        flags.fromExploration.get(game) === ctx.card &&
        def(game, ctx.card).type === "treachery"
      );
    },
  },
  fns: {
    markExploredTreachery(game: GameContext, run: { ctx: EffCtx }) {
      if (run.ctx.card) flags.namedCards.set(game, DRAWN, [run.ctx.card]);
    },
    treacheryBackToExploration(game: GameContext) {
      const [id] = flags.namedCards.get(game, DRAWN) ?? [];
      flags.namedCards.set(game, DRAWN, []);
      if (!id || cardIf(game, id)?.zone !== ZONE.EncounterDiscard) return;
      moveCard(game, id, ZONE.Exploration);
      shuffleDeck(game, "exploration");
      emit(
        game,
        EVENT.Shuffle,
        `${def(game, id).name} is shuffled back into the exploration deck`,
        {
          card: id,
        },
      );
    },
  },
} satisfies CardScript;
