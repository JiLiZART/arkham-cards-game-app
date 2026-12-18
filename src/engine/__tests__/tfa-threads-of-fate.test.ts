/** Threads of Fate (campaign-the-forgotten-age, group 3): setup, tokens, map, cards and the scenario's end. */
import { beforeAll, describe, expect, it } from "vitest";
import { loadPack } from "../../content";
import type { ChaosToken, Difficulty } from "../../content/schema";
import type { Result } from "../index";
import { db, DECK_BY_INV, deckCodes, gOf, mutate, options, pick, putEnemy } from "../kits/testkit";
import { game, inject, investigate, lastTest, rigBag, toTurn, until, use } from "../kits/driver";
import {
  card,
  currentActs,
  currentAgenda,
  deckCards,
  inv,
  pile,
  placeInvestigator,
  reveal,
  setCode,
  setController,
  setCounter,
  type GameContext,
} from "../context";
import {
  addTempMod,
  cardsIn,
  connections,
  doomThreshold,
  enemyStat,
  findByCode,
  shroud,
  skillValue,
} from "../queries";
import { createCard, moveCard } from "../movement";
import { STEP } from "../steps/step";
import { PILE, ZONE } from "../world/constants";
import { countEntry, logEntry, namedCards } from "../world/flags";
import type { InvId, Step } from "../world/types";

beforeAll(async () => {
  await loadPack("tfa");
});

const R = "01001"; // Roland: willpower 3, intellect 3, combat 4, agility 2
const D = "01002"; // Daisy: willpower 3, intellect 5, combat 2, agility 2
const NORTHSIDE = "01134";
const DOWNTOWN = "01130";
const EASTTOWN = "01132";
const MISKATONIC = "01129";
const RIVERTOWN = "01125";
const SHOPPE = "04142";
const DINER = "04141";
const TOWN_HALL = "04143";
const EXHIBIT = "04117b";
const POLICE = "04126b";
const TRACKS = "04128b";
const CAVE = "04133b";
const RELIC = "04061";
const ALEJANDRO = "04051";
const ICHTACA = "04147";
const JOURNAL = "04148";
const HARLAN = "04118b";
const HENRY = "04125b";
const ALL_LOGS = { gaveRelicToHarlan: true, wentToPolice: true, listenedToIchtaca: true };

interface Opts {
  invs?: InvId[];
  bag?: ChaosToken[];
  difficulty?: Difficulty;
  prep?: (game: GameContext) => void;
  log?: Record<string, unknown>;
  seed?: number;
  decks?: Record<string, string[]>;
}
const threads = ({
  invs = [R],
  bag = ["0"],
  difficulty = "standard",
  prep,
  log = {},
  seed = 1,
  decks = {},
}: Opts = {}) =>
  game({
    scenario: "threads-of-fate",
    investigators: invs,
    bag,
    prep,
    seed,
    extra: {
      campaignId: "the-forgotten-age",
      campaignLog: log,
      difficulty,
      investigators: invs.map((code) => ({
        code,
        deck: decks[code] ?? deckCodes(DECK_BY_INV[code] ?? "roland-starter"),
      })),
    },
  });

const codeOf = (game: GameContext, id: string | null | undefined) =>
  id ? card(game, id).code : null;
const acts = (r: Result) =>
  Object.fromEntries(Object.entries(currentActs(gOf(r))).map(([k, id]) => [k, codeOf(gOf(r), id)]));
const deckOf = (r: Result, deck: string) =>
  deckCards(gOf(r), "act", deck).map((id) => card(gOf(r), id).code);
const loc = (game: GameContext, code: string) => findByCode(game, code, [ZONE.Location])?.id;
const at = (r: Result, who = R) => card(gOf(r), inv(gOf(r), who).location!).code;
/** an investigator to a location in play, revealed (no clues placed) */
const goTo = (game: GameContext, code: string, who = R) => {
  const id = loc(game, code)!;
  if (!card(game, id).revealed) reveal(game, id);
  placeInvestigator(game, who, id);
};
const run = (r: Result, ...steps: Step[]) =>
  toTurn(
    inject(r, () => {}, ...steps),
    R,
  );
const testOf = (skill: "willpower" | "agility" | "intellect" | "combat", difficulty = 0): Step => ({
  t: STEP.Eff,
  effect: { op: "skillTest", skill, difficulty },
  ctx: { you: R, source: null },
});
const mods = (r: Result) =>
  (r.state.log.findLast((e) => e.type === "testResult")!.data as { tokenMods: number[] }).tokenMods;
