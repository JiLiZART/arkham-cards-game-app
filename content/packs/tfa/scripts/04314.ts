// Shattered Aeons (the scenario reference card): the token table's functions and the cards' shared rules, here so that
// Return to Shattered Aeons, which plays with this card, finds them.
// Tokens: [skull] −4 (−5) instead with the Relic of Ages at your location; [cultist] 1 doom on the nearest (each)
// [[Cultist]] enemy unless the test succeeded by 1; [elder_thing] the topmost [[Hex]] of the encounter discard pile
// into the exploration deck (on a failure, Easy / Standard).
// The locations: Nexus of N'kai's horror and A Pocket in Time's damage per clue on the other side of a move (not when the
// move is the exploration's own), Mu's extra token, Atlantis sinking, Pnakotus' and Valusia's group-limited actions (the
// tokens "in the chaos bag or sealed on cards in play": nothing is sealed until `engine-bless-curse`, so the bag only).
// The acts: Return to Another Time, Gateways to Other Times, The Yithian Relic (its actions, its back), the act 4
// versions' shared action (a Shattered location attached facedown to the Relic: beneath it, remembered by
// `RELIC_LOCATIONS`) and It Is Done (R5 with Repossess the Past, else R1).
import {
  activeInvs,
  addCounter,
  allCards,
  campaignLogOf,
  card,
  cardIf,
  type CardScript,
  chaosBag,
  createCard,
  currentAct,
  checkObjectives,
  currentTest,
  def,
  defeatEnemy,
  defeatInvestigator,
  discoverClues,
  drawCards,
  type EffCtx,
  emit,
  exhaustEnemy,
  endScenario,
  enemiesAt,
  findByCode,
  flags,
  flip,
  type GameContext,
  type InstId,
  invIf,
  type InvId,
  invName,
  invsAt,
  leadInvestigator,
  moveCard,
  pile,
  placeInvestigator,
  putBeneath,
  queue,
  resolveEffect,
  revealAnotherToken,
  runScript,
  type ScriptRun,
  setCardLocation,
  setController,
  setEngaged,
  shuffleDeck,
  spawn,
  turnOrder,
  EVENT,
  ZONE,
} from "../../../../src/engine/api";

const REFERENCE = "04314";
export const NEXUS = "04324";
export const POCKET = "04330";
export const RELIC = "04343";
export const REPOSSESS_THE_PAST = "04303";
export const ICHTACA = "04325";
export const ALEJANDRO = "04326";
export const MEND_THE_SHATTER = "04321";
export const PARADISE_LOST = "04322";
export const TIMELOCK = "04323";
export const YITHIAN_RELIC = "04320";
export const VALUSIA = "04335";
export const PNAKOTUS = "04334";
const RELIC_NAME = "Relic of Ages";
const SHATTERED = "Shattered";
const OTHERWORLD = "Otherworld";
const SYMBOLS = ["skull", "cultist", "tablet", "elderThing"];
/** the locations attached facedown to the Relic of Ages (act 4), in the order they were */
export const RELIC_LOCATIONS = "saRelicLocations";
/** The Relic is the Key resolved: the Relic leaving play shuffles its locations back and resets the act deck */
export const RELIC_IS_KEY = "saRelicIsKey";
/** "you cannot parley with …" for the rest of the scenario, by the enemy's code */
export const noParley = (code: string) => `saNoParley:${code}`;

const hasTrait = (game: GameContext, id: InstId, trait: string) =>
  def(game, id).traits.includes(trait);
const yourLocation = (game: GameContext, you: InvId | null | undefined) =>
  (you && invIf(game, you)?.location) || null;
export const isRelic = (game: GameContext, id: InstId) => def(game, id).name === RELIC_NAME;
const inBag = (game: GameContext, token: string) =>
  chaosBag(game).filter((t) => t === token).length;

