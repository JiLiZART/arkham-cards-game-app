// Humanity Fading (The City of Archives, agenda 3) — each investigator's maximum hand size is reduced by 4 (not an investigator
// with a pendant, once Final Recollection has been read: `handSizeLowered`, 04237). Its back is data.
import {
  card,
  type CardScript,
  type GameContext,
  type InstId,
  ZONE,
} from "../../../../src/engine/api";
import { handSizeLowered } from "./04237";

export default {
  modifiers: (game: GameContext, id: InstId) =>
    card(game, id).zone === ZONE.Agenda ? handSizeLowered(game, 4) : [],
} satisfies CardScript;
