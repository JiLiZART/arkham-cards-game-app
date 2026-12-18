// The Boundary Beyond (the scenario reference card): the token table's functions and the cards' shared rules, here so
// that Return to The Boundary Beyond, which plays with this card, finds them.
// Tokens: [skull] −3 (−4) instead at an [[Ancient]] location; [cultist] 1 doom on a (each) [[Cultist]] enemy on a
// failure; [tablet] a (each) [[Serpent]] enemy at your location attacks you on a failure; [elder_thing] 1 clue from the
// token pool on the nearest [[Ancient]] location (on a failure, Easy / Standard).
// Acts and agendas: Crossing the Threshold's objective and back (Into the Past), Past and Present's and The Barrier Is
// Thin's backs (Vision of the Future: act 3a and agenda 3a set aside at setup come into play), The Harbinger's Pursuit
// (also Heart of the Elders' Serpents' Revenge). Hand of the Brotherhood's block on location abilities is the condition
// `handOfTheBrotherhood`, named by each [action] and [reaction] ability of the scenario's locations.
import {
  activeInvs,
  addCounter,
  advanceAct,
  allCards,
  campaignLogOf,
  card,
  cardIf,
  type CardScript,
  createCard,
  currentAct,
  currentAgenda,
  deckCards,
  def,
  discard,
  discardTop,
  distances,
  type EffCtx,
  emit,
  enemies,
  enemyAttacks,
  explore,
  attackKey,
  findByCode,
  flags,
  type GameContext,
  type InstId,
  inv,
  invIf,
  type InvId,
  invName,
  leadInvestigator,
  locations,
  moveCard,
  pile,
  placeDoom,
  queue,
  randomInt,
  reshuffleDiscard,
  resolveEffects,
  resolveWeakness,
  revealLocation,
  runScript,
  type ScriptRun,
  setCounter,
  shuffleDeck,
  shuffleIntoDeck,
  spawn,
  stackLocation,
  EVENT,
  ZONE,
} from "../../../../src/engine/api";
import { handConditions, handFns } from "./04188";

export const TENOCHTITLAN = "Tenochtitlán";
export const PRESENT_DAY = "Present-Day";
const ANCIENT = "Ancient";
const REFERENCE = "04161";
export const PADMA = "04186";
export const HARBINGER = "04062";
export const ACT_3 = "04167";
export const AGENDA_3 = "04164";
/** act 3's back resolved: Resolution 1 */
export const GATEWAY_HOME = "tbbGatewayHome";
/** the investigator whose exploration put the first Tenochtitlán location into play (Into the Past) */
const EXPLORER = "tbbExplorer";

const hasTrait = (game: GameContext, id: InstId, trait: string) =>
  def(game, id).traits.includes(trait);
const yourLocation = (game: GameContext, you: InvId | null | undefined) =>
  (you && invIf(game, you)?.location) || null;
/** the locations matching `ok` nearest to `from` (all of them when `from` is none) */
function nearest(game: GameContext, from: InstId | null, ok: (id: InstId) => boolean) {
  const ls = locations(game)
    .map((l) => l.id)
    .filter(ok);
  if (!from) return ls;
  const d = distances(game, from);
  const gap = (l: InstId) => d.get(l) ?? 99;
  const best = Math.min(...ls.map(gap));
  return ls.filter((l) => gap(l) === best);
}

/**
 * Search the collection for the Harbinger of Valusia and spawn it at the location farthest from all investigators (at
 * the lead's location with `fury` or more tally marks under Yig's Fury), with the damage the campaign log records, if
 * the Harbinger is still alive (The Harbinger's Pursuit; Heart of the Elders' Serpents' Revenge with 8)
 */
