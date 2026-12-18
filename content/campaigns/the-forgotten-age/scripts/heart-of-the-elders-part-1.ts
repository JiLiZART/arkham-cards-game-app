// Heart of the Elders, Part 1. Setup: one pillar token (a resource) on the Mouth of K'n-yan for each path known (the
// log's `pathsKnown`); replaying after act 2 was reached (`hoteReachedAct2`, a hidden entry act 1's back writes), act 1
// starts flipped: the Winged Serpent in the Mouth and act 2 current. Mapping out the way forward
// (`mappedWayForward`) puts the random Ruins location into play instead of the exploration deck (the scenario file).
// The end: R1 (act 2's back) records the jungle watches, the vengeance cards in the victory display
// (`cards:tfa:jungle_watches`, codes; no tally marks under Yig's Fury: the flow skips them here). No resolution: with
// more pillars than at the start, X paths are known, X the pillars (`count:campaign_notes:pathsKnown`, the change); the
// replay is the flow's.
import {
  campaignLogOf,
  card,
  type CardScript,
  cardsIn,
  currentAct,
  def,
  findByCode,
  flags,
  type GameContext,
  locations,
  moveCard,
  pile,
  setCounter,
  ZONE,
} from "../../../../src/engine/api";
import { MOUTH } from "../../../packs/tfa/scripts/04205";
import { WINGED_SERPENT } from "../../../packs/tfa/scripts/04209b";

const AT_START = "hotePillarsAtStart";
const mouth = (game: GameContext) => locations(game).find((l) => l.code === MOUTH);
const pathsKnown = (game: GameContext) => {
  const n = campaignLogOf(game).pathsKnown;
  return typeof n === "number" ? n : 0;
};

export default {
  fns: {
    pillarsKnown(game: GameContext) {
      const m = mouth(game);
      const n = Math.min(6, pathsKnown(game));
      if (m && n) setCounter(game, m.id, "resources", n);
      flags.scenarioCounter.set(game, AT_START, n);
    },
    replayAfterAct2(game: GameContext) {
      const m = mouth(game);
      const act1 = currentAct(game);
      const next = pile(game, ZONE.ActDeck)[0];
      const ws = findByCode(game, WINGED_SERPENT, [ZONE.SetAside]);
      if (!m || !act1 || !next) return;
      moveCard(game, act1, ZONE.Removed);
      moveCard(game, next, ZONE.Act);
      if (ws) moveCard(game, ws.id, ZONE.Enemy, { location: m.id });
    },
  },
  hooks: {
    ended(game: GameContext, won: boolean) {
      if (won) {
        const watches = cardsIn(game, ZONE.Victory)
          .filter((c) => def(game, c.id).vengeance !== undefined)
          .map((c) => c.code);
        if (watches.length) flags.cardsEntry.set(game, ["tfa", "jungle_watches"], watches);
        return;
      }
      const m = mouth(game);
      const pillars = m ? card(game, m.id).resources : 0;
      if (pillars > (flags.scenarioCounter.get(game, AT_START) ?? 0))
        flags.countEntry.set(game, ["campaign_notes", "pathsKnown"], pillars - pathsKnown(game));
    },
  },
} satisfies CardScript;
