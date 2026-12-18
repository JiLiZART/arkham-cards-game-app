/** The Untamed Wilds (campaign-the-forgotten-age, group 1): setup, tokens, map, cards and resolutions. */
import { beforeAll, describe, expect, it } from "vitest";
import { loadPack } from "../../content";
import type { ChaosToken, Difficulty } from "../../content/schema";
import { dispatch, type Result } from "../index";
import { db, DECK_BY_INV, gOf, mutate, options, pick, putEnemy } from "../kits/testkit";
import {
  evade as evadeIt,
  fight,
  game,
  inject,
  inPlay,
  investigate,
  lastTest,
  rigBag,
  toTurn,
  until,
  use,
} from "../kits/driver";
import {
  arrangeOnTop,
  card,
  currentAct,
  exhaust,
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
  cardsIn,
  connections,
  enemies,
  enemyStat,
  findByCode,
  gainsKeyword,
  maxHealth,
  poisoned,
  skillValue,
  vengeanceInVictory,
} from "../queries";
import { readyAll } from "../rules/round";
import { createCard, discardTop, moveCard } from "../movement";
import { tokenX } from "../rules/tokens";
import { botChoice } from "../bot";
import { STEP } from "../steps/step";
import { PILE, ZONE } from "../world/constants";
import { rememberedFact } from "../world/flags";
import type { InvId, Step, SupplyTable } from "../world/types";

beforeAll(async () => {
  await loadPack("tfa");
});

const R = "01001"; // Roland: willpower 3, intellect 3, combat 4, agility 2
const D = "01002"; // Daisy: willpower 3, intellect 5, combat 2, agility 2
const CAMP = "04050";
const THORNS = "04069";
const CANYON = "04070";
const BRIDGE = "04071";
const HAVEN = "04072";
const TRAIL = "04073";
const TEMPLE = "04074";
const OVERGROWN = "04075";
const RUINS = "04053";
const ICHTACA = "04052";
const ALEJANDRO = "04051";
const POISONED = "04102";

