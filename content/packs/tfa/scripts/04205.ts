// Heart of the Elders (the scenario reference card, both parts): the token table's function and the cards' shared rules,
// here so that Return to Heart of the Elders, which plays with this card, finds them.
// Tokens: [skull] −3 (−4) instead in a [[Cave]]; [cultist] 1 doom on your location on a failure; [tablet] an automatic
// failure if poisoned (Hard / Expert: a Poisoned on a failure otherwise); [elder_thing] 1 horror on a failure (data).
// Part 1: the pillars (resources on the Mouth of K'n-yan, Cavern's Maw) — Opening the Maw's action places them, the
// Winged Serpent and the Basilisk answer each; Search for the Pattern's back is the Winged Serpent; the agendas' backs.
// Part 2: The Lonely Caverns keeps the locations' doom and spawns the Harbinger; Eyes in the Dark's back; In Circles
// (the scout and chalk); To Yoth (R1 if Alejandro was rescued, else R2).
// Pitfall's "drawn from the exploration deck" reads the engine's `fromExploration`.
import {
  activeInvs,
  addCounter,
  campaignLogOf,
  card,
  type CardScript,
  chaosBag,
  checkCondition,
  connections,
  defeatInvestigator,
  def,
  discardTop,
  distances,
  type EffCtx,
  emit,
  endScenario,
  enemies,
  findByCode,
  flags,
  type GameContext,
  type InstId,
  inv,
  invName,
  type ScriptRun,
  leadInvestigator,
  locations,
  moveCard,
  placeDoom,
  placeInvestigator,
  playerCount,
  queue,
  randomInt,
  reshuffleDiscard,
  resolveEffects,
  setCardLocation,
  setCounter,
  shuffleDeck,
  spawn,
  advanceAct,
  EVENT,
  ZONE,
} from "../../../../src/engine/api";
import { spawnHarbinger } from "./04161";
import { basiliskReturns } from "./04220";
import { WINGED_SERPENT, wingedSerpentRests } from "./04209b";

export const MOUTH = "04206";
export const DEPTHS_BENEATH = "04206b";
export const DESCENT_TO_YOTH = "04227";
/** act 1 was advanced: a replay starts with its back, the Winged Serpent, in the Mouth (a hidden log entry) */
export const REACHED_ACT_2 = ["hidden", "hoteReachedAct2"] as const;
const SYMBOLS = ["elderSign", "skull", "cultist", "tablet", "elderThing", "autoFail"];

const mouth = (game: GameContext) =>
  locations(game).find((l) => l.code === MOUTH || l.code === DEPTHS_BENEATH);
const atMouth = (game: GameContext) => {
  const m = mouth(game);
  return activeInvs(game).filter((i) => !!m && inv(game, i).location === m.id);
};
const kept = (id: InstId) => `hoteLocationDoom:${id}`;

/** the investigator the lead chooses to check their supplies (the lookout, the scout) */
function chooseChecker(game: GameContext, run: ScriptRun, key: string, text: string) {
  return run.chooseInvestigator(activeInvs(game), { text, key }, { who: leadInvestigator(game) });
}

