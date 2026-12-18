/** The Doom of Eztli (campaign-the-forgotten-age, group 2): setup, tokens, map, cards and the scenario's end. */
import { beforeAll, describe, expect, it } from "vitest";
import { loadPack } from "../../content";
import type { ChaosToken, Difficulty } from "../../content/schema";
import type { Result } from "../index";
import { db, gOf, mutate, options, pick, putEnemy } from "../kits/testkit";
import {
  evade as evadeIt,
  fight,
  game,
  inject,
  investigate,
  lastTest,
  move,
  rigBag,
  toTurn,
  until,
  use,
} from "../kits/driver";
import {
  card,
  currentAct,
  currentAgenda,
  exhaust,
  inv,
  pile,
  placeInvestigator,
  reveal,
  setCode,
  setController,
  setCounter,
  setEngaged,
  type GameContext,
} from "../context";
import {
  cardsIn,
  connections,
  doomThreshold,
  enemyStat,
  findByCode,
  vengeanceInVictory,
} from "../queries";
import { createCard, moveCard } from "../movement";
import { STEP } from "../steps/step";
import { PILE, ZONE } from "../world/constants";
import { countEntry, logEntry, resignedWith } from "../world/flags";
import type { InvId, Step, SupplyTable } from "../world/types";

beforeAll(async () => {
  await loadPack("tfa");
});

const R = "01001"; // Roland: willpower 3, intellect 3, combat 4, agility 2
const D = "01002"; // Daisy: willpower 3, intellect 5, combat 2, agility 2
const ENTRY = "04060";
const RELIC = "04061";
const HARBINGER = "04062";
const HALL = "04063";
const GRAND = "04064";
const PIT = "04065";
const UNDERGROUND = "04066";
const PASSAGE = "04067";
const CHAMBER = "04068";
const POISONED = "04102";