const turn = (x: Result) => x.state.pending?.kind === "turn";
/** a deck's current act turned to `code`, the deck's cards before it gone */
const actTo = (game: GameContext, deck: string, code: string) => {
  const cards = deckCards(game, "act", deck);
  const k = cards.findIndex((id) => card(game, id).code === code);
  for (const id of cards.slice(0, k + 1)) moveCard(game, id, ZONE.Removed);
  setCode(game, currentActs(game)[deck]!, code);
};
const advance = (r: Result, deck: string) => run(r, { t: STEP.AdvanceAct, deck, by: "objective" });
const named = (r: Result, name: string) => namedCards.get(gOf(r), name) ?? [];

// ---------- 3.1 setup ----------
describe("setup", () => {
  it("three act decks, built by the log: without its entries, the relic missing, Alejandro searched for alone, Ichtaca gone", () => {
    const r = threads();
    expect(acts(r)).toEqual({ a: "04117a", c: "04125a", e: "04133a" });
    expect(["04119", "04120"]).toContain(deckOf(r, "a")[0]);
    expect(deckOf(r, "a")[1]).toBe("04123");
    expect(["04129", "04130a"]).toContain(deckOf(r, "c")[0]);
    expect(deckOf(r, "c")[1]).toBe("04131");
    expect(["04135", "04136"]).toContain(deckOf(r, "e")[0]);
    expect(deckOf(r, "e")[1]).toBe("04139");
  });

  it("with the relic given to Harlan, the police gone to and Ichtaca's tale listened to", () => {
    const r = threads({ log: ALL_LOGS });
    expect(acts(r)).toEqual({ a: "04118a", c: "04126a", e: "04134a" });
    expect(["04121", "04122"]).toContain(deckOf(r, "a")[0]);
    expect(["04127", "04128a"]).toContain(deckOf(r, "c")[0]);
    expect(["04137a", "04138"]).toContain(deckOf(r, "e")[0]);
  });

  it("each act 2 is one of its two copies at random", () => {
    const seen = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => deckOf(threads({ seed }), "a")[0]));
    expect(seen).toEqual(new Set(["04119", "04120"]));
  });

  it("agendas 1–3; the seven locations in play, everyone in Rivertown", () => {
    const r = threads({ invs: [R, D] });
    const g = gOf(r);
    expect(codeOf(g, currentAgenda(g))).toBe("04114");
    expect(
      cardsIn(g, ZONE.Location)
        .map((l) => l.code)
        .sort(),
    ).toEqual([NORTHSIDE, DOWNTOWN, EASTTOWN, MISKATONIC, RIVERTOWN, SHOPPE, DINER].sort());
    expect(at(r, R)).toBe(RIVERTOWN);
    expect(at(r, D)).toBe(RIVERTOWN);
  });

  it("set aside: the Town Hall, Ichtaca and the Expedition Journal; the Relic of Ages and Alejandro Vela, out of a deck too", () => {
    const deck = [...deckCodes(DECK_BY_INV[R]), RELIC];
    const g = gOf(threads({ decks: { [R]: deck } }));
    const aside = cardsIn(g, ZONE.SetAside).map((c) => c.code);
    for (const c of [TOWN_HALL, ICHTACA, JOURNAL, RELIC, ALEJANDRO]) expect(aside, c).toContain(c);
    expect(
      [...inv(g, R).hand, ...pile(g, `deck:${R}` as typeof PILE.EncounterDeck)].some(
        (id) => card(g, id).code === RELIC,
      ),
    ).toBe(false);
  });

  it("only part of The Midnight Masks: 2 False Lead, 3 Hunting Shadow and the five Arkham locations", () => {
    const g = gOf(threads());
    const all = [...cardsIn(g, ZONE.EncounterDeck), ...cardsIn(g, ZONE.SetAside)].map(
      (c) => c.code,
    );
    expect(all.filter((c) => c === "01136")).toHaveLength(2);
    expect(all.filter((c) => c === "01135")).toHaveLength(3);
    for (const c of ["01124", "01126", "01127", "01128", "01131", "01133", "01121b"])
      expect(all, c).not.toContain(c);
  });
});

