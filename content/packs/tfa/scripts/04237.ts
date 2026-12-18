// The City of Archives (the scenario reference card): the cards' shared rules, here so that Return to The City of
// Archives, which plays with this card, finds them.
// Tokens (data): [skull] −1 (−3 with 5 or more cards in hand; Hard / Expert −2, an automatic failure with 5 or more);
// [cultist] / [elder_thing] −2 and 1 of your clues onto your location (on a failure; Hard / Expert always); [tablet] −3
// and a random card discarded (on a failure; Hard / Expert one per point failed by).
// The six tasks of act 2 (Restricted Access): five remembered facts and the Custodian under an investigator's control.
// Maximum hand size: the agendas lower it (04239, 04240), an investigator with a pendant ignores that after Final
// Recollection (`PENDANT`).
import {
  activeInvs,
  addCounter,
  allCards,
  argField,
  asNumber,
  asStrings,
  card,
  type CardScript,
  checkCondition,
  createCard,
  currentTest,
  def,
  defeatInvestigator,
  discard,
  drawCards,
  type EffCtx,
  emit,
  findByCode,
  flags,
  type GameContext,
  handLimit,
  type InstId,
  inv,
  type InvId,
  invName,
  locations,
  moveCard,
  moveInvestigator,
  playerCount,
  queue,
  randomInt,
  rememberedCount,
  reshuffleDiscard,
  resolveEffect,
  resolveEffects,
  runScript,
  type ScriptRun,
  setCardLocation,
  setCounter,
  shuffleDeck,
  CHOICE,
  EVENT,
  ZONE,
} from "../../../../src/engine/api";

export const REFERENCE = "04237";
export const CUSTODIAN = "04256";
export const OBSERVER = "01177";
export const BODY_OF_A_YITHIAN = "04244";
export const RESTRICTED_ACCESS = "04242";
export const REPOSSESSION = "04243";
const HALLS = "Halls of Pnakotus";
const SET_ASIDE_LOCATIONS = ["04251", "04252", "04253", "04254", "04255"];

/** the five tasks an investigator remembers; the sixth is the Custodian under control */
export const TASKS = [
  "foundTheProcess",
  "dissectedAnOrgan",
  "interviewedASubject",
  "realizedWhatYearItIs",
  "activatedTheDevice",
] as const;

export const custodianOf = (game: GameContext) =>
  allCards(game).find((c) => c.code === CUSTODIAN && c.zone === ZONE.Play);
/** how many of act 2's six tasks are done */
export const tasksDone = (game: GameContext) =>
  rememberedCount(game, TASKS) + (custodianOf(game)?.controller ? 1 : 0);

/** an investigator with a pendant ignores what lowers their maximum hand size, once Final Recollection has said so */
const PENDANT = (i: InvId) => `pendant:${i}`;
export const handSizeLowered = (game: GameContext, by: number) =>
  activeInvs(game)
    .filter((i) => !flags.scenarioCounter.get(game, PENDANT(i)))
    .map((i) => ({ target: i, mod: { stat: "handSize" as const, value: -by } }));

/** a Yithian enemy is at the investigator's location */
export const yithianHere = (game: GameContext, i: InvId) => {
  const here = inv(game, i).location;
  return (
    !!here &&
    allCards(game).some(
      (c) =>
        c.zone === ZONE.Enemy && c.location === here && def(game, c.id).traits.includes("Yithian"),
    )
  );
};

const otherHalls = (game: GameContext, i: InvId) => {
  const here = inv(game, i).location;
  if (!here || def(game, here).name !== HALLS) return [];
  return locations(game)
    .filter((l) => l.id !== here && def(game, l.id).name === HALLS)
    .map((l) => l.id);
};

/** "choose and discard" cards from hand one at a time until `keep` are left, then `then` runs */
function discardDownTo(game: GameContext, run: ScriptRun, fn: string, keep: number) {
  const hand = inv(game, run.you).hand;
  if (hand.length <= keep) return;
  const pick = run.chooseCard(
    [...hand],
    { text: "Discard which card from your hand?", key: "discardFromHand" },
    { auto: false },
  );
  discard(game, pick);
  queue(game, runScript({ code: REFERENCE, fn, ctx: run.ctx, args: run.args }));
}

