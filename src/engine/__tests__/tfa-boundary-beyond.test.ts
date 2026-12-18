/** The Boundary Beyond (campaign-the-forgotten-age, group 4): setup, tokens, the map and its stacking, cards, the end. */
import { beforeAll, describe, expect, it } from "vitest";
import { loadPack } from "../../content";
import type { ChaosToken, Difficulty } from "../../content/schema";
import type { Result } from "../index";
import { db, gOf, mutate, options, pick, putEnemy } from "../kits/testkit";
import { game, inject, lastTest, toTurn, until, use } from "../kits/driver";
import {
  card,
  currentAct,
  currentAgenda,
  exhaust,
  inv,
  pile,
  placeInvestigator,
  reveal,
  setCounter,
  type GameContext,
} from "../context";
import { cardsIn, connections, findByCode, hasFlag, shroud } from "../queries";
import { moveCard } from "../movement";
import { STEP } from "../steps/step";
import { PILE, ZONE } from "../world/constants";
import { countEntry, logEntry } from "../world/flags";
import type { InvId, Step } from "../world/types";

beforeAll(async () => {
  await loadPack("tfa");
});

const R = "01001"; // Roland: willpower 3, intellect 3, combat 4, agility 2
const D = "01002"; // Daisy
const RUINS = "04168"; // circle
const CATHEDRAL = "04169"; // square
const PARK = "04170"; // triangle
const ZOCALO = "04171"; // diamond
const XOCHIMILCO = "04172"; // heart
const COYOACAN = "04173"; // star
const TEMPLO = "04174"; // circle
const CANALS = "04180"; // diamond
const CANALS_B = "04181";
const SACRED = "04184"; // star
const PADMA = "04186";
const HAND = "04188";

interface Opts {
  invs?: InvId[];
  bag?: ChaosToken[];
  difficulty?: Difficulty;
  prep?: (game: GameContext) => void;
  log?: Record<string, unknown>;
}
const tbb = ({ invs = [R], bag = ["0"], difficulty = "standard", prep, log = {} }: Opts = {}) =>
  game({
    scenario: "the-boundary-beyond",
    investigators: invs,
    bag,
    prep,
    extra: { campaignId: "the-forgotten-age", campaignLog: log, difficulty },
  });

const codesIn = (r: Result, zone: (typeof PILE)[keyof typeof PILE]) =>
  pile(gOf(r), zone).map((id) => card(gOf(r), id).code);
const loc = (game: GameContext, code: string) => findByCode(game, code, [ZONE.Location])?.id;
const at = (r: Result, who = R) => card(gOf(r), inv(gOf(r), who).location!).code;
/** only this card in the exploration deck (the rest set aside) */
const deckOf = (game: GameContext, code: string) => {
  for (const id of pile(game, PILE.Exploration).slice()) moveCard(game, id, ZONE.SetAside);
  moveCard(game, findByCode(game, code, [ZONE.SetAside])!.id, ZONE.Exploration);
};
/** Roland's hand: cards from his deck whose costs reach `n` */
const handCosting = (game: GameContext, n: number) => {
  for (const c of inv(game, R).hand.slice()) moveCard(game, c, ZONE.Deck, { inv: R });
  let total = 0;
  for (const c of inv(game, R).deck.slice()) {
    const cost = db.cards[card(game, c).code].cost;
    if (typeof cost !== "number" || cost < 1 || total >= n) continue;
    moveCard(game, c, ZONE.Hand, { inv: R });
    total += cost;
  }
};
/** a Tenochtitlán location put on top of the Present-Day location with its symbol, revealed, with no clues */
const stack = (game: GameContext, code: string, on: string) => {
  const c = findByCode(game, code, [ZONE.Exploration, ZONE.SetAside])!;
  moveCard(game, c.id, ZONE.Location);
  placeAt(game, c.id, loc(game, on)!);
  reveal(game, c.id);
  setCounter(game, c.id, "clues", 0);
  return c.id;
};
const placeAt = (game: GameContext, top: string, under: string) => {
  for (const i of game.s.order)
    if (inv(game, i).location === under) placeInvestigator(game, i, top);
  moveCard(game, under, ZONE.Beneath, { location: top });
};
const testOf = (skill: "willpower" | "agility", difficulty = 0): Step => ({
  t: STEP.Eff,
  effect: { op: "skillTest", skill, difficulty },
  ctx: { you: R, source: null },
});
const run = (r: Result, ...steps: Step[]) =>
  toTurn(
    inject(r, () => {}, ...steps),
    R,
  );
