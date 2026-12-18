// Exploring the Rainforest (The Untamed Wilds, act 1) — objective: when the round ends, the investigators at non-
// [[Campsite]] locations may spend the requisite clues as a group to advance. Back, The Natives: the set-aside Ichtaca
// enters play at the lead investigator's location; the encounter discard pile is shuffled into the encounter deck.
import {
  activeInvs,
  addCounter,
  CHOICE,
  type CardScript,
  currentAct,
  def,
  findByCode,
  type GameContext,
  inv,
  leadInvestigator,
  playerCount,
  queue,
  reshuffleDiscard,
  type ScriptRun,
  advanceAct,
  spawn,
  ZONE,
} from "../../../../src/engine/api";

export default {
  fns: {
    roundEndAdvance(game: GameContext, run: ScriptRun) {
      const act = currentAct(game);
      if (!act) return;
      const cost = (def(game, act).actClues ?? 0) * playerCount(game);
      const who = activeInvs(game).filter((i) => {
        const loc = inv(game, i).location;
        return !!loc && !def(game, loc).traits.includes("Campsite");
      });
      const clues = who.reduce((n, i) => n + inv(game, i).clues, 0);
      if (!who.length || clues < cost) return;
      const lead = leadInvestigator(game);
      const yes = run.choose<boolean>(
        [
          {
            id: "yes",
            label: `Advance act (spend ${cost} clues)`,
            value: true,
            key: "option.advanceActSpend",
            vars: { n: cost },
          },
          { id: "no", label: "Not yet", value: false, key: "option.notYet" },
        ],
        { text: `Spend ${cost} clues as a group to advance the act?`, key: "advanceActAtRoundEnd" },
        { auto: false, kind: CHOICE.Generic, who: lead },
      );
      if (!yes) return;
      let n = cost;
      for (const i of [lead, ...who.filter((x) => x !== lead)].filter((x) => who.includes(x))) {
        const take = Math.min(n, inv(game, i).clues);
        addCounter(game, i, "clues", -take);
        n -= take;
      }
      queue(game, advanceAct());
    },
    theNatives(game: GameContext) {
      const ichtaca = findByCode(game, "04052", [ZONE.SetAside]);
      const lead = leadInvestigator(game);
      const at = inv(game, lead).location;
      reshuffleDiscard(game, "encounter");
      if (ichtaca && at) queue(game, spawn({ enemy: ichtaca.id, inv: lead, at }));
    },
  },
} satisfies CardScript;
