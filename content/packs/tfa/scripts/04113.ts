// Threads of Fate (the scenario reference card): the token table's functions, here so that Return to Threads of Fate,
// which plays with this card, finds them; and what the three act decks' cards share (they import it from here).
// [cultist] 1 damage (direct on Hard / Expert) and [tablet] doom on the nearest (each) Cultist, unless the test
// succeeded by 1 (2); [elder_thing] a failure loses 1 of your clues.
import {
  activeInvs,
  addCounter,
  allCards,
  argField,
  asNumber,
  attachTo,
  card,
  cardIf,
  type CardScript,
  createCard,
  currentActs,
  deckCards,
  def,
  defeatInvestigator,
  discard,
  difficultyOf,
  distances,
  emit,
  endScenario,
  enemies,
  type GameContext,
  type InstId,
  inv,
  type InvId,
  invName,
  leadInvestigator,
  link,
  locations,
  moveCard,
  pile,
  placeDoom,
  playerCount,
  queue,
  reshuffleDiscard,
  resolveEffect,
  revealLocation,
  runScript,
  type ScriptRun,
  setCode,
  setController,
  setCounter,
  shuffleDeck,
  spawn,
  turnOrder,
  flags,
  EVENT,
  ZONE,
} from "../../../../src/engine/api";

export const RELIC = "04061";
export const ALEJANDRO = "04051";
export const ICHTACA = "04147";
export const TOWN_HALL = "04143";
export const CURIOSITIE_SHOPPE = "04142";
export const RIVERTOWN = "01125";
export const DOWNTOWN = "01130";
export const EASTTOWN = "01132";
export const VELMAS_DINER = "04141";
export const BLACK_CAVE = "04133b";
export const HARLAN = "04118b";
export const HENRY = "04125b";
export const MARIA = "04134b";
export const BROTHERHOOD_CULTIST = "04095";
export const HUNTING_NIGHTGAUNT = "01172";

/** the act decks: "a/b" (the relic), "c/d" (Alejandro), "e/f" (Ichtaca) */
export const DECK = { relic: "a", alejandro: "c", ichtaca: "e" } as const;
type Deck = (typeof DECK)[keyof typeof DECK];
/** what each deck's completion records for the campaign log ("the investigators found the missing relic"…) */
const OUTCOME: Record<Deck, string> = {
  a: "foundMissingRelic",
  c: "rescuedAlejandro",
  e: "forgedBondWithIchtaca",
};
/** act 1 cards completed, for the experience the flow gives (`xp fromCount`) */
export const ACT_1_COMPLETED = ["hidden", "threadsAct1Completed"] as const;
const DECKS_COMPLETED = "threadsDecksCompleted";

/** the act decks still in play; `advancing`: one deck's act is resolving its back, its deck still in play */
export const actDecksInPlay = (game: GameContext, advancing = false) =>
  Object.values(currentActs(game)).filter(Boolean).length + (advancing ? 1 : 0);
/** the act decks the investigators have completed (The Secret Must Be Kept) */
export const decksCompleted = (game: GameContext) =>
  flags.scenarioCounter.get(game, DECKS_COMPLETED) ?? 0;

/** the cards a name holds ("relicHolder", "ichtacasPrey"…) */
export const named = (game: GameContext, name: string): InstId[] =>
  flags.namedCards.get(game, name) ?? [];
export const setNamed = (game: GameContext, name: string, ids: InstId[]) =>
  flags.namedCards.set(game, name, ids);

/** the first copy of a card anywhere (out of the game last) */
export const anywhere = (game: GameContext, code: string) =>
  allCards(game)
    .filter((c) => c.code === code)
    .sort((a, b) => Number(a.zone === ZONE.Removed) - Number(b.zone === ZONE.Removed))[0];
/** a location of this code in play */
export const inPlayLocation = (game: GameContext, code: string) =>
  locations(game).find((l) => l.code === code);

/** a location into play from wherever it is (set aside, or a new card for an act's back): revealed, its clues placed */
export function putLocationIntoPlay(game: GameContext, code: string): InstId {
  const here = inPlayLocation(game, code);
  if (here) return here.id;
  const id = anywhere(game, code)?.id ?? createCard(game, code, ZONE.Limbo);
  moveCard(game, id, ZONE.Location);
  emit(game, EVENT.Location, `${def(game, id).name} is put into play`, { card: id });
  queue(game, revealLocation(id));
  return id;
}

