/** Turn Back Time (campaign-the-forgotten-age, group 10): setup, tokens, the three acts, the end. */
import { beforeAll, describe, expect, it } from "vitest";
import { loadPack } from "../../content";
import type { ChaosToken, Difficulty } from "../../content/schema";
import type { Result } from "../index";
import { db, deckCodes, gOf, pick, putEnemy } from "../kits/testkit";
import { game, inject, lastTest, toTurn, until, use } from "../kits/driver";
import {
  card,
  currentAct,
  inv,
  pile,
  placeInvestigator,
  reveal,
  setController,
  setCounter,
  type GameContext,
} from "../context";
import { moveCard } from "../movement";
import { cardsIn, findByCode, vengeanceInVictory } from "../queries";
import { STEP } from "../steps/step";
import { PILE, ZONE } from "../world/constants";
import type { InvId, Step } from "../world/types";

beforeAll(async () => {
  await loadPack("tfa");
});

const R = "01001";
const D = "01002";
const ENTRYWAY = "04060";
const CHAMBER = "04068";
const RELIC = "04303";
const OLD_RELIC = "04061";
const HARBINGER = "04062";
const YIG = "04296";

interface Opts {
  invs?: InvId[];
  bag?: ChaosToken[];
  difficulty?: Difficulty;
  prep?: (game: GameContext) => void;
  relicIn?: InvId;
}
const tbt = ({ invs = [R], bag = ["0"], difficulty = "standard", prep, relicIn = R }: Opts = {}) =>
  game({
    scenario: "turn-back-time",
    investigators: invs,
    bag,
    prep,
    extra: {
      campaignId: "the-forgotten-age",
      difficulty,
      investigators: invs.map((code) => ({
        code,
        deck: [...deckCodes("roland-starter"), ...(code === relicIn ? [RELIC] : [])],
      })),
    },
  });

const loc = (game: GameContext, code: string) => findByCode(game, code, [ZONE.Location])?.id;
const run = (r: Result, ...steps: Step[]) =>
  toTurn(
    inject(r, () => {}, ...steps),
    R,
  );
const testOf = (difficulty = 0): Step => ({
  t: STEP.Eff,
  effect: { op: "skillTest", skill: "willpower", difficulty },
  ctx: { you: R, source: null },
});
const mods = (r: Result) =>
  (r.state.log.findLast((e) => e.type === "testResult")!.data as { tokenMods: number[] }).tokenMods;
const toAct = (game: GameContext, code: string) => {
  while (card(game, currentAct(game)!).code !== code) {
    moveCard(game, currentAct(game)!, ZONE.Removed);
    moveCard(game, cardsIn(game, ZONE.ActDeck)[0].id, ZONE.Act);
  }
};
/** the Chamber of Time in play, revealed, the investigator in it */
const inChamber = (game: GameContext, who: InvId = R) => {
  const c = findByCode(game, CHAMBER, [ZONE.SetAside])!;
  moveCard(game, c.id, ZONE.Location);
  reveal(game, c.id);
  setCounter(game, c.id, "clues", 0);
  placeInvestigator(game, who, c.id);
  return c.id;
};

describe("setup", () => {
  it("the Entryway alone in play, everyone there; Eztli's exploration deck; the Harbinger and the Chamber set aside", () => {
    const g = gOf(tbt({ invs: [R, D] }));
    expect(cardsIn(g, ZONE.Location).map((l) => l.code)).toEqual([ENTRYWAY]);
    expect([R, D].map((i) => card(g, inv(g, i).location!).code)).toEqual([ENTRYWAY, ENTRYWAY]);
    expect(pile(g, PILE.Exploration)).toHaveLength(10);
    const aside = cardsIn(g, ZONE.SetAside).map((c) => c.code);
    expect(aside).toContain(HARBINGER);
    expect(aside).toContain(CHAMBER);
  });

  it("the acts are Turn Back Time's own; Eztli's agendas", () => {
    const g = gOf(tbt());
    expect(card(g, currentAct(g)!).code).toBe("04345");
    expect(cardsIn(g, ZONE.Agenda).map((c) => c.code)).toEqual(["04055"]);
  });

  it("the old Relic of Ages leaves the game; the owner's Relic (Repossess the Past) is set aside, out of the deck", () => {
    const g = gOf(tbt());
    expect(findByCode(g, OLD_RELIC, [ZONE.SetAside, ZONE.EncounterDeck])).toBeUndefined();
    const relic = findByCode(g, RELIC, [ZONE.SetAside, ZONE.Deck, ZONE.Hand])!;
    expect(relic.zone).toBe(ZONE.SetAside);
  });
});

