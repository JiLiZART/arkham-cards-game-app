/** Heart of the Elders, Parts 1 and 2 (campaign-the-forgotten-age, groups 5 and 6): setup, tokens, cards, the end. */
import { beforeAll, describe, expect, it } from "vitest";
import { loadPack } from "../../content";
import type { ChaosToken, Difficulty } from "../../content/schema";
import type { Result } from "../index";
import { db, gOf, mutate, options, pick } from "../kits/testkit";
import { game, inject, lastTest, toTurn, until, use } from "../kits/driver";
import {
  card,
  currentAct,
  inv,
  pile,
  placeInvestigator,
  reveal,
  setCounter,
  type GameContext,
} from "../context";
import { cardsIn, connections, findByCode, hasFlag } from "../queries";
import { createCard, moveCard } from "../movement";
import { STEP } from "../steps/step";
import { PILE, ZONE } from "../world/constants";
import { cardsEntry, countEntry, logEntry } from "../world/flags";
import type { InvId, Step, SupplyTable } from "../world/types";

beforeAll(async () => {
  await loadPack("tfa");
});

const R = "01001"; // Roland: willpower 3, intellect 3, combat 4, agility 2
const D = "01002";
const MOUTH = "04206";
const DEPTHS = "04206b";
const WINGED = "04209b";
const RUINS = ["04074", "04075", "04218"];
const POISONED = "04102";
const DESCENT = "04227";

