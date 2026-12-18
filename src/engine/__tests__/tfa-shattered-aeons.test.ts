/** Shattered Aeons (campaign-the-forgotten-age, group 9): setup, tokens, the map, cards, the acts' versions, the end. */
import { beforeAll, describe, expect, it } from "vitest";
import { loadPack } from "../../content";
import type { ChaosToken, Difficulty } from "../../content/schema";
import type { Result } from "../index";
import { db, gOf, mutate, options, pick, putEnemy } from "../kits/testkit";
import { game, inject, inPlay, lastTest, move, toTurn, until, use } from "../kits/driver";
import {
  card,
  currentAct,
  currentAgenda,
  inv,
  pile,
  placeInvestigator,
  reveal,
  setController,
  setCounter,
  type GameContext,
} from "../context";
import { cardsIn, connections, enemyStat, findByCode, hasFlag, poisoned, shroud } from "../queries";
import { createCard, moveCard } from "../movement";
import { invStateIn } from "../world/store";
import { STEP } from "../steps/step";
import { PILE, ZONE } from "../world/constants";
import { countEntry, gainedVengeance } from "../world/flags";
import type { InvId, Step } from "../world/types";

beforeAll(async () => {
  await loadPack("tfa");
});

const R = "01001"; // Roland: willpower 3, intellect 3, combat 4, agility 2
const D = "01002"; // Daisy
const NEXUS = "04324";
const YUGGOTH = "04327";
const SHORES = "04328";
const CITY = "04329";
const POCKET = "04330";
const NEW_YORK = "04331";
const MU = "04332";
const ATLANTIS = "04333";
const PNAKOTUS = "04334";
const VALUSIA = "04335";
const PLATEAU = "04336";
const ICHTACA = "04325";
const ALEJANDRO = "04326";
const FORMLESS = "04337";
const DEVOURER = "04338";
const SHATTERED_AGES = "04339";
const BETWEEN_WORLDS = "04340";
const WRACKED = "04341";
const CREEPING = "04342";
const RELIC = "04343";
const REPOSSESS = "04303";
const CULTIST = "04095"; // Brotherhood Cultist
const BROOD = "04083"; // Brood of Yig, a Serpent
const TEAR = "04090"; // A Tear in Time, a Hex
const GHOUL = "01160";
const ACOLYTE = "01169"; // Spawn - any empty location
const HARBINGER = "04062";
const [WORLDS_BEYOND, SEARCH, YITHIAN, MEND, PARADISE, TIMELOCK] = [
  "04318",
  "04319",
  "04320",
  "04321",
  "04322",
  "04323",
];

interface Opts {
  invs?: InvId[];
  bag?: ChaosToken[];
  difficulty?: Difficulty;
  prep?: (game: GameContext) => void;
  log?: Record<string, unknown>;
}
const sa = ({ invs = [R], bag = ["0"], difficulty = "standard", prep, log = {} }: Opts = {}) =>
  game({
    scenario: "shattered-aeons",
    investigators: invs,
    bag,
    prep,
    extra: { campaignId: "the-forgotten-age", campaignLog: log, difficulty },
  });

const codesIn = (r: Result, zone: (typeof PILE)[keyof typeof PILE]) =>
  pile(gOf(r), zone).map((id) => card(gOf(r), id).code);
const loc = (game: GameContext, code: string) => findByCode(game, code, [ZONE.Location])?.id;
const at = (r: Result, who = R) => card(gOf(r), inv(gOf(r), who).location!).code;
/** a location of the scenario in play, revealed, with no clues */
const put = (game: GameContext, code: string) => {
  const c = findByCode(game, code, [ZONE.SetAside, ZONE.Exploration, ZONE.EncounterDeck])!;
  moveCard(game, c.id, ZONE.Location);
  reveal(game, c.id);
  setCounter(game, c.id, "clues", 0);
  return c.id;
};
/** the investigator at a location put into play */
const stand = (game: GameContext, code: string, who = R) => {
  const id = loc(game, code) ?? put(game, code);
  placeInvestigator(game, who, id);
  return id;
};
/** the act deck turned to the act of `code` */
const toAct = (game: GameContext, code: string) => {
  moveCard(game, currentAct(game)!, ZONE.Removed);
  for (const id of pile(game, PILE.ActDeck).slice()) {
    if (card(game, id).code === code) break;
    moveCard(game, id, ZONE.Removed);
  }
  moveCard(game, findByCode(game, code, [ZONE.ActDeck, ZONE.SetAside])!.id, ZONE.Act);
};
/** the encounter Relic of Ages under the investigator's control */
const holdRelic = (game: GameContext, who = R, code = RELIC) => {
  const set = findByCode(game, code, [ZONE.SetAside]);
  const id = set?.id ?? inPlay(game, who, code);
  moveCard(game, id, ZONE.Play);
  setController(game, id, who);
  return id;
};
const testOf = (skill: "willpower" | "intellect", difficulty = 0): Step => ({
  t: STEP.Eff,
  effect: { op: "skillTest", skill, difficulty },
  ctx: { you: R, source: null },
});
const run = (r: Result, ...steps: Step[]) =>
  toTurn(
    inject(r, () => {}, ...steps),
    R,
  );
