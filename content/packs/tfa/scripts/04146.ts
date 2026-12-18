// Conspiracy of Blood (Threads of Fate) — attached to the current agenda: it gets −1 doom threshold. Each [[Cultist]]
// enemy gains "[action] Parley: test [willpower] (4); a success discards 1 copy of Conspiracy of Blood from play, a
// failure places 1 doom on this enemy": here, an action of this card for an investigator with a Cultist at their
// location, the enemy chosen as it resolves.
import {
  attachTo,
  card,
  type CardScript,
  currentAgenda,
  def,
  emit,
  enemiesAt,
  type GameContext,
  type InstId,
  inv,
  moveCard,
  placeDoom,
  queue,
  resolveEffects,
  type ScriptRun,
  setController,
  EVENT,
  ZONE,
} from "../../../../src/engine/api";

const cultistsHere = (game: GameContext, i: string) =>
  enemiesAt(game, inv(game, i).location).filter((e) => def(game, e.id).traits.includes("Cultist"));

export default {
  abilities: [
    { kind: "revelation", effects: [{ op: "script", fn: "attach" }] },
    {
      kind: "action",
      designator: "parley",
      usableBy: "anyone",
      label: "Conspiracy of Blood: parley with a Cultist enemy here (willpower 4)",
      condition: { enemyAtYourLocation: { trait: "Cultist" } },
      effects: [{ op: "script", fn: "parley" }],
    },
  ],
  modifiers(game: GameContext, id: InstId) {
    const c = card(game, id);
    return c.zone === ZONE.Attached && c.attachedTo
      ? [{ target: c.attachedTo, mod: { stat: "doomThreshold" as const, value: -1 } }]
      : [];
  },
  fns: {
    attach(game: GameContext, run: ScriptRun) {
      const agenda = currentAgenda(game);
      if (!agenda) return;
      moveCard(game, run.source, ZONE.Attached);
      setController(game, run.source, null);
      attachTo(game, run.source, agenda);
      emit(game, EVENT.Attach, "Conspiracy of Blood is attached to the agenda", {
        card: run.source,
      });
    },
    parley(game: GameContext, run: ScriptRun) {
      const enemy = run.chooseCard(
        cultistsHere(game, run.you).map((e) => e.id),
        { text: "Parley with which Cultist?", key: "parleyCultist" },
      );
      if (!enemy) return;
      queue(
        game,
        resolveEffects({
          effects: [
            {
              op: "skillTest",
              skill: "willpower",
              difficulty: 4,
              onSuccess: [{ op: "discardSelf" }],
              onFail: [{ op: "script", fn: "doomOnCultist", args: { enemy } }],
            },
          ],
          ctx: { ...run.ctx, you: run.you, source: run.source, enemy },
        }),
      );
    },
    doomOnCultist(game: GameContext, run: ScriptRun) {
      if (run.ctx.enemy) queue(game, placeDoom({ card: run.ctx.enemy, n: 1 }));
    },
  },
} satisfies CardScript;
