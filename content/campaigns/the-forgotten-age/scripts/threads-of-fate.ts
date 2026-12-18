// Threads of Fate: three act decks, "a/b" (the relic), "c/d" (Alejandro), "e/f" (Ichtaca), each built from the log
// (the scenario file's `when`: the relic given to Harlan, the police gone to, Ichtaca's tale listened to); the second
// card of each is one of its two copies at random. Setup also sets aside the Relic of Ages and Alejandro Vela, wherever
// they are. The objectives no clue spending meets are checked here: 1 [per_investigator] clues on a Bystander, the
// relic or Alejandro found at a location with no clues left or freed from the enemy holding it, Ichtaca's destinations
// cleared, her prey gone. Each deck's last back records its outcome for the flow (`deckCompleted`, 04113) and the last
// one leads to R1; every investigator resigned or defeated is no resolution, which the flow reads as R1 too.
import {
  allCards,
  card,
  cardIf,
  type CardScript,
  createCard,
  currentActs,
  deckCards,
  type GameContext,
  locations,
  moveCard,
  playerCount,
  queue,
  randomInt,
  setCode,
  setCounter,
  advanceAct,
  ZONE,
} from "../../../../src/engine/api";
import {
  ALEJANDRO,
  HARLAN,
  HENRY,
  MARIA,
  named,
  RELIC,
  setNamed,
} from "../../../packs/tfa/scripts/04113";

/** each act 2 and its twin: one of the two is in the deck, at random */
const TWINS: Record<string, string> = {
  "04119": "04120",
  "04121": "04122",
  "04127": "04128a",
  "04129": "04130a",
  "04135": "04136",
  "04137a": "04138",
};
/** the Bystander whose clues an act waits for */
const BYSTANDER_OF: Record<string, string> = {
  "04121": HARLAN,
  "04122": HARLAN,
  "04129": HENRY,
  "04130a": HENRY,
  "04137a": MARIA,
  "04138": MARIA,
};
/** the act found at a location: the story asset it waits for */
const FOUND_AT: Record<string, string> = { "04123": RELIC, "04131": ALEJANDRO };
/** the act freeing a story asset from an enemy: the name its holder is kept under */
const HELD_BY: Record<string, string> = { "04124": "relicHolder", "04132": "alejandroHolder" };

/** keep where the remembered enemies are, for "the investigator nearest to it" once it has left play */
function trackHolders(game: GameContext) {
  for (const name of ["relicHolder", "alejandroHolder", "maria"]) {
    const [id] = named(game, name);
    const c = id ? cardIf(game, id) : undefined;
    if (c?.zone === ZONE.Enemy && c.location) setNamed(game, `${name}At`, [c.location]);
  }
}

export default {
  fns: {
    setAsideRelicAndAlejandro(game: GameContext) {
      for (const code of [RELIC, ALEJANDRO]) {
        const copies = allCards(game).filter((c) => c.code === code && c.zone !== ZONE.Removed);
        if (!copies.length) createCard(game, code, ZONE.SetAside);
        for (const c of copies) moveCard(game, c.id, ZONE.SetAside);
      }
    },
    actVersions(game: GameContext) {
      for (const deck of Object.keys(currentActs(game))) {
        const second = deckCards(game, "act", deck)[0];
        const twin = second ? TWINS[card(game, second).code] : undefined;
        if (twin && randomInt(game, 2) === 1) setCode(game, second, twin);
      }
    },
  },
  hooks: {
    checkObjectives(game: GameContext) {
      trackHolders(game);
      for (const [deck, act] of Object.entries(currentActs(game))) {
        if (!act) continue;
        const code = card(game, act).code;
        const objective = advanceAct({ deck, by: "objective" });
        const bystander = BYSTANDER_OF[code];
        if (bystander) {
          const b = allCards(game).find((c) => c.code === bystander && c.zone === ZONE.Attached);
          if (b && b.clues >= playerCount(game)) {
            setCounter(game, b.id, "clues", 0);
            queue(game, objective);
          }
          continue;
        }
        const found = FOUND_AT[code];
        if (found) {
          const asset = allCards(game).find(
            (c) => c.code === found && c.zone === ZONE.Attached && !c.attachedTo && c.location,
          );
          if (asset && cardIf(game, asset.location!)?.clues === 0) queue(game, objective);
          continue;
        }
        const holder = HELD_BY[code];
        if (holder) {
          const [id] = named(game, holder);
          if (id && cardIf(game, id)?.zone !== ZONE.Enemy) queue(game, objective);
          continue;
        }
        // Strange Occurrences: no clues on each of Ichtaca's destinations
        if (code === "04139") {
          const places = named(game, "ichtacasDestinations");
          const ls = locations(game);
          if (
            places.length &&
            places.every((p) => ls.some((l) => l.id === p) && cardIf(game, p)?.clues === 0)
          )
            queue(game, objective);
          continue;
        }
        // The Brotherhood Is Revealed: each of Ichtaca's prey out of play
        if (code === "04140") {
          const prey = named(game, "ichtacasPrey");
          if (prey.every((p) => cardIf(game, p)?.zone !== ZONE.Enemy)) queue(game, objective);
        }
      }
    },
  },
} satisfies CardScript;
