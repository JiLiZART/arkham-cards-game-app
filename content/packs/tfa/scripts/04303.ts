// Relic of Ages, Repossess the Past — [fast] Exhaust: test [willpower] or [intellect] (4); on a success remove 1 doom
// from any card in play (max one success per game).
import {
  allCards,
  type CardScript,
  def,
  emit,
  flags,
  type GameContext,
  addCounter,
  type ScriptRun,
  EVENT,
  ZONE,
} from "../../../../src/engine/api";

const USED = "relicRepossessUsed";
const IN_PLAY: string[] = [
  ZONE.Agenda,
  ZONE.Act,
  ZONE.Enemy,
  ZONE.Play,
  ZONE.Location,
  ZONE.Attached,
  ZONE.Threat,
];

export default {
  conditions: {
    relicUnused(game: GameContext) {
      return !flags.named(game, USED);
    },
  },
  fns: {
    removeDoom(game: GameContext, run: ScriptRun) {
      const withDoom = allCards(game)
        .filter((c) => IN_PLAY.includes(c.zone) && c.doom > 0)
        .map((c) => c.id);
      if (!withDoom.length) {
        flags.setNamed(game, USED, true);
        return;
      }
      const c = run.chooseCard(withDoom, {
        text: "Remove 1 doom from which card?",
        key: "removeDoom",
      });
      flags.setNamed(game, USED, true);
      addCounter(game, c, "doom", -1);
      emit(game, EVENT.Doom, `1 doom is removed from ${def(game, c).name}`, { card: c });
    },
  },
} satisfies CardScript;
