/** The City of Archives (campaign-the-forgotten-age, group 7): setup, tokens, connections, cards, the end. */
import { beforeAll, describe, expect, it } from "vitest";
import { loadPack } from "../../content";
import type { ChaosToken, Difficulty } from "../../content/schema";
import type { Result } from "../index";
import { db, gOf, mutate, options, pick, putEnemy } from "../kits/testkit";
import { game, hand, inject, lastTest, move, offered, toTurn, until, use } from "../kits/driver";
import {
  card,
  currentAct,
  currentAgenda,
  inv,
  placeInvestigator,
  reveal,
  setController,
  setCounter,
  type GameContext,
} from "../context";
import { moveCard } from "../movement";
import {
  baseSkill,
  cardsIn,
  connections,
  findByCode,
  gainsKeyword,
  hasFlag,
  isAloof,
  maxHealth,
  maxSanity,
} from "../queries";
import { handLimit } from "../rules/investigators";
import { STEP } from "../steps/step";
import { ZONE } from "../world/constants";
import { countEntry, insane, logEntry, rememberedFact } from "../world/flags";
import type { InvId, Step, SupplyTable } from "../world/types";

beforeAll(async () => {
  await loadPack("tfa");
});

const R = "01001"; // Roland: his .38 Special (01006) is a unique Item
const D = "01002";
const BODY = "04244";
const ARRIVAL = "04245";
const RESTRAINING = "04246";
const ICHOR = "04247";
const NORTH = "04248";
const EAST = "04249";
const WEST = "04250";
const LIBRARY = "04251";
const ORRERY = "04252";
const LAB = "04253";
const DECONSTRUCTION = "04254";
const TOWERS = "04255";
const CUSTODIAN = "04256";
const OBSERVER = "01177";

interface Opts {
  invs?: InvId[];
  bag?: ChaosToken[];
  difficulty?: Difficulty;
  prep?: (game: GameContext) => void;
  log?: Record<string, unknown>;
  supplies?: SupplyTable;
}
const city = ({
  invs = [R],
  bag = ["0"],
  difficulty = "standard",
  prep,
  log = {},
  supplies,
}: Opts = {}) =>
  game({
    scenario: "the-city-of-archives",
    investigators: invs,
    bag,
    prep,
    extra: {
      campaignId: "the-forgotten-age",
      campaignLog: log,
      difficulty,
      ...(supplies ? { supplies } : {}),
    },
  });

