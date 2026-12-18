// Basilisk (Pillars of Judgment) — Prey: nearest to the Mouth of K'n-yan; Hunter; Vengeance 2 (data). Forced, after a
// pillar token is placed on the Mouth of K'n-yan: one copy of Basilisk not in play (the encounter discard pile's, else
// the victory display's) is shuffled into the encounter deck, once per round (`basiliskReturns`, called by Opening
// the Maw's action, which places the pillars).
import {
  allCards,
  type CardScript,
  currentRound,
  emit,
  flags,
  type GameContext,
  moveCard,
  shuffleDeck,
  EVENT,
  ZONE,
} from "../../../../src/engine/api";

export const BASILISK = "04220";
const ROUND = "basiliskReturned";

export function basiliskReturns(game: GameContext) {
  if (flags.scenarioCounter.get(game, ROUND) === currentRound(game)) return;
  const copy = [ZONE.EncounterDiscard, ZONE.Victory]
    .map((z) => allCards(game).find((c) => c.code === BASILISK && c.zone === z))
    .find(Boolean);
  if (!copy) return;
  flags.scenarioCounter.set(game, ROUND, currentRound(game));
  moveCard(game, copy.id, ZONE.EncounterDeck);
  shuffleDeck(game, "encounter");
  emit(game, EVENT.Shuffle, "A Basilisk is shuffled into the encounter deck", { card: copy.id });
}

export default {} satisfies CardScript;