/** the Relic of Ages in play: under an investigator's control, or attached to a location */
export const relicInPlay = (game: GameContext) =>
  allCards(game).find(
    (c) => isRelic(game, c.id) && (c.zone === ZONE.Play || c.zone === ZONE.Attached),
  );
/** where the Relic of Ages in play is: its controller's location, or the location it is attached to */
export function relicLocation(game: GameContext): InstId | null {
  const r = relicInPlay(game);
  if (!r) return null;
  return r.zone === ZONE.Play && r.controller
    ? (invIf(game, r.controller)?.location ?? null)
    : r.location;
}
/** the investigators' version of the Relic of Ages, under one's control */
export const controlledRelic = (game: GameContext) =>
  allCards(game).find((c) => isRelic(game, c.id) && c.zone === ZONE.Play && !!c.controller);
/** the locations attached to the Relic of Ages */
export const relicLocations = (game: GameContext): InstId[] =>
  flags.namedCards.get(game, RELIC_LOCATIONS) ?? [];
/** the investigator has the Relic of Ages in their hand, deck, discard pile or play area */
export const holdsRelic = (game: GameContext, i: InvId) =>
  allCards(game).some(
    (c) =>
      isRelic(game, c.id) &&
      ((c.owner === i &&
        (c.zone === ZONE.Hand || c.zone === ZONE.Deck || c.zone === ZONE.Discard)) ||
        (c.zone === ZONE.Play && c.controller === i)),
  );

/**
 * The location on the other side of a move to or from this one (`ctx.source`): where the investigator came from when they
 * entered it, where they are now when they left it; none when the move was the exploration's own
 */
function otherSide(game: GameContext, ctx: EffCtx): InstId | null {
  if (ctx.via === "explore" || !ctx.inv || !ctx.source) return null;
  const now = invIf(game, ctx.inv)?.location ?? null;
  const other = now === ctx.source ? (ctx.from ?? null) : now;
  return other && cardIf(game, other)?.zone === ZONE.Location ? other : null;
}
const perClue = (game: GameContext, run: ScriptRun, kind: "takeHorror" | "takeDamage") => {
  const other = otherSide(game, run.ctx);
  const n = other ? card(game, other).clues : 0;
  if (!n || !run.ctx.inv) return;
  queue(
    game,
    resolveEffect({
      effect: { op: kind, amount: n },
      ctx: { you: run.ctx.inv, source: run.source },
    }),
  );
};

/** each investigator and enemy at the location moved to A Pocket in Time */
function moveEveryoneToPocket(game: GameContext, from: InstId) {
  const pocket = findByCode(game, POCKET, [ZONE.Location]);
  if (!pocket) return;
  for (const i of invsAt(game, from)) placeInvestigator(game, i, pocket.id);
  for (const e of enemiesAt(game, from)) setCardLocation(game, e.id, pocket.id);
}

/** the act's objective: how many locations it takes, and which one */
export function actFourDone(game: GameContext, code: string): boolean {
  const attached = relicLocations(game).map((id) => cardIf(game, id)?.code);
  if (code === MEND_THE_SHATTER) return attached.length >= 1 + turnOrder(game).length;
  if (code === PARADISE_LOST) return attached.includes(VALUSIA);
  if (code === TIMELOCK) return attached.includes(PNAKOTUS);
  return false;
}

/**
 * The Relic is the Key's rule: the Relic of Ages left play, so each location attached to it goes back into the
 * exploration deck and the act deck is reset to act 3a
 */
export function relicLeftPlay(game: GameContext) {
  for (const id of relicLocations(game))
    if (cardIf(game, id) && cardIf(game, id)?.zone !== ZONE.Location)
      moveCard(game, id, ZONE.Exploration);
  flags.namedCards.set(game, RELIC_LOCATIONS, []);
  shuffleDeck(game, "exploration");
  emit(
    game,
    EVENT.Reshuffle,
    "The Relic of Ages left play: its locations return to the exploration deck",
  );
  // the act deck back to act 3a, the act 4 version in play beneath it
  const act4 = currentAct(game);
  const act3 = findByCode(game, YITHIAN_RELIC, [ZONE.Removed]);
  if (!act4 || !act3) return;
  moveCard(game, act4, ZONE.ActDeck);
  moveCard(game, act3.id, ZONE.Act);
  emit(game, EVENT.Act, "The act deck is reset to act 3a", { card: act3.id });
}

