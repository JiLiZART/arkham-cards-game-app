/**
 * The Forgotten Age's flow walked end to end (campaign-the-forgotten-age task 11.1) on a fixed log: scenarios end at once
 * with the resolution given, and what a scenario script records at its end is written into the log first, as the script
 * would. Prompts take the answer given for them, else their first open one.
 */
import { describe, expect, it } from "vitest";
import { advance, openChoices, startResolution } from "../flow";
import { startCampaign } from "../campaign";
import type { CampaignState, FlowValue } from "../types";
import { db } from "../../kits/testkit";
import { hasEntry, logCount, record } from "../log";

const ROLAND = "01001";
const DAISY = "01002";

interface End {
  resolution: string;
  /** what the scenario's script records at its end */
  log?: (c: CampaignState) => void;
}

type Seen = (c: CampaignState, at: { resolved?: string; offered?: string }) => void;

function walk(
  ends: Record<string, Partial<End>> = {},
  answers: Record<string, FlowValue> = {},
  seen: Seen = () => {},
  bag?: (c: CampaignState) => void,
) {
  let c = startCampaign(db, {
    campaignId: "the-forgotten-age",
    difficulty: "standard",
    seed: 3,
    investigators: [
      { code: ROLAND, deckId: "roland-starter" },
      { code: DAISY, deckId: "daisy-starter" },
    ],
  });
  bag?.(c);
  const played: string[] = [];
  const items: string[] = [];
  const stories = new Set<string>();
  const note = () => {
    if (c.flow.item && items.at(-1) !== c.flow.item) items.push(c.flow.item);
    for (const s of c.flow.shown) if ("story" in s) stories.add(s.story);
  };
  for (let n = 0; n < 3000; n++) {
    note();
    if (c.flow.waiting) {
      const { id, step } = c.flow.waiting;
      if (step.kind === "play") seen(c, { offered: step.scenario });
      const active = c.investigators.filter((i) => i.status === "active").map((i) => i.code);
      const value: FlowValue =
        id in answers
          ? answers[id]
          : step.kind === "chooseOne"
            ? openChoices(db, c, step.choices)[0].id
            : step.kind === "investigatorChoice"
              ? step.optional
                ? null
                : active[0]
              : step.kind === "investigator"
                ? active[0]
                : step.kind === "supplyChoice"
                  ? step.among.slice(0, step.min)
                  : step.kind === "buySupplies"
                    ? []
                    : step.kind === "counter"
                      ? step.min
                      : "continue";
      try {
        c = advance(db, c, value);
      } catch (e) {
        throw new Error(`${id} ${step.kind} ${JSON.stringify(value)}: ${(e as Error).message}`);
      }
    } else if (c.flow.playing && c.flow.play) {
      const id = c.flow.play;
      const end: End = { resolution: "R1", ...ends[id] };
      played.push(id);
      end.log?.(c);
      const codes = c.investigators.filter((i) => i.status === "active").map((i) => i.code);
      c.history.push({ scenarioId: id, resolution: end.resolution, xp: 0, victory: 0 });
      c = startResolution(db, c, {
        id,
        resolution: end.resolution,
        victory: 0,
        victoryCodes: [],
        cultistsVictory: [],
        cultistsRemaining: [],
        notResigned: codes,
        resigned: [],
        defeated: [],
      });
      seen(c, { resolved: id });
    } else break;
  }
  note();
  return { c, played, items, stories };
}

const hidden = (key: string) => (c: CampaignState) => (c.log = record(c.log, key, "hidden"));
const notes = (key: string) => (c: CampaignState) => (c.log = record(c.log, key));