const script = (fn: string, source: string | null, you: InvId = R): Step => ({
  t: STEP.Effects,
  effects: [{ op: "script", fn }],
  ctx: { you, source },
});
const mods = (r: Result) =>
  (r.state.log.findLast((e) => e.type === "testResult")!.data as { tokenMods: number[] }).tokenMods;
const ended = (r: Result) => until(r, (x) => !x.state.pending);
const setsIn = (r: Result) =>
  new Set(
    [...codesIn(r, PILE.EncounterDeck), ...cardsIn(gOf(r), ZONE.SetAside).map((c) => c.code)].map(
      (c) => db.cards[c].encounterSet,
    ),
  );
/** a card of the encounter deck drawn by Roland */
const draw = (r: Result, code: string) =>
  run(
    mutate(r, (g) => {
      const c = findByCode(g, code, [ZONE.EncounterDeck, ZONE.SetAside, ZONE.Exploration]);
      const id = c?.id ?? createCard(g, code, ZONE.EncounterDeck);
      moveCard(g, id, ZONE.EncounterDeck, { top: true });
    }),
    { t: STEP.DrawEncounter, inv: R } as Step,
  );

// ---------- 9.2 setup ----------
describe("setup", () => {
  it("the Nexus of N'kai in play, everyone there; the acts and agendas", () => {
    const r = sa({ invs: [R, D] });
    const g = gOf(r);
    expect(cardsIn(g, ZONE.Location).map((l) => l.code)).toEqual([NEXUS]);
    expect([at(r, R), at(r, D)]).toEqual([NEXUS, NEXUS]);
    expect(card(g, currentAct(g)!).code).toBe(WORLDS_BEYOND);
    expect(codesIn(r, PILE.ActDeck)).toEqual([SEARCH, YITHIAN, MEND]);
    expect(codesIn(r, PILE.AgendaDeck)).toEqual(["04316", "04317"]);
  });

  it("set aside: Ichtaca, Alejandro, Formless Spawn, the Relic, A Pocket in Time, the Shattered six, acts 4a", () => {
    const aside = cardsIn(gOf(sa()), ZONE.SetAside).map((c) => c.code);
    for (const c of [ICHTACA, ALEJANDRO, FORMLESS, RELIC, POCKET, PARADISE, TIMELOCK])
      expect(aside, c).toContain(c);
    for (const c of [NEW_YORK, MU, ATLANTIS, PNAKOTUS, VALUSIA, PLATEAU])
      expect(aside, c).toContain(c);
  });

  it("the exploration deck: Yuggoth, Shores, City and one Wracked by Time, Between Worlds and Ancient Evils", () => {
    const deck = codesIn(sa(), PILE.Exploration).sort();
    expect(deck).toEqual([YUGGOTH, SHORES, CITY, WRACKED, BETWEEN_WORLDS, "01166"].sort());
  });

  it("the sets by the bag: more tablets Agents of Yig, more cultists the Dark Cult, equal both", () => {
    const sets = (bag: ChaosToken[]) => setsIn(sa({ bag }));
    let s = sets(["tablet", "tablet", "cultist"]);
    expect([s.has("agents_of_yig"), s.has("pentagram")]).toEqual([true, false]);
    s = sets(["cultist", "cultist", "tablet"]);
    expect([s.has("agents_of_yig"), s.has("pentagram")]).toEqual([false, true]);
    s = sets(["cultist", "tablet"]);
    expect([s.has("agents_of_yig"), s.has("pentagram")]).toEqual([true, true]);
  });

  it("the braziers unlit: each opening hand holds 2 fewer cards", () => {
    const n = (log: Record<string, unknown>) => inv(gOf(sa({ log })), R).hand.length;
    expect(n({ braziersRemainUnlit: true })).toBe(n({}) - 2);
  });

  it("Yig's Fury: for every 10, the lead's top card facedown in the victory display with Vengeance 1", () => {
    const g = gOf(sa({ log: { yigsFury: 23 } }));
    const v = cardsIn(g, ZONE.Victory);
    expect(v.length).toBe(2);
    for (const c of v) {
      expect(c.owner).toBe(R);
      expect(gainedVengeance.get(g, c.id)).toBe(1);
    }
    expect(cardsIn(gOf(sa({ log: { yigsFury: 9 } })), ZONE.Victory)).toEqual([]);
  });
});

