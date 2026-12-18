// The Depths of Yoth (the scenario reference card): the token table's function and the scenario's shared rules, here so
// that Return to The Depths of Yoth, which plays with this card, finds them.
// Tokens: [skull] −X, X the current depth level (Hard / Expert: 1 horror on a failure); [cultist] reveal another, on a
// failure each [[Serpent]] enemy at your or a connecting location heals 2 damage; [tablet] reveal another, 1 clue on
// your location on a failure (data); [elder_thing] an automatic failure with 3 or more vengeance points (data).
// The depth level is the scenario counter `depth`. The pursuit area is the set-aside zone with the `pursuit` flag: an
// enemy moved there keeps its tokens and attachments. "The location where the investigators began at this depth level"
// is `flags.startLocation`.
// Agendas: each back spawns the pursuing enemy with the highest evade there; City of Blood's back moves a set-aside
// Harbinger into pursuit; Yig Emerges spawns a set-aside Yig there; The Serpents' Final Bite gives VENGEANCE its forced
// "after doom is placed" (the flag `serpentsFinalBite`); VENGEANCE draws an encounter card per doom in play and its
// objective (each investigator defeated) is the scenario's `allEliminated`.
import {
  activeInvs,
  addCounter,
  allCards,
  card,
  cardIf,
  cardsIn,
  type CardScript,
  checkCondition,
  connections,
  currentRound,
  def,
  emit,
  enemies,
  enemyStat,
  flags,
  type GameContext,
  type InstId,
  inv,
  invName,
  leadInvestigator,
  moveCard,
  placeInvestigator,
  queue,
  type Queued,
  randomInt,
  ready,
  resolveEffects,
  type ScriptRun,
  setCounter,
  spawn,
  turnOrder,
  EVENT,
  ZONE,
} from "../../../../src/engine/api";

export const DEPTH = "depth";
export const STEPS_OF_YOTH = "04286";
export const CAVERNS_OF_YOTH = "04290";
export const YIG = "04296";
export const HARBINGER = "04062";
export const EATER = "04298";
/** The Serpents' Final Bite was resolved: the current agenda spawns a pursuer after doom is placed on it */
export const FINAL_BITE = "serpentsFinalBite";
const DOOM_ZONES: string[] = [
  ZONE.Agenda,
  ZONE.Act,
  ZONE.Enemy,
  ZONE.Play,
  ZONE.Location,
  ZONE.Attached,
  ZONE.Threat,
];

export const depthOf = (game: GameContext) => flags.scenarioCounter.get(game, DEPTH) ?? 0;
const isSerpent = (game: GameContext, id: InstId) => def(game, id).traits.includes("Serpent");

/** the enemies in the pursuit area */
export const inPursuit = (game: GameContext) =>
  cardsIn(game, ZONE.SetAside)
    .filter((c) => flags.pursuit.get(game, c.id))
    .map((c) => c.id);

/** an enemy into the pursuit area, its tokens and attachments kept */
export function toPursuit(game: GameContext, id: InstId) {
  moveCard(game, id, ZONE.SetAside, { keep: true });
  flags.pursuit.set(game, id, true);
}

/**
 * a pursuing enemy (or a set-aside one) spawns at a location, with what it kept; `engage`: engaged with them; `then`:
 * the steps after the spawn
 */
export function fromPursuit(
  game: GameContext,
  id: InstId,
  at: InstId | null,
  engage: string | null = null,
  ...then: Queued[]
) {
  flags.pursuit.clear(game, id);
  ready(game, id);
  moveCard(game, id, ZONE.Limbo);
  queue(game, spawn({ enemy: id, inv: engage, at, ...(engage ? { engage } : {}) }), ...then);
}

/** an enemy's printed evade, or its fight, out of play (Eater of the Depths' evade is the depth level) */
const pursuitStat = (game: GameContext, id: InstId, stat: "fight" | "evade") =>
  stat === "evade" && card(game, id).code === EATER ? depthOf(game) : enemyStat(game, id, stat);

