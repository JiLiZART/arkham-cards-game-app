// Shattered Aeons. Setup: acts 4a Paradise Lost and Timelock set aside outside the act deck (the story faces of Ichtaca
// and Alejandro Vela bring one of them in, `storyChoice` on 04314); for every 10 tally marks under Yig's Fury, the top
// card of the lead investigator's deck facedown in the victory display, counting Vengeance 1.
// Objectives: act 2, an investigator enters A Pocket in Time; act 3, an investigator controls the Relic of Ages; act 4,
// its version's count of locations attached to the Relic (`actFourDone`, 04314). From act 3's back on, the Relic leaving
// play sends its locations back to the exploration deck and resets the act deck (`relicLeftPlay`). Act 4's backs end the
// scenario: Mend the Shatter R1 or R5, Paradise Lost R2, Timelock R3; agenda 3's R4; everyone out is no resolution.
// Spawns: Temporal Devourer's (`devourerSpawn`, 04338); act 1's "no empty location" rule reveals the exploration deck
// until a location, which comes into play for the enemy.
// The end: each location attached to the Relic with Victory X to the victory display; the Harbinger of Valusia, had it
// entered play, recorded (`recordHarbinger`, 04161). Yig's Fury is the engine's record of the vengeance.
import {
  advanceAct,
  campaignLogOf,
  cardIf,
  type CardScript,
  createCard,
  currentAct,
  def,
  emit,
  enemiesAt,
  flags,
  type GameContext,
  type InstId,
  inv,
  invsAt,
  leadInvestigator,
  locations,
  moveCard,
  pile,
  queue,
  revealLocation,
  shuffleDeck,
  activeInvs,
  EVENT,
  ZONE,
} from "../../../../src/engine/api";
import { recordHarbinger } from "../../../packs/tfa/scripts/04161";
import {
  actFourDone,
  controlledRelic,
  MEND_THE_SHATTER,
  PARADISE_LOST,
  POCKET,
  RELIC_IS_KEY,
  relicInPlay,
  relicLeftPlay,
  relicLocations,
  TIMELOCK,
  YITHIAN_RELIC,
} from "../../../packs/tfa/scripts/04314";
import { devourerSpawn, TEMPORAL_DEVOURER } from "../../../packs/tfa/scripts/04338";

const WORLDS_BEYOND = "04318";
const SEARCH_FOR_THE_BROTHERHOOD = "04319";
const ACT_FOUR = [MEND_THE_SHATTER, PARADISE_LOST, TIMELOCK];

const actCode = (game: GameContext) => cardIf(game, currentAct(game))?.code;
const isEmpty = (game: GameContext, l: InstId) =>
  !invsAt(game, l).length && !enemiesAt(game, l).length;
const spawnsEmpty = (game: GameContext, enemy: InstId) => {
  const s = def(game, enemy).spawn;
  return (
    s === "emptyLocation" || s === "farthestEmptyLocation" || (typeof s === "object" && !!s.empty)
  );
};

/** Worlds Beyond: the exploration deck revealed until a location, which comes into play; the deck shuffled */
function locationFromExploration(game: GameContext): InstId | undefined {
  const l = pile(game, ZONE.Exploration).find((id) => def(game, id).type === "location");
  if (!l) return undefined;
  moveCard(game, l, ZONE.Location);
  shuffleDeck(game, "exploration");
  emit(game, EVENT.Location, `${def(game, l).name} comes into play from the exploration deck`, {
    card: l,
  });
  queue(game, revealLocation(l));
  return l;
}

export default {
  fns: {
    setAsideActs(game: GameContext) {
      for (const code of [PARADISE_LOST, TIMELOCK]) createCard(game, code, ZONE.SetAside);
    },
    /** for every 10 tally marks under Yig's Fury, the lead's top card facedown in the victory display (Vengeance 1) */
    yigsFury(game: GameContext) {
      const fury = campaignLogOf(game).yigsFury;
      const n = typeof fury === "number" ? Math.floor(fury / 10) : 0;
      if (!n) return;
      const lead = leadInvestigator(game);
      shuffleDeck(game, lead);
      for (const id of inv(game, lead).deck.slice(0, n)) {
        moveCard(game, id, ZONE.Victory);
        flags.gainedVengeance.set(game, id, 1);
      }
      emit(
        game,
        EVENT.Victory,
        `Yig's Fury: ${n} facedown card(s) in the victory display (Vengeance 1 each)`,
      );
    },
  },
  hooks: {
    checkObjectives(game: GameContext) {
      const act = actCode(game);
      if (
        flags.scenarioCounter.get(game, RELIC_IS_KEY) &&
        act !== YITHIAN_RELIC &&
        !relicInPlay(game)
      ) {
        relicLeftPlay(game);
        return;
      }
      const pocket = locations(game).find((l) => l.code === POCKET);
      const done =
        (act === SEARCH_FOR_THE_BROTHERHOOD &&
          !!pocket &&
          activeInvs(game).some((i) => inv(game, i).location === pocket.id)) ||
        (act === YITHIAN_RELIC && !!controlledRelic(game)) ||
        (!!act && ACT_FOUR.includes(act) && actFourDone(game, act));
      if (done) queue(game, advanceAct({ by: "objective" }));
    },
    spawnRedirect(game: GameContext, enemy: InstId, drawer?: string | null) {
      if (cardIf(game, enemy)?.code === TEMPORAL_DEVOURER)
        return devourerSpawn(game, enemy, drawer);
      if (actCode(game) !== WORLDS_BEYOND || !spawnsEmpty(game, enemy)) return undefined;
      if (locations(game).some((l) => isEmpty(game, l.id))) return undefined;
      return locationFromExploration(game);
    },
    ended(game: GameContext) {
      for (const id of relicLocations(game)) {
        const c = cardIf(game, id);
        if (c && c.zone !== ZONE.Location && def(game, id).victory !== undefined)
          moveCard(game, id, ZONE.Victory);
      }
      recordHarbinger(game);
    },
  },
} satisfies CardScript;