const mods = (r: Result) =>
  (r.state.log.findLast((e) => e.type === "testResult")!.data as { tokenMods: number[] }).tokenMods;
const ended = (r: Result) => until(r, (x) => !x.state.pending);
const setsIn = (r: Result) =>
  new Set(
    [...codesIn(r, PILE.EncounterDeck), ...cardsIn(gOf(r), ZONE.SetAside).map((c) => c.code)].map(
      (c) => db.cards[c].encounterSet,
    ),
  );

// ---------- 4.1 setup ----------
describe("setup", () => {
  it("the six Present-Day locations in play; everyone at the Zócalo, or at Coyoacán by the flow's input", () => {
    let r = tbb({ invs: [R, D] });
    expect(
      cardsIn(gOf(r), ZONE.Location)
        .map((l) => l.code)
        .sort(),
    ).toEqual([RUINS, CATHEDRAL, PARK, ZOCALO, XOCHIMILCO, COYOACAN].sort());
    expect([at(r, R), at(r, D)]).toEqual([ZOCALO, ZOCALO]);
    r = tbb({ log: { tbbStartAtCoyoacan: true } });
    expect(at(r)).toBe(COYOACAN);
  });

  it("the exploration deck: the twelve Tenochtitlán locations and one each of four treacheries", () => {
    const deck = codesIn(tbb(), PILE.Exploration).sort();
    const tenoch = Array.from({ length: 12 }, (_, k) => `04${174 + k}`);
    expect(deck).toEqual([...tenoch, "04189", "04190", "04090", "04091"].sort());
    expect(codesIn(tbb(), PILE.EncounterDeck).some((c) => db.cards[c].type === "location")).toBe(
      false,
    );
  });

  it("Padma Amrita, act 3a and agenda 3a set aside; acts 1–2 and agendas 1–2 the decks", () => {
    const g = gOf(tbb());
    const aside = cardsIn(g, ZONE.SetAside).map((c) => c.code);
    for (const c of [PADMA, "04167", "04164"]) expect(aside, c).toContain(c);
    expect(card(g, currentAct(g)!).code).toBe("04165");
    expect(codesIn(tbb(), PILE.ActDeck)).toEqual(["04166"]);
    expect(card(g, currentAgenda(g)!).code).toBe("04162");
    expect(codesIn(tbb(), PILE.AgendaDeck)).toEqual(["04163"]);
  });

  it("the sets by the chaos bag: 2+ cultist, 2+ tablet, neither, both", () => {
    const sets = (bag: ChaosToken[]) => setsIn(tbb({ bag }));
    let s = sets(["cultist", "cultist", "0"]);
    expect([s.has("pnakotic_brotherhood"), s.has("pentagram")]).toEqual([true, true]);
    expect([s.has("venom"), s.has("guardians_of_time")]).toEqual([false, false]);
    s = sets(["tablet", "tablet", "cultist"]);
    expect([s.has("venom"), s.has("guardians_of_time")]).toEqual([true, true]);
    expect([s.has("pnakotic_brotherhood"), s.has("pentagram")]).toEqual([false, false]);
    s = sets(["cultist", "tablet"]);
    expect([s.has("pnakotic_brotherhood"), s.has("guardians_of_time")]).toEqual([true, true]);
    expect([s.has("venom"), s.has("pentagram")]).toEqual([false, false]);
    s = sets(["cultist", "cultist", "tablet", "tablet"]);
    for (const x of ["pnakotic_brotherhood", "pentagram", "venom", "guardians_of_time"])
      expect(s.has(x), x).toBe(true);
  });
});