export default {
  conditions: {
    /** [skull]: the Relic of Ages is at the testing investigator's location */
    relicAtYourLocation(game: GameContext, ctx: EffCtx) {
      const here = yourLocation(game, ctx.you);
      return !!here && relicLocation(game) === here;
    },
    /** Nexus of N'kai: the move went to or came from an [[Otherworld]] location, not by exploring */
    otherworldMove(game: GameContext, ctx: EffCtx) {
      const other = otherSide(game, ctx);
      return !!other && hasTrait(game, other, OTHERWORLD);
    },
    /** A Pocket in Time: the move went to or came from a [[Shattered]] location, not by exploring */
    shatteredMove(game: GameContext, ctx: EffCtx) {
      const other = otherSide(game, ctx);
      return !!other && hasTrait(game, other, SHATTERED);
    },
    /** City of the Unseen: the doom went on a [[Cultist]] enemy here */
    cultistHere(game: GameContext, ctx: EffCtx) {
      const e = ctx.card ? cardIf(game, ctx.card) : undefined;
      return (
        !!e && e.zone === ZONE.Enemy && e.location === ctx.source && hasTrait(game, e.id, "Cultist")
      );
    },
    /** Mu: no other symbol was revealed before this one during the test */
    firstSymbolThisTest(game: GameContext) {
      const t = currentTest(game);
      if (!t) return false;
      return t.tokens.filter((x) => SYMBOLS.includes(x)).length === 1;
    },
    /** Pnakotus: 3 or more [tablet] tokens in the chaos bag */
    threeTablets(game: GameContext) {
      return inBag(game, "tablet") >= 3;
    },
    /** Valusia: 3 or more [cultist] tokens in the chaos bag */
    threeCultists(game: GameContext) {
      return inBag(game, "cultist") >= 3;
    },
    /** Ichtaca's and Alejandro Vela's parley: not refused for the rest of the scenario */
    mayParley(game: GameContext, ctx: EffCtx) {
      const c = ctx.source ? cardIf(game, ctx.source) : undefined;
      return !!c && !flags.scenarioCounter.get(game, noParley(c.code));
    },
    /** The Yithian Relic: the Relic of Ages is in your deck or discard pile */
    relicInYourDeckOrDiscard(game: GameContext, ctx: EffCtx) {
      return allCards(game).some(
        (c) =>
          isRelic(game, c.id) &&
          c.owner === ctx.you &&
          (c.zone === ZONE.Deck || c.zone === ZONE.Discard),
      );
    },
    /** The Yithian Relic: the Relic of Ages is attached to your location and it has no clues */
    relicAttachedHereNoClues(game: GameContext, ctx: EffCtx) {
      const r = relicInPlay(game);
      const here = yourLocation(game, ctx.you);
      return (
        !!r &&
        r.zone === ZONE.Attached &&
        !!here &&
        r.location === here &&
        card(game, here).clues === 0
      );
    },
  },
  fns: {
    // ---------- tokens ----------
    /** [cultist]: unless the test succeeded by 1, 1 doom on the nearest (`args` "nearest") or each Cultist enemy */
    doomUnlessByOne(game: GameContext, run: ScriptRun) {
      if ((run.ctx.succeedBy ?? -1) >= 1) return;
      queue(
        game,
        resolveEffect({
          effect: {
            op: "placeDoom",
            amount: 1,
            on: run.args === "each" ? "eachCultist" : "nearestCultist",
          },
          ctx: { ...run.ctx, you: run.you },
        }),
      );
    },
    /** [elder_thing]: the topmost Hex treachery of the encounter discard pile into the exploration deck */
    hexIntoExploration(game: GameContext) {
      const hex = [...pile(game, ZONE.EncounterDiscard)]
        .reverse()
        .find((id) => def(game, id).type === "treachery" && hasTrait(game, id, "Hex"));
      if (!hex) return;
      moveCard(game, hex, ZONE.Exploration);
      shuffleDeck(game, "exploration");
      emit(game, EVENT.Shuffle, `${def(game, hex).name} is shuffled into the exploration deck`, {
        card: hex,
      });
    },

    // ---------- the locations ----------
    horrorPerClue(game: GameContext, run: ScriptRun) {
      perClue(game, run, "takeHorror");
    },
    damagePerClue(game: GameContext, run: ScriptRun) {
      perClue(game, run, "takeDamage");
    },
    /** City of the Unseen: 1 more doom on the Cultist (placed as is, so it sets off nothing again) */
    additionalDoom(game: GameContext, run: ScriptRun) {
      const e = run.ctx.card;
      if (!e) return;
      addCounter(game, e, "doom", 1);
      emit(game, EVENT.Doom, `City of the Unseen: 1 additional doom on ${def(game, e).name}`, {
        card: e,
      });
    },
    /** Mu: the symbol gains "Reveal another token" */
    muRevealsAnother(game: GameContext) {
      revealAnotherToken(game);
    },
    /** Atlantis: 1 doom; at 3 it leaves the game, and each enemy and investigator there is defeated */
    atlantisSinks(game: GameContext, run: ScriptRun) {
      const at = run.source;
      addCounter(game, at, "doom", 1);
      emit(game, EVENT.Doom, "1 doom is placed on Atlantis", { card: at });
      if (card(game, at).doom < 3) return;
      queue(
        game,
        ...enemiesAt(game, at).map((e) => defeatEnemy({ enemy: e.id, by: null })),
        ...invsAt(game, at).map((i) => defeatInvestigator({ inv: i, by: "effect" })),
        runScript({ code: REFERENCE, fn: "atlantisGone", ctx: { source: at } }),
      );
    },
    atlantisGone(game: GameContext, run: ScriptRun) {
      if (cardIf(game, run.source)?.zone !== ZONE.Location) return;
      moveCard(game, run.source, ZONE.Removed);
      emit(game, EVENT.Remove, "Atlantis sinks beneath the waves: it is removed from the game", {
        card: run.source,
      });
    },
    /** Pnakotus: discover all of its clues, then draw that many cards */
    pnakotusArchives(game: GameContext, run: ScriptRun) {
      const here = yourLocation(game, run.you);
      const n = here ? card(game, here).clues : 0;
      if (!here || !n) return;
      queue(
        game,
        discoverClues({ inv: run.you, location: here, n }),
        drawCards({ inv: run.you, n }),
      );
    },

    // ---------- the acts ----------
    /** Return to Another Time (act 1's back): the set-aside A Pocket in Time into the exploration deck */
    returnToAnotherTime(game: GameContext) {
      const pocket = findByCode(game, POCKET, [ZONE.SetAside]);
      if (!pocket) return;
      moveCard(game, pocket.id, ZONE.Exploration);
      shuffleDeck(game, "exploration");
      emit(game, EVENT.Shuffle, "A Pocket in Time is shuffled into the exploration deck", {
        card: pocket.id,
      });
    },
    /**
     * Gateways to Other Times (act 2's back): the six Shattered locations into the exploration deck, then a Hex from the
     * encounter discard pile for each investigator; with the relic missing, the Relic of Ages attached to A Pocket in Time
     */
    gatewaysToOtherTimes(game: GameContext, run: ScriptRun) {
      for (const c of allCards(game))
        if (
          c.zone === ZONE.SetAside &&
          def(game, c.id).type === "location" &&
          hasTrait(game, c.id, SHATTERED)
        )
          moveCard(game, c.id, ZONE.Exploration);
      shuffleDeck(game, "exploration");
      emit(game, EVENT.Shuffle, "The Shattered locations are shuffled into the exploration deck");
      queue(
        game,
        ...activeInvs(game).map(() =>
          runScript({ code: REFERENCE, fn: "hexIntoExploration", ctx: { source: run.ctx.source } }),
        ),
      );
      const relic = findByCode(game, RELIC, [ZONE.SetAside, ZONE.EncounterDeck]);
      const pocket = findByCode(game, POCKET, [ZONE.Location]);
      if (!campaignLogOf(game).relicIsMissing || !relic || !pocket) return;
      moveCard(game, relic.id, ZONE.Attached, { location: pocket.id });
      setController(game, relic.id, null);
      emit(game, EVENT.Attach, "The Relic of Ages is attached to A Pocket in Time", {
        card: relic.id,
      });
    },
    /** The Yithian Relic: search your deck and discard pile for the Relic of Ages, into your hand; shuffle your deck */
    searchForRelic(game: GameContext, run: ScriptRun) {
      const r = allCards(game).find(
        (c) =>
          isRelic(game, c.id) &&
          c.owner === run.you &&
          (c.zone === ZONE.Deck || c.zone === ZONE.Discard),
      );
      if (r) {
        moveCard(game, r.id, ZONE.Hand, { inv: run.you });
        emit(game, EVENT.Search, `${invName(game, run.you)} finds the Relic of Ages`, {
          inv: run.you,
          card: r.id,
        });
      }
      shuffleDeck(game, run.you);
    },
    /** The Yithian Relic: take control of the Relic of Ages attached to your location */
    takeRelic(game: GameContext, run: ScriptRun) {
      const r = relicInPlay(game);
      if (!r || r.zone !== ZONE.Attached) return;
      moveCard(game, r.id, ZONE.Play);
      setController(game, r.id, run.you);
      emit(game, EVENT.Control, `${invName(game, run.you)} takes control of the Relic of Ages`, {
        inv: run.you,
        card: r.id,
      });
      queue(game, checkObjectives());
    },
    /**
     * The Relic is the Key (act 3's back): the Relic's rule from now on; Ichtaca spawns in the Nexus if she is set
     * against you, Alejandro Vela in A Pocket in Time if he is
     */
    relicIsTheKey(game: GameContext) {
      flags.scenarioCounter.set(game, RELIC_IS_KEY, 1);
      const log = campaignLogOf(game);
      const spawns: [string, string, unknown][] = [
        [ICHTACA, NEXUS, log.ichtacaSetAgainst],
        [ALEJANDRO, POCKET, log.alejandroSetAgainst],
      ];
      for (const [code, at, against] of spawns) {
        const e = findByCode(game, code, [ZONE.SetAside]);
        const l = findByCode(game, at, [ZONE.Location]);
        if (!against || !e || !l) continue;
        moveCard(game, e.id, ZONE.Limbo);
        queue(game, spawn({ enemy: e.id, inv: null, at: l.id }));
      }
    },
    /**
     * The act 4 versions' action: your Shattered location attached facedown to the Relic of Ages, each investigator and
     * enemy there moved to A Pocket in Time
     */
    attachToRelic(game: GameContext, run: ScriptRun) {
      const here = yourLocation(game, run.you);
      const relic = relicInPlay(game);
      if (!here || !relic) return;
      moveEveryoneToPocket(game, here);
      putBeneath(game, here, relic.id);
      flags.namedCards.set(game, RELIC_LOCATIONS, [...relicLocations(game), here]);
      emit(
        game,
        EVENT.Attach,
        `${def(game, here).name} is attached facedown to the Relic of Ages`,
        {
          card: here,
        },
      );
    },
    /** It Is Done (Mend the Shatter's back): R5 if the investigators control Repossess the Past, else R1 */
    itIsDone(game: GameContext) {
      const r = controlledRelic(game);
      queue(
        game,
        endScenario({ id: r && card(game, r.id).code === REPOSSESS_THE_PAST ? "R5" : "R1" }),
      );
    },
  },
} satisfies CardScript;