/** a story asset at a location (no one controls it), or attached to an enemy (it leaves play with the enemy) */
export function attachStory(
  game: GameContext,
  id: InstId,
  to: { location: InstId } | { enemy: InstId },
) {
  const at = "location" in to ? to.location : (cardIf(game, to.enemy)?.location ?? null);
  moveCard(game, id, ZONE.Attached, { location: at });
  setController(game, id, null);
  attachTo(game, id, "enemy" in to ? to.enemy : null);
  emit(
    game,
    EVENT.Attach,
    `${def(game, id).name} is attached to ${def(game, "enemy" in to ? to.enemy : at!).name}`,
    {
      card: id,
    },
  );
}

/** the location a story asset is attached to (not to an enemy), if any (Find the Relic, Alejandro's Prison) */
export const storyAtLocation = (game: GameContext, code: string): InstId | undefined =>
  allCards(game).find((c) => c.code === code && c.zone === ZONE.Attached && !c.attachedTo)
    ?.location ?? undefined;
/** "+2 [per_investigator] health" for the enemy a story asset is attached to (Recover the Relic, Alejandro's Plight) */
export const storyOnEnemy = (game: GameContext, code: string) =>
  allCards(game)
    .filter((c) => c.code === code && c.zone === ZONE.Attached && c.attachedTo)
    .map((c) => ({
      target: c.attachedTo!,
      mod: { stat: "enemyHealth" as const, value: 2 * playerCount(game) },
    }));

/** the investigators nearest to a location (every active one when it is unknown) */
export function nearestTo(game: GameContext, loc: InstId | null | undefined): InvId[] {
  const all = activeInvs(game);
  if (!loc) return [...all];
  const d = distances(game, loc);
  const far = (i: InvId) => d.get(inv(game, i).location ?? "") ?? Infinity;
  const best = Math.min(...all.map(far));
  return all.filter((i) => far(i) === best);
}

/** the locations farthest from all investigators (whose nearest investigator is the farthest away) */
export function farthestFromInvestigators(game: GameContext): InstId[] {
  const at = [...new Set(activeInvs(game).flatMap((i) => inv(game, i).location ?? []))];
  const gap = (l: InstId) => Math.min(...at.map((from) => distances(game, from).get(l) ?? 99));
  const ls = locations(game).map((l) => l.id);
  const most = Math.max(...ls.map(gap));
  return ls.filter((l) => gap(l) === most);
}

/** the investigator nearest to `near` (the lead choosing among ties) takes control of the story asset */
export function takeControlNearest(
  game: GameContext,
  run: ScriptRun,
  code: string,
  near: InstId | null | undefined,
) {
  const c = anywhere(game, code);
  const who = run.chooseInvestigator(
    nearestTo(game, near),
    {
      text: `Who takes control of ${game.db.cards[code]?.name ?? code}?`,
      key: "takeStoryAsset",
      vars: { card: game.db.cards[code]?.name ?? code },
    },
    { who: leadInvestigator(game) },
  );
  if (!c || !who) return;
  moveCard(game, c.id, ZONE.Play);
  setController(game, c.id, who);
  emit(game, EVENT.Play, `${invName(game, who)} takes control of it`, { inv: who, card: c.id });
}

/** "Advance to Act 3…": the deck's next card is this version */
export function nextActIs(game: GameContext, deck: string, code: string) {
  const next = deckCards(game, "act", deck)[0];
  if (next) setCode(game, next, code);
}

/** an act 1's back resolved: the flow counts them for experience */
export function act1Completed(game: GameContext) {
  flags.countEntry.set(
    game,
    ACT_1_COMPLETED,
    (flags.countEntry.get(game, ACT_1_COMPLETED) ?? 0) + 1,
  );
}

/**
 * A deck's last act resolved: the rest of the deck leaves the game, the campaign log learns the outcome, and with no act
 * card left in play the scenario goes to R1
 */
export function deckCompleted(game: GameContext, deck: Deck) {
  for (const id of deckCards(game, "act", deck)) moveCard(game, id, ZONE.Removed);
  flags.scenarioCounter.set(game, DECKS_COMPLETED, decksCompleted(game) + 1);
  flags.logEntry.set(game, ["campaign_notes", OUTCOME[deck]], true);
  if (actDecksInPlay(game) === 0) queue(game, endScenario({ id: "R1" }));
}

const hard = (game: GameContext) => ["hard", "expert"].includes(difficultyOf(game));
/** the test succeeded by at least `n` */
const by = (run: ScriptRun, n: number) => (run.ctx.succeedBy ?? -1) >= n;

