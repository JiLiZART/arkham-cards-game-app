// Ruins of New York (Shattered Aeons) — Forced, after it enters play: the top card of the lead investigator's deck (2 with
// 3 or 4 investigators) into play here facedown, each treated as a Flying Polyp enemy (2 fight, 2 health, 2 evade, 1
// damage, [[Monster]]): the card is read as that enemy while it is one (`flags.treatedAs`), its own text gone.
import {
  type CardScript,
  flags,
  type GameContext,
  inv,
  leadInvestigator,
  moveCard,
  playerCount,
  queue,
  type ScriptRun,
  setController,
  spawn,
  ZONE,
} from "../../../../src/engine/api";

const FLYING_POLYP = {
  name: "Flying Polyp",
  type: "enemy",
  traits: ["Monster"],
  keywords: [],
  abilities: [],
  unique: false,
  enemy: { fight: 2, health: 2, healthPerInvestigator: false, evade: 2, damage: 1, horror: 0 },
} as const;

export default {
  fns: {
    flyingPolyps(game: GameContext, run: ScriptRun) {
      const top = inv(game, leadInvestigator(game)).deck.slice(0, playerCount(game) >= 3 ? 2 : 1);
      const table = { ...flags.treatedAs.get(game) };
      for (const id of top)
        table[id] = {
          zone: ZONE.Enemy,
          def: { ...FLYING_POLYP, traits: ["Monster"], keywords: [], abilities: [] },
        };
      flags.treatedAs.set(game, table);
      for (const id of top) {
        moveCard(game, id, ZONE.Limbo);
        setController(game, id, null);
      }
      queue(game, ...top.map((id) => spawn({ enemy: id, inv: null, at: run.source })));
    },
  },
} satisfies CardScript;