interface Opts {
  part?: 1 | 2;
  invs?: InvId[];
  bag?: ChaosToken[];
  difficulty?: Difficulty;
  prep?: (game: GameContext) => void;
  log?: Record<string, unknown>;
  supplies?: SupplyTable;
}
const hote = ({
  part = 1,
  invs = [R],
  bag = ["0"],
  difficulty = "standard",
  prep,
  log = {},
  supplies,
}: Opts = {}) =>
  game({
    scenario: `heart-of-the-elders-part-${part}`,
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

const codesIn = (r: Result, zone: (typeof PILE)[keyof typeof PILE]) =>
  pile(gOf(r), zone).map((id) => card(gOf(r), id).code);
const loc = (game: GameContext, code: string) => findByCode(game, code, [ZONE.Location])?.id;
const at = (r: Result, who = R) => card(gOf(r), inv(gOf(r), who).location!).code;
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
const effects = (r: Result, ...effects: unknown[]) =>
  inject(r, () => {}, { t: STEP.Effects, effects, ctx: { you: R, source: null } } as Step);
const mods = (r: Result) =>
  (r.state.log.findLast((e) => e.type === "testResult")!.data as { tokenMods: number[] }).tokenMods;
const ended = (r: Result) => until(r, (x) => !x.state.pending);
const supplies = (who: InvId, supply: string): SupplyTable => ({
  supplies: { [who]: { [supply]: 1 } },
});
/** a location out of the exploration deck (or set aside) into play, revealed, with no clues */
const place = (game: GameContext, code: string) => {
  const c = findByCode(game, code, [ZONE.Exploration, ZONE.SetAside])!;
  moveCard(game, c.id, ZONE.Location);
  reveal(game, c.id);
  setCounter(game, c.id, "clues", 0);
  return c.id;
};

// ---------- 5.2 Part 1's setup ----------
describe("Part 1: setup", () => {
  it("the Mouth of K'n-yan (Cavern's Maw) alone in play, everyone there, a pillar per path known", () => {
    const r = hote({ invs: [R, D], log: { pathsKnown: 2 } });
    const g = gOf(r);
    expect(cardsIn(g, ZONE.Location).map((l) => l.code)).toEqual([MOUTH]);
    expect([at(r, R), at(r, D)]).toEqual([MOUTH, MOUTH]);
    expect(card(g, loc(g, MOUTH)!).resources).toBe(2);
  });

  it("the exploration deck: six Jungle locations, four treacheries, one random Ruins location; the other two removed", () => {
    const r = hote();
    const deck = codesIn(r, PILE.Exploration);
    expect(deck).toHaveLength(11);
    for (const c of [
      "04069",
      "04070",
      "04071",
      "04072",
      "04073",
      "04217",
      "04215",
      "04221",
      "04081",
      "04082",
    ])
      expect(deck, c).toContain(c);
    expect(deck.filter((c) => RUINS.includes(c))).toHaveLength(1);
    const removed = cardsIn(gOf(r), ZONE.Removed).map((c) => c.code);
    expect(removed.filter((c) => RUINS.includes(c))).toHaveLength(2);
    expect(cardsIn(gOf(r), ZONE.SetAside).map((c) => c.code)).toContain(WINGED);
    expect(cardsIn(gOf(r), ZONE.SetAside).filter((c) => c.code === POISONED)).toHaveLength(4);
  });

  it("the way forward mapped: the Ruins location chosen is in play, not in the deck", () => {
    const r = hote({ log: { mappedWayForward: true } });
    const inPlay = cardsIn(gOf(r), ZONE.Location).map((l) => l.code);
    expect(inPlay.filter((c) => RUINS.includes(c))).toHaveLength(1);
    expect(codesIn(r, PILE.Exploration).filter((c) => RUINS.includes(c))).toHaveLength(0);
  });

  it("a replay after act 2 was reached: act 1 flipped, the Winged Serpent in the Mouth", () => {
    const g = gOf(hote({ log: { hoteReachedAct2: true } }));
    expect(card(g, currentAct(g)!).code).toBe("04210");
    const ws = findByCode(g, WINGED, [ZONE.Enemy])!;
    expect(card(g, ws.location!).code).toBe(MOUTH);
  });

  it("the Mouth's symbols lead to the Stone Altar", () => {
    const g = gOf(hote({ prep: (game) => void place(game, "04218") }));
    expect(connections(g, loc(g, MOUTH)!).map((x) => card(g, x).code)).toEqual(["04218"]);
  });
});

// ---------- 5.3 / 6.2 tokens ----------
describe("chaos tokens (both parts)", () => {
  const reveal1 = (token: ChaosToken, difficulty: Difficulty, part: 1 | 2 = 1) =>
    run(hote({ part, bag: [token, "0"], difficulty }), testOf("willpower"));

  for (const d of ["easy", "standard"] as const)
    describe(d, () => {
      it("skull: -3 in a Cave (the Mouth)", () => {
        expect(mods(reveal1("skull", d))).toEqual([-3]);
      });
      it("cultist: -2; a failure places 1 doom on your location", () => {
        const r = run(hote({ bag: ["cultist"], difficulty: d }), testOf("willpower", 3));
        expect(mods(r)).toEqual([-2]);
        expect(card(gOf(r), loc(gOf(r), MOUTH)!).doom).toBe(1);
      });
      it("tablet: -2; an automatic failure while poisoned", () => {
        expect(mods(reveal1("tablet", d))).toEqual([-2]);
        const poisoned = toTurn(
          effects(hote({ bag: ["tablet"], difficulty: d }), { op: "poison" }),
          R,
        );
        const r = run(poisoned, testOf("willpower", -10));
        expect(lastTest(r)!.success).toBe(false);
      });
      it("elder thing: -3; a failure, 1 horror", () => {
        const r = run(hote({ bag: ["elderThing"], difficulty: d }), testOf("willpower", 3));
        expect(mods(r)).toEqual([-3]);
        expect(inv(gOf(r), R).horror).toBe(1);
      });
    });

  for (const d of ["hard", "expert"] as const)
    describe(d, () => {
      it("skull -4 in a Cave, cultist -3, elder thing -4", () => {
        expect(mods(reveal1("skull", d))).toEqual([-4]);
        expect(mods(reveal1("cultist", d))).toEqual([-3]);
        expect(mods(reveal1("elderThing", d))).toEqual([-4]);
      });
      it("tablet: -3; not poisoned, a failure puts a Poisoned into play", () => {
        const r = run(hote({ bag: ["tablet"], difficulty: d }), testOf("willpower", 3));
        expect(mods(r)).toEqual([-3]);
        expect(cardsIn(gOf(r), ZONE.Threat).map((c) => c.code)).toContain(POISONED);
      });
    });

  it("both parts carry the card's table, and its lines are all real (tokensReal)", async () => {
    const { tokensReal } = await import("../../content/implemented");
    expect(tokensReal(db, "heart-of-the-elders-part-1")).toBe(true);
    expect(tokensReal(db, "heart-of-the-elders-part-2")).toBe(true);
    expect(db.scenarios["heart-of-the-elders-part-2"].tokens).toEqual(
      db.scenarios["heart-of-the-elders-part-1"].tokens,
    );
    expect(db.scenarios["heart-of-the-elders-part-2"].card).toBe("04205");
  });
});

// ---------- 5.4 Part 1's cards ----------
describe("Part 1: cards", () => {
  const act2 = (game: GameContext) => {
    moveCard(game, currentAct(game)!, ZONE.Removed);
    moveCard(game, pile(game, PILE.ActDeck)[0], ZONE.Act);
  };

  it("Search for the Pattern's back: the Winged Serpent spawns in the Mouth; act 2 is current", () => {
    let r = hote({ prep: (g) => setCounter(g, R, "clues", 2) });
    r = until(pick(r, /advance|Advance/), (x) => x.state.pending?.kind === "turn");
    const g = gOf(r);
    expect(card(g, currentAct(g)!).code).toBe("04210");
    expect(card(g, findByCode(g, WINGED, [ZONE.Enemy])!.location!).code).toBe(MOUTH);
    expect(logEntry.get(g, ["hidden", "hoteReachedAct2"])).toBe(true);
  });

  it("Opening the Maw: the group at the Mouth spends 1 clue each for a pillar; the Winged Serpent rests; six pillars: R1", () => {
    let r = hote({
      log: { pathsKnown: 5 },
      prep: (g) => {
        act2(g);
        setCounter(g, R, "clues", 1);
        const ws = findByCode(g, WINGED, [ZONE.SetAside])!;
        moveCard(g, ws.id, ZONE.Enemy, { location: loc(g, MOUTH)! });
      },
    });
    r = use(r, "04210");
    const g = gOf(r);
    expect(inv(g, R).clues).toBe(0);
    expect(findByCode(g, WINGED, [ZONE.Enemy])!.exhausted).toBe(true);
    expect(ended(r).state.resolution).toBe("R1");
  });

  it("Pitfall drawn from the exploration deck cannot be shuffled back", () => {
    let r = hote({
      prep: (g) => {
        for (const id of pile(g, PILE.Exploration).slice()) moveCard(g, id, ZONE.SetAside);
        moveCard(g, findByCode(g, "04215", [ZONE.SetAside])!.id, ZONE.Exploration);
      },
    });
    r = use(r, "04207");
    expect(options(r).some((o) => /Shuffle Pitfall/.test(o))).toBe(false);
    r = toTurn(r, R);
    expect(lastTest(r)!.skill).toBe("agility");
  });

  it("Night Falls in the Jungle: each surviving investigator resigns; no resolution", () => {
    const r = ended(effects(hote({ invs: [R, D] }), { op: "script", fn: "nightFalls" }));
    expect(r.state.resolution).toBe("none");
  });

  it("Are We Alone?: the lookout with binoculars sees it coming; without, an enemy spawns at their location", () => {
    const enemiesAfter = (s?: SupplyTable) =>
      cardsIn(
        gOf(toTurn(effects(hote({ supplies: s }), { op: "script", fn: "areWeAlone" }), R)),
        ZONE.Enemy,
      ).length;
    expect(enemiesAfter(supplies(R, "binoculars"))).toBe(0);
    expect(enemiesAfter()).toBe(1);
  });
});

// ---------- 5.5 Part 1's end ----------
describe("Part 1: the end", () => {
  it("R1 records the jungle watches: the vengeance cards in the victory display", () => {
    let r = hote({
      prep: (g) => {
        createCard(g, "04220", ZONE.Victory);
        createCard(g, "04217", ZONE.Victory);
      },
    });
    r = ended(effects(r, { op: "resolution", id: "R1" }));
    expect(cardsEntry.get(gOf(r), ["tfa", "jungle_watches"])).toEqual(["04220"]);
    expect(countEntry.get(gOf(r), ["campaign_notes", "pathsKnown"])).toBeUndefined();
  });

  it("no resolution with more pillars than at the start: the paths known become the pillars (written as the change)", () => {
    let r = hote({ log: { pathsKnown: 2 } });
    r = mutate(r, (g) => setCounter(g, loc(g, MOUTH)!, "resources", 4));
    r = ended(effects(r, { op: "resolution", id: "none" }));
    expect(countEntry.get(gOf(r), ["campaign_notes", "pathsKnown"])).toBe(2);
    r = ended(effects(hote({ log: { pathsKnown: 2 } }), { op: "resolution", id: "none" }));
    expect(countEntry.get(gOf(r), ["campaign_notes", "pathsKnown"])).toBeUndefined();
  });
});

// ---------- 6.1 Part 2's setup ----------
describe("Part 2: setup", () => {
  it("one Mouth of K'n-yan, Depths Beneath side up, the start; the jungle watches in the victory display", () => {
    const r = hote({ part: 2, log: { jungle_watches: ["04220", "04219"] } });
    const g = gOf(r);
    expect(cardsIn(g, ZONE.Location).map((l) => l.code)).toEqual([DEPTHS]);
    expect(at(r)).toBe(DEPTHS);
    expect(
      cardsIn(g, ZONE.Victory)
        .map((c) => c.code)
        .sort(),
    ).toEqual(["04219", "04220"]);
    expect(cardsIn(g, ZONE.SetAside).map((c) => c.code)).toContain(DESCENT);
  });

  it("the exploration deck: the five K'n-yan locations and four treacheries", () => {
    expect(codesIn(hote({ part: 2 }), PILE.Exploration).sort()).toEqual(
      ["04222", "04223", "04224", "04225", "04226", "04215", "04228", "04094", "04088"].sort(),
    );
  });

  it("the K'n-yan symbols: the Depths Beneath to Vast Passages, Dark Hollow and Perilous Gulch", () => {
    const g = gOf(
      hote({
        part: 2,
        prep: (game) => {
          for (const c of ["04222", "04223", "04224", "04225", "04226"]) place(game, c);
        },
      }),
    );
    const links = (c: string) =>
      connections(g, loc(g, c)!)
        .map((x) => card(g, x).code)
        .sort();
    expect(links(DEPTHS)).toEqual(["04222", "04224", "04225"]);
    expect(links("04226")).toEqual(["04222", "04225"]);
  });
});

// ---------- 6.3 / 6.4 Part 2's cards and end ----------
describe("Part 2: cards and the end", () => {
  it("Serpents' Revenge: the Harbinger spawns with its recorded damage (lead's location at 8+ Yig's Fury)", () => {
    let r = hote({
      part: 2,
      log: { harbingerAlive: true, harbinger_damage: 3, yigsFury: 8 },
    });
    r = toTurn(effects(r, { op: "script", fn: "serpentsRevenge" }), R);
    const h = findByCode(gOf(r), "04062", [ZONE.Enemy])!;
    expect(h.damage).toBe(3);
    expect(card(gOf(r), h.location!).code).toBe(DEPTHS);
    r = mutate(r, (g) => setCounter(g, h.id, "damage", 4));
    r = ended(effects(r, { op: "resolution", id: "R2" }));
    expect(countEntry.get(gOf(r), ["tfa", "harbinger_damage"])).toBe(1);
  });

  it("In Circles: without chalk, a clue on each location and the scout's location back into the deck; with chalk, nothing", () => {
    const circles = (s?: SupplyTable) =>
      toTurn(
        effects(
          hote({
            part: 2,
            supplies: s,
            prep: (g) => placeInvestigator(g, R, place(g, "04224")),
          }),
          { op: "script", fn: "inCircles" },
        ),
        R,
      );
    let r = circles();
    let g = gOf(r);
    expect(codesIn(r, PILE.Exploration)).toContain(DESCENT);
    expect(loc(g, "04224")).toBeUndefined();
    expect(at(r)).toBe(DEPTHS);
    expect(card(g, loc(g, DEPTHS)!).clues).toBe(2);
    r = circles(supplies(R, "chalk"));
    g = gOf(r);
    expect(at(r)).toBe("04224");
  });

  it("Descent into Dark: everyone at the Descent to Yoth with no doom advances; To Yoth by Alejandro", () => {
    const toYoth = (log: Record<string, unknown>) => {
      let r = hote({
        part: 2,
        log,
        prep: (g) => {
          moveCard(g, currentAct(g)!, ZONE.Removed);
          moveCard(g, pile(g, PILE.ActDeck)[0], ZONE.Act);
          placeInvestigator(g, R, place(g, DESCENT));
        },
      });
      r = inject(r, () => {}, { t: STEP.CheckObjectives } as Step);
      return ended(r).state.resolution;
    };
    expect(toYoth({ rescuedAlejandro: true })).toBe("R1");
    expect(toYoth({})).toBe("R2");
  });

  it("No Turning Back: no one leaves or enters its location", () => {
    let r = hote({
      part: 2,
      prep: (g) => {
        const ntb = findByCode(g, "04228", [ZONE.Exploration])!;
        moveCard(g, ntb.id, ZONE.Attached, { location: loc(g, DEPTHS)! });
        place(g, "04222");
      },
    });
    const g = gOf(r);
    expect(hasFlag(g, R, "cannotMove")).toBe(true);
    expect(hasFlag(g, loc(g, DEPTHS)!, "cannotMoveInto")).toBe(true);
    // a pickaxe discards it
    r = hote({
      part: 2,
      supplies: supplies(R, "pickaxe"),
      prep: (g2) =>
        moveCard(g2, findByCode(g2, "04228", [ZONE.Exploration])!.id, ZONE.Attached, {
          location: loc(g2, DEPTHS)!,
        }),
    });
    r = use(r, "04228", 1);
    r = toTurn(pick(r, /pickaxe/), R);
    expect(findByCode(gOf(r), "04228", [ZONE.Attached])).toBeUndefined();
  });
});