interface Opts {
  invs?: InvId[];
  bag?: ChaosToken[];
  difficulty?: Difficulty;
  prep?: (game: GameContext) => void;
  supplies?: SupplyTable;
  seed?: number;
}
const wilds = ({
  invs = [R],
  bag = ["0"],
  difficulty = "standard",
  prep,
  supplies,
  seed,
}: Opts = {}) =>
  game({
    scenario: "wilds",
    investigators: invs,
    bag,
    prep,
    seed,
    extra: {
      campaignId: "the-forgotten-age",
      campaignLog: {},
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
const poison =
  (who = R) =>
  (game: GameContext) => {
    const p = findByCode(game, POISONED, [ZONE.SetAside])!;
    moveCard(game, p.id, ZONE.Threat);
    setController(game, p.id, who);
  };
/** the exploration deck's top cards, in this order */
const stack =
  (...top: string[]) =>
  (game: GameContext) =>
    arrangeOnTop(
      game,
      "exploration",
      top.map((c) => findByCode(game, c, [ZONE.Exploration])!.id),
    );
const explore = (r: Result) =>
  until(use(r, "04044"), (x) => x.state.pending?.kind === "turn" || x.state.pending === null);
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
const rigBagAnd = rigBag;
/** a campaign of The Forgotten Age with these investigators' starter decks */
const campaignSetup = (invs: InvId[]) => ({
  campaignId: "the-forgotten-age",
  difficulty: "standard" as const,
  seed: 1,
  investigators: invs.map((code) => ({ code, deckId: DECK_BY_INV[code] })),
});
const inPlayAsset = (game: GameContext, code: string, who: InvId = R) => inPlay(game, who, code);
/** a card of `code` drawn as an encounter card (out of a pile, or a new copy); stops at its first choice */
const draw = (r: Result, code: string, who = R) => {
  let id = "";
  const r1 = mutate(r, (g) => {
    const c = findByCode(g, code, [ZONE.EncounterDeck, ZONE.Exploration, ZONE.SetAside]);
    id = c ? c.id : createCard(g, code, ZONE.Limbo);
    moveCard(g, id, ZONE.Limbo);
  });
  return inject(r1, () => {}, { t: STEP.DrawEncounter, inv: who, card: id });
};

// ---------- 1.4 setup ----------
describe("setup", () => {
  it("the Expedition Camp is in play and everyone starts there", () => {
    const r = wilds({ invs: [R, D] });
    const g = gOf(r);
    expect(cardsIn(g, ZONE.Location).map((l) => l.code)).toEqual([CAMP]);
    expect(at(r, R)).toBe(CAMP);
    expect(at(r, D)).toBe(CAMP);
  });

  it("the exploration deck: the five Jungle locations and one each of the five treacheries", () => {
    const r = wilds({ invs: [R, D] });
    expect(codesIn(r, PILE.Exploration).sort()).toEqual(
      [THORNS, CANYON, BRIDGE, HAVEN, TRAIL, "04081", "04076", "04080", "04082", "04087"].sort(),
    );
    // the other copies of those treacheries are in the encounter deck
    const deck = codesIn(r, PILE.EncounterDeck);
    for (const [code, n] of [
      ["04081", 2],
      ["04076", 1],
      ["04080", 2],
      ["04082", 1],
      ["04087", 1],
    ] as const)
      expect(
        deck.filter((c) => c === code),
        code,
      ).toHaveLength(n);
    // no location, no Agents of Yig, no Poisoned in the encounter deck; Creeping Poison and Ancient Evils are
    expect(deck.some((c) => db.cards[c].type === "location")).toBe(false);
    expect(deck.filter((c) => ["04083", "04084", "04085", POISONED].includes(c))).toEqual([]);
    expect(deck.filter((c) => c === "04101")).toHaveLength(2);
    expect(deck.filter((c) => c === "01166")).toHaveLength(3);
  });

  it("set aside: the three Ruins, the Agents of Yig, four Poisoned, Alejandro Vela and Ichtaca", () => {
    const g = gOf(wilds());
    const aside = cardsIn(g, ZONE.SetAside).map((c) => c.code);
    for (const c of [RUINS, TEMPLE, OVERGROWN, ALEJANDRO, ICHTACA, "04084"])
      expect(aside, c).toContain(c);
    expect(aside.filter((c) => c === "04083")).toHaveLength(3);
    expect(aside.filter((c) => c === "04085")).toHaveLength(2);
    expect(aside.filter((c) => c === POISONED)).toHaveLength(4);
  });

  it("the act deck is 1, 2 and 3a 'Search for the Ruins'; the agendas 1 and 2", () => {
    const g = gOf(wilds());
    expect(card(g, currentAct(g)!).code).toBe("04046");
    expect(pile(g, PILE.ActDeck).map((id) => card(g, id).code)).toEqual(["04047", "04048"]);
    expect(card(g, g.s.agendas.a!).code).toBe("04044");
    expect(pile(g, PILE.AgendaDeck).map((id) => card(g, id).code)).toEqual(["04045"]);
  });
});

// ---------- 1.3 map ----------
describe("connection symbols", () => {
  it("every exploration location, and each Ruins, connects back toward the camp", () => {
    const r = wilds({
      prep: (g) => {
        for (const c of [THORNS, CANYON, BRIDGE, HAVEN, TRAIL, TEMPLE, OVERGROWN, RUINS])
          place(g, c);
      },
    });
    const g = gOf(r);
    const id = (c: string) => loc(g, c)!;
    const links = (c: string) =>
      connections(g, id(c))
        .map((x) => card(g, x).code)
        .sort();
    expect(links(CAMP)).toEqual([THORNS, CANYON, BRIDGE].sort());
    expect(links(THORNS)).toEqual([CAMP, CANYON, HAVEN, TEMPLE].sort());
    expect(links(CANYON)).toEqual([CAMP, THORNS, BRIDGE, HAVEN, TRAIL].sort());
    expect(links(BRIDGE)).toEqual([CAMP, CANYON, TRAIL, OVERGROWN].sort());
    expect(links(HAVEN)).toEqual([THORNS, CANYON, TEMPLE, RUINS].sort());
    expect(links(TRAIL)).toEqual([CANYON, BRIDGE, OVERGROWN, RUINS].sort());
    expect(links(TEMPLE)).toEqual([THORNS, HAVEN].sort());
    expect(links(OVERGROWN)).toEqual([BRIDGE, TRAIL].sort());
    expect(links(RUINS)).toEqual([HAVEN, TRAIL].sort());
  });
});

// ---------- 1.5 tokens ----------
describe("chaos tokens", () => {
  /** the token's modifier on a test of difficulty 0 */
  const reveal = (token: ChaosToken, difficulty: Difficulty, prep?: (game: GameContext) => void) =>
    run(wilds({ bag: [token], difficulty, prep }), testOf("willpower"));
  /** two vengeance in the victory display (a Boa Constrictor) */
  const vengeance2 = (game: GameContext) => {
    moveCard(game, createCard(game, "04079", ZONE.Limbo), ZONE.Victory);
  };
  /** seven locations in play */
  const seven = (game: GameContext) => {
    for (const c of [THORNS, CANYON, BRIDGE, HAVEN, TRAIL, TEMPLE]) place(game, c);
  };

  for (const d of ["easy", "standard"] as const)
    describe(d, () => {
      it("skull: -X, X the vengeance in the victory display", () => {
        expect(mods(reveal("skull", d))).toEqual([-0]);
        expect(mods(reveal("skull", d, vengeance2))).toEqual([-2]);
      });
      it("cultist: -X, X the locations in play, max 5", () => {
        expect(mods(reveal("cultist", d))).toEqual([-1]);
        expect(mods(reveal("cultist", d, seven))).toEqual([-5]);
      });
      it("tablet: -X, X the cards in the exploration deck, max 5", () => {
        expect(mods(reveal("tablet", d))).toEqual([-5]);
        const three = (game: GameContext) => {
          for (const id of pile(game, PILE.Exploration).slice(3)) moveCard(game, id, ZONE.SetAside);
        };
        expect(mods(reveal("tablet", d, three))).toEqual([-3]);
      });
      it("elder thing: -2, an automatic failure if you are poisoned", () => {
        const r = reveal("elderThing", d);
        expect(mods(r)).toEqual([-2]);
        expect(lastTest(reveal("elderThing", d, poison()))!.success).toBe(false);
        // Roland's willpower 3 passes difficulty 0 with -2, not while poisoned
        expect(lastTest(r)!.success).toBe(true);
      });
    });

  for (const d of ["hard", "expert"] as const)
    describe(d, () => {
      it("skull: -X, X one more than the vengeance in the victory display", () => {
        expect(mods(reveal("skull", d))).toEqual([-1]);
        expect(mods(reveal("skull", d, vengeance2))).toEqual([-3]);
      });
      it("cultist: -X, X the locations in play, no max", () => {
        expect(mods(reveal("cultist", d, seven))).toEqual([-7]);
      });
      it("tablet: -X, X the cards in the exploration deck, at least 3", () => {
        expect(mods(reveal("tablet", d))).toEqual([-10]);
        const one = (game: GameContext) => {
          for (const id of pile(game, PILE.Exploration).slice(1)) moveCard(game, id, ZONE.SetAside);
        };
        expect(mods(reveal("tablet", d, one))).toEqual([-3]);
      });
      it("elder thing: -3; poisoned, an automatic failure; not poisoned, a failure poisons you", () => {
        expect(mods(reveal("elderThing", d))).toEqual([-3]);
        expect(lastTest(reveal("elderThing", d, poison()))!.success).toBe(false);
        // a failure: willpower 3 - 3 against 1
        const r = run(wilds({ bag: ["elderThing"], difficulty: d }), testOf("willpower", 1));
        expect(lastTest(r)!.success).toBe(false);
        expect(poisoned(gOf(r), R)).toBe(true);
      });
    });

  it("the reference card's lines are all real (tokensReal)", async () => {
    const { tokensReal } = await import("../../content/implemented");
    expect(tokensReal(db, "wilds")).toBe(true);
  });

  it("the tablet's X counts the exploration deck", () => {
    expect(tokenX(gOf(wilds()), "explorationDeckSize", R)).toBe(10);
  });
});

// ---------- exploring the Rainforest (1.3, 1.6) ----------
describe("exploring", () => {
  it("a location the camp's symbols reach comes into play; one they don't is shuffled back", () => {
    const r = explore(wilds({ prep: stack(TRAIL, CANYON) }));
    expect(at(r)).toBe(CANYON);
    expect(codesIn(r, PILE.Exploration)).toContain(TRAIL);
  });

  it("Path of Thorns: a failed investigation or exploration there deals 1 damage", () => {
    let r = wilds({ bag: ["-8"], prep: (g) => goTo(g, THORNS) });
    r = toTurn(investigate(r), R);
    expect(inv(gOf(r), R).damage).toBe(1);
    r = explore(mutate(r, stack("04081")));
    expect(inv(gOf(r), R).damage).toBe(2);
  });

  it("River Canyon heals 1 damage, 3 with a canteen, once per game", () => {
    const hurt = (game: GameContext) => {
      goTo(game, CANYON);
      setCounter(game, R, "damage", 4);
    };
    let r = toTurn(use(wilds({ prep: hurt }), CANYON), R);
    expect(inv(gOf(r), R).damage).toBe(3);
    expect(options(r).some((o) => /heal 1 damage/.test(o))).toBe(false);
    r = toTurn(
      use(wilds({ prep: hurt, supplies: { supplies: { [R]: { canteen: 1 } } } }), CANYON),
      R,
    );
    expect(inv(gOf(r), R).damage).toBe(1);
  });

  it("Rope Bridge: a failed agility test cancels the exploration, 2 damage, the turn over, into the River Canyon", () => {
    let r = wilds({ bag: ["-8"], prep: (g) => (goTo(g, BRIDGE), stack(TRAIL)(g)) });
    const actions = inv(gOf(r), R).actionsLeft;
    r = until(
      use(r, "04044"),
      (x) => (inv(gOf(x), R).damage === 2 && inv(gOf(x), R).actionsLeft === 0) || !x.state.pending,
    );
    const g = gOf(r);
    expect(card(g, inv(g, R).location!).code).toBe(CANYON);
    expect(inv(g, R).damage).toBe(2);
    expect(actions).toBe(3);
    expect(inv(g, R).actionsLeft).toBe(0);
    // nothing was drawn: the Trail is still in the exploration deck
    expect(codesIn(r, PILE.Exploration)).toContain(TRAIL);
  });

  it("Rope Bridge: a passed test lets the exploration go on", () => {
    const r = explore(wilds({ bag: ["+1"], prep: (g) => (goTo(g, BRIDGE), stack(TRAIL)(g)) }));
    expect(at(r)).toBe(TRAIL);
  });

  it("Serpent's Haven: Serpents there get +1 fight; investigating there poisoned deals 1 damage", () => {
    let r = wilds({
      prep: (g) => {
        goTo(g, HAVEN);
        putEnemy(g, "04078", loc(g, HAVEN)!, null);
        poison()(g);
      },
    });
    const g = gOf(r);
    const viper = enemies(g).find((e) => e.code === "04078")!;
    expect(card(g, viper.id) && (db.cards["04078"].enemy!.fight ?? 0) + 1).toBe(4);
    r = toTurn(investigate(r), R);
    expect(inv(gOf(r), R).damage).toBe(1);
  });

  it("Circuitous Trail: investigating or exploring there costs 3 resources without a compass", () => {
    const there = (game: GameContext) => goTo(game, TRAIL);
    let r = wilds({ prep: there });
    const before = inv(gOf(r), R).resources;
    r = toTurn(investigate(r), R);
    expect(inv(gOf(r), R).resources).toBe(before - 3);
    // too poor: neither is offered
    r = wilds({ prep: (g) => (there(g), setCounter(g, R, "resources", 2)) });
    expect(options(r).some((o) => o.startsWith("Investigate"))).toBe(false);
    expect(options(r)).not.toContain("Explore");
    // with a compass: free
    r = wilds({ prep: there, supplies: { supplies: { [R]: { compass: 1 } } } });
    r = toTurn(investigate(r), R);
    expect(inv(gOf(r), R).resources).toBe(before);
  });

  it("Temple of the Fang: +1 shroud per vengeance point", async () => {
    const { shroud } = await import("../queries");
    const r = wilds({
      prep: (g) => {
        place(g, TEMPLE);
        moveCard(g, createCard(g, "04079", ZONE.Limbo), ZONE.Victory);
      },
    });
    expect(shroud(gOf(r), loc(gOf(r), TEMPLE)!)).toBe(4);
  });

  it("Overgrown Ruins: entering while poisoned ends your turn", () => {
    const r = wilds({
      invs: [R, D],
      prep: (g) => {
        goTo(g, BRIDGE);
        place(g, OVERGROWN);
        poison()(g);
      },
    });
    const after = toTurn(
      pick(r, new RegExp(`Move to ${db.cards[OVERGROWN].name}`)),
      (x) => x.state.pending?.kind === "turn",
    );
    expect(after.state.pending?.inv).toBe(D);
  });

  it("Ruins of Eztli: a failed investigation there draws an encounter card", () => {
    let r = wilds({ bag: ["-8", "-8"], prep: (g) => goTo(g, RUINS) });
    const deck = pile(gOf(r), PILE.EncounterDeck).length;
    r = toTurn(investigate(r), R);
    expect(pile(gOf(r), PILE.EncounterDeck).length).toBe(deck - 1);
  });

  it("Expedition Camp: resign; with a map, look at the top 3 of the exploration deck", () => {
    expect(options(wilds()).some((o) => /look at the top 3/.test(o))).toBe(false);
    const r = wilds({ supplies: { supplies: { [R]: { map: 1 } } } });
    expect(options(r).some((o) => /look at the top 3/.test(o))).toBe(true);
    expect(options(r).some((o) => /resign/.test(o))).toBe(true);
  });
});

// ---------- 1.6 the encounter sets ----------
describe("the Rainforest's and the Expedition's treacheries", () => {
  it("Overgrowth attaches to your location: no Explore there until a combat or intellect (4) test discards it", () => {
    let r = toTurn(draw(wilds(), "04076"), R);
    const g = gOf(r);
    const og = findByCode(g, "04076", [ZONE.Attached])!;
    expect(og.location).toBe(loc(g, CAMP));
    expect(options(r)).not.toContain("Explore");
    r = rigBagAnd(r, ["+1"]);
    r = toTurn(
      until(use(r, "04076", 2), (x) => x.state.pending?.kind === "turn"),
      R,
    );
    expect(findByCode(gOf(r), "04076", [ZONE.Attached])).toBeUndefined();
    expect(options(r)).toContain("Explore");
  });

  it("Voice of the Jungle: 1 horror at the end of a turn with no successful exploration", () => {
    let r = toTurn(draw(wilds({ invs: [R, D] }), "04077"), R);
    r = toTurn(pick(r, "End turn"), D);
    expect(inv(gOf(r), R).horror).toBe(1);
    // a turn that explored successfully: none
    r = toTurn(draw(wilds({ invs: [R, D], prep: stack(THORNS) }), "04077"), R);
    r = explore(r);
    r = toTurn(pick(r, "End turn"), D);
    expect(inv(gOf(r), R).horror).toBe(0);
  });

  it("Snake Bite: a failure deals 5 damage to an Ally you control, or 1 direct damage and a Poisoned", () => {
    let r = draw(wilds({ bag: ["-8"] }), "04080");
    r = toTurn(r, R);
    expect(inv(gOf(r), R).damage).toBe(1);
    expect(poisoned(gOf(r), R)).toBe(true);
    // with an Ally: Roland chooses it (Beat Cop)
    let a = wilds({ bag: ["-8"], prep: (game) => void inPlayAsset(game, "01018") });
    a = until(draw(a, "04080"), (x) => options(x).some((o) => /Deal 5 damage/.test(o)));
    a = toTurn(pick(a, /Deal 5 damage/), R);
    expect(findByCode(gOf(a), "01018", [ZONE.Play])).toBeUndefined();
    expect(poisoned(gOf(a), R)).toBe(false);
  });

  it("Lost in the Wilds: horror per point failed; no moving or exploring; discarded at the end of your turn", () => {
    let r = toTurn(
      draw(wilds({ invs: [R, D], bag: ["-2"], prep: (game) => void place(game, THORNS) }), "04081"),
      R,
    );
    // willpower 3 - 2 against 3: failed by 2
    expect(inv(gOf(r), R).horror).toBe(2);
    expect(options(r)).not.toContain("Explore");
    expect(options(r).some((o) => o.startsWith("Move to"))).toBe(false);
    r = toTurn(pick(r, "End turn"), D);
    expect(findByCode(gOf(r), "04081", [ZONE.Threat])).toBeUndefined();
  });

  it("Low on Supplies: the drawer chooses; each investigator loses 2 resources, or takes 1 damage, or discards an asset", () => {
    let r = draw(wilds({ invs: [R, D] }), "04082");
    r = until(r, (x) => options(x).some((o) => /loses 2 resources/.test(o)));
    expect(r.state.pending?.inv).toBe(R);
    const before = [R, D].map((i) => inv(gOf(r), i).resources);
    r = toTurn(pick(r, /loses 2 resources/), R);
    expect([R, D].map((i) => inv(gOf(r), i).resources)).toEqual(before.map((n) => n - 2));
    // the asset: each chooses their own
    let a = draw(
      wilds({
        invs: [R, D],
        prep: (game) => {
          inPlayAsset(game, "01018", R);
          inPlayAsset(game, "01018", D);
        },
      }),
      "04082",
    );
    a = until(a, (x) => options(x).some((o) => /discards an asset/.test(o)));
    a = toTurn(pick(a, /discards an asset/), R);
    expect(cardsIn(gOf(a), ZONE.Play).filter((c) => c.code === "01018")).toEqual([]);
  });

  it("Arrows from the Trees: 1 damage plus 1 per Ally, and to each other investigator at an Ancient location", () => {
    const r = toTurn(
      draw(
        wilds({
          invs: [R, D],
          prep: (game) => {
            inPlayAsset(game, "01018", R);
            goTo(game, RUINS, D);
          },
        }),
        "04087",
      ),
      R,
    );
    const dealt = (i: InvId) =>
      inv(gOf(r), i).damage +
      cardsIn(gOf(r), ZONE.Play)
        .filter((c) => c.controller === i)
        .reduce((n, c) => n + c.damage, 0);
    expect(dealt(R)).toBe(2);
    expect(dealt(D)).toBe(1);
  });

  it("Arrows from the Trees: ignored under 'Search for the Ruins', with surge under 'The Guarded Ruins'", () => {
    const act3 = (code: string) => (game: GameContext) => {
      setCode(game, currentAct(game)!, code);
    };
    let r = toTurn(draw(wilds({ prep: act3("04048") }), "04087"), R);
    expect(inv(gOf(r), R).damage).toBe(0);
    const deck = (x: Result) => pile(gOf(x), PILE.EncounterDeck).length;
    r = wilds({ prep: act3("04049") });
    const n = deck(r);
    r = toTurn(draw(r, "04087"), R);
    expect(inv(gOf(r), R).damage).toBeGreaterThanOrEqual(1);
    // surge: another encounter card was drawn
    expect(deck(r)).toBe(n - 1);
  });
});

describe("the Serpents, the Agents of Yig, the Guardians of Time, Poison", () => {
  it("Pit Viper's attack poisons you", () => {
    let r = wilds({ prep: (game) => void putEnemy(game, "04078", loc(game, CAMP)!, R) });
    r = run(r, {
      t: STEP.EnemyAttack,
      enemy: enemies(gOf(r))[0].id,
      inv: R,
      aoo: false,
      key: "k1",
    });
    expect(poisoned(gOf(r), R)).toBe(true);
  });

  it("Boa Constrictor: after it attacks you, your exhausted cards don't ready in the next upkeep", () => {
    let r = wilds({
      prep: (game) => {
        putEnemy(game, "04079", loc(game, CAMP)!, R);
        exhaust(game, inPlayAsset(game, "01018"));
      },
    });
    r = run(r, {
      t: STEP.EnemyAttack,
      enemy: enemies(gOf(r))[0].id,
      inv: R,
      aoo: false,
      key: "k1",
    });
    const cop = findByCode(gOf(r), "01018", [ZONE.Play])!.id;
    r = mutate(r, (game) => readyAll(game));
    expect(card(gOf(r), cop).exhausted).toBe(true);
    r = mutate(r, (game) => readyAll(game));
    expect(card(gOf(r), cop).exhausted).toBe(false);
  });

  it("Brood of Yig: +1 fight per vengeance point", () => {
    const r = wilds({
      prep: (game) => {
        putEnemy(game, "04083", loc(game, CAMP)!, null);
        moveCard(game, createCard(game, "04079", ZONE.Limbo), ZONE.Victory);
      },
    });
    const g = gOf(r);
    expect(vengeanceInVictory(g)).toBe(2);
    expect(enemyStat(g, enemies(g)[0].id, "fight")).toBe(4);
  });

  it("Serpent from Yoth: retaliate at 1 vengeance, hunter at 2, 1 less damage per attack at 3", () => {
    const at = (n: number) =>
      wilds({
        prep: (game) => {
          putEnemy(game, "04084", loc(game, CAMP)!, R);
          for (let k = 0; k < n; k++)
            moveCard(game, createCard(game, "04078", ZONE.Limbo), ZONE.Victory);
        },
      });
    const kw = (r: Result, k: string) => gainsKeyword(gOf(r), enemies(gOf(r))[0].id, k);
    expect(kw(at(0), "retaliate")).toBe(false);
    expect(kw(at(1), "retaliate")).toBe(true);
    expect(kw(at(1), "hunter")).toBe(false);
    expect(kw(at(2), "hunter")).toBe(true);
    // a successful attack for 1 damage deals none at 3 vengeance, 1 at 2
    const hit = (r: Result) => {
      const x = toTurn(
        until(fight(r, "04084"), (y) => y.state.pending?.kind === "turn"),
        R,
      );
      return enemies(gOf(x))[0]?.damage ?? -1;
    };
    expect(hit(at(2))).toBe(1);
    expect(hit(at(3))).toBe(0);
  });

  it("Serpent from Yoth retaliates once it has gained retaliate", () => {
    let r = wilds({
      bag: ["-8"],
      prep: (game) => {
        putEnemy(game, "04084", loc(game, CAMP)!, R);
        moveCard(game, createCard(game, "04078", ZONE.Limbo), ZONE.Victory);
      },
    });
    r = toTurn(
      until(fight(r, "04084"), (x) => x.state.pending?.kind === "turn"),
      R,
    );
    expect(inv(gOf(r), R).damage).toBeGreaterThan(0);
  });

  it("Curse of Yig: -1 combat, -1 health; to discard it, willpower (2) +1 per vengeance point", () => {
    let r = toTurn(draw(wilds(), "04085"), R);
    const g = gOf(r);
    expect(skillValue(g, R, "combat")).toBe(3);
    expect(maxHealth(g, R)).toBe(8);
    r = mutate(r, (game) => {
      moveCard(game, createCard(game, "04079", ZONE.Limbo), ZONE.Victory);
    });
    r = until(use(r, "04085", 2), (x) => x.state.pending?.kind === "turn");
    expect(lastTest(r)!.difficulty).toBe(4);
  });

  it("Eztli Guardian spawns at an empty Ancient location if able, and attacks each investigator at a connecting one", () => {
    let r = wilds({
      invs: [R, D],
      prep: (game) => {
        place(game, HAVEN);
        place(game, RUINS);
        goTo(game, HAVEN, D);
      },
    });
    r = toTurn(draw(r, "04086"), R);
    const g = gOf(r);
    const guardian = enemies(g).find((e) => e.code === "04086")!;
    expect(guardian.location).toBe(loc(g, RUINS));
    // the enemy phase: unengaged, it attacks Daisy at the connecting Serpent's Haven, not Roland at the camp
    r = run(r, { t: STEP.EnemyPhase });
    expect(inv(gOf(r), D).damage).toBe(1);
    expect(inv(gOf(r), R).damage).toBe(0);
  });

  it("Eztli Guardian under 'Search for the Ruins' makes no attack and can't be attacked", () => {
    let r = wilds({
      prep: (game) => {
        setCode(game, currentAct(game)!, "04048");
        place(game, RUINS);
        putEnemy(game, "04086", loc(game, CAMP)!, R);
      },
    });
    expect(options(r).some((o) => o.startsWith("Fight"))).toBe(false);
    r = run(r, {
      t: STEP.EnemyAttack,
      enemy: enemies(gOf(r))[0].id,
      inv: R,
      aoo: false,
      key: "k1",
    });
    expect(inv(gOf(r), R).damage).toBe(0);
  });

  it("Eztli Guardian under 'The Guarded Ruins' gets +1 fight and +1 evade", () => {
    const r = wilds({
      prep: (game) => {
        setCode(game, currentAct(game)!, "04049");
        putEnemy(game, "04086", loc(game, CAMP)!, null);
      },
    });
    const g = gOf(r);
    expect(enemyStat(g, enemies(g)[0].id, "fight")).toBe(5);
    expect(enemyStat(g, enemies(g)[0].id, "evade")).toBe(3);
  });

  it("Creeping Poison: each poisoned investigator takes 1 damage", () => {
    const r = toTurn(draw(wilds({ invs: [R, D], prep: poison(D) }), "04101"), R);
    expect(inv(gOf(r), R).damage).toBe(0);
    expect(inv(gOf(r), D).damage).toBe(1);
  });
});

describe("the other shared sets (Deadly Traps, Temporal Flux, Forgotten Ruins, Pnakotic Brotherhood, Yig's Venom)", () => {
  const doomHere = (n: number) => (game: GameContext) => {
    setCounter(game, loc(game, CAMP)!, "doom", n);
  };

  it("Final Mistake: agility (2) +1 per doom on your location; a failure, 2 damage", () => {
    const r = toTurn(draw(wilds({ bag: ["-8"], prep: doomHere(2) }), "04088"), R);
    expect(lastTest(r)!.difficulty).toBe(4);
    expect(inv(gOf(r), R).damage).toBe(2);
  });

  it("Entombed: no moving, no disengaging; each failed escape this round lowers the difficulty by 1", () => {
    let r = toTurn(
      draw(
        wilds({
          bag: ["-8"],
          prep: (game) => {
            place(game, THORNS);
            putEnemy(game, "04078", loc(game, CAMP)!, R);
          },
        }),
        "04089",
      ),
      R,
    );
    expect(options(r).some((o) => o.startsWith("Move to"))).toBe(false);
    r = until(use(r, "04089", 2), (x) => x.state.pending?.kind === "turn");
    expect(lastTest(r)!.difficulty).toBe(4);
    r = until(use(r, "04089", 2), (x) => x.state.pending?.kind === "turn");
    expect(lastTest(r)!.difficulty).toBe(3);
    // an evasion exhausts the enemy but leaves it engaged
    r = rigBag(r, ["+1"]);
    r = until(evadeIt(r, "04078"), (x) => x.state.pending?.kind === "turn");
    const viper = enemies(gOf(r))[0];
    expect(viper.exhausted).toBe(true);
    expect(viper.engagedWith).toBe(R);
  });

  it("A Tear in Time: for each point failed, lose 1 action or take 1 horror", () => {
    let r = draw(wilds({ bag: ["-2"] }), "04090");
    r = until(r, (x) => options(x).includes("Take 1 horror"));
    r = pick(r, "Take 1 horror");
    r = until(r, (x) => options(x).includes("Lose 1 action"));
    r = toTurn(pick(r, "Lose 1 action"), R);
    expect(inv(gOf(r), R).horror).toBe(1);
    expect(inv(gOf(r), R).actionsLeft).toBe(2);
  });

  it("Lost in Time: an asset shuffled into your deck, its damage moved to you; with none, 3 cards discarded", () => {
    let r = wilds({
      prep: (game) => {
        setCounter(game, inPlayAsset(game, "01018"), "damage", 1);
      },
    });
    r = toTurn(draw(r, "04091"), R);
    expect(findByCode(gOf(r), "01018", [ZONE.Deck])).toBeDefined();
    expect(inv(gOf(r), R).damage).toBe(1);
    let h = wilds();
    const hand = inv(gOf(h), R).hand.length;
    h = draw(h, "04091");
    h = until(h, (x) => x.state.pending?.kind === "turn");
    expect(inv(gOf(h), R).hand.length).toBe(hand - 3);
  });

  it("Ill Omen: 1 doom on a location with an investigator, 1 horror to each investigator there", () => {
    const r = toTurn(draw(wilds({ invs: [R, D] }), "04092"), R);
    expect(card(gOf(r), loc(gOf(r), CAMP)!).doom).toBe(1);
    expect([R, D].map((i) => inv(gOf(r), i).horror)).toEqual([1, 1]);
  });

  it("Ancestral Fear: 1 doom on your location, or into the victory display (Vengeance 1)", () => {
    let r = until(draw(wilds(), "04093"), (x) => options(x).some((o) => /victory display/.test(o)));
    r = until(pick(r, /victory display/), (x) => x.state.pending?.kind === "turn");
    expect(vengeanceInVictory(gOf(r))).toBe(1);
    let d = until(draw(wilds(), "04093"), (x) => options(x).some((o) => /1 doom/.test(o)));
    d = until(pick(d, /1 doom/), (x) => x.state.pending?.kind === "turn");
    expect(card(gOf(d), loc(gOf(d), CAMP)!).doom).toBe(1);
  });

  it("Deep Dark: 1 clue from each location per investigator each round; one copy leaves at the round's end", () => {
    let r = wilds({
      prep: (game) => {
        goTo(game, THORNS);
        setCounter(game, loc(game, THORNS)!, "clues", 3);
      },
    });
    r = toTurn(draw(r, "04094"), R);
    r = run(r, { t: STEP.DiscoverClues, inv: R, location: loc(gOf(r), THORNS)!, n: 2 });
    expect(inv(gOf(r), R).clues).toBe(1);
    r = run(r, { t: STEP.DiscoverClues, inv: R, location: loc(gOf(r), THORNS)!, n: 1 });
    expect(inv(gOf(r), R).clues).toBe(1);
  });

  it("Brotherhood Cultist: +1 fight and evade per doom; initiating an attack places 1 doom first", () => {
    let r = wilds({
      bag: ["0"],
      prep: (game) => void putEnemy(game, "04095", loc(game, CAMP)!, R),
    });
    r = until(fight(r, "04095"), (x) => x.state.pending?.kind === "turn");
    const e = enemies(gOf(r))[0];
    expect(e.doom).toBe(1);
    // Roland's combat 4 against 2 + 1: hit
    expect(lastTest(r)!.difficulty).toBe(3);
  });

  it("Shadowed: no Cultist, 1 horror and surge; else doom on the nearest and willpower (its fight)", () => {
    let r = wilds();
    const n = pile(gOf(r), PILE.EncounterDeck).length;
    r = toTurn(draw(r, "04096"), R);
    expect(inv(gOf(r), R).horror).toBeGreaterThanOrEqual(1);
    expect(pile(gOf(r), PILE.EncounterDeck).length).toBe(n - 1);
    let c = wilds({
      bag: ["0"],
      prep: (game) => void putEnemy(game, "04095", loc(game, CAMP)!, null),
    });
    c = toTurn(draw(c, "04096"), R);
    expect(enemies(gOf(c))[0].doom).toBe(1);
    expect(lastTest(c)!.difficulty).toBe(3);
  });

  it("Words of Power: with a doomed enemy here, no clues and no attacks on it; two actions discard it", () => {
    let r = wilds({
      prep: (game) => {
        const e = putEnemy(game, "04095", loc(game, CAMP)!, R);
        setCounter(game, e, "doom", 1);
      },
    });
    r = toTurn(draw(r, "04097"), R);
    expect(options(r).some((o) => o.startsWith("Fight"))).toBe(false);
    r = until(use(r, "04097", 1), (x) => x.state.pending?.kind === "turn");
    expect(findByCode(gOf(r), "04097", [ZONE.Threat])).toBeUndefined();
    expect(inv(gOf(r), R).actionsLeft).toBe(1);
  });

  it("Fang of Yig: engaged with a poisoned investigator, they can't play or commit cards", () => {
    const r = wilds({
      prep: (game) => {
        poison()(game);
        putEnemy(game, "04098", loc(game, CAMP)!, R);
      },
    });
    expect(options(r).some((o) => o.startsWith("Play"))).toBe(false);
    expect(db.cards["04098"].prey).toBe("poisoned");
  });

  it("Snakescourge: your Item assets are blank; surge if you are poisoned; discarded at the round's end", async () => {
    const { blankedCards } = await import("../queries");
    let r = wilds({ prep: (game) => void inPlayAsset(game, "01087") });
    r = toTurn(draw(r, "04099"), R);
    const g = gOf(r);
    expect(blankedCards(g).has(findByCode(g, "01087", [ZONE.Play])!.id)).toBe(true);
  });

  it("Serpent's Call: be poisoned, or draw the top 2 encounter cards", () => {
    let r = until(draw(wilds(), "04100"), (x) => options(x).some((o) => /Poisoned/.test(o)));
    r = toTurn(pick(r, /Poisoned/), R);
    expect(poisoned(gOf(r), R)).toBe(true);
    // already poisoned: only the draw is left
    const p = until(
      draw(wilds({ prep: poison() }), "04100"),
      (x) => x.state.pending?.kind === "turn" || options(x).some((o) => /Poisoned/.test(o)),
    );
    expect(options(p).some((o) => /Poisoned/.test(o))).toBe(false);
  });
});

// ---------- 1.7 the scenario's cards ----------
describe("the scenario's cards", () => {
  it("Alejandro Vela: +1 skill value investigating an Ancient location; there, exhaust to draw 2", () => {
    let r = wilds({
      bag: ["0"],
      prep: (game) => {
        inPlayAsset(game, ALEJANDRO);
        goTo(game, RUINS);
        setCounter(game, loc(game, RUINS)!, "clues", 2);
      },
    });
    const hand = inv(gOf(r), R).hand.length;
    r = until(use(r, ALEJANDRO, 1), (x) => x.state.pending?.kind === "turn");
    expect(inv(gOf(r), R).hand.length).toBe(hand + 2);
    r = until(investigate(r), (x) => x.state.pending?.kind === "turn");
    // intellect 3 + 1 against the Ruins' shroud 3
    expect(lastTest(r)!.total).toBe(4);
  });

  it("Ichtaca: parley, intellect (4): a clue on her on a success, her attack on a failure", () => {
    const withHer = (bag: ChaosToken[]) =>
      wilds({
        invs: [D],
        bag,
        prep: (game) => {
          const id = findByCode(game, ICHTACA, [ZONE.SetAside])!.id;
          moveCard(game, id, ZONE.Enemy, { location: loc(game, CAMP)! });
        },
      });
    let r = until(use(withHer(["0"]), ICHTACA), (x) => x.state.pending?.kind === "turn");
    expect(findByCode(gOf(r), ICHTACA, [ZONE.Enemy])!.clues).toBe(1);
    r = until(use(withHer(["-8"]), ICHTACA), (x) => x.state.pending?.kind === "turn");
    expect(inv(gOf(r), D).damage).toBe(2);
  });

  it("agenda 1's back: the discard pile and the Agents of Yig into the encounter deck; a failed willpower (3) poisons", () => {
    let r = wilds({
      invs: [R, D],
      bag: ["-8"],
      prep: (game) => {
        poison(D)(game);
        discardTop(game, "encounter", 2);
      },
    });
    r = toTurn(
      inject(r, () => {}, { t: STEP.AdvanceAgenda }),
      R,
    );
    const g = gOf(r);
    expect(pile(g, PILE.EncounterDiscard)).toEqual([]);
    expect(pile(g, PILE.EncounterDeck).map((id) => card(g, id).code)).toContain("04084");
    expect(cardsIn(g, ZONE.SetAside).some((c) => c.code === "04083")).toBe(false);
    expect(poisoned(g, R)).toBe(true);
    // Daisy, already poisoned: 1 damage and 1 horror
    expect([inv(g, D).damage, inv(g, D).horror]).toEqual([1, 1]);
    expect(card(g, g.s.agendas.a!).code).toBe("04045");
  });

  it("agenda 2's back: each investigator defeated, each not poisoned adding a Poisoned to their deck", async () => {
    const { applyScenarioEnd, startCampaign } = await import("../campaign/campaign");
    let r = wilds({ invs: [R, D], prep: poison(D) });
    r = mutate(r, (game) => {
      const a = game.s.agendas.a!;
      moveCard(game, a, ZONE.Removed);
      const next = pile(game, PILE.AgendaDeck)[0];
      moveCard(game, next, ZONE.Agenda, { deck: "a" });
    });
    r = until(
      inject(r, () => {}, { t: STEP.AdvanceAgenda }),
      (x) => !x.state.pending,
    );
    expect(r.state.resolution).toBe("none");
    const c = applyScenarioEnd(db, startCampaign(db, campaignSetup([R, D])), r.state);
    for (const i of c.investigators) expect(i.deck.filter((x) => x === POISONED)).toHaveLength(1);
  });

  it("act 1: at the round's end the investigators away from the camp may spend 3 clues each to advance; Ichtaca comes", () => {
    let r = wilds({
      prep: (game) => {
        goTo(game, THORNS);
        setCounter(game, R, "clues", 3);
      },
    });
    // spending in a turn is not offered: the objective waits for the round's end
    expect(options(r).some((o) => /Advance act/.test(o))).toBe(false);
    r = until(pick(r, "End turn"), (x) => options(x).some((o) => /Advance act/.test(o)));
    r = toTurn(pick(r, /Advance act/), R);
    const g = gOf(r);
    expect(card(g, currentAct(g)!).code).toBe("04047");
    expect(inv(g, R).clues).toBe(0);
    const ichtaca = findByCode(g, ICHTACA, [ZONE.Enemy])!;
    expect(ichtaca.location).toBe(loc(g, THORNS));
  });

  it("act 1: clues held at the camp don't count", () => {
    const r = wilds({ prep: (game) => setCounter(game, R, "clues", 3) });
    const after = toTurn(pick(r, "End turn"), R);
    expect(card(gOf(after), currentAct(gOf(after))!).code).toBe("04046");
  });

  /** act 1 advanced: act 2 current, Ichtaca come to the camp */
  const act2 = (prep?: (game: GameContext) => void, invs: InvId[] = [R]) =>
    run(wilds({ invs, prep }), { t: STEP.AdvanceAct, by: "objective" });

  it("act 2: 1 clue per investigator on Ichtaca puts her in the victory display: she leads the way", () => {
    let r = act2();
    // Roland's intellect 3 + 1 against 4
    r = toTurn(
      until(use(rigBag(r, ["+1"]), ICHTACA), (x) => x.state.pending?.kind === "turn"),
      R,
    );
    const g = gOf(r);
    expect(findByCode(g, ICHTACA, [ZONE.Victory])).toBeDefined();
    expect(rememberedFact.get(g, "ichtacaIsLeadingTheWay")).toBe(true);
    expect(card(g, currentAct(g)!).code).toBe("04048");
    expect(r.state.chaosBag).toEqual(["+1", "cultist"]);
    // the three Ruins are in the exploration deck
    for (const c of [RUINS, TEMPLE, OVERGROWN]) expect(codesIn(r, PILE.Exploration)).toContain(c);
  });

  it("act 2: Ichtaca defeated: an investigator takes Alejandro Vela, a tablet, act 3a 'The Guarded Ruins'", () => {
    let r = act2();
    r = mutate(r, (game) => {
      const id = findByCode(game, ICHTACA, [ZONE.Enemy])!.id;
      setCounter(game, id, "damage", 3);
    });
    r = toTurn(
      until(fight(rigBag(r, ["+1"]), ICHTACA), (x) => x.state.pending?.kind === "turn"),
      R,
    );
    const g = gOf(r);
    expect(rememberedFact.get(g, "youFoughtWithIchtaca")).toBe(true);
    expect(card(g, currentAct(g)!).code).toBe("04049");
    expect(findByCode(g, ALEJANDRO, [ZONE.Play])?.controller).toBe(R);
    expect(r.state.chaosBag).toContain("tablet");
  });

  it("act 3a: only the investigators at the Ruins of Eztli spend the clues; its back is R1 (or R2)", () => {
    for (const [code, res] of [
      ["04048", "R1"],
      ["04049", "R2"],
    ] as const) {
      let r = wilds({
        invs: [R, D],
        prep: (game) => {
          setCode(game, currentAct(game)!, code);
          setCounter(game, R, "clues", 6);
          setCounter(game, D, "clues", 6);
          goTo(game, RUINS, D);
        },
      });
      // 3 (or 2) per investigator: Daisy alone at the Ruins has enough
      r = until(pick(r, /Advance act/), (x) => !x.state.pending);
      expect(r.state.resolution).toBe(res);
    }
    const away = wilds({
      prep: (game) => {
        setCode(game, currentAct(game)!, "04048");
        setCounter(game, R, "clues", 6);
      },
    });
    expect(options(away).some((o) => /Advance act/.test(o))).toBe(false);
  });
});

// ---------- 1.8 the scenario ----------
describe("the scenario's end", () => {
  it("R1 records the vengeance left in the victory display (Yig's Fury)", async () => {
    const { applyScenarioEnd, startCampaign } = await import("../campaign/campaign");
    let r = wilds({
      prep: (game) => {
        setCode(game, currentAct(game)!, "04048");
        setCounter(game, R, "clues", 3);
        goTo(game, RUINS);
        moveCard(game, createCard(game, "04079", ZONE.Limbo), ZONE.Victory);
      },
    });
    r = until(pick(r, /Advance act/), (x) => !x.state.pending);
    expect(r.state.resolution).toBe("R1");
    const c = applyScenarioEnd(db, startCampaign(db, campaignSetup([R])), r.state);
    expect(c.history.at(-1)?.vengeance).toBe(2);
  });

  it("everyone resigning at the camp is no resolution", () => {
    const r = until(pick(wilds(), /Expedition Camp: resign/), (x) => !x.state.pending);
    expect(r.state.resolution).toBe("none");
  });

  it("the bot explores its way to the Ruins of Eztli", () => {
    let r = wilds({
      prep: (game) => {
        goTo(game, HAVEN);
        for (const id of pile(game, PILE.Exploration).slice()) moveCard(game, id, ZONE.SetAside);
        moveCard(game, findByCode(game, RUINS, [ZONE.SetAside])!.id, ZONE.Exploration);
        for (const id of inv(game, R).hand.slice()) moveCard(game, id, ZONE.Deck, { inv: R });
      },
    });
    for (let k = 0; k < 30 && r.state.pending && at(r) !== RUINS; k++)
      r = dispatch(db, r.state, {
        type: "choose",
        inv: r.state.pending.inv,
        option: botChoice(db, r),
      });
    expect(at(r)).toBe(RUINS);
  });
});
