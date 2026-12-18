/** The Depths of Yoth (campaign-the-forgotten-age, group 8): setup, tokens, the pursuit and depth, cards, the end. */
import { beforeAll, describe, expect, it } from "vitest";
import { loadPack } from "../../content";
import type { ChaosToken, Difficulty } from "../../content/schema";
import type { Result } from "../index";
import { db, gOf, mutate, pick, putEnemy } from "../kits/testkit";
import { game, inject, lastTest, toTurn, until } from "../kits/driver";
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
  unreveal,
  type GameContext,
} from "../context";
import {
  cardsIn,
  connections,
  enemyStat,
  findByCode,
  hasFlag,
  gainsKeyword,
  shroud,
} from "../queries";
import { createCard, moveCard } from "../movement";
import { STEP } from "../steps/step";
import { PILE, ZONE } from "../world/constants";
import { countEntry, logEntry, pursuit, scenarioCounter, startLocation } from "../world/flags";
import type { InvId, Step, SupplyTable } from "../world/types";
import { test as flowTest } from "../campaign/flow";
import type { CampaignState } from "../campaign/types";

beforeAll(async () => {
  await loadPack("tfa");
});

const R = "01001"; // Roland: willpower 3, intellect 3, combat 4, agility 2
const D = "01002";
const STEPS = "04286";
const CITY = "04287";
const HALL = "04288";
const PRECIPICE = "04289";
const CAVERNS = "04290";
const FORKED = "04291";
const BRIDGE = "04292";
const BROKEN = "04293";
const ABANDONED = "04294";
const CANYON = "04295";
const YOTH = [STEPS, CITY, HALL, PRECIPICE, CAVERNS, FORKED, BRIDGE, BROKEN, ABANDONED, CANYON];
const YIG = "04296";
const PIT_WARDEN = "04297";
const EATER = "04298";
const HARBINGER = "04062";
const RELIC = "04303";
const POISONED = "04102";
const ACT = "04285";

interface Opts {
  invs?: InvId[];
  bag?: ChaosToken[];
  difficulty?: Difficulty;
  prep?: (game: GameContext) => void;
  log?: Record<string, unknown>;
  supplies?: SupplyTable;
  seed?: number;
}
const yoth = ({
  invs = [R],
  bag = ["0"],
  difficulty = "standard",
  prep,
  log = { yigsFury: 3 },
  supplies,
  seed = 1,
}: Opts = {}) =>
  game({
    scenario: "the-depths-of-yoth",
    investigators: invs,
    bag,
    prep,
    seed,
    extra: {
      campaignId: "the-forgotten-age",
      campaignLog: log,
      difficulty,
      ...(supplies ? { supplies } : {}),
    },
  });

const codes = (game: GameContext, zone: (typeof ZONE)[keyof typeof ZONE]) =>
  cardsIn(game, zone).map((c) => c.code);