/** a story asset of the act's back at a location (a Bystander) */
function bystanderAt(game: GameContext, code: string, at: string) {
  const loc = inPlayLocation(game, at);
  const id = anywhere(game, code)?.id ?? createCard(game, code, ZONE.Limbo);
  if (loc) attachStory(game, id, { location: loc.id });
}
/** the set-aside story asset (the Relic of Ages, Alejandro Vela) attached to a location in play */
function storyToLocation(game: GameContext, code: string, at: InstId) {
  const c = anywhere(game, code);
  if (c) attachStory(game, c.id, { location: at });
}
/**
 * A Bystander's other side, an enemy, takes its place ("Switch this card with the [[Bystander]] version, removing that
 * version from the game"), with the story asset attached; `as` is the name it is remembered under
 */
function switchToEnemy(
  game: GameContext,
  bystander: string,
  enemy: string,
  as: string,
  attached?: string,
) {
  const b = allCards(game).find((c) => c.code === bystander && c.zone === ZONE.Attached);
  const at = b?.location ?? null;
  if (b) moveCard(game, b.id, ZONE.Removed);
  const id = createCard(game, enemy, ZONE.Limbo);
  setNamed(game, as, [id]);
  if (at) setNamed(game, `${as}At`, [at]);
  queue(game, spawn({ enemy: id, inv: null, at }));
  const story = attached ? anywhere(game, attached) : undefined;
  if (story) {
    moveCard(game, story.id, ZONE.Attached, { location: at });
    setController(game, story.id, null);
    attachTo(game, story.id, id);
  }
  emit(game, EVENT.Flip, `${def(game, id).name} reveals their true nature`, { card: id });
}

/** "One at a time, in player order, each investigator discards the top card of the encounter deck; a treachery is drawn" */
function topCardFor(game: GameContext, k: number) {
  const order = turnOrder(game).filter((i) => inv(game, i).status === "playing");
  const who = order[k];
  if (!who) return;
  const top = pile(game, ZONE.EncounterDeck)[0];
  if (!top) return;
  const next = runScript({
    code: TUNNELS,
    fn: "eachDiscardsTop",
    ctx: { you: who },
    args: { k: k + 1 },
  });
  if (def(game, top).type === "treachery") {
    queue(game, resolveEffect({ effect: { op: "drawEncounterCard" }, ctx: { you: who } }), next);
    return;
  }
  discard(game, top);
  queue(game, next);
}
const TUNNELS = "04136";

/** the agenda deck's next card takes doom as it is revealed */
const doomOnNextAgenda = (game: GameContext, n: number) => {
  const next = deckCards(game, "agenda")[0];
  if (next && n) addCounter(game, next, "doom", n);
};
const reshuffleEncounter = (game: GameContext) => {
  reshuffleDiscard(game, "encounter");
  emit(game, EVENT.Reshuffle, "The encounter discard pile is shuffled into the encounter deck");
};
const isCultist = (game: GameContext, id: InstId) =>
  def(game, id).type === "enemy" && def(game, id).traits.includes("Cultist");