export default {
  conditions: {
    /** Pitfall: it was drawn from the exploration deck */
    fromExplorationDeck(game: GameContext, ctx: EffCtx) {
      return !!ctx.source && flags.fromExploration.get(game) === ctx.source;
    },
    /** Opening the Maw: the investigators at the Mouth hold 1 [per_investigator] clues */
    canSolvePiece(game: GameContext) {
      const held = atMouth(game).reduce((n, i) => n + inv(game, i).clues, 0);
      return held >= playerCount(game);
    },
    /** Hall of Idolatry: the exploration put this location into play */
    exploredHere(game: GameContext, ctx: EffCtx) {
      return !!ctx.source && ctx.location === ctx.source;
    },
  },
  fns: {
    // ---------- tokens ----------
    doomOnYourLocation(game: GameContext, run: ScriptRun) {
      const loc = inv(game, run.you).location;
      if (loc) queue(game, placeDoom({ card: loc, n: 1 }));
    },

    // ---------- Part 1 ----------
    /** Are We Alone? (agenda 1's back): the lookout without binoculars draws an enemy's spawn to their location */
    areWeAlone(game: GameContext, run: ScriptRun) {
      const lookout = chooseChecker(game, run, "lookout", "Who is the group's lookout?");
      reshuffleDiscard(game, "encounter");
      const seen = checkCondition(
        game,
        { hasSupply: { supply: "binoculars", who: "you" } },
        { you: lookout, source: run.ctx.source ?? null },
      );
      if (seen) return;
      for (;;) {
        const [top] = discardTop(game, "encounter", 1);
        if (!top) return;
        if (def(game, top).type === "enemy") {
          moveCard(game, top, ZONE.Limbo);
          queue(game, spawn({ enemy: top, inv: lookout, at: inv(game, lookout).location }));
          return;
        }
      }
    },
    /** Night Falls in the Jungle (agenda 2's back): each surviving investigator resigns */
    nightFalls(game: GameContext) {
      queue(
        game,
        ...activeInvs(game).map((i) =>
          resolveEffects({ effects: [{ op: "resign" }], ctx: { you: i, source: null } }),
        ),
      );
    },
    /** The Winged Serpent (act 1's back) spawns in the Mouth; a replay remembers act 2 was reached */
    wingedSerpentArrives(game: GameContext) {
      flags.logEntry.set(game, REACHED_ACT_2, true);
      const m = mouth(game);
      const ws = findByCode(game, WINGED_SERPENT, [ZONE.SetAside]);
      if (!m || !ws) return;
      moveCard(game, ws.id, ZONE.Limbo);
      queue(game, spawn({ enemy: ws.id, inv: null, at: m.id }));
    },
    /** Opening the Maw: the investigators at the Mouth spend 1 [per_investigator] clues as a group: 1 pillar token */
    solvePiece(game: GameContext) {
      const m = mouth(game);
      if (!m) return;
      let n = playerCount(game);
      const lead = leadInvestigator(game);
      for (const i of [lead, ...atMouth(game).filter((x) => x !== lead)].filter((i) =>
        atMouth(game).includes(i),
      )) {
        const take = Math.min(n, inv(game, i).clues);
        addCounter(game, i, "clues", -take);
        n -= take;
      }
      addCounter(game, m.id, "resources", 1);
      emit(game, EVENT.Place, "A pillar token is placed on the Mouth of K'n-yan", { card: m.id });
      wingedSerpentRests(game);
      basiliskReturns(game);
      if (card(game, m.id).resources >= 6) queue(game, advanceAct({ by: "objective" }));
    },
    /** Stone Altar, after you enter it: a random chaos token; a symbol loses you 1 action, else (none left) 1 horror */
    stoneAltar(game: GameContext, run: ScriptRun) {
      const bag = chaosBag(game);
      if (!bag.length) return;
      const token = bag[randomInt(game, bag.length)];
      emit(game, EVENT.Token, `Stone Altar reveals ${token}`, { inv: run.you, data: { token } });
      if (!SYMBOLS.includes(token)) return;
      const lose = inv(game, run.you).actionsLeft > 0;
      queue(
        game,
        resolveEffects({
          effects: [lose ? { op: "loseActions", amount: 1 } : { op: "takeHorror", amount: 1 }],
          ctx: { you: run.you, source: null },
        }),
      );
    },

    // ---------- Part 2 ----------
    /** The Lonely Caverns, when it advances: the locations keep their doom (put back by its back) */
    keepLocationDoom(game: GameContext) {
      for (const l of locations(game))
        if (l.doom) flags.scenarioCounter.set(game, kept(l.id), l.doom);
    },
    /** Serpents' Revenge (agenda 1's back): the doom back on the locations; the Harbinger, if alive */
    serpentsRevenge(game: GameContext, run: ScriptRun) {
      for (const l of locations(game)) {
        const n = flags.scenarioCounter.get(game, kept(l.id));
        if (n === undefined) continue;
        if (card(game, l.id).doom === 0) setCounter(game, l.id, "doom", n);
        flags.scenarioCounter.clear(game, kept(l.id));
      }
      spawnHarbinger(game, run, 8);
    },
    /** Crumbling Caverns (agenda 2's back): each surviving investigator is defeated and suffers 1 physical trauma */
    crumblingCaverns(game: GameContext) {
      const invs = activeInvs(game);
      for (const i of invs) addCounter(game, i, "physicalTrauma", 1);
      queue(game, ...invs.map((i) => defeatInvestigator({ inv: i, by: "effect" })));
    },
    /**
     * In Circles (act 1's back): Descent to Yoth into the exploration deck; the scout without chalk: 1 clue on each
     * location; the scout's location, a single-sided one, back into the exploration deck, each enemy and investigator
     * there moved to a connecting location nearest to the Mouth
     */
    inCircles(game: GameContext, run: ScriptRun) {
      const scout = chooseChecker(game, run, "scout", "Who is the group's scout?");
      const descent = findByCode(game, DESCENT_TO_YOTH, [ZONE.SetAside]);
      if (descent) {
        moveCard(game, descent.id, ZONE.Exploration);
        shuffleDeck(game, "exploration");
      }
      const chalk = checkCondition(
        game,
        { hasSupply: { supply: "chalk", who: "you" } },
        { you: scout, source: run.ctx.source ?? null },
      );
      if (chalk) return;
      for (const l of locations(game)) addCounter(game, l.id, "clues", 1);
      const here = inv(game, scout).location;
      const m = mouth(game);
      if (!here || !m || here === m.id) return;
      const d = distances(game, m.id);
      const next = connections(game, here).sort((a, b) => (d.get(a) ?? 99) - (d.get(b) ?? 99))[0];
      if (!next) return;
      for (const i of activeInvs(game))
        if (inv(game, i).location === here) placeInvestigator(game, i, next);
      for (const e of enemies(game)) if (e.location === here) setCardLocation(game, e.id, next);
      moveCard(game, here, ZONE.Exploration);
      shuffleDeck(game, "exploration");
      emit(game, EVENT.Shuffle, `${def(game, here).name} is shuffled into the exploration deck`, {
        card: here,
        inv: scout,
      });
    },
    /** To Yoth (act 2's back) */
    toYoth(game: GameContext) {
      queue(game, endScenario({ id: campaignLogOf(game).rescuedAlejandro ? "R1" : "R2" }));
    },
    /** Hall of Idolatry, put into play by exploring: 1 encounter card with 5+ tally marks under Yig's Fury, 2 with 10+ */
    hallOfIdolatry(game: GameContext, run: ScriptRun) {
      const fury = campaignLogOf(game).yigsFury;
      const n = typeof fury === "number" ? (fury >= 10 ? 2 : fury >= 5 ? 1 : 0) : 0;
      if (!n) return;
      queue(
        game,
        resolveEffects({
          effects: Array.from({ length: n }, () => ({ op: "drawEncounterCard" as const })),
          ctx: { you: run.you, source: null },
        }),
      );
    },
    /** Descent to Yoth, after you investigate it successfully: 1 doom on it flipped to its clue side, instead */
    flipDoomToClue(game: GameContext, run: ScriptRun) {
      const c = card(game, run.source);
      if (!c.doom) return;
      addCounter(game, run.source, "doom", -1);
      addCounter(game, run.source, "clues", 1);
      emit(
        game,
        EVENT.Clues,
        `${invName(game, run.you)} flips 1 doom on Descent to Yoth to its clue side`,
        {
          inv: run.you,
          card: run.source,
        },
      );
    },
  },
} satisfies CardScript;
