// The Boundary Beyond. Setup: act 3a and agenda 3a are set aside, outside the decks (Vision of the Future, the back of
// act 2 or agenda 2, brings them into play: the reference card's script, 04161). The start, the Zócalo or Coyoacán, is
// the flow's input `tbbStartAtCoyoacan` (a hidden log entry; absent: the Zócalo).
// Objectives: act 2, six Tenochtitlán locations in play with no clues; act 3, Padma Amrita defeated (its clues spent in
// Templo Mayor are the act's data). Act 3's back is R1, agenda 3's R2; everyone out is no resolution.
// The end: at act 2, the Tenochtitlán locations in play with no clues go to the victory display (no resolution, R2);
// X paths are known, X the Tenochtitlán locations in the victory display (`count:campaign_notes:pathsKnown`, the change
// from the log's count); R1 with X ≥ 3: Ichtaca has confidence in you (`log:campaign_notes:ichtacaHasConfidence`); the
// Harbinger's damage or death (`recordHarbinger`). Yig's Fury is the engine's record of the vengeance.
import {
  advanceAct,
  campaignLogOf,
  cardIf,
  type CardScript,
  createCard,
  currentAct,
  def,
  flags,
  type GameContext,
  locations,
  cardsIn,
  moveCard,
  queue,
  ZONE,
} from "../../../../src/engine/api";
import {
  ACT_3,
  AGENDA_3,
  GATEWAY_HOME,
  PADMA,
  recordHarbinger,
  TENOCHTITLAN,
} from "../../../packs/tfa/scripts/04161";

const PAST_AND_PRESENT = "04166";
const tenochtitlan = (game: GameContext, id: string) => def(game, id).traits.includes(TENOCHTITLAN);
const actCode = (game: GameContext) => cardIf(game, currentAct(game))?.code;

export default {
  fns: {
    setAsideFinale(game: GameContext) {
      for (const code of [ACT_3, AGENDA_3]) createCard(game, code, ZONE.SetAside);
    },
  },
  hooks: {
    checkObjectives(game: GameContext) {
      const act = actCode(game);
      if (act === PAST_AND_PRESENT) {
        const done = locations(game).filter((l) => tenochtitlan(game, l.id) && l.clues === 0);
        if (done.length >= 6) queue(game, advanceAct({ by: "objective" }));
      } else if (act === ACT_3 && flags.defeated.get(game, PADMA))
        queue(game, advanceAct({ by: "objective" }));
    },
    ended(game: GameContext) {
      if (actCode(game) === PAST_AND_PRESENT)
        for (const l of locations(game))
          if (tenochtitlan(game, l.id) && l.clues === 0) moveCard(game, l.id, ZONE.Victory);
      const paths = cardsIn(game, ZONE.Victory).filter((c) => tenochtitlan(game, c.id)).length;
      const known = campaignLogOf(game).pathsKnown;
      const was = typeof known === "number" ? known : 0;
      if (paths !== was) flags.countEntry.set(game, ["campaign_notes", "pathsKnown"], paths - was);
      if (flags.scenarioCounter.get(game, GATEWAY_HOME) && paths >= 3)
        flags.logEntry.set(game, ["campaign_notes", "ichtacaHasConfidence"], true);
      recordHarbinger(game);
    },
  },
} satisfies CardScript;
