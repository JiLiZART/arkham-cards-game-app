// Threads of Time (Shattered Aeons, agenda 1) — Forced: the Relic's holder eliminated ends the scenario at agenda 3b
// (R4: `relicHolderEliminated`, 04314). Back, The Spawn of N'Kai: the encounter discard pile shuffled in, the set-aside
// Formless Spawn spawns in the Nexus of N'kai, and this agenda goes to the victory display with Vengeance 1.
import {
  type CardScript,
  emit,
  findByCode,
  type GameContext,
  moveCard,
  queue,
  reshuffleDiscard,
  spawn,
  EVENT,
  ZONE,
} from "../../../../src/engine/api";
import { agendaToVictory, NEXUS, relicHolderEliminated } from "./04314";

const FORMLESS_SPAWN = "04337";
const THREADS_OF_TIME = "04315";

export default {
  fns: {
    spawnOfNkai(game: GameContext) {
      reshuffleDiscard(game, "encounter");
      emit(game, EVENT.Reshuffle, "The encounter discard pile is shuffled into the encounter deck");
      const spawnling = findByCode(game, FORMLESS_SPAWN, [ZONE.SetAside]);
      const nexus = findByCode(game, NEXUS, [ZONE.Location]);
      if (spawnling && nexus) {
        moveCard(game, spawnling.id, ZONE.Limbo);
        queue(game, spawn({ enemy: spawnling.id, inv: null, at: nexus.id }));
      }
      agendaToVictory(game, THREADS_OF_TIME);
    },
  },
  hooks: {
    eliminated: (game, _run, i) => relicHolderEliminated(game, i),
  },
} satisfies CardScript;
