/**
 * The vocabulary The Untamed Wilds' cards add (campaign-the-forgotten-age, task 1.2): a number plus a counted amount, a
 * spawn narrowed to a trait if able, a group effect with a choice for each investigator, keywords granted under a
 * condition that the engine honours (retaliate), and an encounter card's forced condition read for the event's investigator.
 * Each card that uses them has its own test in src/engine/__tests__/tfa-wilds.test.ts.
 */
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { loadPack } from "../../../content";
import type { CardDef, Effect } from "../../../content/schema";
import type { Result } from "../../index";
import { inv, setController, setCounter, type GameContext } from "../../context";
import { createCard } from "../../movement";
import { enemies, locations, POISONED, spawnTargets } from "../../queries";
import { ZONE } from "../../world/constants";
import { amt } from "../targets";
import { addLocation, fight, game, inject, investigate, toTurn, until } from "../../kits/driver";
import { db, gOf, pick, putEnemy } from "../../kits/testkit";
import { STEP } from "../../steps/step";

beforeAll(async () => {
  await loadPack("tfa");
});

const R = "01001";
const D = "01002";
const STUDY = "01111";
const saved = new Map<string, CardDef>();
const patch = (code: string, fields: Partial<CardDef>) => {
  if (!saved.has(code)) saved.set(code, db.cards[code]);
  db.cards[code] = { ...db.cards[code], ...fields };
};
afterEach(() => {
  for (const [code, d] of saved) db.cards[code] = d;
  saved.clear();
});
const effect = (r: Result, e: Effect, you = R) =>
  inject(r, () => {}, { t: STEP.Eff, effect: e, ctx: { you, source: null } });

describe("amounts", () => {
  it("{ add, to }: a number plus vengeance, or the doom on your location", () => {
    const g = gOf(
      game({
        investigators: [R],
        prep: (game) => setCounter(game, inv(game, R).location!, "doom", 2),
      }),
    );
    expect(amt(g, { add: 2, to: "doomOnYourLocation" }, { you: R })).toBe(4);
    expect(amt(g, { add: 2, to: "vengeanceInVictory" }, { you: R })).toBe(2);
    expect(amt(g, "doomOnYourLocation", { you: R })).toBe(2);
  });
});

describe("spawn", () => {
  it("traitIfAble narrows the candidates to the trait when one has it, else keeps them all", () => {
    const g = gOf(
      game({
        investigators: [R],
        prep: (game) => void addLocation(game, "01112", [[STUDY, "01112"]]),
      }),
    );
    const hallway = locations(g).find((l) => l.code === "01112")!.id;
    // the Hallway is empty, the Study has Roland: of empty ones, a Ghoul location if able (none), so the Hallway
    expect(spawnTargets(g, { empty: true, traitIfAble: "Ghoul" }, null)).toEqual([hallway]);
    patch("01112", { traits: ["Ancient"] });
    expect(spawnTargets(g, { traitIfAble: "Ancient" }, null)).toEqual([hallway]);
  });
});

describe("a group effect with a choice each", () => {
  it("forInvestigator each, chooseOne: each investigator chooses in turn", () => {
    let r = game({ investigators: [R, D] });
    r = effect(r, {
      op: "forInvestigator",
      target: "each",
      effects: [
        {
          op: "chooseOne",
          options: [
            { label: "Gain 1 resource", effects: [{ op: "gainResources", amount: 1 }] },
            { label: "Take 1 horror", effects: [{ op: "takeHorror", amount: 1 }] },
          ],
        },
      ],
    });
    expect(r.state.pending?.inv).toBe(R);
    r = pick(r, "Take 1 horror");
    expect(r.state.pending?.inv).toBe(D);
    r = toTurn(pick(r, "Gain 1 resource"), R);
    expect(inv(gOf(r), R).horror).toBe(1);
    expect(inv(gOf(r), D).horror).toBe(0);
  });
});

describe("keywords and conditions", () => {
  it("retaliate granted by a constant ability under a condition is honoured", () => {
    // a Ghoul Minion that gains retaliate (its condition always holds)
    patch("01160", {
      abilities: [
        {
          kind: "constant",
          condition: { all: [] },
          modifiers: [{ keyword: "retaliate", scope: "self" }],
        },
      ],
    });
    let r = game({
      investigators: [R],
      bag: ["-8"],
      prep: (game) => void putEnemy(game, "01160", inv(game, R).location!, R),
    });
    r = until(fight(r, "01160"), (x) => x.state.pending?.kind === "turn");
    // the attack missed: the minion retaliated
    expect(inv(gOf(r), R).damage).toBeGreaterThan(0);
    expect(enemies(gOf(r))).toHaveLength(1);
  });

  it("an encounter card's forced condition reads the event's investigator as you", () => {
    // the Study: "Forced - after you fail a skill test here, if you are poisoned: take 1 damage"
    patch(STUDY, {
      abilities: [
        {
          kind: "forced",
          trigger: "skillTestFailed",
          condition: { all: [{ eventAtThisLocation: true }, { poisoned: true }] },
          effects: [{ op: "takeDamage", amount: 1 }],
        },
      ],
    });
    const poison = (game: GameContext) => {
      const id = createCard(game, POISONED, ZONE.Threat);
      setController(game, id, R);
    };
    const fail = (prep?: (game: GameContext) => void) =>
      toTurn(investigate(game({ investigators: [R], bag: ["-8"], prep })), R);
    expect(inv(gOf(fail()), R).damage).toBe(0);
    expect(inv(gOf(fail(poison)), R).damage).toBe(1);
  });
});