/** the pursuing enemies (Serpents only, with `serpent`) with the highest value of `stat` */
export function bestInPursuit(game: GameContext, stat: "fight" | "evade", serpent = false) {
  const ids = inPursuit(game).filter((id) => !serpent || isSerpent(game, id));
  const best = Math.max(...ids.map((id) => pursuitStat(game, id, stat)));
  return ids.filter((id) => pursuitStat(game, id, stat) === best);
}

/** the location where the investigators began at this depth level */
export const startOfDepth = (game: GameContext): InstId | null => {
  const at = flags.startLocation.get(game);
  return at && cardIf(game, at)?.zone === ZONE.Location
    ? at
    : (inv(game, leadInvestigator(game)).location ?? null);
};

/** "Find the enemy that is in pursuit with the highest evade value, and spawn it where the investigators began" */
export function pursuitSpawns(game: GameContext, run: ScriptRun) {
  const among = bestInPursuit(game, "evade");
  if (!among.length) return;
  const e =
    among.length === 1
      ? among[0]
      : run.chooseCard(
          among,
          { text: "Which enemy in pursuit spawns?", key: "pursuitSpawns" },
          { who: leadInvestigator(game) },
        );
  fromPursuit(game, e, startOfDepth(game));
}

/**
 * A random set-aside location other than Steps of Yoth into play, each surviving investigator placed there, and it is
 * where they began at this depth level (setup; One Level Deeper)
 */
export function newStart(game: GameContext): InstId | null {
  const pool = cardsIn(game, ZONE.SetAside)
    .filter((c) => def(game, c.id).type === "location" && c.code !== STEPS_OF_YOTH)
    .map((c) => c.id);
  if (!pool.length) return null;
  const loc = pool[randomInt(game, pool.length)];
  moveCard(game, loc, ZONE.Location);
  emit(game, EVENT.Location, `${def(game, loc).name} is put into play`, { card: loc });
  startAt(game, loc);
  return loc;
}

/** the investigators begin this depth level at a location */
export function startAt(game: GameContext, loc: InstId) {
  for (const i of activeInvs(game)) placeInvestigator(game, i, loc);
  flags.startLocation.set(game, loc);
}

/** the doom on every card in play */
const doomInPlay = (game: GameContext) =>
  allCards(game)
    .filter((c) => DOOM_ZONES.includes(c.zone))
    .reduce((n, c) => n + c.doom, 0);

/** the investigator the lead chooses to check their supplies (the scout) */
const chooseScout = (game: GameContext, run: ScriptRun) =>
  run.chooseInvestigator(
    activeInvs(game),
    { text: "Who is the group's scout?", key: "yothScout" },
    { who: leadInvestigator(game) },
  );