// ---------- 4.3 the map ----------
describe("the map", () => {
  it("the Present-Day ring with its spine, every link both ways (the scans' symbols)", () => {
    const g = gOf(tbb());
    const links = (c: string) =>
      connections(g, loc(g, c)!)
        .map((x) => card(g, x).code)
        .sort();
    expect(links(RUINS)).toEqual([ZOCALO, COYOACAN].sort());
    expect(links(CATHEDRAL)).toEqual([ZOCALO]);
    expect(links(PARK)).toEqual([COYOACAN]);
    expect(links(ZOCALO)).toEqual([RUINS, CATHEDRAL, XOCHIMILCO, COYOACAN].sort());
    expect(links(XOCHIMILCO)).toEqual([ZOCALO, COYOACAN].sort());
    expect(links(COYOACAN)).toEqual([RUINS, PARK, ZOCALO, XOCHIMILCO].sort());
  });

  it("exploring stacks the location with your symbol on yours: tokens and investigators stay; leaving play restores it", () => {
    let r = tbb({
      prep: (game) => {
        deckOf(game, CANALS);
        setCounter(game, loc(game, ZOCALO)!, "doom", 1);
      },
    });
    const cell = gOf(r).s.world.tables.cell[loc(gOf(r), ZOCALO)!];
    r = mutate(r, (game) => handCosting(game, 5));
    r = use(r, ZOCALO);
    // the cards to discard, one at a time, until their costs reach 5
    for (let k = 0; k < 8 && r.state.pending?.kind === "target"; k++) r = pick(r, options(r)[0]);
    r = toTurn(r, R);
    const g = gOf(r);
    const canals = loc(g, CANALS)!;
    expect(canals).toBeDefined();
    expect(loc(g, ZOCALO)).toBeUndefined();
    expect(at(r)).toBe(CANALS);
    expect(card(g, canals).doom).toBe(1);
    expect(g.s.world.tables.cell[canals]).toEqual(cell);
    // the act advanced: the first Tenochtitlán location entered play by exploring
    expect(card(g, currentAct(g)!).code).toBe("04166");
    // Canals connect by their own symbols: heart and square
    expect(
      connections(g, canals)
        .map((x) => card(g, x).code)
        .sort(),
    ).toEqual([CATHEDRAL, XOCHIMILCO].sort());
    // leaving play: the Zócalo takes its place again, with everyone and everything there
    r = mutate(r, (game) => moveCard(game, canals, ZONE.Victory));
    const z = loc(gOf(r), ZOCALO)!;
    expect(at(r)).toBe(ZOCALO);
    expect(card(gOf(r), z).doom).toBe(1);
    expect(gOf(r).s.world.tables.cell[z]).toEqual(cell);
  });
});

