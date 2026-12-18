// Turn Back Time. Setup as The Doom of Eztli's (the scenario file), with its own three acts: the Relic of Ages (…A
// Device, of Some Sort) leaves the game and its owner's Relic of Ages (Repossess the Past) is set aside, out of their
// deck, for Reversal (04346) to hand over. Tokens: the reference card's (04344). Objective: act 3, Yig defeated (its back is R1). Everyone out is no resolution (the default), and the
// campaign ends either way (the flow).
import {
  allCards,
  advanceAct,
  cardIf,
  type CardScript,
  currentAct,
  flags,
  type GameContext,
  moveCard,
  queue,
  ZONE,
} from "../../../../src/engine/api";
import { RELIC_OF_AGES, YIG } from "../../../packs/tfa/scripts/04346";

const MOMENT_OF_DOOM = "04347";

export default {
  fns: {
    relicSetAside(game: GameContext) {
      for (const c of allCards(game))
        if (c.code === RELIC_OF_AGES && c.owner && (c.zone === ZONE.Deck || c.zone === ZONE.Play))
          moveCard(game, c.id, ZONE.SetAside);
    },
  },
  hooks: {
    checkObjectives(game: GameContext) {
      if (cardIf(game, currentAct(game))?.code === MOMENT_OF_DOOM && flags.defeated.get(game, YIG))
        queue(game, advanceAct({ by: "objective" }));
    },
  },
} satisfies CardScript;
