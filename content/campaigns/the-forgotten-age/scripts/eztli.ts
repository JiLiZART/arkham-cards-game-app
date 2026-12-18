// The Doom of Eztli. Setup: the Entryway takes 1 doom for each time Resolution 4 sent the investigators back in (the
// flow's replay count, `eztli_replays`). The game ends when every investigator has resigned or been defeated; the
// guide's order is read off the table and the log:
// - at least one investigator defeated, 4 or more tally marks under Yig's Fury and nobody resigned: no resolution (each
//   investigator is killed: the flow reads the defeated);
// - act 3 current: its objective is met (each undefeated investigator has resigned): its back, R1 or R3;
// - otherwise someone defeated with 4 or more tally marks: R2 (Alejandro recovered the relic); else R3 (the investigators
//   resigned before act 3, or the serpents let the defeated go).
// The defeat check's effects (each defeated investigator killed at 4+, three tally marks at 3 or fewer) are the flow's,
// from the facts' `defeated`. As the game ends the Harbinger of Valusia, still in play or set aside, is recorded alive
// with its damage (`count:tfa:harbinger_damage`, read when it spawns again).
import {
  allCards,
  campaignLogOf,
  card,
  cardIf,
  type CardScript,
  currentAct,
  endScenario,
  findByCode,
  flags,
  type GameContext,
  inv,
  queue,
  runScript,
  setCounter,
  turnOrder,
  ZONE,
} from "../../../../src/engine/api";
import { HARBINGER } from "../../../packs/tfa/scripts/04055";

const ENTRYWAY = "04060";
const ESCAPE_THE_RUINS = "04059";
/** how many times Resolution 4 was reached: the flow's replay step counts it */
export const REPLAYS = "eztli_replays";
const YIGS_FURY = "yigsFury";
export const HARBINGER_DAMAGE = ["tfa", "harbinger_damage"] as const;
export const HARBINGER_ALIVE = ["campaign_notes", "harbingerAlive"] as const;

const logNumber = (game: GameContext, key: string) => {
  const v = campaignLogOf(game)[key];
  return typeof v === "number" ? v : 0;
};

export default {
  fns: {
    replayDoom(game: GameContext) {
      const n = logNumber(game, REPLAYS);
      const entry = findByCode(game, ENTRYWAY, [ZONE.Location]);
      if (n && entry) setCounter(game, entry.id, "doom", n);
    },
  },
  hooks: {
    allEliminated(game: GameContext) {
      const status = turnOrder(game).map((i) => inv(game, i).status);
      const defeated = status.includes("defeated");
      const resigned = status.includes("resigned");
      const fury = logNumber(game, YIGS_FURY);
      const act = currentAct(game);
      if (defeated && fury >= 4 && !resigned) queue(game, endScenario({ id: "none" }));
      else if (act && cardIf(game, act)?.code === ESCAPE_THE_RUINS)
        // its back is asked with no one playing: the lead's run, not an investigator's
        queue(
          game,
          runScript({ code: ESCAPE_THE_RUINS, fn: "avoidingDoom", ctx: { source: act } }),
        );
      else queue(game, endScenario({ id: defeated && fury >= 4 ? "R2" : "R3" }));
    },
    ended(game: GameContext) {
      const harbinger = allCards(game).find(
        (c) => c.code === HARBINGER && (c.zone === ZONE.Enemy || c.zone === ZONE.SetAside),
      );
      if (!harbinger) return;
      flags.logEntry.set(game, HARBINGER_ALIVE, true);
      flags.countEntry.set(game, HARBINGER_DAMAGE, card(game, harbinger.id).damage);
    },
  },
} satisfies CardScript;
