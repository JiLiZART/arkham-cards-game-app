/**
 * Every ability of a Forgotten Age encounter card that a player uses ([action], [fast] or a reaction, from the card's data
 * or its script) has its label in both locales, `ability.<code>.<index>` (campaign-the-forgotten-age, task 12.1; the
 * cards done so far: groups 1–10, 04043–04347). Without one the option shows the engine's English label
 * (`src/ui/game/optionText.ts`).
 */
import { beforeAll, describe, expect, it } from "vitest";
import { content, loadPack } from ".";
import { scriptOf } from "../engine/world/scripts";
import en from "../../content/i18n/en/ui.json";
import ru from "../../content/i18n/ru/ui.json";

const USED = new Set(["action", "fast", "reaction"]);

beforeAll(async () => {
  await loadPack("tfa");
});

describe("The Forgotten Age's ability labels", () => {
  it("each ability a player uses is labelled in English and Russian", () => {
    const missing: string[] = [];
    for (const [code, d] of Object.entries(content.cards)) {
      const ours = d.pack === "tfa" || d.pack === "tbb" || d.pack === "hote";
      if (!ours || !d.encounterSet || code < "04043" || code > "04347z") continue;
      const abilities = [...d.abilities, ...(scriptOf(content, code)?.abilities ?? [])];
      abilities.forEach((a, k) => {
        if (!USED.has(a.kind)) return;
        const key = `ability.${code}.${k}`;
        if (!(key in en) || !(key in ru)) missing.push(key);
      });
    }
    expect(missing).toEqual([]);
  });
});
