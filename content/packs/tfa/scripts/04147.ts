// Ichtaca, The Forgotten Guardian (Threads of Fate) — you get +1 [combat] (+2 attacking an enemy with Victory X) and +1
// [agility] (+2 evading an enemy with Vengeance X). [reaction] After you add an enemy to the victory display, exhaust
// Ichtaca: you and Ichtaca each heal 1 horror.
import {
  card,
  cardIf,
  type CardScript,
  currentTest,
  def,
  type EffCtx,
  type GameContext,
  type InstId,
  ZONE,
} from "../../../../src/engine/api";

export default {
  abilities: [
    {
      kind: "reaction",
      trigger: "enemyDefeated",
      label: "Ichtaca: exhaust to heal 1 horror from you and from her",
      cost: { exhaust: true },
      condition: { all: [{ eventInvestigatorIsYou: true }, { script: "toVictory" }] },
      effects: [
        { op: "heal", horror: 1, target: "you" },
        { op: "healSelf", horror: 1 },
      ],
    },
  ],
  conditions: {
    /** the enemy just defeated went to the victory display */
    toVictory: (game: GameContext, ctx: EffCtx) =>
      !!ctx.enemy && cardIf(game, ctx.enemy)?.zone === ZONE.Victory,
  },
  modifiers(game: GameContext, id: InstId) {
    const c = card(game, id);
    if (c.zone !== ZONE.Play || !c.controller) return [];
    const t = currentTest(game);
    const target = t?.inv === c.controller && t.target ? def(game, t.target) : undefined;
    const combat = t?.kind === "fight" && target?.victory !== undefined ? 2 : 1;
    const agility = t?.kind === "evade" && target?.vengeance !== undefined ? 2 : 1;
    return [
      { target: c.controller, mod: { stat: "combat" as const, value: combat } },
      { target: c.controller, mod: { stat: "agility" as const, value: agility } },
    ];
  },
} satisfies CardScript;