// ---------- 9.2 the map ----------
describe("the map", () => {
  it("the scans' symbols: Nexus to the Otherworld, Pocket between Nexus and the Shattered", () => {
    const r = sa({
      prep: (g) => {
        for (const c of [YUGGOTH, POCKET, MU, PLATEAU]) put(g, c);
      },
    });
    const g = gOf(r);
    const links = (c: string) =>
      connections(g, loc(g, c)!)
        .map((x) => card(g, x).code)
        .sort();
    expect(links(NEXUS)).toEqual([YUGGOTH, POCKET].sort());
    expect(links(YUGGOTH)).toEqual([NEXUS]);
    expect(links(POCKET)).toEqual([NEXUS, MU, PLATEAU].sort());
    expect(links(MU)).toEqual([POCKET]);
  });
});

// ---------- 9.3 tokens ----------
describe("chaos tokens", () => {
  const reveal1 = (
    token: ChaosToken,
    d: Difficulty,
    prep?: (game: GameContext) => void,
    diff = 0,
  ) => run(sa({ bag: [token], difficulty: d, prep }), testOf("willpower", diff));
  const relicHere = (game: GameContext) => {
    const relic = findByCode(game, RELIC, [ZONE.SetAside])!;
    moveCard(game, relic.id, ZONE.Attached, { location: loc(game, NEXUS)! });
  };

  for (const [d, base, more] of [
    ["easy", -2, -4],
    ["standard", -2, -4],
    ["hard", -3, -5],
    ["expert", -3, -5],
  ] as const)
    it(`${d}: skull ${base}, ${more} with the Relic of Ages at your location`, () => {
      expect(mods(reveal1("skull", d))).toEqual([base]);
      expect(mods(reveal1("skull", d, relicHere))).toEqual([more]);
      expect(mods(reveal1("cultist", d))).toEqual([base]);
      expect(mods(reveal1("tablet", d))).toEqual([base]);
      expect(mods(reveal1("elderThing", d))).toEqual([base]);
    });

  for (const d of ["easy", "standard"] as const)
    describe(d, () => {
      it("cultist: 1 doom on the nearest Cultist unless the test succeeded by 1", () => {
        const cultists = (game: GameContext) => {
          putEnemy(game, CULTIST, loc(game, NEXUS)!);
          putEnemy(game, CULTIST, put(game, POCKET));
        };
        // willpower 3 − 2 = 1 against 1: succeeds by 0
        let r = reveal1("cultist", d, cultists, 1);
        expect(cardsIn(gOf(r), ZONE.Enemy).map((e) => e.doom)).toEqual([1, 0]);
        r = reveal1("cultist", d, cultists, 0);
        expect(cardsIn(gOf(r), ZONE.Enemy).map((e) => e.doom)).toEqual([0, 0]);
      });
      it("tablet: an automatic failure when poisoned", () => {
        let r = sa({ bag: ["tablet"], difficulty: d });
        r = run(r, {
          t: STEP.Eff,
          effect: { op: "poison" },
          ctx: { you: R, source: null },
        } as Step);
        expect(poisoned(gOf(r), R)).toBe(true);
        r = run(r, testOf("willpower", -10));
        expect(lastTest(r)!.success).toBe(false);
      });
      it("elder thing: a failure shuffles the topmost Hex of the encounter discard pile into the exploration deck", () => {
        const hexOnDiscard = (game: GameContext) => {
          moveCard(game, findByCode(game, TEAR, [ZONE.EncounterDeck])!.id, ZONE.EncounterDiscard);
        };
        let r = reveal1("elderThing", d, hexOnDiscard, -10);
        expect(codesIn(r, PILE.Exploration)).not.toContain(TEAR);
        r = reveal1("elderThing", d, hexOnDiscard, 5);
        expect(codesIn(r, PILE.Exploration)).toContain(TEAR);
        expect(codesIn(r, PILE.EncounterDiscard)).not.toContain(TEAR);
      });
    });

  for (const d of ["hard", "expert"] as const)
    describe(d, () => {
      it("cultist: 1 doom on each Cultist", () => {
        const r = reveal1(
          "cultist",
          d,
          (g) => {
            putEnemy(g, CULTIST, loc(g, NEXUS)!);
            putEnemy(g, CULTIST, put(g, POCKET));
          },
          5,
        );
        expect(cardsIn(gOf(r), ZONE.Enemy).map((e) => e.doom)).toEqual([1, 1]);
      });
      it("tablet: a failure, not poisoned, puts a Poisoned into play", () => {
        const r = reveal1("tablet", d, undefined, 5);
        expect(poisoned(gOf(r), R)).toBe(true);
      });
      it("elder thing: the Hex goes into the exploration deck even on a success", () => {
        const r = reveal1(
          "elderThing",
          d,
          (g) => {
            moveCard(g, findByCode(g, TEAR, [ZONE.EncounterDeck])!.id, ZONE.EncounterDiscard);
          },
          -10,
        );
        expect(lastTest(r)!.success).toBe(true);
        expect(codesIn(r, PILE.Exploration)).toContain(TEAR);
      });
    });

  it("the reference card's lines are all real (tokensReal)", async () => {
    const { tokensReal } = await import("../../content/implemented");
    expect(tokensReal(db, "shattered-aeons")).toBe(true);
  });
});