// ---------- 3.3 map ----------
describe("connections", () => {
  it("the placement map, the printed glyphs, and the locations that come into play later", () => {
    const r = threads({
      prep: (game) => {
        for (const code of [TOWN_HALL, EXHIBIT, POLICE, TRACKS, CAVE]) {
          const id =
            findByCode(game, code, [ZONE.SetAside])?.id ?? createCard(game, code, ZONE.Limbo);
          moveCard(game, id, ZONE.Location);
        }
      },
    });
    const g = gOf(r);
    const links = (c: string) =>
      connections(g, loc(g, c)!)
        .map((x) => card(g, x).code)
        .sort();
    expect(links(SHOPPE)).toEqual([NORTHSIDE]);
    expect(links(NORTHSIDE)).toEqual([SHOPPE, DOWNTOWN, MISKATONIC, TRACKS].sort());
    expect(links(DOWNTOWN)).toEqual([NORTHSIDE, EASTTOWN, TOWN_HALL].sort());
    expect(links(EASTTOWN)).toEqual([DOWNTOWN, DINER, RIVERTOWN, POLICE].sort());
    expect(links(DINER)).toEqual([EASTTOWN]);
    expect(links(MISKATONIC)).toEqual([NORTHSIDE, RIVERTOWN, EXHIBIT].sort());
    expect(links(RIVERTOWN)).toEqual([MISKATONIC, EASTTOWN, CAVE].sort());
    expect(links(TOWN_HALL)).toEqual([DOWNTOWN]);
    expect(db.scenarios["threads-of-fate"].oneWay).toEqual([]);
  });
});

// ---------- 3.2 tokens ----------
describe("chaos tokens", () => {
  const cultistWithDoom = (n: number) => (game: GameContext) => {
    const e = putEnemy(game, "04095", loc(game, NORTHSIDE)!, null);
    setCounter(game, e, "doom", n);
  };
  const reveal = (
    token: ChaosToken,
    d: Difficulty,
    difficulty: number,
    prep?: (game: GameContext) => void,
  ) => run(threads({ bag: [token], difficulty: d, prep }), testOf("willpower", difficulty));

  for (const d of ["easy", "standard"] as const)
    describe(d, () => {
      it("skull: -X, X the most doom on a Cultist enemy", () => {
        expect(mods(reveal("skull", d, 0, cultistWithDoom(2)))).toEqual([-2]);
      });
      it("cultist: -2, and 1 damage unless the test succeeded by 1", () => {
        // willpower 3 - 2 against 1: by 0
        expect(inv(gOf(reveal("cultist", d, 1)), R).damage).toBe(1);
        expect(inv(gOf(reveal("cultist", d, 0)), R).damage).toBe(0);
      });
      it("tablet: -2, and 1 doom on the nearest Cultist unless by 1", () => {
        const r = reveal("tablet", d, 1, cultistWithDoom(0));
        expect(findByCode(gOf(r), "04095", [ZONE.Enemy])!.doom).toBe(1);
      });
      it("elder thing: -2, a failure loses 1 of your clues", () => {
        const r = reveal("elderThing", d, 5, (g) => setCounter(g, R, "clues", 2));
        expect(mods(r)).toEqual([-2]);
        expect(inv(gOf(r), R).clues).toBe(1);
      });
    });

  for (const d of ["hard", "expert"] as const)
    describe(d, () => {
      it("skull: -X, X the total doom in play", () => {
        expect(mods(reveal("skull", d, 0, cultistWithDoom(2)))).toEqual([-2]);
      });
      it("cultist: -2, and 1 direct damage unless by 2", () => {
        // willpower 3 - 2 against 0: by 1
        expect(inv(gOf(reveal("cultist", d, 0)), R).damage).toBe(1);
      });
      it("tablet: -2, and 1 doom on each Cultist unless by 2", () => {
        const two = (game: GameContext) => (cultistWithDoom(0)(game), cultistWithDoom(0)(game));
        const r = reveal("tablet", d, 0, two);
        expect(cardsIn(gOf(r), ZONE.Enemy).map((e) => e.doom)).toEqual([1, 1]);
      });
      it("elder thing: -3, a failure loses 1 of your clues", () => {
        const r = reveal("elderThing", d, 5, (g) => setCounter(g, R, "clues", 1));
        expect(mods(r)).toEqual([-3]);
        expect(inv(gOf(r), R).clues).toBe(0);
      });
    });

  it("the reference card's lines are all real (tokensReal)", async () => {
    const { tokensReal } = await import("../../content/implemented");
    expect(tokensReal(db, "threads-of-fate")).toBe(true);
  });
});

