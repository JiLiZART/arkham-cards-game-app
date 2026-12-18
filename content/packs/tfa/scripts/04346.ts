// The Chamber of Still Remains (Turn Back Time, act 2) — [action] Explore; only the investigators in the Chamber of
// Time spend the clues, as a group (data). Back, Reversal: an investigator in the Chamber of Time takes control of the
// set-aside Relic of Ages (Repossess the Past); Yig is searched for in the collection and spawns in the Chamber of
// Time; the act goes to the victory display with Vengeance 2.
import {
  activeInvs,
  type CardScript,
  createCard,
  emit,
  findByCode,
  type GameContext,
  inv,
  moveCard,
  queue,
  type ScriptRun,
  setController,
  spawn,
  EVENT,
  ZONE,
} from "../../../../src/engine/api";
import { actToVictory, CHAMBER_OF_TIME } from "./04345";

export const RELIC_OF_AGES = "04303";
export const YIG = "04296";

export default {
  fns: {
    reversal(game: GameContext, run: ScriptRun) {
      const chamber = findByCode(game, CHAMBER_OF_TIME, [ZONE.Location]);
      const relic = findByCode(game, RELIC_OF_AGES, [ZONE.SetAside]);
      const there = activeInvs(game).filter((i) => chamber && inv(game, i).location === chamber.id);
      if (relic && there.length) {
        const who = run.chooseInvestigator(there, {
          text: "Who takes control of the Relic of Ages?",
          key: "takeRelic",
        });
        moveCard(game, relic.id, ZONE.Play);
        setController(game, relic.id, who);
        emit(game, EVENT.Play, "The Relic of Ages is taken", { inv: who, card: relic.id });
      }
      actToVictory(game, "04346");
      if (!chamber) return;
      const yig =
        findByCode(game, YIG, [ZONE.SetAside, ZONE.EncounterDeck, ZONE.Removed])?.id ??
        createCard(game, YIG, ZONE.Limbo);
      moveCard(game, yig, ZONE.Limbo);
      queue(game, spawn({ enemy: yig, inv: null, at: chamber.id }));
    },
  },
} satisfies CardScript;