// ---------- 9.1 / 9.4 the locations ----------
describe("the locations", () => {
  it("Nexus of N'kai: moving in from an Otherworld location, 1 horror per clue on it (Between Worlds)", () => {
    let r = sa({ bag: ["0"] });
    const bw = findByCode(gOf(r), BETWEEN_WORLDS, [ZONE.Exploration])!.id;
    r = run(
      mutate(r, (g) => moveCard(g, bw, ZONE.Limbo)),
      script("betweenWorlds", bw),
    );
    const g = gOf(r);
    expect(card(g, bw).zone).toBe(ZONE.Location);
    expect(inv(g, R).location).toBe(bw);
    expect(card(g, bw).clues).toBe(1);
    expect(shroud(g, bw)).toBe(3);
    expect(connections(g, bw)).toEqual([loc(g, NEXUS)]);
    const horror = inv(g, R).horror;
    r = toTurn(move(r, NEXUS), R);
    expect(inv(gOf(r), R).horror).toBe(horror + 1);
  });

  it("Between Worlds: at the end of the round, 1 damage and 1 horror to each investigator there; empty, it is discarded", () => {
    let r = sa();
    const bw = findByCode(gOf(r), BETWEEN_WORLDS, [ZONE.Exploration])!.id;
    r = run(
      mutate(r, (g) => moveCard(g, bw, ZONE.Limbo)),
      script("betweenWorlds", bw),
    );
    // moving in from the Nexus: 1 horror for its clue
    expect([inv(gOf(r), R).damage, inv(gOf(r), R).horror]).toEqual([0, 1]);
    r = run(r, script("betweenWorldsEnds", bw));
    expect([inv(gOf(r), R).damage, inv(gOf(r), R).horror]).toEqual([1, 2]);
    r = mutate(r, (g) => placeInvestigator(g, R, loc(g, NEXUS)!));
    r = run(r, script("betweenWorldsEnds", bw));
    expect(card(gOf(r), bw).zone).toBe(ZONE.EncounterDiscard);
  });

  it("A Pocket in Time: moving to a Shattered location, 1 damage per clue on it", () => {
    let r = sa({
      prep: (g) => {
        stand(g, POCKET);
        setCounter(g, put(g, MU), "clues", 2);
      },
    });
    r = toTurn(move(r, MU), R);
    expect(inv(gOf(r), R).damage).toBe(2);
    expect(at(r)).toBe(MU);
  });

  it("Mu: the first symbol revealed during a test there gains 'reveal another token'", () => {
    const bag: ChaosToken[] = ["skull", "cultist", "tablet"];
    let r = run(sa({ bag, prep: (g) => void stand(g, MU) }), testOf("willpower", -10));
    expect(lastTest(r)!.tokens).toHaveLength(2);
    r = run(sa({ bag }), testOf("willpower", -10));
    expect(lastTest(r)!.tokens).toHaveLength(1);
  });

  it("Atlantis: 1 doom for each auto-fail revealed anywhere; at 3 it sinks with its enemies", () => {
    let r = sa({ bag: ["autoFail"], prep: (g) => void put(g, ATLANTIS) });
    r = run(r, testOf("willpower"));
    const atl = loc(gOf(r), ATLANTIS)!;
    expect(card(gOf(r), atl).doom).toBe(1);
    r = mutate(r, (g) => {
      setCounter(g, atl, "doom", 2);
      putEnemy(g, GHOUL, atl);
    });
    r = run(r, testOf("willpower"));
    expect(card(gOf(r), atl).zone).toBe(ZONE.Removed);
    expect(findByCode(gOf(r), GHOUL, [ZONE.Enemy])).toBeUndefined();
  });

  it("Plateau of Leng: an elder thing revealed during a test there, 1 horror", () => {
    const r = run(
      sa({ bag: ["elderThing"], prep: (g) => void stand(g, PLATEAU) }),
      testOf("willpower", -10),
    );
    expect(inv(gOf(r), R).horror).toBe(1);
  });

  it("Pnakotus: with 3 tablets in the bag, discover all its clues and draw that many; once per game for the group", () => {
    let r = sa({
      bag: ["tablet", "tablet", "tablet"],
      prep: (g) => setCounter(g, stand(g, PNAKOTUS), "clues", 2),
    });
    const hand = inv(gOf(r), R).hand.length;
    r = toTurn(use(r, PNAKOTUS), R);
    expect(inv(gOf(r), R).clues).toBe(2);
    expect(inv(gOf(r), R).hand.length).toBe(hand + 2);
    r = mutate(r, (g) => setCounter(g, loc(g, PNAKOTUS)!, "clues", 2));
    expect(options(r).some((o) => /Pnakotus: discover/.test(o))).toBe(false);
    // two tablets: not offered
    r = sa({ bag: ["tablet", "tablet"], prep: (g) => void stand(g, PNAKOTUS) });
    expect(options(r).some((o) => /Pnakotus: discover/.test(o))).toBe(false);
  });

  it("Valusia: with 3 cultists in the bag, heal 2 damage and 2 horror; its shroud is 0 for the rest of the game", () => {
    let r = sa({
      bag: ["cultist", "cultist", "cultist"],
      prep: (g) => {
        stand(g, VALUSIA);
        invStateIn(g.s, R).damage = 2;
        invStateIn(g.s, R).horror = 2;
      },
    });
    r = toTurn(use(r, VALUSIA), R);
    const g = gOf(r);
    expect([inv(g, R).damage, inv(g, R).horror]).toEqual([0, 0]);
    expect(shroud(g, loc(g, VALUSIA)!)).toBe(0);
  });

  it("Yuggoth: flip a clue on it to doom and draw 1 card", () => {
    let r = sa({ prep: (g) => setCounter(g, stand(g, YUGGOTH), "clues", 1) });
    const hand = inv(gOf(r), R).hand.length;
    r = toTurn(use(r, YUGGOTH), R);
    const y = loc(gOf(r), YUGGOTH)!;
    expect([card(gOf(r), y).clues, card(gOf(r), y).doom]).toEqual([0, 1]);
    expect(inv(gOf(r), R).hand.length).toBe(hand + 1);
  });

  it("Shores of R'lyeh: +1 shroud per doom on it and on each card in it", () => {
    const r = sa({ prep: (g) => void put(g, SHORES) });
    const g = gOf(r);
    const s = loc(g, SHORES)!;
    const base = shroud(g, s);
    setCounter(g, s, "doom", 1);
    setCounter(g, putEnemy(g, CULTIST, s), "doom", 2);
    expect(shroud(g, s)).toBe(base + 3);
  });

  it("City of the Unseen: doom on a Cultist there gets 1 more", () => {
    const r = run(
      sa({
        prep: (g) => {
          putEnemy(g, CULTIST, stand(g, CITY));
        },
      }),
      {
        t: STEP.Eff,
        effect: { op: "placeDoom", amount: 1, on: "nearestCultist" },
        ctx: { you: R, source: null },
      } as Step,
    );
    expect(findByCode(gOf(r), CULTIST, [ZONE.Enemy])!.doom).toBe(2);
  });

  it("Ruins of New York: the lead's top card as a facedown Flying Polyp here (2 with 3+ investigators)", () => {
    let r = sa({ prep: (g) => void put(g, NEW_YORK) });
    const top = inv(gOf(r), R).deck[0];
    r = run(r, script("flyingPolyps", loc(gOf(r), NEW_YORK)!));
    const g = gOf(r);
    expect(card(g, top).zone).toBe(ZONE.Enemy);
    expect(card(g, top).location).toBe(loc(g, NEW_YORK));
    expect(enemyStat(g, top, "fight")).toBe(2);
    expect(enemyStat(g, top, "health")).toBe(2);
    expect(enemyStat(g, top, "evade")).toBe(2);
    expect(enemyStat(g, top, "damage")).toBe(1);
    expect(g.db.cards[card(g, top).code].type).not.toBe("enemy");
  });
});