const loc = (game: GameContext, code: string) => findByCode(game, code, [ZONE.Location])?.id;
const at = (r: Result, who = R) => card(gOf(r), inv(gOf(r), who).location!).code;
const testOf = (skill: "willpower" | "agility" | "intellect", difficulty = 0): Step => ({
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
/** `n` cards in an investigator's hand, whatever was there */
const handOf = (game: GameContext, n: number, who = R) => {
  for (const id of [...inv(game, who).hand]) moveCard(game, id, ZONE.Discard, { inv: who });
  for (let k = 0; k < n; k++) hand(game, who, "01088"); // Emergency Cache
};
/** a set-aside location into play, revealed, with `clues` */
const place = (game: GameContext, code: string, clues = 0) => {
  const c = findByCode(game, code, [ZONE.SetAside, ZONE.Location])!;
  if (c.zone !== ZONE.Location) moveCard(game, c.id, ZONE.Location);
  reveal(game, c.id);
  setCounter(game, c.id, "clues", clues);
  return c.id;
};
const goTo = (game: GameContext, code: string, clues = 0, who = R) =>
  placeInvestigator(game, who, place(game, code, clues));
const remembered = (r: Result, key: string) => !!rememberedFact.get(gOf(r), key);

// ---------- 7.2 setup ----------
describe("setup", () => {
  it("cooperated: the Arrival Chamber, a Yithian Observer there (aloof), 1 clue each", () => {
    const r = city({ invs: [R, D], log: { cooperatedWithYithians: true } });
    const g = gOf(r);
    expect([at(r, R), at(r, D)]).toEqual([ARRIVAL, ARRIVAL]);
    const observer = findByCode(g, OBSERVER, [ZONE.Enemy])!;
    expect(card(g, observer.location!).code).toBe(ARRIVAL);
    expect(observer.engagedWith).toBeNull();
    expect(isAloof(g, observer.id)).toBe(true);
    expect([inv(g, R).clues, inv(g, D).clues]).toEqual([1, 1]);
  });

  it("resisted: the Restraining Chamber, the Observer in the victory display, no clues", () => {
    const r = city({ log: { resistedCaptivity: true } });
    const g = gOf(r);
    expect(at(r)).toBe(RESTRAINING);
    expect(findByCode(g, OBSERVER, [ZONE.Victory])).toBeTruthy();
    expect(inv(g, R).clues).toBe(0);
  });

  it("the three Interview Rooms and the three Halls in play; the other five and The Custodian set aside", () => {
    const g = gOf(city());
    expect(
      cardsIn(g, ZONE.Location)
        .map((l) => l.code)
        .sort(),
    ).toEqual([ARRIVAL, RESTRAINING, ICHOR, NORTH, EAST, WEST]);
    const aside = cardsIn(g, ZONE.SetAside).map((c) => c.code);
    for (const c of [LIBRARY, ORRERY, LAB, DECONSTRUCTION, TOWERS, CUSTODIAN])
      expect(aside, c).toContain(c);
  });

  it("the Body of a Yithian and Out of Body Experience are no encounter cards", () => {
    const g = gOf(city());
    const codes = cardsIn(g, ZONE.EncounterDeck).map((c) => c.code);
    expect(codes).not.toContain(BODY);
    expect(codes).not.toContain("04264");
  });

  it("each investigator is a Body of a Yithian: 2 in each skill, 7 health and sanity, the name kept", () => {
    const g = gOf(city());
    expect(card(g, inv(g, R).cardId).code).toBe(BODY);
    expect(inv(g, R).name).toBe("Roland Banks");
    for (const s of ["willpower", "intellect", "combat", "agility"] as const)
      expect(baseSkill(g, R, s), s).toBe(2);
    expect([maxHealth(g, R), maxSanity(g, R)]).toEqual([7, 7]);
  });

  it("unique Item assets are set aside, out of play", () => {
    const g = gOf(city());
    const special = findByCode(g, "01006", [ZONE.SetAside, ZONE.Deck, ZONE.Hand])!;
    expect(special.zone).toBe(ZONE.SetAside);
  });
});

// ---------- 7.4 connections ----------
describe("connections (the printed symbols)", () => {
  const linked = (game: GameContext, a: string, b: string) =>
    connections(game, loc(game, a)!).includes(loc(game, b)!) &&
    connections(game, loc(game, b)!).includes(loc(game, a)!);

  it("the Eastern Corridors are the centre: each Interview Room and both other Halls; those two Halls to each other", () => {
    const g = gOf(city());
    for (const room of [ARRIVAL, RESTRAINING, ICHOR])
      expect(linked(g, EAST, room), room).toBe(true);
    expect(linked(g, EAST, NORTH)).toBe(true);
    expect(linked(g, EAST, WEST)).toBe(true);
    expect(linked(g, NORTH, WEST)).toBe(true);
    expect(linked(g, ARRIVAL, RESTRAINING)).toBe(false);
    expect(linked(g, ARRIVAL, NORTH)).toBe(false);
  });

  it("the five later locations hang off the Halls and the Laboratory", () => {
    const g = gOf(
      city({
        prep: (x) => {
          for (const c of [LIBRARY, ORRERY, LAB, DECONSTRUCTION, TOWERS]) place(x, c);
        },
      }),
    );
    expect(linked(g, WEST, LIBRARY)).toBe(true);
    expect(linked(g, WEST, TOWERS)).toBe(true);
    expect(linked(g, NORTH, LAB)).toBe(true);
    expect(linked(g, LAB, ORRERY)).toBe(true);
    expect(linked(g, LAB, DECONSTRUCTION)).toBe(true);
    expect(linked(g, LIBRARY, TOWERS)).toBe(false);
  });
});

// ---------- 7.3 tokens ----------
describe("chaos tokens", () => {
  const withHand =
    (n: number, clues = 0) =>
    (game: GameContext) => {
      handOf(game, n);
      setCounter(game, R, "clues", clues);
    };

  for (const d of ["easy", "standard"] as const)
    describe(d, () => {
      it("skull: -1, -3 with 5 or more cards in hand", () => {
        const few = run(
          city({ bag: ["skull"], difficulty: d, prep: withHand(4) }),
          testOf("willpower"),
        );
        expect(mods(few)).toEqual([-1]);
        const many = run(
          city({ bag: ["skull"], difficulty: d, prep: withHand(5) }),
          testOf("willpower"),
        );
        expect(mods(many)).toEqual([-3]);
      });
      for (const token of ["cultist", "elderThing"] as const)
        it(`${token}: -2; a failure places 1 of your clues on your location`, () => {
          const failed = run(
            city({ bag: [token], difficulty: d, prep: withHand(0, 2) }),
            testOf("willpower", 9),
          );
          expect(mods(failed)).toEqual([-2]);
          expect(inv(gOf(failed), R).clues).toBe(1);
          expect(card(gOf(failed), inv(gOf(failed), R).location!).clues).toBe(1);
          const passed = run(
            city({ bag: [token], difficulty: d, prep: withHand(0, 2) }),
            testOf("willpower", 0),
          );
          expect(inv(gOf(passed), R).clues).toBe(2);
        });
      it("tablet: -3; a failure discards 1 random card from your hand", () => {
        const r = run(
          city({ bag: ["tablet"], difficulty: d, prep: withHand(3) }),
          testOf("willpower", 9),
        );
        expect(mods(r)).toEqual([-3]);
        expect(inv(gOf(r), R).hand).toHaveLength(2);
      });
    });

  for (const d of ["hard", "expert"] as const)
    describe(d, () => {
      it("skull: -2; an automatic failure with 5 or more cards in hand", () => {
        const few = run(
          city({ bag: ["skull"], difficulty: d, prep: withHand(4) }),
          testOf("willpower"),
        );
        expect(mods(few)).toEqual([-2]);
        const many = run(
          city({ bag: ["skull"], difficulty: d, prep: withHand(5) }),
          testOf("willpower", -10),
        );
        expect(lastTest(many)!.success).toBe(false);
      });
      for (const token of ["cultist", "elderThing"] as const)
        it(`${token}: -2; 1 of your clues to your location whatever the result`, () => {
          const r = run(
            city({ bag: [token], difficulty: d, prep: withHand(0, 2) }),
            testOf("willpower", -10),
          );
          expect(mods(r)).toEqual([-2]);
          expect(lastTest(r)!.success).toBe(true);
          expect(inv(gOf(r), R).clues).toBe(1);
        });
      it("tablet: -3; 1 random card discarded for each point failed by", () => {
        // Body of a Yithian: willpower 2, the tablet -3 (a total of 0), against 2: failed by 2
        const r = run(
          city({ bag: ["tablet"], difficulty: d, prep: withHand(5) }),
          testOf("willpower", 2),
        );
        expect(mods(r)).toEqual([-3]);
        expect(inv(gOf(r), R).hand).toHaveLength(3);
      });
    });

  it("the card's table is real for both sides (tokensReal)", async () => {
    const { tokensReal } = await import("../../content/implemented");
    expect(tokensReal(db, "the-city-of-archives")).toBe(true);
  });
});

// ---------- 7.5 locations ----------
const turn = (r: Result) => toTurn(r, R);
/** the game with the investigator at a location, the bag rigged */
const there = (
  code: string,
  o: Opts & { clues?: number; more?: (game: GameContext) => void } = {},
) =>
  city({
    ...o,
    prep: (g) => {
      goTo(g, code, o.clues ?? 0);
      o.more?.(g);
    },
  });

describe("locations", () => {
  it("Arrival Chamber: a card at the start of your turn with a Yithian enemy there", () => {
    // cooperated: the Yithian Observer is in the Arrival Chamber
    const r = city({ invs: [R, D], log: { cooperatedWithYithians: true } });
    const before = inv(gOf(r), D).hand.length;
    const asked = until(pick(r, /end turn/i), offered(/Interview Room/));
    expect(asked.state.pending?.inv).toBe(D);
    expect(inv(gOf(pick(asked, /Interview Room/)), D).hand.length).toBe(before + 1);
  });

  it("Arrival Chamber: no card without a Yithian enemy there", () => {
    const r = city({
      invs: [R, D],
      log: { resistedCaptivity: true },
      prep: (g) => goTo(g, ARRIVAL, 0, D),
    });
    const next = until(
      pick(r, /end turn/i),
      (x) => x.state.pending?.kind === "turn" && x.state.pending.inv === D,
    );
    expect(options(next).join("|")).not.toMatch(/Interview Room: draw/);
  });

  it("Restraining Chamber: a parley, intellect or combat (4): 2 horror on a failure, remembered on a success", () => {
    const failed = turn(pick(use(there(RESTRAINING, { bag: ["0"] }), RESTRAINING), /combat/i));
    expect(lastTest(failed)!.difficulty).toBe(4);
    expect(remembered(failed, "interviewedASubject")).toBe(false);
    expect(inv(gOf(failed), R).horror).toBe(2);
    const ok = turn(
      pick(
        use(
          there(RESTRAINING, { bag: ["+1", "+1"], more: (g) => (g.s.chaosBag = ["elderSign"]) }),
          RESTRAINING,
        ),
        /intellect/i,
      ),
    );
    expect(lastTest(ok)!.success).toBe(true);
    expect(remembered(ok, "interviewedASubject")).toBe(true);
  });

  it("Ichor-Filled Chamber: entering it, willpower (3), 1 horror per point failed by", () => {
    const r = there(EAST, { bag: ["0"], more: (g) => reveal(g, loc(g, ICHOR)!) });
    const moved = turn(move(r, ICHOR));
    expect(lastTest(moved)!.difficulty).toBe(3);
    expect(inv(gOf(moved), R).horror).toBe(1);
  });

  it("Halls of Pnakotus: a card discarded, a move to another copy, once per turn", () => {
    const r = there(NORTH, {
      more: (g) => (reveal(g, loc(g, WEST)!), reveal(g, loc(g, EAST)!), handOf(g, 3)),
    });
    const asked = until(use(r, NORTH), offered("Halls of Pnakotus"));
    const moved = turn(pick(asked, "Halls of Pnakotus"));
    expect([EAST, WEST]).toContain(at(moved));
    expect(inv(gOf(moved), R).hand).toHaveLength(2);
    expect(inv(gOf(moved), R).actionsLeft).toBe(3);
  });

  it("Great Library: 1 clue per investigator and intellect (3) to find the process; refilled to 4 clues at the end of the round", () => {
    const r = there(LIBRARY, { clues: 1, bag: ["+1"], more: (g) => setCounter(g, R, "clues", 1) });
    const done = turn(use(r, LIBRARY));
    expect(inv(gOf(done), R).clues).toBe(0);
    expect(remembered(done, "foundTheProcess")).toBe(true);
    const next = until(pick(done, /end turn/i), (x) => x.state.round > done.state.round);
    expect(card(gOf(next), loc(gOf(next), LIBRARY)!).clues).toBe(4);
  });

  it("Yithian Orrery: two actions with no clues on it to realize what year it is; +2 maximum hand size there", () => {
    const withClues = there(ORRERY, { clues: 1 });
    expect(options(withClues).join("|")).not.toMatch(/Yithian Orrery: realize/);
    const r = there(ORRERY);
    expect(handLimit(gOf(r), R)).toBe(10);
    const done = turn(use(r, ORRERY));
    expect(remembered(done, "realizedWhatYearItIs")).toBe(true);
    expect(inv(gOf(done), R).actionsLeft).toBe(1);
  });

  it("Laboratory of the Great Race: agility (3) with no clues on it; a failure places a clue there", () => {
    const failed = turn(use(there(LAB, { bag: ["0"] }), LAB));
    expect(remembered(failed, "activatedTheDevice")).toBe(false);
    expect(card(gOf(failed), loc(gOf(failed), LAB)!).clues).toBe(1);
    expect(options(failed).join("|")).not.toMatch(/Laboratory of the Great Race: test/);
    const ok = turn(use(there(LAB, { bag: ["+1"] }), LAB));
    expect(remembered(ok, "activatedTheDevice")).toBe(true);
  });

  it("Deconstruction Room: combat (4), +1 for each clue on it", () => {
    const r = turn(use(there(DECONSTRUCTION, { clues: 2, bag: ["0"] }), DECONSTRUCTION));
    expect(lastTest(r)!.difficulty).toBe(6);
    expect(remembered(r, "dissectedAnOrgan")).toBe(false);
    const ok = turn(
      use(
        there(DECONSTRUCTION, { bag: ["+1"], more: (g) => (g.s.chaosBag = ["elderSign"]) }),
        DECONSTRUCTION,
      ),
    );
    expect(lastTest(ok)!.difficulty).toBe(4);
    expect(remembered(ok, "dissectedAnOrgan")).toBe(true);
  });

  it("Towers of Pnakotus: cards discarded, the discard pile shuffled into the deck, 1 more card drawn; once per turn", () => {
    const r = there(TOWERS, { more: (g) => handOf(g, 3) });
    let x = use(r, TOWERS);
    x = pick(x, "Emergency Cache");
    x = pick(x, "Emergency Cache");
    const done = turn(pick(x, /Done/));
    const me = inv(gOf(done), R);
    expect(me.discard).toHaveLength(0);
    expect(me.hand).toHaveLength(1 + 3);
    expect(options(done).join("|")).not.toMatch(/Towers of Pnakotus: discard/);
  });
});

// ---------- 7.5 The Custodian, enemies, treacheries, the Body ----------
const custodianAt = (game: GameContext, code: string) => {
  const c = findByCode(game, CUSTODIAN, [ZONE.SetAside])!;
  moveCard(game, c.id, ZONE.Play, { location: loc(game, code)! });
  return c.id;
};
const revelation = (code: string, o: Opts & { more?: (game: GameContext) => void } = {}) => {
  let id = "";
  const r = city({
    ...o,
    prep: (g) => {
      o.more?.(g);
      const c = findByCode(g, code, [ZONE.EncounterDeck, ZONE.SetAside, ZONE.Removed])!;
      id = c.id;
    },
  });
  return inject(r, () => {}, { t: STEP.Revelation, inv: R, card: id });
};

describe("The Custodian", () => {
  it("a parley (intellect 3) places 1 of your clues on it; with 1 per investigator you take control: a task", () => {
    const r = there(NORTH, {
      bag: ["+1"],
      more: (g) => {
        custodianAt(g, NORTH);
        setCounter(g, R, "clues", 2);
      },
    });
    const done = turn(use(r, CUSTODIAN, 1));
    const c = findByCode(gOf(done), CUSTODIAN, [ZONE.Play])!;
    expect(c.controller).toBe(R);
    expect(inv(gOf(done), R).clues).toBe(1);
  });

  it("two investigators: the first clue does not hand it over", () => {
    const r = there(NORTH, {
      invs: [R, D],
      bag: ["+1"],
      more: (g) => {
        custodianAt(g, NORTH);
        setCounter(g, R, "clues", 2);
      },
    });
    const done = turn(use(r, CUSTODIAN, 1));
    const c = findByCode(gOf(done), CUSTODIAN, [ZONE.Play])!;
    expect(c.controller).toBeNull();
    expect(c.clues).toBe(1);
  });

  it("controlled: when the investigation phase begins, each investigator at its location may draw 1 card", () => {
    const r = there(NORTH, {
      more: (g) => {
        const id = custodianAt(g, NORTH);
        setController(g, id, R);
      },
    });
    const asked = until(pick(r, /end turn/i), offered(/The Custodian/));
    const before = inv(gOf(asked), R).hand.length;
    expect(inv(gOf(pick(asked, /The Custodian/)), R).hand.length).toBe(before + 1);
  });
});

describe("the enemies", () => {
  it("Keeper of the Great Library: aloof until the process is found, then a hunter", () => {
    let id = "";
    const r = there(NORTH, { more: (g) => (id = putEnemy(g, "04257", loc(g, NORTH)!)) });
    expect(isAloof(gOf(r), id)).toBe(true);
    const found = mutate(r, (g) => rememberedFact.set(g, "foundTheProcess", true));
    expect(isAloof(gOf(found), id)).toBe(false);
    expect(gainsKeyword(gOf(found), id, "hunter")).toBe(true);
  });

  it("Scientist of Yith: the same once the device is activated", () => {
    let id = "";
    const r = there(NORTH, { more: (g) => (id = putEnemy(g, "04258", loc(g, NORTH)!)) });
    expect(isAloof(gOf(r), id)).toBe(true);
    const found = mutate(r, (g) => rememberedFact.set(g, "activatedTheDevice", true));
    expect(isAloof(gOf(found), id)).toBe(false);
    expect(gainsKeyword(gOf(found), id, "hunter")).toBe(true);
  });

  it("Scholar from Yith: its attack discards 2 random cards from your hand", () => {
    let id = "";
    const r = there(NORTH, {
      more: (g) => {
        id = putEnemy(g, "04259", loc(g, NORTH)!, R);
        handOf(g, 4);
      },
    });
    const hit = turn(
      inject(r, () => {}, { t: STEP.EnemyAttack, enemy: id, inv: R, aoo: false, key: "t" }),
    );
    expect(inv(gOf(hit), R).hand).toHaveLength(2);
    expect(inv(gOf(hit), R).horror).toBe(1);
  });

  it("Scholar from Yith: a parley (intellect 3) draws 1 card and evades it; a failure is an attack", () => {
    let id = "";
    const setup = (bag: ChaosToken[]) =>
      there(NORTH, {
        bag,
        more: (g) => {
          id = putEnemy(g, "04259", loc(g, NORTH)!, R);
          handOf(g, 0);
        },
      });
    const ok = turn(use(setup(["+1"]), "04259", 1));
    expect(inv(gOf(ok), R).hand).toHaveLength(1);
    expect(card(gOf(ok), id).engagedWith).toBeNull();
    expect(card(gOf(ok), id).exhausted).toBe(true);
    const failed = turn(use(setup(["-1"]), "04259", 1));
    expect(inv(gOf(failed), R).horror).toBe(1);
  });

  it("the Yithian Observer: aloof under act 1, a hunter under act 3", () => {
    const r = city({ log: { cooperatedWithYithians: true } });
    const g = gOf(r);
    const observer = findByCode(g, OBSERVER, [ZONE.Enemy])!.id;
    expect(isAloof(g, observer)).toBe(true);
    expect(gainsKeyword(g, observer, "hunter")).toBe(false);
    const act3 = mutate(r, (x) => {
      moveCard(x, currentAct(x)!, ZONE.Removed);
      const next = cardsIn(x, ZONE.ActDeck).find((c) => c.code === "04243")!;
      moveCard(x, next.id, ZONE.Act);
    });
    expect(isAloof(gOf(act3), observer)).toBe(false);
    expect(gainsKeyword(gOf(act3), observer, "hunter")).toBe(true);
  });
});

describe("the treacheries", () => {
  it("Yithian Presence: with a Yithian enemy at your location, no investigating and no [action] on encounter cards", () => {
    const r = turn(revelation("04260", { more: (g) => (goTo(g, RESTRAINING, 1), handOf(g, 3)) }));
    expect(cardsIn(gOf(r), ZONE.Threat).map((c) => c.code)).toContain("04260");
    expect(options(r).join("|")).toMatch(/Investigate/);
    expect(options(r).join("|")).toMatch(/Yithian Presence: discard 2/);
    const watched = mutate(r, (g) => void putEnemy(g, "04259", loc(g, RESTRAINING)!));
    expect(hasFlag(gOf(watched), R, "cannotInvestigate")).toBe(true);
    const offeredNow = options(watched).join("|");
    expect(offeredNow).not.toMatch(/Investigate/);
    expect(offeredNow).not.toMatch(/Yithian Presence: discard 2/);
    expect(offeredNow).not.toMatch(/Interview Room: test/);
  });

  it("Yithian Presence: 2 cards from your hand discard it", () => {
    const r = turn(
      revelation("04260", { log: { resistedCaptivity: true }, more: (g) => handOf(g, 3) }),
    );
    const done = turn(until(use(r, "04260", 1), (x) => x.state.pending?.kind === "turn"));
    expect(cardsIn(gOf(done), ZONE.Threat).map((c) => c.code)).not.toContain("04260");
    expect(inv(gOf(done), R).hand).toHaveLength(1);
  });

  it("Cruel Interrogations: no draw actions; 1 horror and surge once a subject was interviewed; willpower (2) discards it", () => {
    const r = turn(revelation("04261", { bag: ["+1"] }));
    expect(hasFlag(gOf(r), R, "cannotDrawAction")).toBe(true);
    expect(options(r).join("|")).not.toMatch(/^Draw/m);
    expect(inv(gOf(r), R).horror).toBe(0);
    const gone = turn(use(r, "04261", 2));
    expect(cardsIn(gOf(gone), ZONE.Threat).map((c) => c.code)).not.toContain("04261");
    const cruel = turn(
      revelation("04261", { more: (g) => rememberedFact.set(g, "interviewedASubject", true) }),
    );
    // the surge draws another card, which may hurt too
    expect(inv(gOf(cruel), R).horror).toBeGreaterThanOrEqual(1);
    // surge: one more encounter card left the deck than without it
    const plain = turn(revelation("04261"));
    expect(cardsIn(gOf(cruel), ZONE.EncounterDeck).length).toBe(
      cardsIn(gOf(plain), ZONE.EncounterDeck).length - 1,
    );
  });

  it("Lost Humanity: willpower (5), the top card of your deck out of the game per point failed by", () => {
    const before = inv(gOf(city()), R).deck.length;
    const r = turn(revelation("04262", { bag: ["0"] }));
    // willpower 2 against 5: failed by 3
    expect(inv(gOf(r), R).deck.length).toBe(before - 3);
    expect(inv(gOf(r), R).status).toBe("playing");
  });

  it("Lost Humanity: fewer than 10 cards left in hand, deck and discard pile: driven insane", () => {
    const r = until(
      revelation("04262", {
        bag: ["0"],
        more: (g) => {
          handOf(g, 0);
          for (const id of inv(g, R).deck.slice(10)) moveCard(g, id, ZONE.Removed);
          for (const id of [...inv(g, R).discard]) moveCard(g, id, ZONE.Removed);
        },
      }),
      (x) => !x.state.pending,
    );
    expect(insane.get(gOf(r), R)).toBe(true);
    expect(inv(gOf(r), R).status).not.toBe("playing");
  });

  it("Captive Mind: all but X cards discarded, X your modified skill value for the willpower (0) test", () => {
    // willpower 2, the token -1: X is 1
    const r = revelation("04263", { bag: ["-1"], more: (g) => handOf(g, 4) });
    const done = turn(until(r, (x) => x.state.pending?.kind === "turn"));
    expect(inv(gOf(done), R).hand).toHaveLength(1);
  });

  it("Out of Body Experience: the hand shuffled into the deck, as many cards drawn, the weakness into the deck", () => {
    let id = "";
    const r = city({
      prep: (g) => {
        handOf(g, 3);
        id = hand(g, R, "04264");
        moveCard(g, id, ZONE.Deck, { inv: R });
      },
    });
    const deck = inv(gOf(r), R).deck.length;
    const done = turn(inject(r, () => {}, { t: STEP.Revelation, inv: R, card: id }));
    const me = inv(gOf(done), R);
    expect(me.hand).toHaveLength(3);
    expect(me.deck).toHaveLength(deck);
    expect(card(gOf(done), id).zone).toBe(ZONE.Deck);
  });
});

describe("Body of a Yithian", () => {
  it("the elder sign is +2 and draws 1 card", () => {
    const base = city({ bag: ["elderSign"] });
    const before = inv(gOf(base), R).hand.length;
    const r = run(base, testOf("willpower", 4));
    expect(mods(r)).toEqual([2]);
    expect(lastTest(r)!.success).toBe(true);
    expect(inv(gOf(r), R).hand.length).toBe(before + 1);
  });

  it("after you commit a card to your own test, its icons may be doubled, once per test", () => {
    const r = city({
      bag: ["0"],
      prep: (g) => {
        handOf(g, 0);
        hand(g, R, "01089"); // Guts: 2 willpower icons
      },
    });
    let x = inject(r, () => {}, testOf("willpower", 6));
    x = pick(x, /Commit Guts/);
    x = until(x, offered(/Body of a Yithian/));
    x = turn(pick(x, /Body of a Yithian/));
    // willpower 2 + 4 icons
    expect(lastTest(x)!.total).toBe(6);
    expect(lastTest(x)!.success).toBe(true);
  });
});

// ---------- 7.5 / 7.6 agendas, acts, the end ----------
const advanceAgendaStep: Step = { t: STEP.AdvanceAgenda };
const toAgenda = (game: GameContext, code: string) => {
  while (card(game, currentAgenda(game)!).code !== code) {
    moveCard(game, currentAgenda(game)!, ZONE.Removed);
    moveCard(game, cardsIn(game, ZONE.AgendaDeck)[0].id, ZONE.Agenda);
  }
};
const toAct = (game: GameContext, code: string) => {
  while (card(game, currentAct(game)!).code !== code) {
    moveCard(game, currentAct(game)!, ZONE.Removed);
    moveCard(game, cardsIn(game, ZONE.ActDeck)[0].id, ZONE.Act);
  }
};

describe("the agendas", () => {
  it("City of the Great Race: no Item asset is played", () => {
    const r = city({
      prep: (g) => (handOf(g, 0), void hand(g, R, "01030"), void hand(g, R, "01088")),
    });
    // Magnifying Glass (01030) is an Item asset; Emergency Cache is an event
    expect(options(r).join("|")).not.toMatch(/Magnifying Glass/);
    expect(options(r).join("|")).toMatch(/Emergency Cache/);
    const later = mutate(r, (g) => toAgenda(g, "04239"));
    expect(options(later).join("|")).toMatch(/Magnifying Glass/);
  });

  it("The Replicator: up to 2 Item assets out of the top 9 cards drawn; an uncontrolled Custodian to the most clues", () => {
    const r = there(NORTH, {
      more: (g) => {
        handOf(g, 0);
        custodianAt(g, NORTH);
        setCounter(g, place(g, LIBRARY), "clues", 4);
        for (const code of ["01030", "01030", "01087"]) {
          const id = hand(g, R, code);
          moveCard(g, id, ZONE.Deck, { inv: R, top: true });
        }
      },
    });
    let x = inject(r, () => {}, advanceAgendaStep);
    x = pick(x, "Magnifying Glass");
    x = pick(x, "Magnifying Glass");
    const done = turn(x);
    const g = gOf(done);
    expect(card(g, currentAgenda(g)!).code).toBe("04239");
    expect(
      inv(g, R)
        .hand.map((id) => card(g, id).code)
        .filter((c) => c === "01030"),
    ).toHaveLength(2);
    expect(card(g, findByCode(g, CUSTODIAN, [ZONE.Play])!.location!).code).toBe(LIBRARY);
  });

  it("Lost Memories lowers the maximum hand size by 2, Humanity Fading by 4", () => {
    const r = city();
    expect(handLimit(gOf(r), R)).toBe(8);
    expect(handLimit(gOf(mutate(r, (g) => toAgenda(g, "04239"))), R)).toBe(6);
    expect(handLimit(gOf(mutate(r, (g) => toAgenda(g, "04240"))), R)).toBe(4);
  });

  it("Final Recollection: an investigator with a pendant draws 2 cards and keeps their hand size", () => {
    const r = city({
      invs: [R, D],
      supplies: { supplies: { [R]: { pendant: 1 } } },
      prep: (g) => toAgenda(g, "04239"),
    });
    const before = [inv(gOf(r), R).hand.length, inv(gOf(r), D).hand.length];
    const done = turn(
      until(
        inject(r, () => {}, advanceAgendaStep),
        (x) => x.state.pending?.kind === "turn",
      ),
    );
    const g = gOf(done);
    expect(card(g, currentAgenda(g)!).code).toBe("04240");
    expect([inv(g, R).hand.length, inv(g, D).hand.length]).toEqual([before[0] + 2, before[1]]);
    expect([handLimit(g, R), handLimit(g, D)]).toEqual([8, 4]);
  });

  it("Alien Existence: each surviving investigator is defeated: no resolution", () => {
    const r = until(
      inject(city({ prep: (g) => toAgenda(g, "04240") }), () => {}, advanceAgendaStep),
      (x) => !x.state.pending,
    );
    expect(inv(gOf(r), R).status).not.toBe("playing");
    expect(r.state.resolution).toBe("none");
  });
});

describe("the acts", () => {
  it("Finding Your Way: the five set-aside locations into play, The Custodian at one of them", () => {
    const r = turn(inject(city(), () => {}, { t: STEP.AdvanceAct, by: "objective" }));
    const g = gOf(r);
    expect(card(g, currentAct(g)!).code).toBe("04242");
    for (const c of [LIBRARY, ORRERY, LAB, DECONSTRUCTION, TOWERS])
      expect(loc(g, c), c).toBeTruthy();
    const c = findByCode(g, CUSTODIAN, [ZONE.Play])!;
    expect(c.controller).toBeNull();
    expect([LIBRARY, ORRERY, LAB, DECONSTRUCTION, TOWERS]).toContain(card(g, c.location!).code);
  });

  it("Restricted Access: three of the six tasks advance it; the act waits in the victory display", () => {
    const r = city({ prep: (g) => toAct(g, "04242") });
    const two = mutate(r, (g) => {
      rememberedFact.set(g, "foundTheProcess", true);
      rememberedFact.set(g, "dissectedAnOrgan", true);
    });
    expect(card(gOf(two), currentAct(gOf(two))!).code).toBe("04242");
    const three = turn(
      inject(
        two,
        (g) => {
          setController(g, custodianAt(g, NORTH), R);
        },
        { t: STEP.CheckObjectives },
      ),
    );
    const g = gOf(three);
    expect(card(g, currentAct(g)!).code).toBe("04243");
    expect(cardsIn(g, ZONE.Victory).map((c) => c.code)).toContain("04242");
  });

  it("Repossession: 1 clue draws 2 cards, a third over the maximum hand size", () => {
    const r = city({
      prep: (g) => (toAct(g, "04243"), handOf(g, 3), setCounter(g, R, "clues", 2)),
    });
    const drew = turn(use(r, "04243"));
    expect(inv(gOf(drew), R).hand).toHaveLength(5);
    expect(inv(gOf(drew), R).clues).toBe(1);
    const over = turn(
      use(
        mutate(drew, (g) => handOf(g, 7)),
        "04243",
      ),
    );
    expect(inv(gOf(over), R).hand).toHaveLength(10);
  });

  it("Repossession: each surviving investigator with 10 cards in hand: R1, the tasks counted for the campaign", () => {
    const r = city({
      prep: (g) => {
        toAct(g, "04243");
        handOf(g, 10);
        for (const k of [
          "foundTheProcess",
          "dissectedAnOrgan",
          "interviewedASubject",
          "activatedTheDevice",
        ])
          rememberedFact.set(g, k, true);
        setController(g, custodianAt(g, NORTH), R);
      },
    });
    const done = until(
      inject(r, () => {}, { t: STEP.CheckObjectives }),
      (x) => !x.state.pending,
    );
    const g = gOf(done);
    expect(done.state.resolution).toBe("R1");
    expect(countEntry.get(g, ["hidden", "tasksCompleted"])).toBe(5);
    expect(logEntry.get(g, ["hidden", "rescuedCustodian"])).toBe(true);
    expect(card(g, inv(g, R).cardId).code).toBe(R);
  });

  it("no resolution: nothing counted, the investigator card their own again", () => {
    const r = until(
      inject(city({ prep: (g) => toAgenda(g, "04240") }), () => {}, advanceAgendaStep),
      (x) => !x.state.pending,
    );
    const g = gOf(r);
    expect(countEntry.get(g, ["hidden", "tasksCompleted"])).toBeUndefined();
    expect(card(g, inv(g, R).cardId).code).toBe(R);
  });
});