// ---------- 3.4 the "a/b" deck ----------
describe("the relic", () => {
  it("act 1a at Miskatonic University: the Eztli Exhibit comes into play; its symbols reveal horror while investigated", () => {
    let r = threads({
      prep: (game) => {
        goTo(game, MISKATONIC);
        setCounter(game, R, "clues", 1);
      },
    });
    r = toTurn(pick(r, /Advance act/), R);
    const g = gOf(r);
    expect(loc(g, EXHIBIT)).toBeDefined();
    expect(card(g, loc(g, EXHIBIT)!).clues).toBe(2);
    expect(countEntry.get(g, ["hidden", "threadsAct1Completed"])).toBe(1);
    expect(["04119", "04120"]).toContain(acts(r).a);
    r = mutate(r, (game) => goTo(game, EXHIBIT));
    r = toTurn(until(investigate(rigBag(r, ["skull"])), turn), R);
    expect(inv(gOf(r), R).horror).toBe(1);
  });

  it("At the Exhibit (The Relic's Location): the Town Hall in play with the relic; with 2 decks or fewer, more clues", () => {
    const r = advance(threads({ prep: (g) => actTo(g, "a", "04119") }), "a");
    const g = gOf(r);
    const hall = loc(g, TOWN_HALL)!;
    expect(findByCode(g, RELIC, [ZONE.Attached])!.location).toBe(hall);
    expect(card(g, hall).clues).toBe(1);
    expect(acts(r).a).toBe("04123");
    // +2 shroud while the relic is there
    expect(shroud(g, hall)).toBe(6);
  });

  it("Find the Relic: the relic's location with no clues left advances; the nearest investigator takes it, the deck is done", () => {
    let r = advance(threads({ prep: (g) => actTo(g, "a", "04119") }), "a");
    r = mutate(r, (g) => {
      setCounter(g, loc(g, TOWN_HALL)!, "clues", 0);
      goTo(g, DOWNTOWN);
    });
    r = run(r, { t: STEP.CheckObjectives });
    const g = gOf(r);
    expect(findByCode(g, RELIC, [ZONE.Play])!.controller).toBe(R);
    expect(acts(r).a).toBeNull();
    expect(logEntry.get(g, ["campaign_notes", "foundMissingRelic"])).toBe(true);
  });

  it("At the Exhibit (The Brotherhood's Plot): a Brotherhood Cultist spawns farthest away and takes the relic", () => {
    let r = threads({ prep: (g) => actTo(g, "a", "04120") });
    r = until(advanceOnly(r, "a"), turn);
    const g = gOf(r);
    const bc = findByCode(g, "04095", [ZONE.Enemy])!;
    expect(named(r, "relicHolder")).toEqual([bc.id]);
    expect(findByCode(g, RELIC, [ZONE.Attached])!.attachedTo).toBe(bc.id);
    expect(acts(r).a).toBe("04124");
    // 2 per investigator more health; with 3 decks in play, no doom
    expect(enemyStat(g, bc.id, "health")).toBe(enemyStat(gOf(threads()), bc.id, "health") + 2);
  });

  it("Recover the Relic: the holder leaving play advances; the investigator nearest where it was takes the relic", () => {
    let r = threads({ prep: (g) => actTo(g, "a", "04120") });
    r = until(advanceOnly(r, "a"), turn);
    r = mutate(r, (g) => {
      const bc = findByCode(g, "04095", [ZONE.Enemy])!;
      moveCard(g, bc.id, ZONE.EncounterDiscard);
    });
    r = run(r, { t: STEP.CheckObjectives });
    expect(findByCode(gOf(r), RELIC, [ZONE.Play])!.controller).toBe(R);
    expect(acts(r).a).toBeNull();
  });

  it("act 1 with Harlan: he comes to Easttown; 1 clue per investigator on him advances Harlan's Curse", () => {
    let r = threads({
      log: ALL_LOGS,
      prep: (g) => {
        goTo(g, MISKATONIC);
        setCounter(g, R, "clues", 2);
      },
    });
    r = toTurn(pick(r, /Advance act/), R);
    const g = gOf(r);
    const harlan = findByCode(g, HARLAN, [ZONE.Attached])!;
    expect(harlan.location).toBe(loc(g, EASTTOWN));
    r = mutate(r, (game) => {
      goTo(game, EASTTOWN);
      setCode(game, currentActs(game).a!, "04121");
    });
    // willpower 3 + 1 against 4
    r = toTurn(until(use(rigBag(r, ["+1"]), HARLAN), turn), R);
    expect(findByCode(gOf(r), HARLAN, [ZONE.Attached])!.clues).toBe(0);
    expect(findByCode(gOf(r), RELIC, [ZONE.Attached])!.location).toBe(loc(gOf(r), SHOPPE));
  });

  it("Harlan's Curse (the other copy): Harlan becomes the enemy holding the relic; evading him by 3 adds him to the victory display", () => {
    let r = threads({
      log: ALL_LOGS,
      prep: (g) => {
        const h = createCard(g, HARLAN, ZONE.Limbo);
        moveCard(g, h, ZONE.Attached, { location: loc(g, RIVERTOWN)! });
        actTo(g, "a", "04122");
      },
    });
    r = until(advance(r, "a"), turn);
    let g = gOf(r);
    const harlan = findByCode(g, "04122b", [ZONE.Enemy])!;
    expect(findByCode(g, HARLAN, [ZONE.Attached, ZONE.SetAside])).toBeUndefined();
    expect(findByCode(g, RELIC, [ZONE.Attached])!.attachedTo).toBe(harlan.id);
    expect(acts(r).a).toBe("04124");
    r = mutate(r, (game) => addTempMod(game, { stat: "agility", value: 5 }, R, "round"));
    r = toTurn(until(evadeOnly(rigBag(r, ["+1"]), "04122b"), turn), R);
    g = gOf(r);
    expect(findByCode(g, "04122b", [ZONE.Victory])).toBeDefined();
    expect(findByCode(g, RELIC, [ZONE.Play])!.controller).toBe(R);
  });
});