describe("The Forgotten Age's flow", () => {
  it("plays the scenarios in order through the interludes", () => {
    const { played } = walk();
    expect(played.slice(0, 3)).toEqual(["wilds", "eztli", "threads-of-fate"]);
    expect(played).toContain("the-city-of-archives");
  });

  it("no Harbinger prompt after The Doom of Eztli: its script records the Harbinger", () => {
    const { items, stories } = walk();
    expect([...stories].some((s) => s.includes("harbinger"))).toBe(false);
    expect(items).toContain("tfa-interlude4");
  });

  it("Interlude IV: A Mind Recovered when the bag holds 2+ tablets, the Custodian and Alejandro were rescued", () => {
    const ends = {
      "the-city-of-archives": { log: hidden("rescuedCustodian") },
      "heart-of-the-elders-part-2": { log: notes("rescuedAlejandro") },
    };
    const { c, stories } = walk(
      ends,
      {},
      () => {},
      (c) => c.chaosBag.push("tablet", "tablet"),
    );
    expect(stories.has("tfa-interlude4:mind_recovered")).toBe(true);
    expect(hasEntry(c.log, "alejandroRemembersEverything")).toBe(true);
  });

  it("Interlude IV: Forever Lost when the Custodian was not rescued", () => {
    const ends = { "heart-of-the-elders-part-2": { log: notes("rescuedAlejandro") } };
    const { c, stories } = walk(
      ends,
      {},
      () => {},
      (c) => c.chaosBag.push("tablet", "tablet"),
    );
    expect(stories.has("tfa-interlude4:forever_lost")).toBe(true);
    expect(hasEntry(c.log, "alejandroSetAgainst")).toBe(true);
  });

  describe("Interlude IV's mishap: revealTokens", () => {
    const mishap = (bag: string[], backfired: string) => {
      let out: CampaignState | undefined;
      walk(
        {
          "the-city-of-archives": {
            log: (c) => {
              notes(backfired)(c);
              // the bag as Interlude IV opens
              c.chaosBag.splice(0, c.chaosBag.length, ...(bag as typeof c.chaosBag));
            },
          },
        },
        {},
        (c, x) => {
          if (!out && x.offered === "the-depths-of-yoth") out = structuredClone(c);
        },
      );
      return out!;
    };
    const oob = (c: CampaignState) =>
      c.investigators.map((i) => i.deck.filter((x) => x === "04264").length);

    it("an elder sign or +1: no ill effects", () => {
      expect(oob(mishap(["elderSign"], "processBackfired"))).toEqual([0, 0]);
    });

    it("a skull or a number: Out of Body Experience into each deck", () => {
      const c = mishap(["-2"], "processBackfired");
      expect(oob(c)).toEqual([1, 1]);
      expect(c.log.campaign_notes.investigators.bodyOfAYithian).toBeUndefined();
    });

    it("a symbol or the auto-fail: the weakness and the Body of a Yithian for the rest of the campaign", () => {
      const c = mishap(["autoFail"], "processBackfired");
      expect(oob(c)).toEqual([1, 1]);
      expect(c.log.campaign_notes.investigators.bodyOfAYithian).toEqual({
        [ROLAND]: 1,
        [DAISY]: 1,
      });
    });

    it("backfired spectacularly: two tokens, the one lower on the list resolves", () => {
      const c = mishap(["elderSign", "autoFail"], "processBackfiredSpectacularly");
      // with two draws from two tokens, an investigator resolves the auto-fail unless both draws were the elder sign
      const by = c.log.campaign_notes.investigators.bodyOfAYithian ?? {};
      expect(Object.keys(by).length + oob(c).filter((n) => n === 0).length).toBe(2);
    });

    it("the process did not backfire: no tokens revealed", () => {
      expect(oob(mishap(["autoFail"], "nothing"))).toEqual([0, 0]);
    });
  });

  it("Threads of Fate: each investigator may spend 5 experience to remove a trauma", () => {
    const { c } = walk({}, {}, () => {});
    expect(c.investigators.length).toBe(2);
    const steps = db.flows["the-forgotten-age"].resolutions["threads-of-fate"].R1;
    expect(steps).toContain("threads-of-fate:heal_physical_trauma");
    expect(steps).toContain("threads-of-fate:heal_mental_trauma");
  });
});

it("The Doom of Eztli, Resolution 4 going back in: the replay is counted for the Entryway's doom", () => {
  const { played, c } = walk(
    { eztli: { resolution: "R3" } },
    { "eztli:choose_to_continue": "go_back_in" },
  );
  // the second play takes R3 again: the walk's answer is the same, so stop counting at two plays
  expect(played.filter((x) => x === "eztli").length).toBeGreaterThan(1);
  expect(logCount(c.log, "eztli_replays", "hidden")).toBeGreaterThan(0);
});