export default {
  fns: {
    // ---------- tokens ----------
    /** [cultist], on a failure: each Serpent enemy at your location or a connecting location heals 2 damage */
    serpentsHeal(game: GameContext, run: ScriptRun) {
      const here = inv(game, run.you).location;
      if (!here) return;
      const near = new Set([here, ...connections(game, here)]);
      for (const e of enemies(game)) {
        if (!near.has(e.location ?? "") || !isSerpent(game, e.id) || !e.damage) continue;
        setCounter(game, e.id, "damage", Math.max(0, e.damage - 2));
        emit(game, EVENT.Heal, `${def(game, e.id).name} heals 2 damage`, { card: e.id });
      }
    },

    // ---------- agendas ----------
    /** City of the Damned (agenda 1's back), and each back that only spawns the pursuer */
    pursuit(game: GameContext, run: ScriptRun) {
      pursuitSpawns(game, run);
    },
    /** Fountain of Venom (agenda 2's back): the pursuer; an investigator with a canteen may collect a strange liquid */
    fountainOfVenom(game: GameContext, run: ScriptRun) {
      pursuitSpawns(game, run);
      const with_ = activeInvs(game).filter((i) =>
        checkCondition(
          game,
          { hasSupply: { supply: "canteen", who: "you" } },
          { you: i, source: null },
        ),
      );
      if (!with_.length) return;
      const collect = run.choose<boolean>(
        [
          { id: "yes", label: "This could be useful", value: true, key: "option.collectLiquid" },
          {
            id: "no",
            label: "I'm not going anywhere near that",
            value: false,
            key: "option.leaveLiquid",
          },
        ],
        { text: "Collect the strange liquid?", key: "strangeLiquid" },
        { who: with_[0] },
      );
      if (collect) flags.logEntry.set(game, ["hidden", "collectedStrangeLiquid"], true);
    },
    /** Deep below the Earth (agenda 3's back): the pursuer; the scout without rope tests [combat] or [agility] (5) */
    deepBelow(game: GameContext, run: ScriptRun) {
      pursuitSpawns(game, run);
      const scout = chooseScout(game, run);
      if (
        checkCondition(
          game,
          { hasSupply: { supply: "rope", who: "you" } },
          { you: scout, source: null },
        )
      )
        return;
      queue(
        game,
        resolveEffects({
          effects: [
            {
              op: "skillTest",
              skill: ["combat", "agility"],
              difficulty: 5,
              onFail: [{ op: "script", fn: "climbTrauma" }],
            },
          ],
          ctx: { you: scout, source: run.ctx.source ?? null },
        }),
      );
    },
    climbTrauma(game: GameContext, run: ScriptRun) {
      addCounter(game, run.you, "physicalTrauma", 1);
      emit(game, EVENT.Damage, `${invName(game, run.you)} suffers 1 physical trauma`, {
        inv: run.you,
      });
    },
    /** The Sleeper's Pursuit (agenda 4's back): a set-aside Harbinger into pursuit, then the pursuer */
    sleepersPursuit(game: GameContext, run: ScriptRun) {
      const h = cardsIn(game, ZONE.SetAside).find(
        (c) => c.code === HARBINGER && !flags.pursuit.get(game, c.id),
      );
      if (h) toPursuit(game, h.id);
      pursuitSpawns(game, run);
    },
    /** Fury That Shakes the Earth, after its third doom: the pursuer (once) */
    thirdDoom(game: GameContext, run: ScriptRun) {
      if (card(game, run.source).doom < 3 || flags.named(game, "yothThirdDoom")) return;
      flags.setNamed(game, "yothThirdDoom", true);
      pursuitSpawns(game, run);
    },
    /** Yig Emerges (agenda 5's back): the pursuer; a set-aside Yig spawns where the investigators began */
    yigEmerges(game: GameContext, run: ScriptRun) {
      pursuitSpawns(game, run);
      const yig = cardsIn(game, ZONE.SetAside).find(
        (c) => c.code === YIG && !flags.pursuit.get(game, c.id),
      );
      if (yig) fromPursuit(game, yig.id, startOfDepth(game));
    },
    /** The Serpents' Final Bite (agenda 6's back): the pursuer; the current agenda gains the forced from now on */
    serpentsFinalBite(game: GameContext, run: ScriptRun) {
      pursuitSpawns(game, run);
      flags.setNamed(game, FINAL_BITE, true);
    },
    /** VENGEANCE, after the mythos phase's doom (the check doom step has nothing to check): 1 encounter card per doom in play, in player order */
    vengeanceDraws(game: GameContext) {
      const once = `yothVengeance:${currentRound(game)}`;
      if (flags.named(game, once)) return;
      flags.setNamed(game, once, true);
      const order = turnOrder(game).filter((i) => activeInvs(game).includes(i));
      const n = doomInPlay(game);
      if (!order.length) return;
      queue(
        game,
        ...Array.from({ length: n }, (_, k) =>
          resolveEffects({
            effects: [{ op: "drawEncounterCard" }],
            ctx: { you: order[k % order.length], source: null },
          }),
        ),
      );
    },
  },
  conditions: {
    /** The Serpents' Final Bite has been resolved */
    finalBite(game: GameContext) {
      return !!flags.named(game, FINAL_BITE);
    },
  },
} satisfies CardScript;