export function spawnHarbinger(game: GameContext, run: ScriptRun, fury: number) {
  const log = campaignLogOf(game);
  if (!log.harbingerAlive) return;
  const n = (k: string) => (typeof log[k] === "number" ? (log[k] as number) : 0);
  const lead = leadInvestigator(game);
  const at =
    n("yigsFury") >= fury
      ? inv(game, lead).location
      : run.chooseCard(
          farthest(game),
          { text: "Spawn the Harbinger of Valusia where?", key: "harbingerFarthest" },
          { who: lead },
        );
  if (!at) return;
  const h =
    allCards(game).find((c) => c.code === HARBINGER && c.zone === ZONE.SetAside)?.id ??
    createCard(game, HARBINGER, ZONE.SetAside);
  setCounter(game, h, "damage", n("harbinger_damage"));
  moveCard(game, h, ZONE.Limbo);
  queue(game, spawn({ enemy: h, inv: null, at }));
}

/**
 * As the game ends, "if the Harbinger of Valusia entered play during this scenario": in the victory display, it is
 * killed (`log:hidden:harbingerKilled`, for the flow to cross out "the Harbinger is still alive"); in play or set aside,
 * the damage on it replaces the recorded damage. Counts add up in the log, so the change is written
 * (`count:tfa:harbinger_damage`).
 */
export function recordHarbinger(game: GameContext) {
  const h = allCards(game).find(
    (c) =>
      c.code === HARBINGER &&
      (c.zone === ZONE.Enemy || c.zone === ZONE.SetAside || c.zone === ZONE.Victory),
  );
  if (!h) return;
  const log = campaignLogOf(game);
  const was = typeof log.harbinger_damage === "number" ? log.harbinger_damage : 0;
  const now = h.zone === ZONE.Victory ? 0 : card(game, h.id).damage;
  if (h.zone === ZONE.Victory) flags.logEntry.set(game, ["hidden", "harbingerKilled"], true);
  if (now !== was) flags.countEntry.set(game, ["tfa", "harbinger_damage"], now - was);
}

/** the locations farthest from all investigators (whose nearest investigator is the farthest away) */
function farthest(game: GameContext): InstId[] {
  const at = [...new Set(activeInvs(game).flatMap((i) => inv(game, i).location ?? []))];
  const gap = (l: InstId) => Math.min(...at.map((from) => distances(game, from).get(l) ?? 99));
  const ls = locations(game).map((l) => l.id);
  const most = Math.max(...ls.map(gap));
  return ls.filter((l) => gap(l) === most);
}

const printedCost = (game: GameContext, id: InstId) => {
  const c = def(game, id).cost;
  return typeof c === "number" ? c : 0;
};
const handCost = (game: GameContext, i: InvId) =>
  inv(game, i).hand.reduce((n, id) => n + printedCost(game, id), 0);
const isWeakness = (game: GameContext, id: InstId) => {
  const d = def(game, id);
  return d.subtype === "weakness" || d.subtype === "basicweakness";
};
const weaknessesIn = (game: GameContext, i: InvId) =>
  inv(game, i).discard.filter((id) => isWeakness(game, id));

/** each Serpent enemy at your location attacks you; `one`: the one you choose */
function serpentsAttack(game: GameContext, run: ScriptRun, one: boolean) {
  const here = yourLocation(game, run.you);
  const serpents = enemies(game)
    .filter((e) => e.location === here && hasTrait(game, e.id, "Serpent"))
    .map((e) => e.id);
  if (!serpents.length) return;
  const which = one
    ? [
        run.chooseCard(serpents, {
          text: "Which Serpent enemy attacks you?",
          key: "serpentAttacks",
        }),
      ]
    : serpents;
  queue(
    game,
    ...which.map((e) => enemyAttacks({ enemy: e, inv: run.you, aoo: false, key: attackKey(game) })),
  );
}