export default {
  fns: {
    /** [cultist]: 1 damage unless the test succeeded by 1 (1 direct damage unless by 2, Hard / Expert) */
    cultistToken(game: GameContext, run: ScriptRun) {
      if (by(run, hard(game) ? 2 : 1)) return;
      queue(
        game,
        resolveEffect({
          effect: { op: "takeDamage", amount: 1, ...(hard(game) ? { direct: true } : {}) },
          ctx: { ...run.ctx, you: run.you },
        }),
      );
    },
    /** [tablet]: 1 doom on the nearest Cultist unless the test succeeded by 1 (on each Cultist unless by 2) */
    tabletToken(game: GameContext, run: ScriptRun) {
      if (by(run, hard(game) ? 2 : 1)) return;
      queue(
        game,
        resolveEffect({
          effect: { op: "placeDoom", amount: 1, on: hard(game) ? "eachCultist" : "nearestCultist" },
          ctx: { ...run.ctx, you: run.you },
        }),
      );
    },
    /** [elder_thing]: a failure loses 1 of your clues (to the token pool) */
    loseClue(game: GameContext, run: ScriptRun) {
      if (!inv(game, run.you).clues) return;
      addCounter(game, run.you, "clues", -1);
      emit(game, EVENT.Clues, `${invName(game, run.you)} loses 1 clue`, { inv: run.you });
    },

    // ---------- the agendas' backs ----------
    /** At the Sun's Peak: the discard pile reshuffled; with only 2 act decks in play, 1 doom on agenda 2a */
    sunsPeak(game: GameContext) {
      reshuffleEncounter(game);
      if (actDecksInPlay(game) === 2) doomOnNextAgenda(game, 1);
    },
    /** The Sun Sets: the discard pile reshuffled; 1 doom on agenda 3a with 2 act decks in play, 2 with 1 */
    sunSets(game: GameContext) {
      reshuffleEncounter(game);
      const decks = actDecksInPlay(game);
      doomOnNextAgenda(game, decks === 2 ? 1 : decks === 1 ? 2 : 0);
    },
    /** Night Passes: each surviving investigator is defeated and suffers 1 mental trauma */
    nightPasses(game: GameContext) {
      const left = activeInvs(game);
      for (const i of left) addCounter(game, i, "mentalTrauma", 1);
      queue(game, ...left.map((i) => defeatInvestigator({ inv: i, by: "effect" })));
    },

    // ---------- act 1: the "b" sides ----------
    /** The Relic Is Missing! → the Eztli Exhibit */
    relicIsMissing(game: GameContext) {
      putLocationIntoPlay(game, "04117b");
      act1Completed(game);
    },
    /** Harlan Is in Danger! → Harlan Earnstone in Easttown */
    harlanInDanger(game: GameContext) {
      bystanderAt(game, HARLAN, EASTTOWN);
      act1Completed(game);
    },
    /** Search for Alejandro → Henry Deveau in Velma's Diner */
    searchForAlejandro(game: GameContext) {
      bystanderAt(game, HENRY, VELMAS_DINER);
      act1Completed(game);
    },
    /** Missing Persons → the Arkham Police Station */
    missingPersons(game: GameContext) {
      putLocationIntoPlay(game, "04126b");
      act1Completed(game);
    },
    /** Trial of the Huntress → the Black Cave */
    trialOfTheHuntress(game: GameContext) {
      putLocationIntoPlay(game, BLACK_CAVE);
      act1Completed(game);
    },
    /** The Guardian's Inquiry → Maria DeSilva in the Curiositie Shoppe */
    guardiansInquiry(game: GameContext) {
      bystanderAt(game, MARIA, CURIOSITIE_SHOPPE);
      act1Completed(game);
    },

    // ---------- the "a/b" deck ----------
    /** At the Exhibit, The Relic's Location: the Relic of Ages at the Town Hall (more clues with 2 or fewer act decks) */
    relicsLocation(game: GameContext) {
      const was = inPlayLocation(game, TOWN_HALL);
      const hall = putLocationIntoPlay(game, TOWN_HALL);
      const n = playerCount(game);
      addCounter(game, hall, "clues", (was ? n : 0) + (actDecksInPlay(game, true) <= 2 ? n : 0));
      storyToLocation(game, RELIC, hall);
      nextActIs(game, DECK.relic, "04123");
    },
    /** At the Exhibit, The Brotherhood's Plot: a Brotherhood Cultist spawns farthest away and takes the relic */
    brotherhoodsPlot(game: GameContext, run: ScriptRun) {
      const bc = allCards(game).find(
        (c) =>
          c.code === BROTHERHOOD_CULTIST &&
          ([ZONE.EncounterDeck, ZONE.EncounterDiscard, ZONE.Victory] as string[]).includes(c.zone),
      );
      const at = bc
        ? run.chooseCard(farthestFromInvestigators(game), {
            text: "Spawn the Brotherhood Cultist where?",
            key: "spawnFarthest",
          })
        : null;
      const then = runScript({ code: "04120", fn: "relicToCultist", ctx: run.ctx });
      if (bc && at) {
        moveCard(game, bc.id, ZONE.Limbo);
        queue(game, spawn({ enemy: bc.id, inv: null, at }), then);
      } else queue(game, then);
      nextActIs(game, DECK.relic, "04124");
    },
    relicToCultist(game: GameContext, run: ScriptRun) {
      holderTakes(game, run, BROTHERHOOD_CULTIST, RELIC, "relicHolder", true);
    },
    /** Harlan's Curse, Safekeeping: the relic at the Curiositie Shoppe; with 2 or fewer decks, Acolytes guard it */
    safekeeping(game: GameContext) {
      const shop = inPlayLocation(game, CURIOSITIE_SHOPPE);
      if (shop) storyToLocation(game, RELIC, shop.id);
      if (shop && actDecksInPlay(game, true) <= 2) {
        const acolytes = pile(game, ZONE.EncounterDeck)
          .filter((id) => card(game, id).code === "01169")
          .slice(0, playerCount(game) >= 3 ? 2 : 1);
        for (const a of acolytes) moveCard(game, a, ZONE.Limbo);
        queue(game, ...acolytes.map((a) => spawn({ enemy: a, inv: null, at: shop.id })));
        shuffleDeck(game, "encounter");
      }
      nextActIs(game, DECK.relic, "04123");
    },
    /** Harlan's Curse → Harlan Earnstone, Crazed by the Curse: the enemy, with the relic */
    harlansCurse(game: GameContext) {
      switchToEnemy(game, HARLAN, "04122b", "relicHolder", RELIC);
      nextActIs(game, DECK.relic, "04124");
    },
    /** Find the Relic, The Relic Is Found: the investigator nearest to it takes control of it */
    relicIsFound(game: GameContext, run: ScriptRun) {
      takeControlNearest(game, run, RELIC, anywhere(game, RELIC)?.location);
      deckCompleted(game, DECK.relic);
    },
    /** Recover the Relic, The Relic Is Recovered */
    relicIsRecovered(game: GameContext, run: ScriptRun) {
      takeControlNearest(game, run, RELIC, named(game, "relicHolderAt")[0]);
      deckCompleted(game, DECK.relic);
    },

    // ---------- the "c/d" deck ----------
    /** At the Station, In Shadowed Talons: a Hunting Nightgaunt takes Alejandro, farthest away */
    inShadowedTalons(game: GameContext, run: ScriptRun) {
      const hn = allCards(game).find(
        (c) => c.code === HUNTING_NIGHTGAUNT && c.zone !== ZONE.Enemy && c.zone !== ZONE.Removed,
      );
      const at = hn
        ? run.chooseCard(farthestFromInvestigators(game), {
            text: "Spawn the Hunting Nightgaunt where?",
            key: "spawnFarthest",
          })
        : null;
      const then = runScript({ code: "04127", fn: "alejandroToNightgaunt", ctx: run.ctx });
      if (hn && at) {
        moveCard(game, hn.id, ZONE.Limbo);
        queue(game, spawn({ enemy: hn.id, inv: null, at }), then);
      } else queue(game, then);
      nextActIs(game, DECK.alejandro, "04132");
    },
    alejandroToNightgaunt(game: GameContext, run: ScriptRun) {
      holderTakes(game, run, HUNTING_NIGHTGAUNT, ALEJANDRO, "alejandroHolder", false);
    },
    /** At the Station → Train Tracks, Alejandro there */
    trainTracks(game: GameContext) {
      const tracks = putLocationIntoPlay(game, "04128b");
      storyToLocation(game, ALEJANDRO, tracks);
      nextActIs(game, DECK.alejandro, "04131");
    },
    /** Friends in High Places, Henry's Information: Alejandro at the Town Hall */
    henrysInformation(game: GameContext) {
      const hall = putLocationIntoPlay(game, TOWN_HALL);
      storyToLocation(game, ALEJANDRO, hall);
      nextActIs(game, DECK.alejandro, "04131");
    },
    /** Friends in High Places → Henry Deveau, Alejandro's Kidnapper */
    henryTheKidnapper(game: GameContext) {
      switchToEnemy(game, HENRY, "04130b", "alejandroHolder", ALEJANDRO);
      nextActIs(game, DECK.alejandro, "04132");
    },
    alejandroIsFound(game: GameContext, run: ScriptRun) {
      takeControlNearest(game, run, ALEJANDRO, anywhere(game, ALEJANDRO)?.location);
      deckCompleted(game, DECK.alejandro);
    },
    alejandroIsRescued(game: GameContext, run: ScriptRun) {
      takeControlNearest(game, run, ALEJANDRO, named(game, "alejandroHolderAt")[0]);
      deckCompleted(game, DECK.alejandro);
    },

    // ---------- the "e/f" deck ----------
    /** The Cave of Darkness, Embroiled in Battle: Cultists from the encounter deck spawn in the Black Cave, her prey */
    embroiledInBattle(game: GameContext) {
      reshuffleEncounter(game);
      const want = actDecksInPlay(game, true) <= 2 ? 2 : 1;
      const cave = inPlayLocation(game, BLACK_CAVE);
      const prey: InstId[] = [];
      for (const id of pile(game, ZONE.EncounterDeck).slice()) {
        if (prey.length >= want) break;
        if (isCultist(game, id)) {
          moveCard(game, id, ZONE.Limbo);
          prey.push(id);
        } else discard(game, id);
      }
      setNamed(game, "ichtacasPrey", prey);
      queue(game, ...prey.map((e) => spawn({ enemy: e, inv: null, at: cave?.id ?? null })));
      nextActIs(game, DECK.ichtaca, "04140");
    },
    /** The Cave of Darkness, Tunnels in the Dark: the Town Hall, her destination, joined to the Black Cave */
    tunnelsInTheDark(game: GameContext) {
      const hall = putLocationIntoPlay(game, TOWN_HALL);
      setNamed(game, "ichtacasDestinations", [hall]);
      const cave = inPlayLocation(game, BLACK_CAVE);
      if (cave) link(game, cave.id, hall);
      topCardFor(game, 0);
      nextActIs(game, DECK.ichtaca, "04139");
    },
    eachDiscardsTop(game: GameContext, run: ScriptRun) {
      topCardFor(game, asNumber(argField(run.args, "k")) ?? 0);
    },
    /** Strange Relics → Maria DeSilva, Knows More Than She Lets On: the enemy, Ichtaca's prey */
    mariaKnowsMore(game: GameContext) {
      switchToEnemy(game, MARIA, "04137b", "maria");
      setNamed(game, "ichtacasPrey", named(game, "maria"));
      nextActIs(game, DECK.ichtaca, "04140");
    },
    /** Strange Relics, Maria's Information: Downtown and Rivertown are her destinations */
    mariasInformation(game: GameContext) {
      setNamed(
        game,
        "ichtacasDestinations",
        [DOWNTOWN, RIVERTOWN].flatMap((c) => inPlayLocation(game, c)?.id ?? []),
      );
      topCardFor(game, 0);
      nextActIs(game, DECK.ichtaca, "04139");
    },
    /** Strange Occurrences, Uncovering the Conspiracy: Ichtaca to the investigator nearest her destination */
    uncoveringTheConspiracy(game: GameContext, run: ScriptRun) {
      const hall = inPlayLocation(game, TOWN_HALL);
      const toHall = !!hall && named(game, "ichtacasDestinations").includes(hall.id);
      const near = toHall ? hall.id : inPlayLocation(game, RIVERTOWN)?.id;
      takeControlNearest(game, run, ICHTACA, near);
      deckCompleted(game, DECK.ichtaca);
    },
    /** The Brotherhood Is Revealed, Close Call: Ichtaca to the investigator nearest the Black Cave, or Maria */
    closeCall(game: GameContext, run: ScriptRun) {
      const maria = named(game, "maria")[0];
      const near =
        maria && named(game, "ichtacasPrey").includes(maria)
          ? named(game, "mariaAt")[0]
          : inPlayLocation(game, BLACK_CAVE)?.id;
      takeControlNearest(game, run, ICHTACA, near);
      deckCompleted(game, DECK.ichtaca);
    },

    /** an enemy the acts remember left play: where it was, for "the investigator nearest to it" */
    rememberedEnemyLeft(game: GameContext, run: ScriptRun) {
      for (const name of ["relicHolder", "alejandroHolder", "maria"])
        if (run.ctx.enemy && named(game, name)[0] === run.ctx.enemy && run.ctx.from)
          setNamed(game, `${name}At`, [run.ctx.from]);
    },
  },
} satisfies CardScript;

/**
 * The enemy of this code farthest from all investigators (the lead choosing among ties), its damage healed (each copy in
 * play's), takes the story asset; `doom`: with 2 or fewer act decks in play, 1 doom on it (The Brotherhood's Plot)
 */
function holderTakes(
  game: GameContext,
  run: ScriptRun,
  code: string,
  story: string,
  as: string,
  doom: boolean,
) {
  const all = enemies(game).filter((e) => e.code === code);
  if (!all.length) return;
  const far = farthestFromInvestigators(game);
  const pool = all.filter((e) => e.location && far.includes(e.location));
  const holder = run.chooseCard(
    (pool.length ? pool : all).map((e) => e.id),
    {
      text: "Which enemy takes it?",
      key: "farthestEnemy",
    },
  );
  for (const e of all) setCounter(game, e.id, "damage", 0);
  const s = anywhere(game, story);
  if (s) attachStory(game, s.id, { enemy: holder });
  setNamed(game, as, [holder]);
  const at = cardIf(game, holder)?.location;
  if (at) setNamed(game, `${as}At`, [at]);
  if (doom && actDecksInPlay(game, true) <= 2) queue(game, placeDoom({ card: holder, n: 1 }));
}