// ---------- 4.2 tokens ----------
describe("chaos tokens", () => {
  const reveal1 = (token: ChaosToken, difficulty: Difficulty, prep?: (game: GameContext) => void) =>
    run(tbb({ bag: [token, "0"], difficulty, prep }), testOf("willpower"));
  const ancient = (game: GameContext) => stack(game, CANALS, ZOCALO);

  for (const d of ["easy", "standard"] as const)
    describe(d, () => {
      it("skull: -1, -3 at an Ancient location", () => {
        expect(mods(reveal1("skull", d))).toEqual([-1]);
        expect(mods(reveal1("skull", d, ancient))).toEqual([-3]);
      });
      it("cultist: another token; a failure places 1 doom on a Cultist", () => {
        let r = run(
          tbb({
            bag: ["cultist", "-8"],
            difficulty: d,
            prep: (g) => void putEnemy(g, HAND, loc(g, ZOCALO)!),
          }),
          testOf("willpower", 1),
        );
        expect(lastTest(r)!.tokens).toHaveLength(2);
        r = until(r, (x) => x.state.pending?.kind === "turn");
        expect(findByCode(gOf(r), HAND, [ZONE.Enemy])!.doom).toBe(1);
      });
      it("tablet: another token; a failure and a Serpent here: it attacks you", () => {
        const r = run(
          tbb({
            bag: ["tablet", "-8"],
            difficulty: d,
            prep: (g) => void putEnemy(g, "04187", loc(g, ZOCALO)!),
          }),
          testOf("willpower", 1),
        );
        expect(lastTest(r)!.tokens).toHaveLength(2);
        expect(inv(gOf(r), R).damage + inv(gOf(r), R).horror).toBeGreaterThan(0);
      });
      it("elder thing: -4; a failure places 1 clue on the nearest Ancient location", () => {
        expect(mods(reveal1("elderThing", d))).toEqual([-4]);
        const r = run(
          tbb({ bag: ["elderThing"], difficulty: d, prep: (g) => void stack(g, SACRED, COYOACAN) }),
          testOf("willpower", 1),
        );
        expect(card(gOf(r), loc(gOf(r), SACRED)!).clues).toBe(1);
      });
    });

  for (const d of ["hard", "expert"] as const)
    describe(d, () => {
      it("skull: -2, -4 at an Ancient location", () => {
        expect(mods(reveal1("skull", d))).toEqual([-2]);
        expect(mods(reveal1("skull", d, ancient))).toEqual([-4]);
      });
      it("elder thing: -4 and 1 clue on the nearest Ancient location even on a success", () => {
        const r = run(
          tbb({ bag: ["elderThing"], difficulty: d, prep: (g) => void stack(g, SACRED, COYOACAN) }),
          testOf("willpower", -10),
        );
        expect(lastTest(r)!.success).toBe(true);
        expect(card(gOf(r), loc(gOf(r), SACRED)!).clues).toBe(1);
      });
      it("cultist: a failure places 1 doom on each Cultist", () => {
        const r = run(
          tbb({
            bag: ["cultist", "-8"],
            difficulty: d,
            prep: (g) => {
              putEnemy(g, HAND, loc(g, ZOCALO)!);
              putEnemy(g, HAND, loc(g, COYOACAN)!);
            },
          }),
          testOf("willpower", 1),
        );
        expect(cardsIn(gOf(r), ZONE.Enemy).map((e) => e.doom)).toEqual([1, 1]);
      });
    });

  it("the reference card's lines are all real (tokensReal)", async () => {
    const { tokensReal } = await import("../../content/implemented");
    expect(tokensReal(db, "the-boundary-beyond")).toBe(true);
  });
});

