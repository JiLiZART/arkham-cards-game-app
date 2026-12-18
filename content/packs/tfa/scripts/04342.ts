// Creeping Darkness (Shattered Aeons) — Revelation: attached to the Nexus of N'kai with 1 doom on it. While attached,
// Formless Spawn gets +1 [per_investigator] health. Its [action][action] (test [willpower] (3) or torches) is data.
import {
  cardIf,
  type CardScript,
  def,
  emit,
  findByCode,
  type GameContext,
  type InstId,
  moveCard,
  placeDoom,
  queue,
  type ScriptRun,
  setController,
  EVENT,
  ZONE,
} from "../../../../src/engine/api";
import { NEXUS } from "./04314";

const FORMLESS_SPAWN = "04337";

export default {
  fns: {
    creepingDarkness(game: GameContext, run: ScriptRun) {
      const nexus = findByCode(game, NEXUS, [ZONE.Location]);
      if (!nexus) return;
      moveCard(game, run.source, ZONE.Attached, { location: nexus.id });
      setController(game, run.source, null);
      emit(game, EVENT.Attach, `${def(game, run.source).name} is attached to the Nexus of N'kai`, {
        card: run.source,
      });
      queue(game, placeDoom({ card: run.source, n: 1 }));
    },
  },
  modifiers: (game: GameContext, id: InstId) => {
    const spawnling = findByCode(game, FORMLESS_SPAWN, [ZONE.Enemy]);
    return spawnling && cardIf(game, id)?.zone === ZONE.Attached
      ? [
          {
            target: spawnling.id,
            mod: { stat: "enemyHealth" as const, value: 1, perInvestigator: true },
          },
        ]
      : [];
  },
} satisfies CardScript;
