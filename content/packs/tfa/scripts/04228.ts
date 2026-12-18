// No Turning Back (K'n-yan) — Revelation: attach it to your location or a connecting one (one per location).
// Investigators cannot enter or leave the attached location. [action] (from it or a connecting location): test
// [combat] (3) or check your supplies; a success, or a pickaxe, discards it.
import {
  allCards,
  card,
  type CardScript,
  connections,
  def,
  type EffCtx,
  emit,
  type GameContext,
  type InstId,
  inv,
  invsAt,
  moveCard,
  type ScriptRun,
  EVENT,
  ZONE,
} from "../../../../src/engine/api";

const NO_TURNING_BACK = "04228";
const attachedAt = (game: GameContext, id: InstId) => {
  const c = card(game, id);
  return c.zone === ZONE.Attached ? c.location : null;
};

export default {
  abilities: [
    { kind: "revelation", effects: [{ op: "script", fn: "blockThePath" }] },
    {
      kind: "action",
      label: "No Turning Back: test combat (3) or use a pickaxe to discard it",
      usableBy: "anyone",
      condition: { script: "atOrConnecting" },
      effects: [
        {
          op: "chooseOne",
          options: [
            {
              label: "Test combat (3)",
              effects: [
                {
                  op: "skillTest",
                  skill: "combat",
                  difficulty: 3,
                  onSuccess: [{ op: "discardSelf" }],
                },
              ],
            },
            {
              label: "Check your supplies: a pickaxe",
              condition: { hasSupply: { supply: "pickaxe", who: "you" } },
              effects: [{ op: "discardSelf" }],
            },
          ],
        },
      ],
    },
  ],
  conditions: {
    atOrConnecting(game: GameContext, ctx: EffCtx) {
      const at = ctx.source ? attachedAt(game, ctx.source) : null;
      const here = ctx.you ? inv(game, ctx.you).location : null;
      return !!at && !!here && (here === at || connections(game, here).includes(at));
    },
  },
  modifiers(game: GameContext, id: InstId) {
    const at = attachedAt(game, id);
    if (!at) return [];
    return [
      { target: at, mod: { flag: "cannotMoveInto" as const } },
      ...invsAt(game, at).map((i) => ({ target: i, mod: { flag: "cannotMove" as const } })),
    ];
  },
  fns: {
    blockThePath(game: GameContext, run: ScriptRun) {
      const here = inv(game, run.you).location;
      if (!here) return;
      const taken = new Set(
        allCards(game)
          .filter((c) => c.code === NO_TURNING_BACK && c.zone === ZONE.Attached)
          .map((c) => c.location),
      );
      const places = [here, ...connections(game, here)].filter((l) => !taken.has(l));
      if (!places.length) return;
      const at = run.chooseCard(places, {
        text: "Attach No Turning Back to which location?",
        key: "noTurningBack",
      });
      moveCard(game, run.source, ZONE.Attached, { location: at });
      emit(game, EVENT.Attach, `No Turning Back is attached to ${def(game, at).name}`, {
        card: run.source,
      });
    },
  },
} satisfies CardScript;