// ---------- 4.4 cards ----------
describe("cards", () => {
  it("Hand of the Brotherhood, ready, blocks the abilities of its location and the connecting ones", () => {
    let r = tbb({
      prep: (g) => {
        putEnemy(g, HAND, loc(g, COYOACAN)!);
        handCosting(g, 5);
      },
    });
    expect(options(r).some((o) => /Zócalo: discard/.test(o))).toBe(false);
    r = mutate(r, (g) => exhaust(g, findByCode(g, HAND, [ZONE.Enemy])!.id));
    r = mutate(r, (g) => handCosting(g, 5));
    expect(options(r).some((o) => /Zócalo: discard/.test(o))).toBe(true);
  });

  it("Hand of the Brotherhood takes 1 doom when the last clue of an Ancient location is discovered", () => {
    let r = tbb({
      prep: (g) => {
        const c = stack(g, CANALS, ZOCALO);
        setCounter(g, c, "clues", 1);
        putEnemy(g, HAND, loc(g, COYOACAN)!);
      },
    });
    r = toTurn(
      inject(r, () => {}, {
        t: STEP.DiscoverClues,
        inv: R,
        location: loc(gOf(r), CANALS)!,
        n: 1,
      } as Step),
      R,
    );
    expect(findByCode(gOf(r), HAND, [ZONE.Enemy])!.doom).toBe(1);
  });

  it("Padma Amrita, ready: no clue can be discovered from an Ancient location", () => {
    const r = tbb({
      prep: (g) => {
        stack(g, CANALS, ZOCALO);
        putEnemy(g, PADMA, loc(g, COYOACAN)!);
      },
    });
    expect(hasFlag(gOf(r), loc(gOf(r), CANALS)!, "cannotDiscoverClues")).toBe(true);
  });

  it("Canals of Tenochtitlán (04181): 4 resources when it enters play, +1 shroud each", () => {
    let r = tbb({ prep: (g) => deckOf(g, CANALS_B) });
    r = toTurn(
      inject(r, () => {}, {
        t: STEP.Explore,
        inv: R,
        match: { stack: true },
        drawn: [],
      } as Step),
      R,
    );
    const c = loc(gOf(r), CANALS_B)!;
    expect(card(gOf(r), c).resources).toBe(4);
    expect(shroud(gOf(r), c)).toBe(2 + 4);
  });

  it("Past and Present: six Tenochtitlán locations with no clues advance it; act 3a and agenda 3a, Padma in Templo Mayor", () => {
    let r = tbb({
      prep: (g) => {
        const code = (k: number) => `04${174 + k}`;
        moveCard(g, currentAct(g)!, ZONE.Removed);
        moveCard(g, pile(g, PILE.ActDeck)[0], ZONE.Act);
        [RUINS, CATHEDRAL, PARK, ZOCALO, XOCHIMILCO, COYOACAN].forEach((on, k) =>
          stack(g, code([0, 2, 4, 6, 8, 10][k]), on),
        );
      },
    });
    r = toTurn(
      inject(r, () => {}, { t: STEP.CheckObjectives } as Step),
      R,
    );
    const g = gOf(r);
    expect(card(g, currentAct(g)!).code).toBe("04167");
    expect(card(g, currentAgenda(g)!).code).toBe("04164");
    expect(cardsIn(g, ZONE.Victory).length).toBe(6);
    const padma = findByCode(g, PADMA, [ZONE.Enemy])!;
    expect(card(g, padma.location!).code).toMatch(/^0417[45]$/);
  });
});

// ---------- 4.5 the end ----------
describe("the scenario's end", () => {
  it("R1 by act 3's back; the paths known and Ichtaca's confidence; the Harbinger's damage as a change", () => {
    let r = tbb({
      log: { harbingerAlive: true, harbinger_damage: 2 },
      prep: (g) => {
        for (const [code, on] of [
          [CANALS, ZOCALO],
          [TEMPLO, RUINS],
          [SACRED, COYOACAN],
        ])
          moveCard(g, stack(g, code, on), ZONE.Victory);
      },
    });
    r = ended(
      inject(r, () => {}, {
        t: STEP.Effects,
        effects: [
          { op: "script", fn: "gatewayHome" },
          { op: "resolution", id: "R1" },
        ],
        ctx: { you: R, source: null },
      } as Step),
    );
    expect(r.state.resolution).toBe("R1");
    expect(countEntry.get(gOf(r), ["campaign_notes", "pathsKnown"])).toBe(3);
    expect(logEntry.get(gOf(r), ["campaign_notes", "ichtacaHasConfidence"])).toBe(true);
    expect(countEntry.get(gOf(r), ["tfa", "harbinger_damage"])).toBeUndefined();
  });

  it("the Harbinger's Pursuit spawns it with its recorded damage; its damage at the end is written as the change", () => {
    let r = tbb({ log: { harbingerAlive: true, harbinger_damage: 2 } });
    r = inject(r, () => {}, {
      t: STEP.Effects,
      effects: [{ op: "script", fn: "harbingersPursuit" }],
      ctx: { you: R, source: null },
    } as Step);
    r = toTurn(r, R);
    const h = findByCode(gOf(r), "04062", [ZONE.Enemy])!;
    expect(h.damage).toBe(2);
    r = mutate(r, (g) => setCounter(g, h.id, "damage", 5));
    r = ended(
      inject(r, () => {}, {
        t: STEP.Effects,
        effects: [{ op: "resolution", id: "none" }],
        ctx: { you: R, source: null },
      } as Step),
    );
    expect(countEntry.get(gOf(r), ["tfa", "harbinger_damage"])).toBe(3);
  });
});