const loc = (game: GameContext, code: string) => findByCode(game, code, [ZONE.Location])?.id;
const at = (r: Result, who = R) => card(gOf(r), inv(gOf(r), who).location!).code;
const depth = (r: Result) => scenarioCounter.get(gOf(r), "depth");
/** a Yoth location (set aside, or in the exploration deck) into play, revealed, with no clues */
const place = (game: GameContext, code: string) => {
  const c =
    findByCode(game, code, [ZONE.Location]) ??
    findByCode(game, code, [ZONE.Exploration, ZONE.SetAside])!;
  if (c.zone !== ZONE.Location) moveCard(game, c.id, ZONE.Location);
  reveal(game, c.id);
  setCounter(game, c.id, "clues", 0);
  return c.id;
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
const effects = (r: Result, ...effects: unknown[]) =>
  inject(r, () => {}, { t: STEP.Effects, effects, ctx: { you: R, source: null } } as Step);
const mods = (r: Result) =>
  (r.state.log.findLast((e) => e.type === "testResult")!.data as { tokenMods: number[] }).tokenMods;
const ended = (r: Result) => until(r, (x) => !x.state.pending);
const supplies = (who: InvId, supply: string): SupplyTable => ({
  supplies: { [who]: { [supply]: 1 } },
});

// ---------- 8.2 setup ----------
describe("setup", () => {
  const agenda = (fury: number) => {
    const g = gOf(yoth({ log: { yigsFury: fury } }));
    return card(g, currentAgenda(g)!).code;
  };

  it("the agenda by Yig's Fury: 1a up to 5, 2a at 6-10, 3a at 11-14, 4a at 15-17, 5a at 18-20, 6a at 21+", () => {
    expect([0, 5].map(agenda)).toEqual(["04278", "04278"]);
    expect([6, 10].map(agenda)).toEqual(["04279", "04279"]);
    expect([11, 14].map(agenda)).toEqual(["04280", "04280"]);
    expect([15, 17].map(agenda)).toEqual(["04281", "04281"]);
    expect([18, 20].map(agenda)).toEqual(["04282", "04282"]);
    expect([21, 30].map(agenda)).toEqual(["04283", "04283"]);
  });

  it("Yig's Fury 0: Yig and every Pit Warden leave the game", () => {
    const g = gOf(yoth({ log: { yigsFury: 0 } }));
    const removed = codes(g, ZONE.Removed);
    expect(removed.filter((c) => c === PIT_WARDEN)).toHaveLength(3);
    expect(removed).toContain(YIG);
    expect(pile(g, PILE.EncounterDeck).map((id) => card(g, id).code)).not.toContain(PIT_WARDEN);
  });

  it("one random Yoth location other than Steps of Yoth in play, everyone there; depth 1", () => {
    for (const seed of [1, 2, 3, 4]) {
      const r = yoth({ invs: [R, D], seed });
      const g = gOf(r);
      const inPlay = codes(g, ZONE.Location);
      expect(inPlay).toHaveLength(1);
      expect(inPlay[0]).not.toBe(STEPS);
      expect(YOTH).toContain(inPlay[0]);
      expect([at(r, R), at(r, D)]).toEqual([inPlay[0], inPlay[0]]);
      expect(startLocation.get(g)).toBe(loc(g, inPlay[0]));
      expect(depth(r)).toBe(1);
    }
  });

  it("the exploration deck: Steps of Yoth and 4 of the others; the rest, Yig and the Relic set aside", () => {
    const g = gOf(yoth());
    const deck = pile(g, PILE.Exploration).map((id) => card(g, id).code);
    expect(deck).toHaveLength(5);
    expect(deck).toContain(STEPS);
    const aside = codes(g, ZONE.SetAside);
    expect(aside.filter((c) => YOTH.includes(c))).toHaveLength(4);
    expect(aside).toContain(YIG);
    expect(aside).toContain(RELIC);
    expect(aside.filter((c) => c === POISONED)).toHaveLength(4);
    expect(pursuit.get(g, findByCode(g, YIG, [ZONE.SetAside])!.id)).toBeUndefined();
  });

  it("the Harbinger, alive: set aside with its damage; in pursuit from 5a. Yig in pursuit at 6a", () => {
    let g = gOf(yoth({ log: { yigsFury: 3, harbingerAlive: true, harbinger_damage: 2 } }));
    let h = findByCode(g, HARBINGER, [ZONE.SetAside])!;
    expect(h.damage).toBe(2);
    expect(pursuit.get(g, h.id)).toBeUndefined();
    g = gOf(yoth({ log: { yigsFury: 19, harbingerAlive: true, harbinger_damage: 2 } }));
    h = findByCode(g, HARBINGER, [ZONE.SetAside])!;
    expect(pursuit.get(g, h.id)).toBe(true);
    expect(pursuit.get(g, findByCode(g, YIG, [ZONE.SetAside])!.id)).toBeUndefined();
    g = gOf(yoth({ log: { yigsFury: 21 } }));
    expect(pursuit.get(g, findByCode(g, YIG, [ZONE.SetAside])!.id)).toBe(true);
    expect(findByCode(g, HARBINGER, [ZONE.SetAside])).toBeUndefined();
  });

  it("the symbols from the scans: every pair of locations links both ways", () => {
    const g = gOf(yoth({ prep: (game) => YOTH.forEach((c) => place(game, c)) }));
    const links = (c: string) =>
      connections(g, loc(g, c)!)
        .map((x) => card(g, x).code)
        .sort();
    expect(links(STEPS)).toEqual([CITY, HALL, PRECIPICE, BRIDGE, ABANDONED].sort());
    expect(links(CITY)).toEqual([STEPS, HALL, CAVERNS, FORKED, ABANDONED].sort());
    expect(links(CANYON)).toEqual([HALL, CAVERNS, FORKED, BRIDGE, BROKEN].sort());
    for (const a of YOTH)
      for (const b of links(a)) expect(links(b), `${b} back to ${a}`).toContain(a);
  });
});

// ---------- 8.3 tokens ----------
describe("chaos tokens", () => {
  const atDepth = (n: number) => (game: GameContext) => scenarioCounter.set(game, "depth", n);
  for (const d of ["easy", "standard", "hard", "expert"] as const)
    describe(d, () => {
      const hard = d === "hard" || d === "expert";
      it(`skull: -X, the depth level${hard ? "; a failure, 1 horror" : ""}`, () => {
        const r = run(
          yoth({ bag: ["skull"], difficulty: d, prep: atDepth(3) }),
          testOf("willpower", 3),
        );
        expect(mods(r)).toEqual([-3]);
        expect(inv(gOf(r), R).horror).toBe(hard ? 1 : 0);
      });
      it("cultist: reveal another; a failure heals 2 damage from each Serpent here or connecting", () => {
        let serpent = "";
        const r = run(
          yoth({
            bag: ["cultist", "-1"],
            difficulty: d,
            prep: (g) => {
              serpent = putEnemy(g, PIT_WARDEN, inv(g, R).location!);
              setCounter(g, serpent, "damage", 3);
            },
          }),
          testOf("willpower", 9),
        );
        expect(mods(r)).toEqual([0, -1]);
        expect(card(gOf(r), serpent).damage).toBe(1);
      });
      it("tablet: reveal another; a failure places 1 clue on your location", () => {
        const before = card(gOf(yoth()), inv(gOf(yoth()), R).location!).clues;
        const r = run(yoth({ bag: ["tablet", "-1"], difficulty: d }), testOf("willpower", 9));
        expect(mods(r)).toEqual([0, -1]);
        expect(card(gOf(r), inv(gOf(r), R).location!).clues).toBe(before + 1);
      });
      it(`elder thing: ${hard ? -4 : -2}; an automatic failure with 3 vengeance in the victory display`, () => {
        expect(
          mods(run(yoth({ bag: ["elderThing"], difficulty: d }), testOf("willpower"))),
        ).toEqual([hard ? -4 : -2]);
        const r = run(
          yoth({
            bag: ["elderThing"],
            difficulty: d,
            prep: (g) => [1, 2, 3].forEach(() => createCard(g, PIT_WARDEN, ZONE.Victory)),
          }),
          testOf("willpower", -10),
        );
        expect(lastTest(r)!.success).toBe(false);
      });
    });

  it("the file's table is real for every line of the card (tokensReal)", async () => {
    const { tokensReal } = await import("../../content/implemented");
    expect(tokensReal(db, "the-depths-of-yoth")).toBe(true);
  });
});

// ---------- 8.1 / 8.5 the pursuit and the depth ----------
/** Roland at Steps of Yoth with `clues` clues */
const atSteps = (clues: number) => (game: GameContext) => {
  placeInvestigator(game, R, place(game, STEPS));
  setCounter(game, R, "clues", clues);
};
const advance = (r: Result) => inject(r, () => {}, { t: STEP.AdvanceAct, by: "objective" });

describe("the pursuit and the depth", () => {
  it("an agenda's back spawns the pursuer with the highest evade where the investigators began, its damage kept", () => {
    let warden = "";
    let r = yoth({
      prep: (g) => {
        warden = createCard(g, PIT_WARDEN, ZONE.SetAside);
        setCounter(g, warden, "damage", 2);
        pursuit.set(g, warden, true);
        const slow = createCard(g, YIG, ZONE.Limbo);
        moveCard(g, slow, ZONE.SetAside);
        placeInvestigator(g, R, place(g, STEPS));
      },
    });
    const start = startLocation.get(gOf(r));
    // Yig is set aside, not in pursuit: Pit Warden (evade 1) is the only pursuer
    r = toTurn(effects(r, { op: "script", fn: "pursuit" }), R);
    const w = card(gOf(r), warden);
    expect(w.zone).toBe(ZONE.Enemy);
    expect(w.location).toBe(start);
    expect(w.damage).toBe(2);
    expect(pursuit.get(gOf(r), warden)).toBeUndefined();
  });

  it("the end of the round: with 3 clues at Steps of Yoth the act may advance", () => {
    let r = yoth({ prep: atSteps(3) });
    r = inject(r, () => {}, {
      t: STEP.Script,
      code: ACT,
      fn: "journeyOn",
      ctx: { source: currentAct(gOf(r))! },
    } as Step);
    expect(r.state.pending?.options.map((o) => o.id)).toEqual(["yes", "no"]);
    r = toTurn(pick(r, "yes"), R);
    expect(depth(r)).toBe(2);
  });

  it("reaching depth 2: enemies into pursuit with their damage, a new start, a new exploration deck, the act again", () => {
    let warden = "";
    let r = yoth({
      invs: [R, D],
      prep: (g) => {
        atSteps(6)(g);
        warden = putEnemy(g, PIT_WARDEN, inv(g, R).location!, R);
        setCounter(g, warden, "damage", 3);
      },
    });
    r = toTurn(advance(r), R);
    const g = gOf(r);
    expect(depth(r)).toBe(2);
    // Daisy was left behind
    expect(inv(g, D).status).not.toBe("playing");
    expect(inv(g, R).clues).toBe(0);
    const inPlay = codes(g, ZONE.Location);
    expect(inPlay).toHaveLength(1);
    expect(inPlay[0]).not.toBe(STEPS);
    expect(at(r)).toBe(inPlay[0]);
    expect(startLocation.get(g)).toBe(loc(g, inPlay[0]));
    const deck = pile(g, PILE.Exploration).map((id) => card(g, id).code);
    expect(deck).toHaveLength(5);
    expect(deck).toContain(STEPS);
    expect(deck).not.toContain(inPlay[0]);
    expect(card(g, warden).zone).toBe(ZONE.SetAside);
    expect(card(g, warden).damage).toBe(3);
    expect(pursuit.get(g, warden)).toBe(true);
    expect(card(g, currentAct(g)!).code).toBe(ACT);
  });

  it("Steps of Yoth: with 5 clues each there and rope, the rope is crossed off for 1 more depth (once per game)", () => {
    let r = yoth({ prep: atSteps(5), supplies: supplies(R, "rope") });
    r = advance(r);
    expect(r.state.pending?.options.map((o) => o.id)).toEqual([R, "no"]);
    r = toTurn(pick(r, R), R);
    expect(depth(r)).toBe(3);
  });

  it("reaching depth 5: Resolution 2, the depth written for the flow", () => {
    let r = yoth({ prep: (g) => (atSteps(3)(g), scenarioCounter.set(g, "depth", 4)) });
    r = ended(advance(r));
    expect(r.state.resolution).toBe("R2");
    expect(countEntry.get(gOf(r), ["hidden", "finalDepth"])).toBe(5);
  });
});

// ---------- 8.4 cards ----------
describe("cards", () => {
  it("City of the Serpents counts its vengeance with no clues; Hall of Heresy with an investigator in it", () => {
    let city = "";
    let hall = "";
    const g = gOf(
      yoth({
        prep: (game) => {
          city = place(game, CITY);
          hall = place(game, HALL);
        },
      }),
    );
    expect(hasFlag(g, city, "consideredInVictory")).toBe(true);
    expect(hasFlag(g, hall, "consideredInVictory")).toBe(false);
    const g2 = gOf(yoth({ prep: (game) => placeInvestigator(game, R, place(game, HALL)) }));
    expect(hasFlag(g2, loc(g2, HALL)!, "consideredInVictory")).toBe(true);
  });

  it("Bridge over N'kai: +1 shroud per vengeance point; Abandoned Site: shroud X, the depth", () => {
    const g = gOf(
      yoth({
        prep: (game) => {
          place(game, BRIDGE);
          place(game, ABANDONED);
          createCard(game, PIT_WARDEN, ZONE.Victory);
          scenarioCounter.set(game, "depth", 3);
        },
      }),
    );
    expect(shroud(g, loc(g, BRIDGE)!)).toBe(3);
    expect(shroud(g, loc(g, ABANDONED)!)).toBe(3);
  });

  it("Caverns of Yoth: as it enters play, clues equal to the depth more", () => {
    let r = yoth({ prep: (g) => scenarioCounter.set(g, "depth", 3) });
    const cav = findByCode(gOf(r), CAVERNS, [ZONE.SetAside, ZONE.Exploration, ZONE.Location])!;
    r = mutate(r, (g) => {
      if (card(g, cav.id).zone !== ZONE.Location) moveCard(g, cav.id, ZONE.Location);
      unreveal(g, cav.id);
      setCounter(g, cav.id, "clues", 0);
    });
    r = run(r, { t: STEP.RevealLocation, location: cav.id, by: R } as Step);
    expect(card(gOf(r), cav.id).clues).toBe(1 + 3);
  });

  it("Crumbling Precipice: three failed tests and you are killed, the exploration cancelled", () => {
    let r = yoth({
      bag: ["autoFail"],
      prep: (g) => placeInvestigator(g, R, place(g, PRECIPICE)),
    });
    r = until(
      inject(r, () => {}, {
        t: STEP.Explore,
        inv: R,
        match: { connecting: true },
        drawn: [],
      } as Step),
      (x) => x.state.pending?.kind === "turn" || !x.state.pending,
    );
    const tests = r.state.log.filter((e) => e.type === "testResult");
    expect(tests).toHaveLength(3);
    expect(inv(gOf(r), R).status).not.toBe("playing");
  });

  it("Crumbling Precipice: a success explores as usual", () => {
    let r = yoth({ bag: ["+1"], prep: (g) => placeInvestigator(g, R, place(g, PRECIPICE)) });
    const before = pile(gOf(r), PILE.Exploration).length;
    r = run(r, { t: STEP.Explore, inv: R, match: { connecting: true }, drawn: [] } as Step);
    expect(inv(gOf(r), R).status).toBe("playing");
    expect(r.state.log.filter((e) => e.type === "testResult")).toHaveLength(1);
    expect(pile(gOf(r), PILE.Exploration).length).toBeLessThanOrEqual(before);
  });

  it("Broken Passage: exploring there without a pickaxe places 1 doom on it", () => {
    let r = yoth({ prep: (g) => placeInvestigator(g, R, place(g, BROKEN)) });
    r = run(r, { t: STEP.Explore, inv: R, match: { connecting: true }, drawn: [] } as Step);
    expect(card(gOf(r), loc(gOf(r), BROKEN)!).doom).toBe(1);
    r = yoth({
      supplies: supplies(R, "pickaxe"),
      prep: (g) => placeInvestigator(g, R, place(g, BROKEN)),
    });
    r = run(r, { t: STEP.Explore, inv: R, match: { connecting: true }, drawn: [] } as Step);
    expect(card(gOf(r), loc(gOf(r), BROKEN)!).doom).toBe(0);
  });

  it("Forked Path with a map: two connecting locations into play, you move to the one you choose", () => {
    let r = yoth({
      supplies: supplies(R, "map"),
      prep: (g) => {
        placeInvestigator(g, R, place(g, FORKED));
        // the deck: Steps of Yoth (no link), City and Hall (both link to the Forked Path)
        for (const id of pile(g, PILE.Exploration).slice()) moveCard(g, id, ZONE.SetAside);
        for (const c of [STEPS, CITY, HALL])
          moveCard(g, findByCode(g, c, [ZONE.SetAside])!.id, ZONE.Exploration);
      },
    });
    r = inject(r, () => {}, {
      t: STEP.Explore,
      inv: R,
      match: { connecting: true },
      drawn: [],
    } as Step);
    expect(r.state.pending?.options).toHaveLength(2);
    r = toTurn(pick(r, /Hall/), R);
    const g = gOf(r);
    expect(at(r)).toBe(HALL);
    expect(loc(g, CITY)).toBeDefined();
    expect(pile(g, PILE.Exploration).map((id) => card(g, id).code)).toEqual([STEPS]);
  });

  it("Bright Canyon: 1 damage on entering poisoned; with binoculars discover 2 clues, once per depth level", () => {
    let r = yoth({
      supplies: supplies(R, "binoculars"),
      prep: (g) => {
        const c = place(g, CANYON);
        setCounter(g, c, "clues", 4);
        placeInvestigator(g, R, c);
      },
    });
    const canyonAbility = (x: Result) =>
      (x.state.pending?.options ?? []).filter((o) => /discover 2 clues/.test(o.label));
    expect(canyonAbility(r)).toHaveLength(1);
    r = toTurn(pick(r, /discover 2 clues/), R);
    expect(inv(gOf(r), R).clues).toBe(2);
    expect(canyonAbility(r)).toHaveLength(0);
  });

  it("Yig: +6 per investigator health; no damage while a ready Serpent is with it, which gains alert and retaliate", () => {
    let yig = "";
    let warden = "";
    const g = gOf(
      yoth({
        invs: [R, D],
        prep: (game) => {
          yig = putEnemy(game, YIG, inv(game, R).location!);
          warden = putEnemy(game, PIT_WARDEN, inv(game, R).location!);
        },
      }),
    );
    expect(enemyStat(g, yig, "health")).toBe(6 + 12);
    expect(hasFlag(g, yig, "cannotBeDamaged")).toBe(true);
    expect(gainsKeyword(g, warden, "alert")).toBe(true);
    expect(gainsKeyword(g, warden, "retaliate")).toBe(true);
    // the Serpent exhausted: Yig can be damaged
    const g2 = gOf(
      mutate(
        yoth({
          invs: [R, D],
          prep: (game) => {
            yig = putEnemy(game, YIG, inv(game, R).location!);
            warden = putEnemy(game, PIT_WARDEN, inv(game, R).location!);
          },
        }),
        (game) => exhaust(game, warden),
      ),
    );
    expect(hasFlag(g2, yig, "cannotBeDamaged")).toBe(false);
  });

  it("Pit Warden: with Yig in play it spawns at Yig's location; otherwise into the pursuit area", () => {
    let warden = "";
    let r = yoth({
      prep: (g) => {
        warden = createCard(g, PIT_WARDEN, ZONE.Limbo);
      },
    });
    r = run(r, { t: STEP.Spawn, enemy: warden, inv: R } as Step);
    expect(card(gOf(r), warden).zone).toBe(ZONE.SetAside);
    expect(pursuit.get(gOf(r), warden)).toBe(true);
    let yigAt = "";
    r = yoth({
      prep: (g) => {
        yigAt = place(g, STEPS);
        putEnemy(g, YIG, yigAt);
        warden = createCard(g, PIT_WARDEN, ZONE.Limbo);
      },
    });
    r = run(r, { t: STEP.Spawn, enemy: warden, inv: R } as Step);
    expect(card(gOf(r), warden).location).toBe(yigAt);
  });

  it("Eater of the Depths: a random set-aside location into play, it spawns there; evade X, the depth", () => {
    let eater = "";
    let r = yoth({
      prep: (g) => {
        eater = createCard(g, EATER, ZONE.Limbo);
        scenarioCounter.set(g, "depth", 2);
      },
    });
    const before = codes(gOf(r), ZONE.Location).length;
    r = run(r, { t: STEP.Spawn, enemy: eater, inv: R } as Step);
    const g = gOf(r);
    expect(codes(g, ZONE.Location)).toHaveLength(before + 1);
    expect(card(g, card(g, eater).location!).code).not.toBe(at(r));
    expect(enemyStat(g, eater, "evade")).toBe(2);
  });

  it("Children of Valusia: each Serpent +1 fight and evade; one copy goes at the end of the round", () => {
    let warden = "";
    let child = "";
    let r = yoth({
      prep: (g) => {
        warden = putEnemy(g, PIT_WARDEN, inv(g, R).location!, R);
        child = createCard(g, "04299", ZONE.Limbo);
      },
    });
    r = run(r, { t: STEP.Revelation, card: child, inv: R } as unknown as Step);
    expect(card(gOf(r), child).zone).toBe(ZONE.Play);
    expect(enemyStat(gOf(r), warden, "fight")).toBe(5);
    expect(enemyStat(gOf(r), warden, "evade")).toBe(2);
    r = run(r, { t: STEP.Script, code: "04299", fn: "fade", ctx: { source: child } } as Step);
    expect(card(gOf(r), child).zone).toBe(ZONE.EncounterDiscard);
  });

  it("Lightless Shadow and Bathophobia: difficulty 1 plus the depth", () => {
    for (const [code, skill] of [
      ["04300", "agility"],
      ["04301", "willpower"],
    ] as const) {
      let id = "";
      let r = yoth({
        prep: (g) => {
          scenarioCounter.set(g, "depth", 3);
          id = createCard(g, code, ZONE.Limbo);
        },
      });
      r = run(r, { t: STEP.Revelation, card: id, inv: R } as unknown as Step);
      const t = lastTest(r)!;
      expect(t.skill).toBe(skill);
      expect(t.difficulty).toBe(4);
    }
  });

  it("Serpent's Ire: surge with no Serpent in pursuit; else the strongest spawns engaged and attacks on a failed test", () => {
    let warden = "";
    let ire = "";
    let r = yoth({
      bag: ["autoFail"],
      prep: (g) => {
        warden = createCard(g, PIT_WARDEN, ZONE.SetAside);
        pursuit.set(g, warden, true);
        ire = createCard(g, "04302", ZONE.Limbo);
      },
    });
    r = run(r, { t: STEP.Revelation, card: ire, inv: R } as unknown as Step);
    const g = gOf(r);
    expect(card(g, warden).zone).toBe(ZONE.Enemy);
    expect(card(g, warden).engagedWith).toBe(R);
    expect(lastTest(r)!.difficulty).toBe(4);
    expect(inv(g, R).damage + inv(g, R).horror).toBeGreaterThan(0);
  });

  it("Relic of Ages (Repossess the Past): a success removes 1 doom, once per game", () => {
    let relic = "";
    let r = yoth({
      bag: ["+1"],
      prep: (g) => {
        relic = createCard(g, RELIC, ZONE.Limbo, R);
        moveCard(g, relic, ZONE.Play);
        setCounter(g, currentAgenda(g)!, "doom", 2);
      },
    });
    r = until(pick(r, /Relic of Ages/), (x) => x.state.pending?.kind === "turn");
    expect(card(gOf(r), currentAgenda(gOf(r))!).doom).toBe(1);
    expect((r.state.pending?.options ?? []).some((o) => /Relic of Ages/.test(o.label))).toBe(false);
  });
});

// ---------- agendas ----------
describe("agendas", () => {
  it("The Sleeper's Pursuit: a set-aside Harbinger goes into pursuit (and, the fastest, spawns)", () => {
    let r = yoth({ log: { yigsFury: 3, harbingerAlive: true, harbinger_damage: 1 } });
    r = toTurn(effects(r, { op: "script", fn: "sleepersPursuit" }), R);
    const h = findByCode(gOf(r), HARBINGER, [ZONE.Enemy])!;
    expect(h.damage).toBe(1);
  });

  it("Yig Emerges: a set-aside Yig spawns where the investigators began", () => {
    let r = yoth();
    const start = startLocation.get(gOf(r));
    r = toTurn(effects(r, { op: "script", fn: "yigEmerges" }), R);
    expect(findByCode(gOf(r), YIG, [ZONE.Enemy])!.location).toBe(start);
  });

  it("Deep below the Earth: the scout without rope fails [combat]/[agility] (5): 1 physical trauma", () => {
    let r = yoth({ bag: ["autoFail"] });
    r = toTurn(effects(r, { op: "script", fn: "deepBelow" }), R);
    expect(inv(gOf(r), R).physicalTrauma).toBe(1);
    r = toTurn(
      effects(yoth({ bag: ["autoFail"], supplies: supplies(R, "rope") }), {
        op: "script",
        fn: "deepBelow",
      }),
      R,
    );
    expect(inv(gOf(r), R).physicalTrauma).toBe(0);
  });

  it("VENGEANCE: after the mythos doom, 1 encounter card per doom in play; everyone defeated is R1", () => {
    let r = yoth({ invs: [R, D], log: { yigsFury: 21 } });
    // The Serpents' Final Bite (6a) advances to VENGEANCE
    r = toTurn(
      inject(r, () => {}, { t: STEP.AdvanceAgenda } as Step),
      R,
    );
    const g = gOf(r);
    expect(card(g, currentAgenda(g)!).code).toBe("04284");
    const before = r.state.log.filter((e) => e.type === "draw" || /draws/.test(e.text)).length;
    r = mutate(r, (game) => setCounter(game, currentAgenda(game)!, "doom", 1));
    r = toTurn(
      inject(r, () => {}, { t: STEP.MythosPhase } as Step),
      R,
    );
    const drawn =
      r.state.log.filter((e) => e.type === "draw" || /draws/.test(e.text)).length - before;
    // 2 doom in play after the mythos doom: 2 more cards, then each investigator's own
    expect(drawn).toBeGreaterThanOrEqual(4);
    r = ended(
      inject(
        r,
        () => {},
        { t: STEP.Defeated, inv: R, by: "damage" } as Step,
        { t: STEP.Defeated, inv: D, by: "damage" } as Step,
      ),
    );
    expect(r.state.resolution).toBe("R1");
    expect(countEntry.get(gOf(r), ["hidden", "finalDepth"])).toBe(1);
  });
});

// ---------- 8.5 the end and the flow ----------
describe("the end", () => {
  it("no resolution before VENGEANCE; the depth and the Harbinger written", () => {
    let r = yoth({ log: { yigsFury: 3, harbingerAlive: true, harbinger_damage: 1 } });
    r = mutate(r, (g) => {
      setCounter(g, findByCode(g, HARBINGER, [ZONE.SetAside])!.id, "damage", 3);
      scenarioCounter.set(g, "depth", 3);
    });
    r = ended(inject(r, () => {}, { t: STEP.Defeated, inv: R, by: "damage" } as Step));
    expect(r.state.resolution).toBe("none");
    expect(countEntry.get(gOf(r), ["hidden", "finalDepth"])).toBe(3);
    expect(countEntry.get(gOf(r), ["tfa", "harbinger_damage"])).toBe(2);
    expect(logEntry.get(gOf(r), ["hidden", "harbingerKilled"])).toBeUndefined();
  });

  it("the flow: the fall branches read the depth count; all killed when no investigator is active", () => {
    const flow = db.flows["the-forgotten-age"];
    const depthStep = flow.steps["the-depths-of-yoth:check_final_depth#1"];
    expect(depthStep).toMatchObject({
      condition: { kind: "logCount", id: "finalDepth", section: "hidden" },
    });
    const killed = flow.steps["the-depths-of-yoth:check_all_killed"];
    if (killed.kind !== "branch") throw new Error("not a branch");
    const camp = (status: "active" | "killed") =>
      ({
        investigators: [{ code: R, status }],
        log: {},
        flow: { data: {} },
      }) as unknown as CampaignState;
    expect(flowTest(db, camp("killed"), killed.condition)).toBe(true);
    expect(flowTest(db, camp("active"), killed.condition)).toBe(false);
  });
});