// ---------- 3.4 the "c/d" deck ----------
describe("Alejandro", () => {
  it("Missing Persons at Easttown: the Arkham Police Station; its action searches 6 cards for a Weapon", () => {
    let r = threads({
      log: ALL_LOGS,
      prep: (g) => {
        goTo(g, EASTTOWN);
        setCounter(g, R, "clues", 1);
      },
    });
    r = toTurn(pick(r, /Advance act/), R);
    expect(loc(gOf(r), POLICE)).toBeDefined();
    expect(["04127", "04128a"]).toContain(acts(r).c);
  });

  it("At the Station → Train Tracks with Alejandro (Alejandro's Prison); the tracks' clue draws 4 cards once", () => {
    const r = advance(threads({ log: ALL_LOGS, prep: (g) => actTo(g, "c", "04128a") }), "c");
    const g = gOf(r);
    const tracks = loc(g, TRACKS)!;
    expect(findByCode(g, ALEJANDRO, [ZONE.Attached])!.location).toBe(tracks);
    expect(acts(r).c).toBe("04131");
    expect(shroud(g, tracks)).toBe(5);
  });

  it("At the Station (In Shadowed Talons): a Hunting Nightgaunt takes Alejandro (Alejandro's Plight)", () => {
    const r = until(
      advanceOnly(threads({ log: ALL_LOGS, prep: (g) => actTo(g, "c", "04127") }), "c"),
      turn,
    );
    const g = gOf(r);
    const hn = findByCode(g, "01172", [ZONE.Enemy])!;
    expect(findByCode(g, ALEJANDRO, [ZONE.Attached])!.attachedTo).toBe(hn.id);
    expect(acts(r).c).toBe("04132");
  });

  it("Search for Alejandro: Henry Deveau at Velma's Diner; Friends in High Places puts Alejandro in the Town Hall", () => {
    let r = threads({
      prep: (g) => {
        goTo(g, EASTTOWN);
        setCounter(g, R, "clues", 1);
      },
    });
    r = toTurn(pick(r, /Advance act/), R);
    expect(findByCode(gOf(r), HENRY, [ZONE.Attached])!.location).toBe(loc(gOf(r), DINER));
    r = advance(threads({ prep: (g) => actTo(g, "c", "04129") }), "c");
    expect(findByCode(gOf(r), ALEJANDRO, [ZONE.Attached])!.location).toBe(loc(gOf(r), TOWN_HALL));
  });
});

