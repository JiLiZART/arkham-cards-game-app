// Magic and Science (The Doom of Eztli, act 2) — [action] Explore; only the investigators in the Chamber of Time spend
// the clues, as a group (data). Back, The Relic: an investigator in the Chamber of Time takes control of the Relic of
// Ages; the locations form a line, the Chamber of Time on the left, the Entryway on the right and the others between by
// their doom, lowest first (ties in play order: "you may decide" is not asked); until the end of the scenario each
// location is connected only to its neighbours.
import {
  activeInvs,
  type CardScript,
  emit,
  findByCode,
  flags,
  type GameContext,
  inv,
  locations,
  moveCard,
  type ScriptRun,
  setCell,
  setController,
  EVENT,
  ZONE,
} from "../../../../src/engine/api";

const CHAMBER = "04068";
const ENTRYWAY = "04060";
export const RELIC = "04061";

export default {
  fns: {
    theRelic(game: GameContext, run: ScriptRun) {
      const chamber = findByCode(game, CHAMBER, [ZONE.Location]);
      const relic = findByCode(game, RELIC, [ZONE.Attached, ZONE.SetAside]);
      const there = activeInvs(game).filter((i) => chamber && inv(game, i).location === chamber.id);
      const who =
        relic && there.length
          ? run.chooseInvestigator(there, {
              text: "Who takes control of the Relic of Ages?",
              key: "takeRelic",
            })
          : null;
      if (relic && who) {
        moveCard(game, relic.id, ZONE.Play);
        setController(game, relic.id, who);
        emit(game, EVENT.Play, "The Relic of Ages is taken", { inv: who, card: relic.id });
      }
      const entry = findByCode(game, ENTRYWAY, [ZONE.Location]);
      const middle = locations(game)
        .filter((l) => l.id !== chamber?.id && l.id !== entry?.id)
        .sort((a, b) => a.doom - b.doom);
      const line = [chamber, ...middle, entry].flatMap((l) => (l ? [l.id] : []));
      line.forEach((id, k) => setCell(game, id, [k, 1]));
      flags.locationLine.set(game, line);
      emit(game, EVENT.Location, "The ruins shift: the locations form a single line");
    },
  },
} satisfies CardScript;
