// Shattered Ages (Shattered Aeons) — Revelation: test [willpower] (4). On a failure, 1 clue from the token pool on each
// location except the Nexus of N'kai.
import {
  addCounter,
  type CardScript,
  emit,
  type GameContext,
  locations,
  EVENT,
} from "../../../../src/engine/api";
import { NEXUS } from "./04314";

export default {
  fns: {
    shatteredAges(game: GameContext) {
      for (const l of locations(game)) if (l.code !== NEXUS) addCounter(game, l.id, "clues", 1);
      emit(game, EVENT.Clues, "Shattered Ages: 1 clue on each location except the Nexus of N'kai");
    },
  },
} satisfies CardScript;