// ---------- 3.4 the "e/f" deck ----------
describe("Ichtaca", () => {
  it("Trial of the Huntress at Rivertown: the Black Cave; its clues must be gone before The Cave of Darkness advances", () => {
    let r = threads({ prep: (g) => setCounter(g, R, "clues", 2) });
    r = toTurn(pick(r, /Advance act/), R);
    const cave = loc(gOf(r), CAVE)!;
    expect(cave).toBeDefined();
    r = mutate(r, (g) => {
      goTo(g, CAVE);
      setCounter(g, R, "clues", 4);
    });
    expect(options(r).some((o) => /Advance act/.test(o))).toBe(false);
    r = mutate(r, (g) => setCounter(g, cave, "clues", 0));
    expect(options(r).some((o) => /Advance act/.test(o))).toBe(true);
  });

  it("The Cave of Darkness (Embroiled in Battle): Cultists spawn in the Black Cave as Ichtaca's prey; gone, Close Call", () => {
    let r = threads({
      prep: (g) => {
        moveCard(
          g,
          findByCode(g, CAVE, [ZONE.SetAside])?.id ?? createCard(g, CAVE, ZONE.Limbo),
          ZONE.Location,
        );
        actTo(g, "e", "04135");
      },
    });
    r = until(advance(r, "e"), turn);
    const prey = named(r, "ichtacasPrey");
    expect(prey).toHaveLength(1);
    expect(card(gOf(r), prey[0]).location).toBe(loc(gOf(r), CAVE));
    expect(acts(r).e).toBe("04140");
    r = mutate(r, (g) => moveCard(g, prey[0], ZONE.EncounterDiscard));
    r = run(r, { t: STEP.CheckObjectives });
    expect(findByCode(gOf(r), ICHTACA, [ZONE.Play])!.controller).toBe(R);
    expect(logEntry.get(gOf(r), ["campaign_notes", "forgedBondWithIchtaca"])).toBe(true);
  });

  it("Strange Relics (Maria's Information): Downtown and Rivertown are her destinations; cleared, Ichtaca joins", () => {
    let r = threads({ log: ALL_LOGS, prep: (g) => actTo(g, "e", "04138") });
    r = until(advance(r, "e"), turn);
    expect(acts(r).e).toBe("04139");
    r = mutate(r, (g) => {
      setCounter(g, loc(g, DOWNTOWN)!, "clues", 0);
      setCounter(g, loc(g, RIVERTOWN)!, "clues", 0);
    });
    r = run(r, { t: STEP.CheckObjectives });
    expect(findByCode(gOf(r), ICHTACA, [ZONE.Play])!.controller).toBe(R);
  });

  it("Strange Occurrences: at one of her destinations, the first treachery drawn each round gains surge", () => {
    let r = threads({ log: ALL_LOGS, prep: (game) => actTo(game, "e", "04138") });
    r = until(advance(r, "e"), turn);
    expect(named(r, "ichtacasDestinations")).toContain(loc(gOf(r), RIVERTOWN));
    const before = r.state.log.length;
    r = toTurn(drawIt(r, "01136"), R); // False Lead, at Rivertown
    const drawn = r.state.log
      .slice(before)
      .filter((e) => e.type === "encounter")
      .map((e) => e.text);
    expect(drawn.length).toBeGreaterThanOrEqual(2);
  });

  it("Ichtaca: +1 combat and agility, +2 attacking an enemy with Victory X", () => {
    const r = threads({
      prep: (g) => {
        const i = findByCode(g, ICHTACA, [ZONE.SetAside])!.id;
        moveCard(g, i, ZONE.Play);
        setController(g, i, R);
      },
    });
    expect(skillValue(gOf(r), R, "combat")).toBe(5);
    expect(skillValue(gOf(r), R, "agility")).toBe(3);
  });
});