describe("chaos tokens", () => {
  const doomOn = (n: number[]) => (game: GameContext) => {
    const e = loc(game, ENTRYWAY)!;
    setCounter(game, e, "doom", n[0]);
    if (n.length > 1) {
      const c = inChamber(game);
      setCounter(game, c, "doom", n[1]);
      placeInvestigator(game, R, e);
    }
  };
  for (const d of ["easy", "standard"] as const)
    describe(d, () => {
      it("skull: -X, the locations with doom", () => {
        expect(
          mods(run(tbt({ bag: ["skull"], difficulty: d, prep: doomOn([2, 3]) }), testOf())),
        ).toEqual([-2]);
      });
      it("elder thing: -4; 1 doom on your location on a failure only", () => {
        const failed = run(tbt({ bag: ["elderThing"], difficulty: d }), testOf(5));
        expect(mods(failed)).toEqual([-4]);
        expect(card(gOf(failed), loc(gOf(failed), ENTRYWAY)!).doom).toBe(1);
        const passed = run(tbt({ bag: ["elderThing"], difficulty: d }), testOf(-10));
        expect(card(gOf(passed), loc(gOf(passed), ENTRYWAY)!).doom).toBe(0);
      });
    });
  for (const d of ["hard", "expert"] as const)
    describe(d, () => {
      it("skull: -X, the doom on locations", () => {
        expect(
          mods(run(tbt({ bag: ["skull"], difficulty: d, prep: doomOn([2, 3]) }), testOf())),
        ).toEqual([-5]);
      });
      it("elder thing: -6; 1 doom on your location whatever the result", () => {
        const r = run(tbt({ bag: ["elderThing"], difficulty: d }), testOf(-10));
        expect(mods(r)).toEqual([-6]);
        expect(lastTest(r)!.success).toBe(true);
        expect(card(gOf(r), loc(gOf(r), ENTRYWAY)!).doom).toBe(1);
      });
    });
  it("no cultist or tablet line: they are 0 (the bag's own value)", async () => {
    const { tokensReal } = await import("../../content/implemented");
    expect(tokensReal(db, "turn-back-time")).toBe(true);
  });
});

describe("the acts", () => {
  it("Sleeping Corridors: the Chamber of Time into the exploration deck; the act in the victory display with Vengeance 2", () => {
    const r = run(tbt(), { t: STEP.AdvanceAct, by: "objective" });
    const g = gOf(r);
    expect(card(g, currentAct(g)!).code).toBe("04346");
    expect(pile(g, PILE.Exploration).map((id) => card(g, id).code)).toContain(CHAMBER);
    expect(cardsIn(g, ZONE.Victory).map((c) => c.code)).toContain("04345");
    expect(vengeanceInVictory(g)).toBe(2);
  });

  it("Reversal: an investigator in the Chamber takes the Relic; Yig spawns there; Vengeance 2 more", () => {
    const r = run(tbt({ prep: (g) => (toAct(g, "04346"), void inChamber(g)) }), {
      t: STEP.AdvanceAct,
      by: "objective",
    });
    const g = gOf(r);
    expect(card(g, currentAct(g)!).code).toBe("04347");
    const relic = findByCode(g, RELIC, [ZONE.Play])!;
    expect(relic.controller).toBe(R);
    const yig = findByCode(g, YIG, [ZONE.Enemy])!;
    expect(card(g, yig.location!).code).toBe(CHAMBER);
    expect(cardsIn(g, ZONE.Victory).map((c) => c.code)).toContain("04346");
  });

  const momentOf = (bag: ChaosToken[], yigDamage = 0) =>
    tbt({
      bag,
      prep: (g) => {
        toAct(g, "04347");
        const chamber = inChamber(g);
        const relic = findByCode(g, RELIC, [ZONE.SetAside])!;
        moveCard(g, relic.id, ZONE.Play);
        setController(g, relic.id, R);
        setCounter(g, R, "clues", 2);
        const yig = putEnemy(g, YIG, chamber);
        setCounter(g, yig, "damage", yigDamage);
      },
    });

  it("Moment of Doom: the Relic's controller tests willpower or intellect (4): a clue to doom here, 3 damage to Yig", () => {
    let x = use(momentOf(["+1"]), "04347");
    x = toTurn(pick(x, /willpower/i), R);
    const g = gOf(x);
    expect(lastTest(x)!.difficulty).toBe(4);
    expect(inv(g, R).clues).toBe(1);
    expect(card(g, loc(g, CHAMBER)!).doom).toBe(1);
    expect(card(g, findByCode(g, YIG, [ZONE.Enemy])!.id).damage).toBe(3);
  });

  it("Moment of Doom: not offered to an investigator without the Relic", () => {
    const r = tbt({ prep: (g) => toAct(g, "04347") });
    expect(r.state.pending!.options.map((o) => o.label).join("|")).not.toMatch(
      /Relic of Ages: test/,
    );
  });

  // Yig: 6 health, +6 per investigator (one here): 9 damage on it, the Relic deals the last 3
  it("Yig defeated: Yig's Fall, R1", () => {
    let x = use(momentOf(["+1"], 9), "04347");
    x = until(pick(x, /willpower/i), (y) => !y.state.pending);
    expect(x.state.resolution).toBe("R1");
  });
});
