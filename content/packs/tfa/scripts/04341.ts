// Wracked by Time (Shattered Aeons) — Revelation: you test [willpower] (3), and so does each investigator at a
// [[Shattered]] location; each who fails takes 2 damage, and each of their assets dealt damage by it and not defeated is
// shuffled into its owner's deck (the damage on each asset before and after the 2 damage are compared).
import {
  activeInvs,
  argField,
  asNumber,
  type CardScript,
  controlled,
  def,
  emit,
  type GameContext,
  inv,
  queue,
  resolveEffect,
  resolveEffects,
  runScript,
  type ScriptRun,
  shuffleIntoDeck,
  EVENT,
  ZONE,
} from "../../../../src/engine/api";

const WRACKED = "04341";

export default {
  fns: {
    wrackedByTime(game: GameContext, run: ScriptRun) {
      const atShattered = activeInvs(game).filter((i) => {
        const l = inv(game, i).location;
        return i !== run.you && !!l && def(game, l).traits.includes("Shattered");
      });
      queue(
        game,
        ...[run.you, ...atShattered].map((i) =>
          resolveEffects({
            effects: [
              {
                op: "skillTest",
                skill: "willpower",
                difficulty: 3,
                onFail: [{ op: "script", fn: "wracked" }],
              },
            ],
            ctx: { you: i, source: run.source },
          }),
        ),
      );
    },
    wracked(game: GameContext, run: ScriptRun) {
      const before = Object.fromEntries(controlled(game, run.you).map((c) => [c.id, c.damage]));
      queue(
        game,
        resolveEffect({
          effect: { op: "takeDamage", amount: 2 },
          ctx: { you: run.you, source: run.ctx.source },
        }),
        runScript({ code: WRACKED, fn: "shuffleDamaged", ctx: run.ctx, args: before }),
      );
    },
    shuffleDamaged(game: GameContext, run: ScriptRun) {
      for (const c of controlled(game, run.you)) {
        if (c.zone !== ZONE.Play || def(game, c.id).type !== "asset" || !c.owner) continue;
        if (c.damage <= (asNumber(argField(run.args, c.id)) ?? 0)) continue;
        shuffleIntoDeck(game, c.id, c.owner);
        emit(game, EVENT.Shuffle, `${def(game, c.id).name} is shuffled into its owner's deck`, {
          card: c.id,
        });
      }
    },
  },
} satisfies CardScript;