export default {
  conditions: {
    /** [skull]: the investigator testing is at an Ancient location */
    atAncient(game: GameContext, ctx: EffCtx) {
      const here = yourLocation(game, ctx.you);
      return !!here && hasTrait(game, here, ANCIENT);
    },
    ...handConditions,
    /** Serpent of Tenochtitlán: it is at an Ancient location with clues on it */
    atAncientWithClues(game: GameContext, ctx: EffCtx) {
      const at = ctx.source ? cardIf(game, ctx.source)?.location : null;
      const l = at ? cardIf(game, at) : undefined;
      return !!l && l.zone === ZONE.Location && l.clues > 0 && hasTrait(game, l.id, ANCIENT);
    },
    /** Zócalo: the cards in your hand cost 5 or more in all */
    handCostsFive(game: GameContext, ctx: EffCtx) {
      return !!ctx.you && handCost(game, ctx.you) >= 5;
    },
    /** Templo Mayor: a weakness in your discard pile */
    weaknessInDiscard(game: GameContext, ctx: EffCtx) {
      return !!ctx.you && weaknessesIn(game, ctx.you).length > 0;
    },
    /** Sacred Woods: no cards remaining in your deck */
    deckEmpty(game: GameContext, ctx: EffCtx) {
      return !!ctx.you && inv(game, ctx.you).deck.length === 0;
    },
    /** Window to Another Time: an Ancient location is in play */
    ancientInPlay(game: GameContext) {
      return locations(game).some((l) => hasTrait(game, l.id, ANCIENT));
    },
  },
  fns: {
    ...handFns,
    // ---------- tokens ----------
    doomOnACultist(game: GameContext, run: ScriptRun) {
      const cultists = enemies(game)
        .filter((e) => hasTrait(game, e.id, "Cultist"))
        .map((e) => e.id);
      if (!cultists.length) return;
      const e = run.chooseCard(cultists, {
        text: "Place 1 doom on which Cultist enemy?",
        key: "doomOnCultist",
      });
      queue(game, placeDoom({ card: e, n: 1 }));
    },
    doomOnEachCultist(game: GameContext) {
      queue(
        game,
        ...enemies(game)
          .filter((e) => hasTrait(game, e.id, "Cultist"))
          .map((e) => placeDoom({ card: e.id, n: 1 })),
      );
    },
    serpentHereAttacks(game: GameContext, run: ScriptRun) {
      serpentsAttack(game, run, true);
    },
    eachSerpentHereAttacks(game: GameContext, run: ScriptRun) {
      serpentsAttack(game, run, false);
    },
    clueOnNearestAncient(game: GameContext, run: ScriptRun) {
      const among = nearest(game, yourLocation(game, run.you), (l) => hasTrait(game, l, ANCIENT));
      if (!among.length) return;
      const l = run.chooseCard(among, {
        text: "Place 1 clue on which Ancient location?",
        key: "clueOnAncient",
      });
      addCounter(game, l, "clues", 1);
      emit(game, EVENT.Clues, `1 clue is placed on ${def(game, l).name}`, { card: l });
    },

    // ---------- the Harbinger ----------
    harbingersPursuit(game: GameContext, run: ScriptRun) {
      spawnHarbinger(game, run, 6);
    },

    // ---------- acts and agendas ----------
    /** Crossing the Threshold: after the first Tenochtitlán location enters play by exploring successfully, advance */
    crossingTheThreshold(game: GameContext, run: ScriptRun) {
      const l = run.ctx.location;
      if (!l || !hasTrait(game, l, TENOCHTITLAN) || !run.ctx.inv) return;
      flags.namedCards.set(game, EXPLORER, [run.ctx.inv]);
      queue(game, advanceAct({ by: "objective" }));
    },
    /** Into the Past: the explorer tests [willpower] (4); a failure shuffles a random basic Madness or Injury weakness in */
    intoThePast(game: GameContext) {
      const who = flags.namedCards.get(game, EXPLORER)?.[0];
      if (!who || invIf(game, who)?.status !== "playing") return;
      queue(
        game,
        resolveEffects({
          effects: [
            {
              op: "skillTest",
              skill: "willpower",
              difficulty: 4,
              onFail: [{ op: "script", fn: "lostInTime" }],
            },
          ],
          ctx: { you: who, source: null },
        }),
      );
    },
    lostInTime(game: GameContext, run: ScriptRun) {
      const pool = Object.values(game.db.cards).filter(
        (c) =>
          c.subtype === "basicweakness" && c.traits.some((t) => t === "Madness" || t === "Injury"),
      );
      if (!pool.length) return;
      const code = pool[randomInt(game, pool.length)].code;
      const id = createCard(game, code, ZONE.Deck, run.you);
      shuffleDeck(game, run.you);
      emit(
        game,
        EVENT.Shuffle,
        `${invName(game, run.you)} shuffles ${def(game, id).name} into their deck`,
        { inv: run.you, card: id },
      );
    },
    /**
     * Vision of the Future (Past and Present's back, `args` "act"; The Barrier Is Thin's back, "agenda"): the Tenochtitlán
     * locations (with no clues, from the agenda) to the victory display; on each Present-Day location the exploration
     * deck's location with its symbol; each investigator loses their clues; Padma Amrita spawns in Templo Mayor; the
     * other deck leaves the game and the set-aside act 3a and agenda 3a are the current act and agenda
     */
    visionOfTheFuture(game: GameContext, run: ScriptRun) {
      const fromAct = run.args === "act";
      for (const l of locations(game))
        if (hasTrait(game, l.id, TENOCHTITLAN) && (fromAct || l.clues === 0)) {
          moveCard(game, l.id, ZONE.Victory);
          emit(game, EVENT.Victory, `${def(game, l.id).name} is added to the victory display`, {
            card: l.id,
          });
        }
      const placed: InstId[] = [];
      for (const l of locations(game)) {
        if (!hasTrait(game, l.id, PRESENT_DAY)) continue;
        const symbol = def(game, l.id).symbol;
        const match = pile(game, ZONE.Exploration).find(
          (id) => def(game, id).type === "location" && def(game, id).symbol === symbol,
        );
        if (!match) continue;
        stackLocation(game, match, l.id);
        placed.push(match);
      }
      shuffleDeck(game, "exploration");
      for (const i of activeInvs(game)) setCounter(game, i, "clues", 0);
      // the other deck leaves the game; act 3a and agenda 3a come into play
      const other = fromAct ? currentAgenda(game) : currentAct(game);
      for (const id of [...(other ? [other] : []), ...deckCards(game, fromAct ? "agenda" : "act")])
        moveCard(game, id, ZONE.Removed);
      const act3 = findByCode(game, ACT_3, [ZONE.SetAside]);
      const agenda3 = findByCode(game, AGENDA_3, [ZONE.SetAside]);
      if (fromAct && agenda3) moveCard(game, agenda3.id, ZONE.Agenda);
      if (!fromAct && act3) moveCard(game, act3.id, ZONE.Act);
      // the act (agenda) advancing makes the next card its deck's: act 3a (agenda 3a) is put on top of it
      if (fromAct && act3) moveCard(game, act3.id, ZONE.ActDeck);
      if (!fromAct && agenda3) moveCard(game, agenda3.id, ZONE.AgendaDeck);
      const padma = findByCode(game, PADMA, [ZONE.SetAside]);
      const templo = locations(game).find((l) => def(game, l.id).name === "Templo Mayor");
      queue(
        game,
        ...placed.map((id) => revealLocation(id)),
        ...(padma && templo ? [spawn({ enemy: padma.id, inv: null, at: templo.id })] : []),
      );
    },

    /** The Gateway Home (act 3's back): R1 follows (the data's) */
    gatewayHome(game: GameContext) {
      flags.scenarioCounter.set(game, GATEWAY_HOME, 1);
    },

    // ---------- the locations ----------
    /** Zócalo: discard cards from your hand, one at a time, until their costs reach 5 (`args`: what is left); explore */
    discardForCost(game: GameContext, run: ScriptRun) {
      const left = typeof run.args === "number" ? run.args : 5;
      const hand = inv(game, run.you).hand;
      if (left <= 0 || !hand.length) {
        queue(game, explore(run.you, { stack: true }));
        return;
      }
      const id = run.chooseCard(
        [...hand],
        { text: "Discard which card? (costs of at least 5 in all)", key: "discardForCost" },
        { auto: false },
      );
      const rest = left - printedCost(game, id);
      discard(game, id);
      queue(
        game,
        runScript({ code: REFERENCE, fn: "discardForCost", ctx: run.ctx, args: Math.max(0, rest) }),
      );
    },
    /** Templo Mayor (04174): the encounter discard pile shuffled in, then discarded from until a Serpent enemy, spawned here */
    serpentFromTheDeck(game: GameContext, run: ScriptRun) {
      reshuffleDiscard(game, "encounter");
      for (;;) {
        const [top] = discardTop(game, "encounter", 1);
        if (!top) return;
        if (def(game, top).type === "enemy" && hasTrait(game, top, "Serpent")) {
          moveCard(game, top, ZONE.Limbo);
          queue(game, spawn({ enemy: top, inv: null, at: run.source }));
          return;
        }
      }
    },
    /** Templo Mayor (04175): your discard pile shuffled in, then discarded from until a weakness, which you draw */
    weaknessFromYourDeck(game: GameContext, run: ScriptRun) {
      const you = run.you;
      reshuffleDiscard(game, you);
      for (;;) {
        const [top] = discardTop(game, you, 1);
        if (!top) return;
        if (isWeakness(game, top)) {
          moveCard(game, top, ZONE.Hand, { inv: you });
          emit(game, EVENT.Draw, `${invName(game, you)} draws ${def(game, top).name}`, {
            inv: you,
            card: top,
          });
          resolveWeakness(game, you, top);
          return;
        }
      }
    },
    /** Templo Mayor (04175): a weakness from your discard pile shuffled into your deck */
    shuffleWeaknessBack(game: GameContext, run: ScriptRun) {
      const ws = weaknessesIn(game, run.you);
      if (!ws.length) return;
      const id = run.chooseCard(ws, {
        text: "Shuffle which weakness into your deck?",
        key: "shuffleWeakness",
      });
      shuffleIntoDeck(game, id, run.you);
    },
    /** Temples of Tenochtitlán (04177): 1 doom on an enemy you choose */
    doomOnAnEnemy(game: GameContext, run: ScriptRun) {
      const es = enemies(game).map((e) => e.id);
      if (!es.length) return;
      const e = run.chooseCard(es, { text: "Place 1 doom on which enemy?", key: "doomOnEnemy" });
      queue(game, placeDoom({ card: e, n: 1 }));
    },
    /** Chapultepec Hill (04178): you discard your hand */
    discardHand(game: GameContext, run: ScriptRun) {
      for (const id of inv(game, run.you).hand.slice()) discard(game, id);
    },
    /** Canals of Tenochtitlán (04181): 1 resource off it */
    canalsDrain(game: GameContext, run: ScriptRun) {
      if (card(game, run.source).resources > 0) addCounter(game, run.source, "resources", -1);
    },
    /** Window to Another Time: an Ancient location you choose back into the exploration deck */
    ancientBack(game: GameContext, run: ScriptRun) {
      const ls = locations(game)
        .filter((l) => hasTrait(game, l.id, ANCIENT))
        .map((l) => l.id);
      if (!ls.length) return;
      const l = run.chooseCard(ls, {
        text: "Shuffle which Ancient location into the exploration deck?",
        key: "ancientBack",
      });
      moveCard(game, l, ZONE.Exploration);
      shuffleDeck(game, "exploration");
      emit(game, EVENT.Shuffle, `${def(game, l).name} is shuffled into the exploration deck`, {
        card: l,
      });
    },
    /** Padma Amrita, after she attacks you: 1 of your clues flipped to its doom side, else 3 horror */
    padmasEmbrace(game: GameContext, run: ScriptRun) {
      const agenda = currentAgenda(game);
      if (inv(game, run.you).clues > 0 && agenda) {
        addCounter(game, run.you, "clues", -1);
        addCounter(game, agenda, "doom", 1);
        emit(game, EVENT.Doom, `${invName(game, run.you)} flips 1 clue to its doom side`, {
          inv: run.you,
        });
      } else
        queue(
          game,
          resolveEffects({
            effects: [{ op: "takeHorror", amount: 3 }],
            ctx: { you: run.you, source: run.source },
          }),
        );
    },
  },
} satisfies CardScript;