// ---------- 9.4 enemies and treacheries ----------
describe("enemies and treacheries", () => {
  it("Formless Spawn: +1 fight and evade per doom in the Nexus; Creeping Darkness adds doom and health", () => {
    let r = sa({ prep: (g) => void putEnemy(g, FORMLESS, loc(g, NEXUS)!) });
    const f = findByCode(gOf(r), FORMLESS, [ZONE.Enemy])!.id;
    const fight = enemyStat(gOf(r), f, "fight");
    const health = enemyStat(gOf(r), f, "health");
    expect(hasFlag(gOf(r), f, "cannotMove")).toBe(true);
    r = mutate(r, (g) => setCounter(g, loc(g, NEXUS)!, "doom", 2));
    expect(enemyStat(gOf(r), f, "fight")).toBe(fight + 2);
    r = draw(r, CREEPING);
    const cd = findByCode(gOf(r), CREEPING, [ZONE.Attached])!;
    expect(cd.location).toBe(loc(gOf(r), NEXUS));
    expect(cd.doom).toBe(1);
    expect(enemyStat(gOf(r), f, "fight")).toBe(fight + 3);
    expect(enemyStat(gOf(r), f, "health")).toBe(health + 1);
  });

  it("Temporal Devourer: spawns at the farthest Shattered location and places a clue there; with none, it surges", () => {
    let r = sa({
      prep: (g) => {
        put(g, POCKET);
        put(g, MU);
      },
    });
    const dev = findByCode(gOf(r), DEVOURER, [ZONE.EncounterDeck])!.id;
    r = run(
      mutate(r, (g) => moveCard(g, dev, ZONE.Limbo)),
      {
        t: STEP.Spawn,
        enemy: dev,
        inv: R,
      } as Step,
    );
    expect(card(gOf(r), dev).location).toBe(loc(gOf(r), MU));
    expect(card(gOf(r), loc(gOf(r), MU)!).clues).toBe(1);
    r = sa();
    const dev2 = findByCode(gOf(r), DEVOURER, [ZONE.EncounterDeck])!.id;
    r = mutate(r, (g) => moveCard(g, dev2, ZONE.Limbo));
    r = inject(r, () => {}, { t: STEP.Spawn, enemy: dev2, inv: R } as Step);
    expect(card(gOf(r), dev2).location).toBe(loc(gOf(r), NEXUS));
  });

  it("Shattered Ages: a failure places 1 clue on each location but the Nexus", () => {
    let r = sa({ bag: ["autoFail"], prep: (g) => void put(g, MU) });
    const nexus = card(gOf(r), loc(gOf(r), NEXUS)!).clues;
    r = draw(r, SHATTERED_AGES);
    const g = gOf(r);
    expect(card(g, loc(g, MU)!).clues).toBe(1);
    expect(card(g, loc(g, NEXUS)!).clues).toBe(nexus);
  });

  it("Wracked by Time: you and each investigator at a Shattered location test; a failure is 2 damage", () => {
    let r = sa({
      invs: [R, D],
      bag: ["autoFail"],
      prep: (g) => {
        setCounter(g, loc(g, NEXUS)!, "clues", 0);
        stand(g, MU, D);
      },
    });
    r = draw(r, WRACKED);
    r = toTurn(r, R);
    expect(inv(gOf(r), R).damage).toBe(2);
    expect(inv(gOf(r), D).damage).toBe(2);
  });

  it("Relic of Ages: a treachery resolved while exploring goes back into the exploration deck", () => {
    let r = sa({
      bag: ["autoFail"],
      prep: (g) => {
        holdRelic(g);
        for (const id of pile(g, PILE.Exploration).slice()) moveCard(g, id, ZONE.SetAside);
        moveCard(g, findByCode(g, SHATTERED_AGES, [ZONE.EncounterDeck])!.id, ZONE.Exploration);
      },
    });
    r = toTurn(use(r, NEXUS, 2), R);
    expect(codesIn(r, PILE.Exploration)).toEqual([SHATTERED_AGES]);
  });
});

