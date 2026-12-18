// Another Way (the back of Alejandro Vela, Or, Is He?: Shattered Aeons) — the investigators decide (`storyChoice`,
// 04314): refuse, and he turns back exhausted and unengaged, never to be parleyed with again; accept, and Timelock
// replaces Mend the Shatter (no parley with Ichtaca; Timelock spares the investigators from [[Cultist]] enemies).
import type { CardScript, GameContext, ScriptRun } from "../../../../src/engine/api";
import { ALEJANDRO, exhaustUnengaged, ICHTACA, storyChoice, TIMELOCK } from "./04314";

export default {
  fns: {
    anotherWay(game: GameContext, run: ScriptRun) {
      storyChoice(game, run, {
        story: "04326b",
        enemy: ALEJANDRO,
        other: ICHTACA,
        act: TIMELOCK,
        key: "saAnotherWay",
      });
    },
    exhaustUnengaged,
  },
} satisfies CardScript;