export default {
  conditions: {
    anotherHall: (game: GameContext, ctx: EffCtx) =>
      !!ctx.you && otherHalls(game, ctx.you).length > 0,
  },
  fns: {
    // ---------- agendas ----------
    /** the agendas' backs: the encounter discard pile shuffled in; an uncontrolled Custodian to the most clues */
    encounterDiscardAndCustodian(game: GameContext, run: ScriptRun) {
      const c = custodianOf(game);
      if (c && !c.controller) {
        const most = Math.max(...locations(game).map((l) => l.clues));
        const at = run.chooseCard(
          locations(game)
            .filter((l) => l.clues === most)
            .map((l) => l.id),
          { text: "Move The Custodian to which location?", key: "custodianMoves" },
        );
        setCardLocation(game, c.id, at);
        emit(game, EVENT.Move, `The Custodian moves to ${def(game, at).name}`, { card: c.id });
      }
      reshuffleDiscard(game, "encounter");
    },
    /** The Replicator (agenda 1's back): up to 2 [[Item]] assets out of the top 9 cards of your deck drawn, it shuffled */
    theReplicator(game: GameContext, run: ScriptRun) {
      const taken = asNumber(argField(run.args, "taken")) ?? 0;
      const seen = asStrings(argField(run.args, "seen"));
      const top = taken ? seen : inv(game, run.you).deck.slice(0, 9);
      const items = top.filter((id) => {
        const d = def(game, id);
        return card(game, id).zone === ZONE.Deck && d.type === "asset" && d.traits.includes("Item");
      });
      const pick = items.length
        ? run.choose<InstId | "none">(
            [
              ...items.map((id) => ({ id, label: def(game, id).name, card: id, value: id })),
              { id: "none", label: "Take nothing", value: "none", key: "option.takeNothing" },
            ],
            { text: "Search the top 9 cards of your deck for an Item asset", key: "replicator" },
            { auto: false, kind: CHOICE.Generic, shown: top.filter((id) => !items.includes(id)) },
          )
        : "none";
      if (pick === "none") return shuffleDeck(game, run.you);
      moveCard(game, pick, ZONE.Hand);
      emit(game, EVENT.Search, `${invName(game, run.you)} draws ${def(game, pick).name}`, {
        inv: run.you,
        card: pick,
      });
      if (taken) return shuffleDeck(game, run.you);
      queue(
        game,
        runScript({
          code: REFERENCE,
          fn: "theReplicator",
          ctx: run.ctx,
          args: { taken: 1, seen: top },
        }),
      );
    },
    /** Final Recollection (agenda 2's back): each investigator with a pendant draws 2 cards and keeps their hand size */
    finalRecollection(game: GameContext) {
      for (const i of activeInvs(game)) {
        if (!checkCondition(game, { hasSupply: { supply: "pendant", who: "you" } }, { you: i }))
          continue;
        flags.scenarioCounter.set(game, PENDANT(i), 1);
        queue(game, drawCards({ inv: i, n: 2 }));
      }
    },
    /** Alien Existence (agenda 3's back): each surviving investigator is defeated */
    alienExistence(game: GameContext) {
      queue(game, ...activeInvs(game).map((i) => defeatInvestigator({ inv: i, by: "effect" })));
    },

    // ---------- acts ----------
    /** Finding Your Way (act 1's back): the five set-aside locations into play, The Custodian at one of them at random */
    findingYourWay(game: GameContext) {
      const placed: InstId[] = [];
      for (const code of SET_ASIDE_LOCATIONS) {
        const l = findByCode(game, code, [ZONE.SetAside]);
        if (!l) continue;
        moveCard(game, l.id, ZONE.Location);
        emit(game, EVENT.Location, `${def(game, l.id).name} is put into play`, { card: l.id });
        placed.push(l.id);
      }
      const c = findByCode(game, CUSTODIAN, [ZONE.SetAside]);
      if (!c || !placed.length) return;
      const at = placed[randomInt(game, placed.length)];
      moveCard(game, c.id, ZONE.Play, { location: at });
      emit(game, EVENT.Location, `The Custodian is at ${def(game, at).name}`, { card: c.id });
    },
    /** The Process (act 2's back): the act in the victory display, as a reminder (a copy: the act itself moves on) */
    theProcess(game: GameContext) {
      createCard(game, RESTRICTED_ACCESS, ZONE.Victory);
    },
    /** Repossession's draw: 1 more card if the hand is over its maximum */
    drawPastTheLimit(game: GameContext, run: ScriptRun) {
      if (inv(game, run.you).hand.length > handLimit(game, run.you))
        queue(game, drawCards({ inv: run.you, n: 1 }));
    },

    // ---------- locations ----------
    toAnotherHall(game: GameContext, run: ScriptRun) {
      const halls = otherHalls(game, run.you);
      if (!halls.length) return;
      const to = run.chooseCard(halls, { text: "Move to which hall?", key: "anotherHall" });
      queue(game, moveInvestigator({ inv: run.you, to }));
    },
    /** Great Library, at the end of the round: clues added until there are 4 */
    refillTheLibrary(game: GameContext, run: ScriptRun) {
      if (card(game, run.source).clues < 4) setCounter(game, run.source, "clues", 4);
    },
    /** Deconstruction Room: [combat] (4), +1 for each clue on it */
    dissect(game: GameContext, run: ScriptRun) {
      queue(
        game,
        resolveEffects({
          effects: [
            {
              op: "skillTest",
              skill: "combat",
              difficulty: 4 + card(game, run.source).clues,
              onSuccess: [{ op: "remember", key: "dissectedAnOrgan" }],
            },
          ],
          ctx: { ...run.ctx, you: run.you, source: run.source },
        }),
      );
    },
    /** Towers of Pnakotus: any number of cards discarded, the discard pile shuffled into the deck, 1 more card drawn */
    towers(game: GameContext, run: ScriptRun) {
      const n = asNumber(argField(run.args, "n")) ?? 0;
      const hand = inv(game, run.you).hand;
      const pick = hand.length
        ? run.choose<InstId | "done">(
            [
              ...hand.map((id) => ({ id, label: def(game, id).name, card: id, value: id })),
              { id: "done", label: "Done discarding", value: "done", key: "option.done" },
            ],
            { text: "Discard which card from your hand?", key: "discardFromHand" },
            { auto: false },
          )
        : "done";
      if (pick !== "done") {
        discard(game, pick);
        queue(game, runScript({ code: REFERENCE, fn: "towers", ctx: run.ctx, args: { n: n + 1 } }));
        return;
      }
      reshuffleDiscard(game, run.you);
      queue(game, drawCards({ inv: run.you, n: n + 1 }));
    },

    // ---------- The Custodian ----------
    /** its parley succeeded: 1 of your clues onto it; with 1 per investigator there, you take control of it */
    familiarMannerisms(game: GameContext, run: ScriptRun) {
      if (inv(game, run.you).clues > 0) {
        addCounter(game, run.you, "clues", -1);
        addCounter(game, run.source, "clues", 1);
        emit(game, EVENT.Clues, `${invName(game, run.you)} places 1 clue on The Custodian`, {
          inv: run.you,
          card: run.source,
        });
      }
      if (card(game, run.source).clues >= playerCount(game))
        queue(
          game,
          resolveEffect({
            effect: { op: "takeControl" },
            ctx: { you: run.you, source: run.source },
          }),
        );
    },

    // ---------- treacheries ----------
    /** Cruel Interrogations: with a subject interviewed, 1 horror and surge */
    cruelInterrogations(game: GameContext, run: ScriptRun) {
      if (!rememberedCount(game, ["interviewedASubject"])) return;
      queue(
        game,
        resolveEffects({
          effects: [{ op: "takeHorror", amount: 1 }, { op: "surge" }],
          ctx: { ...run.ctx, you: run.you, source: run.source },
        }),
      );
    },
    /** Lost Humanity, per point failed by: the top card of your deck out of the game */
    forgetTopCard(game: GameContext, run: ScriptRun) {
      const top = inv(game, run.you).deck[0];
      if (top) moveCard(game, top, ZONE.Removed);
    },
    /** Lost Humanity: with fewer than 10 cards in hand, deck and discard pile, you are driven insane */
    lostHumanity(game: GameContext, run: ScriptRun) {
      const me = inv(game, run.you);
      if (me.hand.length + me.deck.length + me.discard.length >= 10) return;
      flags.insane.set(game, run.you, true);
      emit(game, EVENT.Defeated, `${invName(game, run.you)} is driven insane`, { inv: run.you });
      queue(game, defeatInvestigator({ inv: run.you, by: "effect" }));
    },
    /** Captive Mind: all but X cards discarded from your hand, X your modified skill value for its test */
    captiveMind(game: GameContext, run: ScriptRun) {
      const keep =
        asNumber(argField(run.args, "keep")) ?? Math.max(0, currentTest(game)?.total ?? 0);
      discardDownTo(game, { ...run, args: { keep } }, "captiveMind", keep);
    },
    /** Out of Body Experience: your hand shuffled into your deck, as many cards drawn */
    outOfBody(game: GameContext, run: ScriptRun) {
      const hand = [...inv(game, run.you).hand];
      for (const id of hand) moveCard(game, id, ZONE.Deck, { inv: run.you });
      shuffleDeck(game, run.you);
      if (hand.length) queue(game, drawCards({ inv: run.you, n: hand.length }));
    },
  },
} satisfies CardScript;