// ---------- 9.4 the agendas ----------
describe("the agendas", () => {
  it("the Relic's holder eliminated: agenda 3b (R4)", () => {
    let r = sa({ invs: [R, D], prep: (g) => void holdRelic(g) });
    r = ended(inject(r, () => {}, { t: STEP.Defeated, inv: R, by: "effect" } as Step));
    expect(r.state.resolution).toBe("R4");
  });

  it("someone else eliminated: the scenario goes on", () => {
    let r = sa({ invs: [R, D], prep: (g) => void holdRelic(g) });
    r = toTurn(
      inject(r, () => {}, { t: STEP.Defeated, inv: D, by: "effect" } as Step),
      R,
    );
    expect(r.state.resolution ?? null).toBeNull();
  });

  it("The Spawn of N'Kai: Formless Spawn in the Nexus, the agenda in the victory display with Vengeance 1", () => {
    let r = sa();
    r = run(r, script("spawnOfNkai", currentAgenda(gOf(r))!));
    const g = gOf(r);
    const f = findByCode(g, FORMLESS, [ZONE.Enemy])!;
    expect(f.location).toBe(loc(g, NEXUS));
    const a = findByCode(g, "04315", [ZONE.Victory])!;
    expect(gainedVengeance.get(g, a.id)).toBe(1);
  });

  it("The Nexus Falters: 2 doom on the Nexus with Formless Spawn in play", () => {
    let r = sa({ prep: (g) => void putEnemy(g, FORMLESS, loc(g, NEXUS)!) });
    r = run(r, script("nexusFalters", pile(gOf(r), PILE.AgendaDeck)[0]));
    expect(card(gOf(r), loc(gOf(r), NEXUS)!).doom).toBe(2);
  });
});

