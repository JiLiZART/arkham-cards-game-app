// Yig's Mercy (the back of Ichtaca, Scion of Yig: Shattered Aeons) — with 16 or more tally marks under Yig's Fury,
// Ichtaca refuses: she turns back over. Else the investigators decide (`storyChoice`, 04314): refuse, and she turns back
// exhausted and unengaged, never to be parleyed with again; accept, and Paradise Lost replaces Mend the Shatter (no
// parley with Alejandro Vela; Paradise Lost spares the investigators from [[Serpent]] enemies).
import {
  campaignLogOf,
  type CardScript,
  emit,
  flip,
  type GameContext,
  queue,
  type ScriptRun,
  EVENT,
} from "../../../../src/engine/api";
import { ALEJANDRO, exhaustUnengaged, ICHTACA, PARADISE_LOST, storyChoice } from "./04314";

const YIGS_MERCY = "04325b";

export default {
  fns: {
    yigsMercy(game: GameContext, run: ScriptRun) {
      const fury = campaignLogOf(game).yigsFury;
      if (typeof fury === "number" && fury >= 16) {
        emit(game, EVENT.Flip, "Ichtaca refuses your plea");
        queue(game, flip(run.source));
        return;
      }
      storyChoice(game, run, {
        story: YIGS_MERCY,
        enemy: ICHTACA,
        other: ALEJANDRO,
        act: PARADISE_LOST,
        key: "saYigsMercy",
      });
    },
    exhaustUnengaged,
  },
} satisfies CardScript;