interface Opts {
  invs?: InvId[];
  bag?: ChaosToken[];
  difficulty?: Difficulty;
  prep?: (game: GameContext) => void;
  log?: Record<string, unknown>;
  supplies?: SupplyTable;
}
const eztli = ({
  invs = [R],
  bag = ["0"],
  difficulty = "standard",
  prep,
  log = {},
  supplies,
}: Opts = {}) =>
  game({
    scenario: "eztli",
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
/** a location out of the exploration deck (or set aside) into play, revealed, with no clues */
const place = (game: GameContext, code: string) => {
  const c = findByCode(game, code, [ZONE.Exploration, ZONE.SetAside])!;
  moveCard(game, c.id, ZONE.Location);
  reveal(game, c.id);
  setCounter(game, c.id, "clues", 0);
  return c.id;
};
const goTo = (game: GameContext, code: string, who = R) => {
  const id = loc(game, code) ?? place(game, code);
  placeInvestigator(game, who, id);
  return id;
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
const victoryCodes = (r: Result) => cardsIn(gOf(r), ZONE.Victory).map((c) => c.code);
const ended = (r: Result) => until(r, (x) => !x.state.pending);
/** the act deck at this act: the cards before it and it leave the deck */
const actTo = (game: GameContext, code: string) => {
  const deck = pile(game, PILE.ActDeck);
  const k = deck.findIndex((id) => card(game, id).code === code);
  for (const id of deck.slice(0, k + 1)) moveCard(game, id, ZONE.Removed);
  setCode(game, currentAct(game)!, code);
};
const supplies = (who: InvId, supply: string): SupplyTable => ({
  supplies: { [who]: { [supply]: 1 } },
});

// ---------- 2.2 setup ----------
describe("setup", () => {
  it("the Entryway is in play and everyone starts there", () => {
    const r = eztli({ invs: [R, D] });
    const g = gOf(r);
    expect(cardsIn(g, ZONE.Location).map((l) => l.code)).toEqual([ENTRY]);
    expect(at(r, R)).toBe(ENTRY);
    expect(at(r, D)).toBe(ENTRY);
    expect(card(g, loc(g, ENTRY)!).doom).toBe(0);
  });

  it("the exploration deck: the five Ancient locations and one each of the five treacheries", () => {
    const r = eztli();
    expect(codesIn(r, PILE.Exploration).sort()).toEqual(
      [HALL, GRAND, PIT, UNDERGROUND, PASSAGE, "04092", "04094", "04088", "04089", "01167"].sort(),
    );
    const deck = codesIn(r, PILE.EncounterDeck);
    expect(deck.some((c) => db.cards[c].type === "location")).toBe(false);
    for (const c of [RELIC, HARBINGER, CHAMBER, POISONED]) expect(deck, c).not.toContain(c);
  });

  it("set aside: the Harbinger, the Chamber of Time, the Relic of Ages and the Poisoned", () => {
    const aside = cardsIn(gOf(eztli()), ZONE.SetAside).map((c) => c.code);
    for (const c of [HARBINGER, CHAMBER, RELIC]) expect(aside, c).toContain(c);
    expect(aside.filter((c) => c === POISONED)).toHaveLength(4);
  });

  it("acts 1–3, agendas 1–2", () => {
    const g = gOf(eztli());
    expect(card(g, currentAct(g)!).code).toBe("04057");
    expect(codesIn(eztli(), PILE.ActDeck)).toEqual(["04058", "04059"]);
    expect(card(g, currentAgenda(g)!).code).toBe("04055");
  });

  it("each time Resolution 4 was reached puts 1 doom on the Entryway (the log's eztli_replays)", () => {
    const g = gOf(eztli({ log: { eztli_replays: 2 } }));
    expect(card(g, loc(g, ENTRY)!).doom).toBe(2);
  });

  it("the agendas' doom thresholds gain 1 per investigator", () => {
    const g = gOf(eztli({ invs: [R, D] }));
    expect(doomThreshold(g, currentAgenda(g)!)).toBe(8);
  });
});

// ---------- 2.2 map ----------
describe("connection symbols", () => {
  it("the printed glyphs join the ruins: the Entryway to the halls, the passage to the Chamber of Time", () => {
    const r = eztli({
      prep: (g) => {
        for (const c of [HALL, GRAND, PIT, UNDERGROUND, PASSAGE, CHAMBER]) place(g, c);
      },
    });
    const g = gOf(r);
    const links = (c: string) =>
      connections(g, loc(g, c)!)
        .map((x) => card(g, x).code)
        .sort();
    expect(links(ENTRY)).toEqual([HALL, GRAND].sort());
    expect(links(HALL)).toEqual([ENTRY, GRAND, UNDERGROUND].sort());
    expect(links(GRAND)).toEqual([ENTRY, HALL, PIT].sort());
    expect(links(PIT)).toEqual([GRAND, UNDERGROUND, PASSAGE].sort());
    expect(links(UNDERGROUND)).toEqual([HALL, PIT, PASSAGE].sort());
    expect(links(PASSAGE)).toEqual([PIT, UNDERGROUND, CHAMBER].sort());
    expect(links(CHAMBER)).toEqual([PASSAGE]);
  });
});

// ---------- 2.3 tokens ----------
describe("chaos tokens", () => {
  const reveal1 = (token: ChaosToken, difficulty: Difficulty, prep?: (game: GameContext) => void) =>
    run(eztli({ bag: [token, "0"], difficulty, prep }), testOf("willpower"));
  const doomHere = (n: number) => (game: GameContext) =>
    setCounter(game, loc(game, ENTRY)!, "doom", n);
  /** two other locations with 1 and 2 doom */
  const doomed = (game: GameContext) => {
    setCounter(game, place(game, HALL), "doom", 1);
    setCounter(game, place(game, GRAND), "doom", 2);
  };

  for (const d of ["easy", "standard"] as const)
    describe(d, () => {
      it("skull: -1, -3 with doom on your location", () => {
        expect(mods(reveal1("skull", d))).toEqual([-1]);
        expect(mods(reveal1("skull", d, doomHere(1)))).toEqual([-3]);
      });
      it("cultist and tablet: -X, X the locations with doom", () => {
        expect(mods(reveal1("cultist", d, doomed))).toEqual([-2]);
        expect(mods(reveal1("tablet", d, doomed))).toEqual([-2]);
      });
      it("elder thing: another token; a failure places 1 doom on your location", () => {
        let r = run(eztli({ bag: ["elderThing", "0"], difficulty: d }), testOf("willpower", 1));
        expect(lastTest(r)!.tokens).toHaveLength(2);
        expect(card(gOf(r), loc(gOf(r), ENTRY)!).doom).toBe(0);
        r = run(eztli({ bag: ["elderThing", "-8"], difficulty: d }), testOf("willpower", 1));
        expect(lastTest(r)!.success).toBe(false);
        expect(card(gOf(r), loc(gOf(r), ENTRY)!).doom).toBe(1);
      });
    });

  for (const d of ["hard", "expert"] as const)
    describe(d, () => {
      it("skull: -2, -4 with doom on your location", () => {
        expect(mods(reveal1("skull", d))).toEqual([-2]);
        expect(mods(reveal1("skull", d, doomHere(1)))).toEqual([-4]);
      });
      it("cultist and tablet: -X, X the doom on locations", () => {
        expect(mods(reveal1("cultist", d, doomed))).toEqual([-3]);
        expect(mods(reveal1("tablet", d, doomed))).toEqual([-3]);
      });
      it("elder thing: another token, and 1 doom on your location even on a success", () => {
        const r = run(eztli({ bag: ["elderThing", "0"], difficulty: d }), testOf("willpower"));
        expect(lastTest(r)!.success).toBe(true);
        expect(card(gOf(r), loc(gOf(r), ENTRY)!).doom).toBe(1);
      });
    });

  it("the reference card's lines are all real (tokensReal)", async () => {
    const { tokensReal } = await import("../../content/implemented");
    expect(tokensReal(db, "eztli")).toBe(true);
  });
});

// ---------- 2.4 the locations ----------
describe("the ruins", () => {
  it("Entryway: resign; with torches, the top 2 of the exploration deck looked at, their treacheries discarded", () => {
    let r = eztli({ supplies: supplies(R, "torches") });
    r = toTurn(
      until(use(r, ENTRY, 1), (x) => x.state.pending?.kind === "turn"),
      R,
    );
    expect(codesIn(r, PILE.Exploration).length).toBeLessThan(10);
    expect(
      options(eztli()).some((o) => /exploration deck, discarding/.test(o)),
      "no torches",
    ).toBe(false);
    expect(ended(pick(eztli(), /Entryway: resign/)).state.resolution).toBe("R3");
  });

  it("Ancient Hall: at the round's end a clue flips to doom, unless someone there pays 3 resources", () => {
    const prep = (game: GameContext) => {
      const id = goTo(game, HALL);
      setCounter(game, id, "clues", 2);
      for (const c of pile(game, PILE.EncounterDeck).slice()) moveCard(game, c, ZONE.Removed);
    };
    let r = until(
      pick(eztli({ prep }), "End turn"),
      (x) => x.state.pending?.promptKey === "ancientHall",
    );
    r = toTurn(pick(r, /Flip 1 clue/), R);
    let hall = card(gOf(r), loc(gOf(r), HALL)!);
    expect([hall.clues, hall.doom]).toEqual([1, 1]);
    r = until(
      pick(eztli({ prep }), "End turn"),
      (x) => x.state.pending?.promptKey === "ancientHall",
    );
    const before = inv(gOf(r), R).resources;
    r = toTurn(pick(r, /spends 3 resources/), R);
    hall = card(gOf(r), loc(gOf(r), HALL)!);
    expect([hall.clues, hall.doom]).toEqual([2, 0]);
    expect(inv(gOf(r), R).resources).toBe(before - 3);
  });

  it("Grand Chamber: an investigation that doesn't succeed by 2 flips a clue to doom first", () => {
    const prep = (game: GameContext) => setCounter(game, goTo(game, GRAND), "clues", 2);
    // intellect 3 against shroud 2, +0: by 1
    let r = toTurn(
      until(investigate(eztli({ prep, bag: ["0"] })), (x) => x.state.pending?.kind === "turn"),
      R,
    );
    let g = gOf(r);
    expect(card(g, loc(g, GRAND)!).doom).toBe(1);
    expect(inv(g, R).clues).toBe(1);
    // +1: by 2, no flip
    r = toTurn(
      until(investigate(eztli({ prep, bag: ["+1"] })), (x) => x.state.pending?.kind === "turn"),
      R,
    );
    g = gOf(r);
    expect(card(g, loc(g, GRAND)!).doom).toBe(0);
  });

  it("Burial Pit: put into play by exploring, 2 encounter cards or 2 doom in any mix", () => {
    let r = eztli({
      prep: (game) => {
        const ids = pile(game, PILE.Exploration).slice();
        for (const id of ids) moveCard(game, id, ZONE.SetAside);
        goTo(game, GRAND);
        moveCard(game, findByCode(game, PIT, [ZONE.SetAside])!.id, ZONE.Exploration);
      },
    });
    r = until(use(r, "04057"), (x) => /Place 1 doom on Burial Pit/.test(options(x).join()));
    r = until(pick(r, /Place 1 doom on Burial Pit/), (x) =>
      /Place 1 doom on Burial Pit/.test(options(x).join()),
    );
    r = toTurn(pick(r, /Place 1 doom on Burial Pit/), R);
    expect(card(gOf(r), loc(gOf(r), PIT)!).doom).toBe(2);
    expect(at(r)).toBe(PIT);
  });

  it("Underground Ruins: with an enemy in it, its Vengeance 1 counts; an enemy defeated there places 1 doom", () => {
    let r = eztli({ prep: (game) => goTo(game, UNDERGROUND) });
    expect(vengeanceInVictory(gOf(r))).toBe(0);
    r = mutate(r, (game) => {
      const e = putEnemy(game, "01160", loc(game, UNDERGROUND)!, R);
      setCounter(game, e, "damage", 2);
    });
    expect(vengeanceInVictory(gOf(r))).toBe(1);
    r = toTurn(
      until(fight(rigBag(r, ["+1"]), "01160"), (x) => x.state.pending?.kind === "turn"),
      R,
    );
    expect(vengeanceInVictory(gOf(r))).toBe(0);
    expect(card(gOf(r), loc(gOf(r), UNDERGROUND)!).doom).toBe(1);
  });

  it("Secret Passage: entering it, 1 horror and 1 damage or 1 doom on it; a rope ignores it", () => {
    const prep = (game: GameContext) => {
      goTo(game, PIT);
      place(game, PASSAGE);
    };
    let r = until(move(eztli({ prep }), PASSAGE), (x) =>
      /Place 1 doom on Secret Passage/.test(options(x).join()),
    );
    r = toTurn(pick(r, /Take 1 horror and 1 damage/), R);
    expect([inv(gOf(r), R).damage, inv(gOf(r), R).horror]).toEqual([1, 1]);
    r = toTurn(move(eztli({ prep, supplies: supplies(R, "rope") }), PASSAGE), R);
    expect([inv(gOf(r), R).damage, inv(gOf(r), R).horror]).toEqual([0, 0]);
    expect(card(gOf(r), loc(gOf(r), PASSAGE)!).doom).toBe(0);
  });

  it("Chamber of Time: entering play by exploration, the Relic is attached to it and 1 doom placed", () => {
    let r = eztli({
      prep: (game) => {
        for (const id of pile(game, PILE.Exploration).slice()) moveCard(game, id, ZONE.SetAside);
        goTo(game, PASSAGE);
        moveCard(game, findByCode(game, CHAMBER, [ZONE.SetAside])!.id, ZONE.Exploration);
      },
    });
    r = toTurn(
      until(use(r, "04057"), (x) => x.state.pending?.kind === "turn"),
      R,
    );
    const g = gOf(r);
    expect(at(r)).toBe(CHAMBER);
    expect(card(g, loc(g, CHAMBER)!).doom).toBe(1);
    const relic = findByCode(g, RELIC, [ZONE.Attached])!;
    expect(relic.location).toBe(loc(g, CHAMBER));
  });
});

// ---------- 2.1 / 2.4 the Harbinger ----------
describe("Harbinger of Valusia", () => {
  const withHarbinger = (invs: InvId[] = [R], exhausted = false) =>
    eztli({
      invs,
      prep: (game) => {
        const h = findByCode(game, HARBINGER, [ZONE.SetAside])!.id;
        moveCard(game, h, ZONE.Enemy, { location: loc(game, ENTRY)! });
        setEngaged(game, h, R);
        if (exhausted) exhaust(game, h);
      },
    });
  const harb = (r: Result) => findByCode(gOf(r), HARBINGER, [ZONE.Enemy, ZONE.SetAside])!;

  it("10 health per investigator, alert, hunter, retaliate", () => {
    const r = withHarbinger([R, D]);
    expect(enemyStat(gOf(r), harb(r).id, "health")).toBe(20);
    for (const k of ["alert", "hunter", "retaliate"])
      expect(db.cards[HARBINGER].keywords).toContain(k);
  });

  it("retaliates even while exhausted", () => {
    const r = toTurn(
      until(
        fight(rigBag(withHarbinger([R], true), ["-8"]), HARBINGER),
        (x) => x.state.pending?.kind === "turn",
      ),
      R,
    );
    expect(inv(gOf(r), R).damage + inv(gOf(r), R).horror).toBeGreaterThan(0);
  });

  it("each successful attack or evasion puts a resource on it; at 2 per investigator it vanishes, keeping its damage", () => {
    let r = rigBag(withHarbinger([R], true), ["+1"]);
    r = toTurn(
      until(fight(r, HARBINGER), (x) => x.state.pending?.kind === "turn"),
      R,
    );
    expect(harb(r).resources).toBe(1);
    expect(harb(r).damage).toBe(1);
    r = toTurn(
      until(fight(rigBag(r, ["+1"]), HARBINGER), (x) => x.state.pending?.kind === "turn"),
      R,
    );
    const h = harb(r);
    expect(h.zone).toBe(ZONE.SetAside);
    expect(h.damage).toBe(2);
  });

  it("an evasion counts too", () => {
    const r = toTurn(
      until(
        evadeIt(rigBag(withHarbinger(), ["+1"]), HARBINGER),
        (x) => x.state.pending?.kind === "turn",
      ),
      R,
    );
    expect(harb(r).resources).toBe(1);
  });
});

// ---------- 2.4 agendas and acts ----------
describe("agendas and acts", () => {
  it("agenda 1: the doom on the locations stays as it advances; the Harbinger spawns at the most doom", () => {
    let r = eztli({
      prep: (game) => {
        setCounter(game, place(game, HALL), "doom", 2);
        setCounter(game, loc(game, ENTRY)!, "doom", 1);
      },
    });
    r = run(r, { t: STEP.AdvanceAgenda });
    const g = gOf(r);
    expect(card(g, currentAgenda(g)!).code).toBe("04056");
    expect(card(g, loc(g, HALL)!).doom).toBe(2);
    expect(card(g, loc(g, ENTRY)!).doom).toBe(1);
    expect(findByCode(g, HARBINGER, [ZONE.Enemy])!.location).toBe(loc(g, HALL));
  });

  it("act 1's back: the Chamber of Time into the exploration deck; the act to the victory display with Vengeance 1", () => {
    const r = run(eztli(), { t: STEP.AdvanceAct, by: "objective" });
    expect(codesIn(r, PILE.Exploration)).toContain(CHAMBER);
    expect(victoryCodes(r)).toContain("04057");
    expect(vengeanceInVictory(gOf(r))).toBe(1);
    expect(card(gOf(r), currentAct(gOf(r))!).code).toBe("04058");
  });

  it("act 1's back with chalk: the act leaves the game", () => {
    const r = run(eztli({ supplies: supplies(R, "chalk") }), {
      t: STEP.AdvanceAct,
      by: "objective",
    });
    expect(victoryCodes(r)).not.toContain("04057");
    expect(vengeanceInVictory(gOf(r))).toBe(0);
  });

  it("act 2: only the investigators in the Chamber of Time spend the clues; its back hands over the Relic and lines up the ruins", () => {
    const prep = (game: GameContext) => {
      actTo(game, "04058");
      for (const [c, d] of [
        [HALL, 2],
        [GRAND, 0],
        [PIT, 1],
      ] as const)
        setCounter(game, place(game, c), "doom", d);
      const ch = place(game, CHAMBER);
      const relic = findByCode(game, RELIC, [ZONE.SetAside])!;
      moveCard(game, relic.id, ZONE.Attached, { location: ch });
      setCounter(game, R, "clues", 2);
    };
    expect(options(eztli({ prep })).some((o) => /Advance act/.test(o))).toBe(false);
    let r = eztli({ prep: (game) => (prep(game), goTo(game, CHAMBER)) });
    r = toTurn(pick(r, /Advance act/), R);
    const g = gOf(r);
    expect(findByCode(g, RELIC, [ZONE.Play])!.controller).toBe(R);
    expect(card(g, currentAct(g)!).code).toBe("04059");
    const links = (c: string) =>
      connections(g, loc(g, c)!)
        .map((x) => card(g, x).code)
        .sort();
    // Chamber, Grand Chamber (0), Burial Pit (1), Ancient Hall (2), Entryway
    expect(links(CHAMBER)).toEqual([GRAND]);
    expect(links(GRAND)).toEqual([CHAMBER, PIT].sort());
    expect(links(PIT)).toEqual([GRAND, HALL].sort());
    expect(links(HALL)).toEqual([PIT, ENTRY].sort());
    expect(links(ENTRY)).toEqual([HALL]);
  });

  it("act 3: Serpents get +1 evade at 3 or more vengeance", () => {
    const prep = (game: GameContext) => {
      actTo(game, "04059");
      putEnemy(game, "04079", loc(game, ENTRY)!, null); // Boa Constrictor, a Serpent
    };
    const boa = (r: Result) => findByCode(gOf(r), "04079", [ZONE.Enemy])!.id;
    let r = eztli({ prep });
    const base = enemyStat(gOf(r), boa(r), "evade");
    r = mutate(r, (game) => {
      moveCard(game, createCard(game, "04068", ZONE.Limbo), ZONE.Victory); // Vengeance 2
      moveCard(game, createCard(game, "04079", ZONE.Limbo), ZONE.Victory); // Vengeance 2
    });
    expect(enemyStat(gOf(r), boa(r), "evade")).toBe(base + 1);
  });

  it("agenda 2's back: each investigator who has not resigned is defeated", () => {
    let r = eztli({
      invs: [R, D],
      prep: (game) => setCode(game, currentAgenda(game)!, "04056"),
    });
    r = ended(inject(r, () => {}, { t: STEP.AdvanceAgenda }));
    expect(r.state.resolution).toBe("R3");
    for (const i of [R, D]) expect(inv(gOf(r), i).status).toBe("defeated");
  });
});

// ---------- 2.5 the scenario's end ----------
describe("the scenario's end", () => {
  const act3 = (game: GameContext) => actTo(game, "04059");
  const relicTo = (who: InvId) => (game: GameContext) => {
    const relic = findByCode(game, RELIC, [ZONE.SetAside])!;
    moveCard(game, relic.id, ZONE.Play);
    setController(game, relic.id, who);
  };
  const resign = (r: Result) => pick(r, /Entryway: resign/);

  it("everyone resigning before act 3: R3", () => {
    expect(ended(resign(eztli())).state.resolution).toBe("R3");
  });

  it("act 3, resigning with the Relic of Ages: R1; without it: R3", () => {
    let r = ended(resign(eztli({ prep: (g) => (act3(g), relicTo(R)(g)) })));
    expect(resignedWith.get(gOf(r), R)).toContain(RELIC);
    expect(r.state.resolution).toBe("R1");
    r = ended(resign(eztli({ prep: act3 })));
    expect(r.state.resolution).toBe("R3");
  });

  const defeatDaisy = (r: Result) =>
    inject(r, () => {}, { t: STEP.Defeated, inv: D, by: "effect" });

  it("a defeat with 4 or more tally marks under Yig's Fury: survivors with no resolution, R2; nobody left, no resolution", () => {
    let r = eztli({ invs: [R, D], log: { yigsFury: 4 } });
    r = ended(resign(toTurn(defeatDaisy(r), R)));
    expect(r.state.resolution).toBe("R2");
    r = eztli({ invs: [R, D], log: { yigsFury: 5 } });
    r = ended(inject(defeatDaisy(r), () => {}, { t: STEP.Defeated, inv: R, by: "effect" }));
    expect(r.state.resolution).toBe("none");
  });

  it("a defeat with 3 or fewer tally marks: R3; with act 3 its back decides", () => {
    let r = eztli({ invs: [R, D], log: { yigsFury: 3 } });
    r = ended(resign(toTurn(defeatDaisy(r), R)));
    expect(r.state.resolution).toBe("R3");
    r = eztli({ invs: [R, D], log: { yigsFury: 6 }, prep: (g) => (act3(g), relicTo(R)(g)) });
    r = ended(resign(toTurn(defeatDaisy(r), R)));
    expect(r.state.resolution).toBe("R1");
  });

  it("the Harbinger in play or set aside is recorded alive with its damage; in the victory display, not", () => {
    let r = eztli({
      prep: (game) => {
        const h = findByCode(game, HARBINGER, [ZONE.SetAside])!.id;
        setCounter(game, h, "damage", 3);
      },
    });
    r = ended(resign(r));
    expect(countEntry.get(gOf(r), ["tfa", "harbinger_damage"])).toBe(3);
    expect(logEntry.get(gOf(r), ["campaign_notes", "harbingerAlive"])).toBe(true);
    r = eztli({
      prep: (game) =>
        moveCard(game, findByCode(game, HARBINGER, [ZONE.SetAside])!.id, ZONE.Victory),
    });
    r = ended(resign(r));
    expect(countEntry.get(gOf(r), ["tfa", "harbinger_damage"])).toBeUndefined();
  });

  it("the campaign learns the Harbinger's damage from the scenario's notes", async () => {
    const { applyScenarioEnd, startCampaign } = await import("../campaign/campaign");
    const { DECK_BY_INV } = await import("../kits/testkit");
    let r = eztli({
      prep: (game) =>
        setCounter(game, findByCode(game, HARBINGER, [ZONE.SetAside])!.id, "damage", 4),
    });
    r = ended(resign(r));
    const c = applyScenarioEnd(
      db,
      startCampaign(db, {
        campaignId: "the-forgotten-age",
        difficulty: "standard",
        seed: 1,
        investigators: [{ code: R, deckId: DECK_BY_INV[R] }],
      }),
      r.state,
    );
    expect(c.log.tfa?.counts.harbinger_damage).toBe(4);
  });
});
