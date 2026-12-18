// Something Stirs… (The Doom of Eztli, agenda 1) — +1 [per_investigator] doom threshold (data). Forced, when it
// advances: the doom on each location in play is not removed (the engine removes it with the agenda's: it is put back).
// Back, The Ruins Awaken: the set-aside Harbinger of Valusia spawns at the location with the most doom.
import {
  card,
  type CardScript,
  findByCode,
  flags,
  type GameContext,
  leadInvestigator,
  locations,
  queue,
  type ScriptRun,
  setCounter,
  spawn,
  ZONE,
} from "../../../../src/engine/api";

export const HARBINGER = "04062";
const kept = (id: string) => `eztliLocationDoom:${id}`;

export default {
  fns: {
    keepLocationDoom(game: GameContext) {
      for (const l of locations(game))
        if (l.doom) flags.scenarioCounter.set(game, kept(l.id), l.doom);
    },
    ruinsAwaken(game: GameContext, run: ScriptRun) {
      // the doom the advance took off the locations goes back first, once (the step reruns after the choice)
      for (const l of locations(game)) {
        const n = flags.scenarioCounter.get(game, kept(l.id));
        if (n === undefined) continue;
        if (card(game, l.id).doom === 0) setCounter(game, l.id, "doom", n);
        flags.scenarioCounter.clear(game, kept(l.id));
      }
      const harbinger = findByCode(game, HARBINGER, [ZONE.SetAside]);
      if (!harbinger) return;
      const most = Math.max(0, ...locations(game).map((l) => l.doom));
      const among = locations(game)
        .filter((l) => l.doom === most)
        .map((l) => l.id);
      const at = run.chooseCard(
        among,
        { text: "Spawn the Harbinger of Valusia where?", key: "harbingerSpawn" },
        { who: leadInvestigator(game) },
      );
      queue(game, spawn({ enemy: harbinger.id, inv: null, at }));
    },
  },
} satisfies CardScript;