/**
 * The agendas' Forced: "If an investigator with the Relic of Ages in his or her hand, deck, discard pile, or play area is
 * eliminated: immediately advance to agenda 3b" (Shattered Aeons, R4). Told before their cards leave play.
 */
export function relicHolderEliminated(game: GameContext, i: InvId): boolean {
  if (holdsRelic(game, i)) {
    emit(game, EVENT.Agenda, "The Relic of Ages is lost with its holder: the threads snap");
    queue(game, endScenario({ id: "R4" }));
  }
  return false;
}

/** an agenda's back: this agenda placed in the victory display with Vengeance 1 (a copy: the deck's card leaves) */
export function agendaToVictory(game: GameContext, code: string) {
  const copy = createCard(game, code, ZONE.Victory);
  flags.gainedVengeance.set(game, copy, 1);
  emit(
    game,
    EVENT.Victory,
    `${def(game, copy).name} is placed in the victory display (Vengeance 1)`,
    {
      card: copy,
    },
  );
}

/**
 * Yig's Mercy and Another Way (the parley's story faces): the investigators decide. "I could never turn my back on
 * humanity!": the enemy turns back over, exhausted and unengaged, and can't be parleyed with again. "I accept.": the story
 * card and Mend the Shatter leave the game, the set-aside act 4a (`act`) is the current act, and the other enemy
 * (`other`) can't be parleyed with; the act's own rule spares the investigators from its enemies
 */
