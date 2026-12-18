/**
 * The bot (`src/engine/bot.ts`) plays The Forgotten Age's scenarios (campaign-the-forgotten-age task 13.2): Roland
 * Banks and Daisy Walker with their starter decks, the campaign's chaos bag, an empty campaign log unless said. The
 * engine must never refuse one of its choices, and each game ends: that is what this test checks, on seeds 1–3.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { loadPack } from "../../content";
import { botChoice } from "../bot";
import { createGame, dispatch, type Result } from "../index";
import { db, deckCodes } from "../kits/testkit";

const CAMPAIGN = "the-forgotten-age";

beforeAll(async () => {
  await loadPack("tfa");
});

function playOut(
  scenarioId: string,
  seed: number,
  campaignLog: Record<string, unknown> = {},
): Result {
  let r = createGame(db, {
    campaignId: CAMPAIGN,
    scenarioId,
    difficulty: "standard",
    seed,
    campaignLog,
    chaosBag: [...(db.campaigns[CAMPAIGN].chaosBags.standard ?? [])],
    investigators: [
      { code: "01001", deck: deckCodes("roland-starter") },
      { code: "01002", deck: deckCodes("daisy-starter") },
    ],
  });
  for (let k = 0; r.state.pending && k < 6000; k++) {
    const p = r.state.pending;
    const res = dispatch(db, r.state, { type: "choose", inv: p.inv, option: botChoice(db, r) });
    if (res.error) throw new Error(`${scenarioId} seed ${seed}: ${res.error}`);
    r = res;
  }
  return r;
}

const SCENARIOS: [string, Record<string, unknown>?][] = [
  ["wilds"],
  ["eztli"],
  ["threads-of-fate"],
  ["the-boundary-beyond"],
  ["heart-of-the-elders-part-1"],
  ["heart-of-the-elders-part-2"],
  ["the-city-of-archives"],
  ["the-city-of-archives", { resistedCaptivity: true }],
  ["the-depths-of-yoth"],
  ["shattered-aeons"],
  ["turn-back-time"],
];

describe("the bot plays The Forgotten Age's scenarios to their end", () => {
  for (const [id, log] of SCENARIOS)
    for (const seed of [1, 2, 3])
      it(`${id}${log ? ` ${Object.keys(log).join(",")}` : ""} seed ${seed}`, () => {
        const r = playOut(id, seed, log);
        expect(r.state.phase).toBe("ended");
        expect(r.state.resolution).toBeTruthy();
      });
});
