// Huntress of the Eztli (The Untamed Wilds, act 2) — the objectives (Ichtaca defeated; 1 [per_investigator] clues on her,
// she goes to the victory display) are the scenario's (scripts/wilds.ts), which remembers which it was. Back, Ichtaca's
// Response: led by her, a [cultist] token for the campaign and act 3a "Search for the Ruins"; having fought her, an
// investigator takes control of the set-aside Alejandro Vela, a [tablet] token for the campaign and act 3a "The Guarded
// Ruins". Either way the 3 set-aside [[Ruins]] locations are shuffled into the exploration deck.
import {
  activeInvs,
  allCards,
  type CardScript,
  def,
  deckCards,
  emit,
  findByCode,
  flags,
  type GameContext,
  leadInvestigator,
  moveCard,
  queue,
  resolveEffect,
  type ScriptRun,
  setCode,
  setController,
  shuffleDeck,
  EVENT,
  ZONE,
} from "../../../../src/engine/api";

export const LEADING = "ichtacaIsLeadingTheWay";
export const FOUGHT = "youFoughtWithIchtaca";
const ALEJANDRO = "04051";
const GUARDED_RUINS = "04049";

export default {
  fns: {
    ichtacasResponse(game: GameContext, run: ScriptRun) {
      const led = !!flags.rememberedFact.get(game, LEADING);
      // the choice first: nothing changes before it is made
      const alejandro = led ? undefined : findByCode(game, ALEJANDRO, [ZONE.SetAside]);
      const who = alejandro
        ? run.chooseInvestigator(
            activeInvs(game),
            { text: "Who takes control of Alejandro Vela?", key: "takeAlejandro" },
            { who: leadInvestigator(game) },
          )
        : null;
      if (alejandro && who) {
        moveCard(game, alejandro.id, ZONE.Play);
        setController(game, alejandro.id, who);
        emit(game, EVENT.Play, `${def(game, alejandro.id).name} joins the investigators`, {
          inv: who,
          card: alejandro.id,
        });
      }
      if (!led) {
        flags.rememberedFact.set(game, FOUGHT, true);
        // the act deck's next card is act 3a "The Guarded Ruins"
        const next = deckCards(game, "act")[0];
        if (next) setCode(game, next, GUARDED_RUINS);
      }
      for (const c of allCards(game))
        if (
          c.zone === ZONE.SetAside &&
          def(game, c.id).type === "location" &&
          def(game, c.id).traits.includes("Ruins")
        )
          moveCard(game, c.id, ZONE.Exploration);
      shuffleDeck(game, "exploration");
      queue(
        game,
        resolveEffect({
          effect: { op: "addChaosTokens", tokens: [led ? "cultist" : "tablet"], forCampaign: true },
          ctx: { you: run.you },
        }),
      );
    },
  },
} satisfies CardScript;