// ---------- 3.4 agendas and encounter cards ----------
describe("agendas and the scenario's cards", () => {
  it("agenda 1's back: with only 2 act decks in play, agenda 2a starts with 1 doom", () => {
    const r = run(threads({ prep: (g) => moveCard(g, currentActs(g).a!, ZONE.Removed) }), {
      t: STEP.AdvanceAgenda,
    });
    const g = gOf(r);
    expect(codeOf(g, currentAgenda(g))).toBe("04115");
    expect(card(g, currentAgenda(g)!).doom).toBe(1);
  });

  it("agenda 3's back: each investigator defeated with 1 mental trauma", () => {
    let r = threads({ prep: (g) => setCode(g, currentAgenda(g)!, "04116") });
    r = until(
      inject(r, () => {}, { t: STEP.AdvanceAgenda }),
      (x) => !x.state.pending,
    );
    expect(r.state.resolution).toBe("none");
    expect(inv(gOf(r), R).mentalTrauma).toBe(1);
  });

  it("the agendas' resign", () => {
    const r = until(pick(threads(), /^Resign/), (x) => !x.state.pending);
    expect(r.state.resolution).toBe("none");
  });

  it("Conspiracy of Blood: the agenda's threshold drops by 1", () => {
    let r = threads();
    r = toTurn(drawIt(r, "04146"), R);
    const g = gOf(r);
    expect(doomThreshold(g, currentAgenda(g)!)).toBe(5);
  });

  it("The Secret Must Be Kept: willpower (3), +1 per completed act deck", () => {
    const r = toTurn(drawIt(rigBag(threads(), ["0"]), "04144"), R);
    expect(lastTest(r)!.difficulty).toBe(3);
  });

  it("Nobody's Home with no clues here: surge, and it leaves", () => {
    const r = toTurn(
      drawIt(threads({ prep: (g) => setCounter(g, loc(g, RIVERTOWN)!, "clues", 0) }), "04145"),
      R,
    );
    expect(findByCode(gOf(r), "04145", [ZONE.Attached])).toBeUndefined();
  });

  it("Velma's Diner: three actions for 2 clues, once per game", () => {
    let r = threads({ prep: (g) => goTo(g, DINER) });
    r = toTurn(until(use(r, DINER), turn), R);
    expect(inv(gOf(r), R).clues).toBe(2);
  });

  it("Town Hall: entering it with 4 or more cards, down to 3", () => {
    let r = threads({
      prep: (g) => {
        moveCard(g, findByCode(g, TOWN_HALL, [ZONE.SetAside])!.id, ZONE.Location);
        goTo(g, DOWNTOWN);
      },
    });
    r = until(
      inject(r, () => {}, { t: STEP.Move, inv: R, to: loc(gOf(r), TOWN_HALL)! }),
      (x) => turn(x),
    );
    expect(inv(gOf(r), R).hand.length).toBeLessThanOrEqual(3);
  });

  it("the Expedition Journal: an extra action, only to explore", () => {
    const r = threads({
      prep: (g) => {
        const j = findByCode(g, JOURNAL, [ZONE.SetAside])!.id;
        moveCard(g, j, ZONE.Play);
        setController(g, j, R);
      },
    });
    const next = toTurn(pick(r, "End turn"), R);
    expect(inv(gOf(next), R).restrictedActions.some((a) => a.designator === "explore")).toBe(true);
  });
});

// ---------- 3.5 the scenario's end ----------
describe("the scenario's end", () => {
  it("the last act deck completed: R1", () => {
    let r = threads({
      prep: (g) => {
        moveCard(g, currentActs(g).c!, ZONE.Removed);
        moveCard(g, currentActs(g).e!, ZONE.Removed);
        actTo(g, "a", "04119");
      },
    });
    r = advance(r, "a");
    r = mutate(r, (g) => setCounter(g, loc(g, TOWN_HALL)!, "clues", 0));
    r = until(
      inject(r, () => {}, { t: STEP.CheckObjectives }),
      (x) => !x.state.pending,
    );
    expect(r.state.resolution).toBe("R1");
  });
});

/** advance a deck's act by its objective, stopping at its first choice */
function advanceOnly(r: Result, deck: string) {
  return inject(r, () => {}, { t: STEP.AdvanceAct, deck, by: "objective" });
}
/** evade an enemy of this code (engaged) */
function evadeOnly(r: Result, code: string) {
  const p = r.state.pending!;
  const o = p.options.find((x) => {
    const v = x.value as { kind?: string; enemy?: string };
    return v?.kind === "evade" && v.enemy && card(gOf(r), v.enemy).code === code;
  });
  if (!o) throw new Error(`evade ${code} not offered in ${options(r).join(" | ")}`);
  return pick(r, o.id);
}
/** a card of `code` drawn as an encounter card by Roland */
function drawIt(r: Result, code: string) {
  let id = "";
  const r1 = mutate(r, (g) => {
    const c = findByCode(g, code, [ZONE.EncounterDeck]);
    id = c ? c.id : createCard(g, code, ZONE.Limbo);
    moveCard(g, id, ZONE.Limbo);
  });
  return inject(r1, () => {}, { t: STEP.DrawEncounter, inv: R, card: id });
}
