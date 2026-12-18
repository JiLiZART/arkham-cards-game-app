// Journey to the Nexus (The Depths of Yoth, act 1) — its Explore action is data. Objective: at the end of the round, if
// the investigators at Steps of Yoth hold the requisite clues (3 [per_investigator]), they may advance; they keep them
// (the back takes them).
// Back, One Level Deeper: Steps of Yoth's reaction first (5 [per_investigator] clues held there and a rope crossed off:
// 1 more depth, once per game); the depth level grows; at 5 or more, R2. Otherwise each investigator not at Steps of
// Yoth is defeated, the others lose their clues; then (`deeper`) each enemy in play goes into pursuit, every location in
// play and in the exploration deck is set aside, a random one other than Steps of Yoth starts the new depth level, the
// exploration deck is rebuilt (Steps of Yoth and 4 random set-aside locations), and this act is current again.
import {
  activeInvs,
  advanceAct,
  card,
  type CardScript,
  checkCondition,
  currentAct,
  defeatInvestigator,
  emit,
  endScenario,
  enemies,
  flags,
  type GameContext,
  inv,
  invName,
  leadInvestigator,
  locations,
  moveCard,
  pile,
  playerCount,
  queue,
  rebuildExploration,
  resolveEffects,
  revealLocation,
  runScript,
  type ScriptRun,
  setCounter,
  EVENT,
  ZONE,
} from "../../../../src/engine/api";
import { DEPTH, depthOf, newStart, STEPS_OF_YOTH, toPursuit } from "./04277";

const ACT = "04285";
const YOTH = ["04287", "04288", "04289", "04290", "04291", "04292", "04293", "04294", "04295"];
/** Steps of Yoth's reaction was used (max once per game) */
const ROPE_USED = "yothStepsRope";

const steps = (game: GameContext) => locations(game).find((l) => l.code === STEPS_OF_YOTH);
const atSteps = (game: GameContext) => {
  const s = steps(game);
  return activeInvs(game).filter((i) => !!s && inv(game, i).location === s.id);
};
const heldAtSteps = (game: GameContext) =>
  atSteps(game).reduce((n, i) => n + inv(game, i).clues, 0);

export default {
  fns: {
    /** the objective, at the end of the round */
    journeyOn(game: GameContext, run: ScriptRun) {
      if (card(game, run.source).code !== ACT || currentAct(game) !== run.source) return;
      if (!atSteps(game).length || heldAtSteps(game) < 3 * playerCount(game)) return;
      const go = run.choose<boolean>(
        [
          { id: "yes", label: "Advance the act", value: true, key: "option.advanceAct" },
          { id: "no", label: "Not yet", value: false, key: "option.notYet" },
        ],
        { text: "Journey one level deeper?", key: "journeyDeeper" },
        { who: leadInvestigator(game) },
      );
      if (go) queue(game, advanceAct({ by: "objective" }));
    },
    /** One Level Deeper */
    oneLevelDeeper(game: GameContext, run: ScriptRun) {
      let add = 1;
      const roped = atSteps(game).filter((i) =>
        checkCondition(
          game,
          { hasSupply: { supply: "rope", who: "you" } },
          { you: i, source: null },
        ),
      );
      if (
        !flags.named(game, ROPE_USED) &&
        roped.length &&
        heldAtSteps(game) >= 5 * playerCount(game)
      ) {
        const who = run.choose<string | null>(
          [
            ...roped.map((i) => ({
              id: i,
              label: `${invName(game, i)} crosses off rope`,
              value: i,
              key: "option.crossOffRope",
              vars: { name: invName(game, i) },
            })),
            { id: "no", label: "No", value: null, key: "option.no" },
          ],
          { text: "Cross off rope to add 1 more to the depth level?", key: "stepsOfYoth" },
          { who: leadInvestigator(game) },
        );
        if (who) {
          flags.setNamed(game, ROPE_USED, true);
          add = 2;
          queue(
            game,
            resolveEffects({
              effects: [{ op: "crossOffSupply", supply: "rope", who: "you" }],
              ctx: { you: who, source: null },
            }),
          );
        }
      }
      const depth = depthOf(game) + add;
      flags.scenarioCounter.set(game, DEPTH, depth);
      emit(game, EVENT.Place, `The current depth level is ${depth}`, { data: { n: depth } });
      if (depth >= 5) {
        queue(game, endScenario({ id: "R2" }));
        return;
      }
      const s = steps(game);
      const behind = activeInvs(game).filter((i) => !s || inv(game, i).location !== s.id);
      for (const i of activeInvs(game)) if (!behind.includes(i)) setCounter(game, i, "clues", 0);
      queue(
        game,
        ...behind.map((i) => defeatInvestigator({ inv: i, by: "effect" })),
        runScript({ code: ACT, fn: "deeper", ctx: { source: run.source } }),
      );
    },
    deeper(game: GameContext, run: ScriptRun) {
      if (!activeInvs(game).length) return;
      for (const e of enemies(game)) toPursuit(game, e.id);
      for (const l of [...locations(game).map((x) => x.id), ...pile(game, "exploration")])
        moveCard(game, l, ZONE.SetAside);
      const start = newStart(game);
      // the act is turned back over: the next act is this one
      moveCard(game, run.source, ZONE.ActDeck);
      queue(
        game,
        ...(start ? [revealLocation(start)] : []),
        rebuildExploration({ cards: [STEPS_OF_YOTH], pick: [{ from: YOTH, count: 4 }] }, {}),
      );
      emit(game, EVENT.Location, "The investigators journey one level deeper", {});
    },
  },
} satisfies CardScript;