// ---------- 9.4 / 9.5 the acts ----------
describe("the acts", () => {
  it("Worlds Beyond: an enemy spawning at an empty location, with none, takes the first location of the exploration deck", () => {
    let r = sa({
      prep: (g) => {
        for (const id of pile(g, PILE.Exploration).slice())
          if (card(g, id).code !== SHORES) moveCard(g, id, ZONE.SetAside);
      },
    });
    let id = "";
    r = mutate(r, (g) => void (id = createCard(g, ACOLYTE, ZONE.Limbo)));
    r = run(r, { t: STEP.Spawn, enemy: id, inv: R } as Step);
    const g = gOf(r);
    expect(card(g, id).location).toBe(loc(g, SHORES));
    expect(codesIn(r, PILE.Exploration)).toEqual([]);
  });

  it("Search for the Brotherhood: entering A Pocket in Time advances; the Shattered six go into the exploration deck", () => {
    let r = sa({
      prep: (g) => {
        toAct(g, SEARCH);
        put(g, POCKET);
      },
    });
    r = run(r, { t: STEP.Arrive, inv: R, to: loc(gOf(r), POCKET)! } as Step);
    const g = gOf(r);
    expect(card(g, currentAct(g)!).code).toBe(YITHIAN);
    const deck = codesIn(r, PILE.Exploration);
    for (const c of [NEW_YORK, MU, ATLANTIS, PNAKOTUS, VALUSIA, PLATEAU])
      expect(deck, c).toContain(c);
  });

  it("Gateways to Other Times with the relic missing: the Relic attached to A Pocket in Time", () => {
    const r = run(
      sa({ log: { relicIsMissing: true }, prep: (g) => void put(g, POCKET) }),
      script("gatewaysToOtherTimes", null),
    );
    const relic = findByCode(gOf(r), RELIC, [ZONE.Attached])!;
    expect(relic.location).toBe(loc(gOf(r), POCKET));
  });

  it("The Yithian Relic: take the attached Relic, advance; Ichtaca and Alejandro spawn if set against you", () => {
    let r = sa({
      log: { relicIsMissing: true, ichtacaSetAgainst: true, alejandroSetAgainst: true },
      prep: (g) => {
        toAct(g, YITHIAN);
        const p = stand(g, POCKET);
        moveCard(g, findByCode(g, RELIC, [ZONE.SetAside])!.id, ZONE.Attached, { location: p });
      },
    });
    r = toTurn(use(r, YITHIAN, 1), R);
    const g = gOf(r);
    expect(findByCode(g, RELIC, [ZONE.Play])!.controller).toBe(R);
    expect(card(g, currentAct(g)!).code).toBe(MEND);
    expect(findByCode(g, ICHTACA, [ZONE.Enemy])!.location).toBe(loc(g, NEXUS));
    expect(findByCode(g, ALEJANDRO, [ZONE.Enemy])!.location).toBe(loc(g, POCKET));
  });

  it("The Relic is the Key: the Relic leaving play returns its locations and resets the act deck to 3a", () => {
    let r = sa({
      prep: (g) => {
        toAct(g, YITHIAN);
        holdRelic(g);
      },
    });
    r = run(r, { t: STEP.CheckObjectives } as Step);
    expect(card(gOf(r), currentAct(gOf(r))!).code).toBe(MEND);
    r = run(
      mutate(r, (g) => moveCard(g, findByCode(g, RELIC, [ZONE.Play])!.id, ZONE.EncounterDiscard)),
      { t: STEP.CheckObjectives } as Step,
    );
    expect(card(gOf(r), currentAct(gOf(r))!).code).toBe(YITHIAN);
  });

  it("Mend the Shatter: attach your clue-less Shattered location to the Relic; everyone there to the Pocket", () => {
    let r = sa({
      prep: (g) => {
        toAct(g, MEND);
        holdRelic(g);
        put(g, POCKET);
        stand(g, MU);
        putEnemy(g, GHOUL, loc(g, MU)!, null);
      },
    });
    r = toTurn(use(r, MEND), R);
    const g = gOf(r);
    expect(at(r)).toBe(POCKET);
    expect(loc(g, MU)).toBeUndefined();
    expect(findByCode(g, GHOUL, [ZONE.Enemy])!.location).toBe(loc(g, POCKET));
    expect(card(g, currentAct(g)!).code).toBe(MEND);
  });

  it("It Is Done: R1 with the Unleash the Timestream Relic, the Shattered locations to the victory display", () => {
    let r = sa({
      prep: (g) => {
        toAct(g, MEND);
        holdRelic(g);
        put(g, POCKET);
        stand(g, MU);
      },
    });
    r = toTurn(use(r, MEND), R);
    r = mutate(r, (g) => stand(g, VALUSIA));
    r = ended(use(r, MEND));
    expect(r.state.resolution).toBe("R1");
    const v = cardsIn(gOf(r), ZONE.Victory).map((c) => c.code);
    expect(v).toContain(MU);
    expect(v).toContain(VALUSIA);
  });

  it("It Is Done: R5 with Repossess the Past", () => {
    const r = ended(
      inject(
        sa({
          prep: (g) => {
            toAct(g, MEND);
            holdRelic(g, R, REPOSSESS);
          },
        }),
        () => {},
        script("itIsDone", null),
      ),
    );
    expect(r.state.resolution).toBe("R5");
  });

  it("Ichtaca's parley: a cultist succeeds; accepting Yig's Mercy makes Paradise Lost the act, Serpents spare you", () => {
    let r = sa({
      bag: ["cultist"],
      prep: (g) => {
        toAct(g, MEND);
        putEnemy(g, ICHTACA, loc(g, NEXUS)!, null);
        putEnemy(g, BROOD, loc(g, NEXUS)!, null);
      },
    });
    r = until(use(r, ICHTACA), (x) => options(x).some((o) => /I accept/.test(o)));
    r = toTurn(pick(r, /I accept/), R);
    const g = gOf(r);
    expect(card(g, currentAct(g)!).code).toBe(PARADISE);
    expect(findByCode(g, MEND, [ZONE.Removed])).toBeDefined();
    const brood = findByCode(g, BROOD, [ZONE.Enemy])!.id;
    expect(hasFlag(g, brood, "cannotMakeAttacks")).toBe(true);
    expect(options(r).some((o) => /Alejandro Vela: parley/.test(o))).toBe(false);
  });

  it("Yig's Mercy with 16 Yig's Fury: Ichtaca refuses and turns back over", () => {
    let r = sa({
      bag: ["cultist"],
      log: { yigsFury: 16 },
      prep: (g) => {
        toAct(g, MEND);
        putEnemy(g, ICHTACA, loc(g, NEXUS)!, null);
      },
    });
    r = toTurn(use(r, ICHTACA), R);
    const g = gOf(r);
    expect(findByCode(g, ICHTACA, [ZONE.Enemy])).toBeDefined();
    expect(card(g, currentAct(g)!).code).toBe(MEND);
  });

  it("Another Way refused: Alejandro turns back exhausted, never to be parleyed with again", () => {
    let r = sa({
      bag: ["tablet"],
      prep: (g) => {
        toAct(g, MEND);
        putEnemy(g, ALEJANDRO, loc(g, NEXUS)!, null);
      },
    });
    r = until(use(r, ALEJANDRO), (x) => options(x).some((o) => /turn my back/.test(o)));
    r = toTurn(pick(r, /turn my back/), R);
    const g = gOf(r);
    const a = findByCode(g, ALEJANDRO, [ZONE.Enemy])!;
    expect(a.exhausted).toBe(true);
    expect(a.engagedWith).toBeNull();
    expect(options(r).some((o) => /Alejandro Vela: parley/.test(o))).toBe(false);
  });

  it("Timelock: Pnakotus attached ends at R3; Paradise Lost: Valusia attached ends at R2", () => {
    const attach = (act: string, code: string) => {
      let r = sa({
        prep: (g) => {
          moveCard(g, findByCode(g, act, [ZONE.SetAside])!.id, ZONE.Act);
          holdRelic(g);
          put(g, POCKET);
          stand(g, code);
        },
      });
      r = mutate(r, (g) => {
        const acts = cardsIn(g, ZONE.Act).filter((c) => c.code !== act);
        for (const c of acts) moveCard(g, c.id, ZONE.Removed);
      });
      return ended(use(r, act)).state.resolution;
    };
    expect(attach(TIMELOCK, PNAKOTUS)).toBe("R3");
    expect(attach(PARADISE, VALUSIA)).toBe("R2");
  });
});

// ---------- 9.5 the end ----------
describe("the scenario's end", () => {
  it("the Harbinger's damage written as the change", () => {
    let r = sa({
      log: { harbingerAlive: true, harbinger_damage: 2 },
      prep: (g) => {
        const h = putEnemy(g, HARBINGER, loc(g, NEXUS)!, null);
        setCounter(g, h, "damage", 5);
      },
    });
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
