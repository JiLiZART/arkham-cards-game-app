// The City of Archives. Setup: each investigator's unique [[Item]] assets and Alejandro Vela are set aside, out of play
// (they do not exist in this time), and their investigator card becomes a Body of a Yithian (the name, deck and trauma
// stay). The investigators who cooperated start in the Arrival Chamber with a Yithian Observer (aloof by act 1) and 1
// clue each; those who resisted captivity start in the Restraining Chamber, the Observer in the victory display.
// Objectives: act 2, three of the six tasks; act 3, each surviving investigator with 10 or more cards in hand (R1).
// The end: the investigator cards are their own again; R1 writes how many tasks were done
// (`count:hidden:tasksCompleted`) and whether an investigator controlled The Custodian (`log:hidden:rescuedCustodian`).
import {
  activeInvs,
  addCounter,
  advanceAct,
  allCards,
  campaignLogOf,
  cardIf,
  type CardScript,
  currentAct,
  def,
  emit,
  findByCode,
  flags,
  type GameContext,
  inv,
  invName,
  leadInvestigator,
  moveCard,
  queue,
  setCode,
  turnOrder,
  EVENT,
  ZONE,
} from "../../../../src/engine/api";
import {
  BODY_OF_A_YITHIAN,
  custodianOf,
  OBSERVER,
  REPOSSESSION,
  RESTRICTED_ACCESS,
  tasksDone,
} from "../../../packs/tfa/scripts/04237";

const ALEJANDRO_VELA = "04051";

export default {
  fns: {
    outOfTime(game: GameContext) {
      for (const c of allCards(game)) {
        if (!c.owner || (c.zone !== ZONE.Deck && c.zone !== ZONE.Play)) continue;
        const d = def(game, c.id);
        const item = d.type === "asset" && d.unique && d.traits.includes("Item");
        if (item || c.code === ALEJANDRO_VELA) moveCard(game, c.id, ZONE.SetAside);
      }
      for (const i of turnOrder(game)) setCode(game, inv(game, i).cardId, BODY_OF_A_YITHIAN);
    },
    yithianObserver(game: GameContext) {
      const observer = findByCode(game, OBSERVER, [ZONE.EncounterDeck]);
      if (campaignLogOf(game).resistedCaptivity) {
        if (observer) moveCard(game, observer.id, ZONE.Victory);
        return;
      }
      const at = inv(game, leadInvestigator(game)).location;
      if (observer && at) moveCard(game, observer.id, ZONE.Enemy, { location: at });
      for (const i of turnOrder(game)) {
        addCounter(game, i, "clues", 1);
        emit(game, EVENT.Clues, `${invName(game, i)} gains 1 clue`, { inv: i, data: { n: 1 } });
      }
    },
  },
  hooks: {
    checkObjectives(game: GameContext) {
      const act = cardIf(game, currentAct(game))?.code;
      if (act === RESTRICTED_ACCESS && tasksDone(game) >= 3)
        queue(game, advanceAct({ by: "objective" }));
      const invs = activeInvs(game);
      if (act === REPOSSESSION && invs.length && invs.every((i) => inv(game, i).hand.length >= 10))
        queue(game, advanceAct({ by: "objective" }));
    },
    ended(game: GameContext, won: boolean) {
      for (const i of turnOrder(game)) setCode(game, inv(game, i).cardId, i);
      if (!won) return;
      flags.countEntry.set(game, ["hidden", "tasksCompleted"], tasksDone(game));
      if (custodianOf(game)?.controller)
        flags.logEntry.set(game, ["hidden", "rescuedCustodian"], true);
    },
  },
} satisfies CardScript;
