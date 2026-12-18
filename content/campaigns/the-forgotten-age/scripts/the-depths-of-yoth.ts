// The Depths of Yoth. Setup: the agendas Yig's Fury skips are removed by the scenario file, and the first one left is
// current (`agendaByFury`); the ten Yoth locations are set aside, one at random other than Steps of Yoth starts the
// first depth level (`firstDepth`, the counter `depth` at 1); the Harbinger, if alive, is set aside with its recorded
// damage, in pursuit from agenda 5a; Yig is in pursuit at agenda 6a.
// Spawns: Pit Warden at Yig's location if Yig is in play, else into the pursuit area; Eater of the Depths at a random
// set-aside location put into play.
// The end: everyone defeated with VENGEANCE current advances it (The Chasm: R1), otherwise no resolution; One Level
// Deeper reaching depth 5 is R2. `ended` writes the depth level reached (`count:hidden:finalDepth`, read by the flow's fall
// branches) and the Harbinger (`recordHarbinger`, 04161).
import {
  addCounter,
  campaignLogOf,
  card,
  cardIf,
  cardsIn,
  type CardScript,
  createCard,
  currentAgenda,
  deckCards,
  def,
  emit,
  endScenario,
  enemies,
  findByCode,
  flags,
  type GameContext,
  type InstId,
  moveCard,
  queue,
  randomInt,
  revealLocation,
  setCounter,
  EVENT,
  ZONE,
} from "../../../../src/engine/api";
import { recordHarbinger } from "../../../packs/tfa/scripts/04161";
import {
  CAVERNS_OF_YOTH,
  DEPTH,
  depthOf,
  EATER,
  HARBINGER,
  startAt,
  toPursuit,
  YIG,
} from "../../../packs/tfa/scripts/04277";

const PIT_WARDEN = "04297";
const VENGEANCE = "04284";
const YIGS_FURY = "yigsFury";

const logNumber = (game: GameContext, key: string) => {
  const v = campaignLogOf(game)[key];
  return typeof v === "number" ? v : 0;
};

export default {
  fns: {
    /** the agendas before the one Yig's Fury starts at are gone: the first one left is current */
    agendaByFury(game: GameContext) {
      const now = currentAgenda(game);
      if (now && cardIf(game, now)?.zone === ZONE.Agenda) return;
      const next = deckCards(game, "agenda")[0];
      if (next) moveCard(game, next, ZONE.Agenda);
    },
    /** depth level 1, its start the random location the setup put into play */
    firstDepth(game: GameContext) {
      flags.scenarioCounter.set(game, DEPTH, 1);
      const start = cardsIn(game, ZONE.Location)[0]?.id ?? null;
      if (start) startAt(game, start);
      // Caverns of Yoth's "after it enters play": the setup reveals it with no window
      if (start && card(game, start).code === CAVERNS_OF_YOTH)
        addCounter(game, start, "clues", depthOf(game));
    },
    /** the Harbinger, still alive: set aside with its recorded damage, in pursuit from agenda 5a */
    harbinger(game: GameContext) {
      const h =
        findByCode(game, HARBINGER, [ZONE.SetAside, ZONE.EncounterDeck])?.id ??
        createCard(game, HARBINGER, ZONE.SetAside);
      if (card(game, h).zone !== ZONE.SetAside) moveCard(game, h, ZONE.SetAside);
      setCounter(game, h, "damage", logNumber(game, "harbinger_damage"));
      if (logNumber(game, YIGS_FURY) >= 18) flags.pursuit.set(game, h, true);
    },
    /** agenda 6a: Yig starts in the pursuit area */
    yigInPursuit(game: GameContext) {
      const yig = findByCode(game, YIG, [ZONE.SetAside]);
      if (yig) flags.pursuit.set(game, yig.id, true);
    },
  },
  hooks: {
    spawnRedirect(game: GameContext, enemy: InstId) {
      const code = card(game, enemy).code;
      if (code === PIT_WARDEN) {
        const yig = enemies(game).find((e) => e.code === YIG);
        if (yig?.location) return yig.location;
        toPursuit(game, enemy);
        emit(game, EVENT.Place, "Pit Warden is placed in the pursuit area", { card: enemy });
        return false;
      }
      if (code === EATER) {
        const pool = cardsIn(game, ZONE.SetAside)
          .filter((c) => def(game, c.id).type === "location")
          .map((c) => c.id);
        if (!pool.length) return undefined;
        const loc = pool[randomInt(game, pool.length)];
        moveCard(game, loc, ZONE.Location);
        emit(game, EVENT.Location, `${def(game, loc).name} is put into play`, { card: loc });
        queue(game, revealLocation(loc));
        return loc;
      }
      return undefined;
    },
    allEliminated(game: GameContext) {
      const agenda = currentAgenda(game);
      const vengeance = !!agenda && cardIf(game, agenda)?.code === VENGEANCE;
      queue(game, endScenario({ id: vengeance ? "R1" : "none" }));
    },
    ended(game: GameContext) {
      flags.countEntry.set(game, ["hidden", "finalDepth"], depthOf(game));
      recordHarbinger(game);
    },
  },
} satisfies CardScript;
