// Expedition into the Wild (The Untamed Wilds, agenda 1) — [action] Explore (data). Back, The Serpents Attack!: the
// encounter discard pile and the set-aside Agents of Yig set shuffled into the encounter deck; then each investigator
// tests [willpower] (3), a failure poisoning them or, already poisoned, 1 damage and 1 horror (data).
import {
  allCards,
  type CardScript,
  def,
  emit,
  type GameContext,
  moveCard,
  reshuffleDiscard,
  EVENT,
  ZONE,
} from "../../../../src/engine/api";

export default {
  fns: {
    serpentsAttack(game: GameContext) {
      for (const c of allCards(game))
        if (c.zone === ZONE.SetAside && def(game, c.id).encounterSet === "agents_of_yig")
          moveCard(game, c.id, ZONE.EncounterDeck);
      reshuffleDiscard(game, "encounter");
      emit(
        game,
        EVENT.Reshuffle,
        "The encounter discard pile and the Agents of Yig are shuffled into the encounter deck",
      );
    },
  },
} satisfies CardScript;
