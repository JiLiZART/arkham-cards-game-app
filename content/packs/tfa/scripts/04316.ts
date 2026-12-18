// Pendulous Threads (Shattered Aeons, agenda 2) — Forced: the Relic's holder eliminated ends the scenario at agenda 3b
// (R4: `relicHolderEliminated`, 04314). Back, The Nexus Falters: the encounter discard pile shuffled in; 2 doom on the
// Nexus of N'kai with Formless Spawn in play, or Formless Spawn from the victory display into the encounter deck; this
// agenda goes to the victory display with Vengeance 1.
import {
  type CardScript,
  emit,
  findByCode,
  type GameContext,
  moveCard,
  placeDoom,
  queue,
  reshuffleDiscard,
  shuffleDeck,
  EVENT,
  ZONE,
} from "../../../../src/engine/api";
import { agendaToVictory, NEXUS, relicHolderEliminated } from "./04314";

const FORMLESS_SPAWN = "04337";
const PENDULOUS_THREADS = "04316";

export default {
  fns: {
    nexusFalters(game: GameContext) {
      reshuffleDiscard(game, "encounter");
      emit(game, EVENT.Reshuffle, "The encounter discard pile is shuffled into the encounter deck");
      const inPlay = findByCode(game, FORMLESS_SPAWN, [ZONE.Enemy]);
      const nexus = findByCode(game, NEXUS, [ZONE.Location]);
      if (inPlay && nexus) queue(game, placeDoom({ card: nexus.id, n: 2 }));
      const beaten = findByCode(game, FORMLESS_SPAWN, [ZONE.Victory]);
      if (beaten) {
        moveCard(game, beaten.id, ZONE.EncounterDeck);
        shuffleDeck(game, "encounter");
        emit(game, EVENT.Shuffle, "Formless Spawn is shuffled into the encounter deck", {
          card: beaten.id,
        });
      }
      agendaToVictory(game, PENDULOUS_THREADS);
    },
  },
  hooks: {
    eliminated: (game, _run, i) => relicHolderEliminated(game, i),
  },
} satisfies CardScript;