export function storyChoice(
  game: GameContext,
  run: ScriptRun,
  o: { story: string; enemy: string; other: string; act: string; key: string },
) {
  const accept = run.choose<boolean>(
    [
      {
        id: "refuse",
        label: '"I could never turn my back on humanity!"',
        value: false,
        key: "option.saRefuse",
      },
      { id: "accept", label: '"I accept."', value: true, key: "option.saAccept" },
    ],
    { text: "The investigators must decide", key: o.key },
    { who: leadInvestigator(game), auto: false },
  );
  if (!accept) {
    flags.scenarioCounter.set(game, noParley(o.enemy), 1);
    queue(
      game,
      flip(run.source),
      runScript({ code: o.story, fn: "exhaustUnengaged", ctx: { source: run.source } }),
    );
    return;
  }
  moveCard(game, run.source, ZONE.Removed);
  flags.scenarioCounter.set(game, noParley(o.other), 1);
  const act = currentAct(game);
  if (act && card(game, act).code === MEND_THE_SHATTER) moveCard(game, act, ZONE.Removed);
  else
    for (const c of allCards(game))
      if (c.code === MEND_THE_SHATTER && c.zone === ZONE.ActDeck)
        moveCard(game, c.id, ZONE.Removed);
  const next = findByCode(game, o.act, [ZONE.SetAside]);
  if (!next) return;
  moveCard(game, next.id, ZONE.Act);
  emit(game, EVENT.Act, `New act: ${def(game, next.id).name}`, { card: next.id });
}

/** a story face turned back to its enemy: exhausted, engaged with no one */
export function exhaustUnengaged(game: GameContext, run: ScriptRun) {
  const e = cardIf(game, run.source);
  if (!e || e.zone !== ZONE.Enemy) return;
  exhaustEnemy(game, e.id);
  setEngaged(game, e.id, null);
}

/** Paradise Lost and Timelock: enemies of the trait neither engage nor attack the investigators (aloof, no attacks) */
export const spared = (game: GameContext, trait: string) =>
  allCards(game)
    .filter((c) => c.zone === ZONE.Enemy && hasTrait(game, c.id, trait))
    .flatMap((c) => [
      { target: c.id, mod: { keyword: "aloof" as const } },
      { target: c.id, mod: { flag: "cannotMakeAttacks" as const } },
    ]);
