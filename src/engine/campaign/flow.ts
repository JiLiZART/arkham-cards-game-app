/**
 * The campaign flow interpreter (ADR-0011): runs a campaign's step language over `CampaignState.flow`, a serialisable
 * cursor. `advance` answers the prompt the flow is waiting at (if there is one) and runs on until the next prompt, the
 * next scenario, or the end of the campaign. It is pure (it clones the state) and deterministic: random draws come from
 * the campaign's own generator.
 *
 * The cursor: `queue` holds the steps still to run (a step id, or a step made on the spot); `waiting` is the prompt the
 * players are looking at; `pos` is where the order of play stands; `play` is the scenario to play (or being played).
 */
import { flowOf, resolutionSteps } from "../../content/flow";
import type {
  CampaignStep,
  FlowChoice,
  FlowCondition,
  FlowEffect,
  SupplyBranch,
} from "../../content/schema";
import type { CampaignState, FlowState, FlowValue, ScenarioFacts, WaitingStep } from "./types";
import {
  addCards,
  addSupply,
  crossOffSupply,
  crossOut,
  hasEntry,
  hasSupply,
  logCount,
  NOTES,
  record,
  setCount,
  setInvestigatorCount,
} from "./log";
import { randInt } from "../world/rng";
import { basicWeaknessPool } from "./decks";
import type { ContentDb, InvId } from "../world/types";
import { EVENT } from "../events/event";
import { ZONE } from "../world/constants";

export function initFlow(db: ContentDb, campaignId: string): FlowState {
  return {
    queue: [...flowOf(db, campaignId).setup],
    shown: [],
    waiting: null,
    pos: -1,
    play: null,
    playing: false,
    override: null,
    skipped: [],
    data: {},
    answers: [],
    scenario: null,
    item: null,
  };
}

// ---------- who, and the investigators ----------

const active = (c: CampaignState) => c.investigators.filter((i) => i.status === "active");

/** whom an effect is for; `choice` has been turned into `input` by the time it is applied */
function targets(c: CampaignState, who: string | undefined, input: Input): InvId[] {
  const list = active(c).map((i) => i.code);
  switch (who) {
    case "lead":
      return list.includes(c.lead) ? [c.lead] : list.slice(0, 1);
    case "input":
      return input.inv ? [input.inv] : [];
    case "choice":
      return list.slice(0, 1);
    // each investigator the scenario just played defeated (The Essex County Express's Investigator Defeat)
    case "defeated":
      return list.filter((i) => c.flow.scenario?.defeated?.includes(i));
    default:
      return list;
  }
}

interface Input {
  inv?: string | null;
  n?: number;
  code?: string;
}

// ---------- conditions ----------

export function test(
  db: ContentDb,
  c: CampaignState,
  cond: FlowCondition,
  input: Input = {},
): boolean {
  const inv = (who: "any" | "input" | "lead" | "defeated") =>
    who === "any"
      ? active(c)
      : who === "defeated"
        ? active(c).filter((i) => c.flow.scenario?.defeated?.includes(i.code))
        : active(c).filter((i) => (who === "lead" ? i.code === c.lead : i.code === input.inv));
  const within = (n: number, min?: number, max?: number) =>
    n >= (min ?? -Infinity) && n <= (max ?? Infinity);
  switch (cond.kind) {
    case "logHas":
      return hasEntry(c.log, cond.id, cond.section ?? NOTES);
    case "logCrossedOut":
      return hasEntry(c.log, cond.id, cond.section ?? NOTES, true);
    case "logCount":
      return within(logCount(c.log, cond.id, cond.section ?? NOTES), cond.min, cond.max);
    case "logCompare": {
      const a = logCount(c.log, cond.a.id, cond.a.section ?? NOTES);
      const b = logCount(c.log, cond.b.id, cond.b.section ?? NOTES);
      return { gt: a > b, gte: a >= b, lt: a < b, lte: a <= b, eq: a === b }[cond.op];
    }
    case "bagCount":
      return within(c.chaosBag.filter((t) => t === cond.token).length, cond.min, cond.max);
    case "logCards": {
      const cards = c.log[cond.section ?? NOTES]?.cards[cond.id] ?? [];
      return cond.card ? cards.includes(cond.card) : cards.length > 0;
    }
    case "investigatorCount": {
      const by = c.log[cond.section ?? NOTES]?.investigators[cond.id] ?? {};
      return inv(cond.inv).some((i) => within(by[i.code] ?? 0, cond.min, cond.max));
    }
    case "scenarioCompleted":
      return c.history.some(
        (h) =>
          h.scenarioId === cond.scenario && (!cond.resolution || h.resolution === cond.resolution),
      );
    case "difficulty":
      return cond.is.includes(c.difficulty);
    case "playerCount":
      return within(c.investigators.length, cond.min, cond.max);
    case "trauma":
      return inv(cond.inv).some(
        (i) =>
          (cond.physical === undefined || i.physicalTrauma >= cond.physical) &&
          (cond.mental === undefined || i.mentalTrauma >= cond.mental),
      );
    case "hasCard":
      return inv(cond.inv).some((i) => i.deck.includes(cond.card));
    case "hasSupply":
      return inv(cond.inv).some((i) => hasSupply(c.log, i.code, cond.supply, cond.section));
    case "data":
      return cond.equals !== undefined
        ? c.flow.data[cond.key] === cond.equals
        : Number(c.flow.data[cond.key] ?? 0) >= (cond.min ?? 1);
    case "anyResigned":
      return (c.flow.scenario?.resigned ?? []).length > 0;
    case "anyDefeated":
      return (c.flow.scenario?.defeated ?? []).length > 0;
    case "allResigned":
      return !!c.flow.scenario && c.flow.scenario.notResigned.length === 0;
    case "not":
      return !test(db, c, cond.condition, input);
    case "all":
      return cond.conditions.every((x) => test(db, c, x, input));
    case "any":
      return cond.conditions.some((x) => test(db, c, x, input));
    case "unsupported":
      return cond.take;
  }
}

// ---------- effects ----------

/** the effect with "input" amounts and codes filled in from the answer */
function bound(e: FlowEffect, input: Input, facts: ScenarioFacts | null): FlowEffect {
  if ((e.do === "count" || e.do === "investigatorCount") && e.value === "input")
    return { ...e, value: input.n ?? 0 };
  // Yig's Fury: the vengeance the scenario just played left in the victory display, never asked
  if ((e.do === "count" || e.do === "investigatorCount") && e.value === "vengeance")
    return { ...e, value: facts?.vengeance ?? 0 };
  if ((e.do === "removeCard" || e.do === "earnCard") && e.code === "$input")
    return { ...e, code: input.code ?? "" };
  if (e.do === "listCards" && e.codes.includes("$input"))
    return { ...e, codes: e.codes.map((x) => (x === "$input" ? (input.code ?? "") : x)) };
  return e;
}

function kill(c: CampaignState, inv: InvId) {
  const i = c.investigators.find((x) => x.code === inv);
  if (i && i.status === "active") i.status = "killed";
}

/**
 * The campaign ends. A win still reads the epilogue the order has ahead (The Dunwich Legacy's): play goes there, and the
 * order's end gives the win once it has been read, whoever is left.
 */
function endCampaign(db: ContentDb, c: CampaignState, result: "win" | "lose" | "survived") {
  const flow = flowOf(db, c.campaignId);
  const epilogue = flow.order
    .slice(c.flow.pos + 1)
    .find((id) => flow.interludes[id]?.kind === "epilogue" && !c.flow.skipped.includes(id));
  if (result !== "win" || !epilogue) {
    c.result = result;
    return;
  }
  c.flow.override = epilogue;
  c.flow.won = true;
}

function apply(
  db: ContentDb,
  c: CampaignState,
  raw: FlowEffect,
  input: Input,
  rng: { rng: number },
) {
  const e = bound(raw, input, c.flow.scenario);
  const who = (w: string | undefined) =>
    targets(c, w, input).map((code) => c.investigators.find((i) => i.code === code)!);
  const facts = c.flow.scenario;
  switch (e.do) {
    case "record": {
      const section = e.section ?? NOTES;
      c.log = record(c.log, e.key, section, e.value === true ? undefined : e.value);
      if (section !== "hidden") c.flow.shown.push({ recorded: { id: e.key, section } });
      return;
    }
    case "crossOut":
      c.log = crossOut(c.log, e.key, e.section ?? NOTES, e.erase);
      return;
    case "crossOutIfInVictory":
      if (facts?.victoryCodes.includes(e.code)) c.log = crossOut(c.log, e.key, NOTES, true);
      return;
    case "recordCards":
      c.log = addCards(
        c.log,
        e.key,
        e.source === "victoryUniqueCultists"
          ? (facts?.cultistsVictory ?? [])
          : e.source === "vengeanceInVictory"
            ? (facts?.vengeanceCodes ?? [])
            : (facts?.cultistsRemaining ?? []),
        false,
        NOTES,
      );
      return;
    case "count":
      c.log = setCount(
        c.log,
        e.id,
        e.op,
        typeof e.value === "number" ? e.value : 0,
        e.section ?? NOTES,
      );
      return;
    case "listCards":
      c.log = addCards(c.log, e.id, e.codes, e.remove, e.section ?? NOTES);
      return;
    case "removeListed": {
      const listed = c.log[e.section ?? NOTES]?.cards[e.id] ?? [];
      for (const i of c.investigators) i.deck = i.deck.filter((x) => !listed.includes(x));
      return;
    }
    case "investigatorCount":
      for (const i of who(e.who))
        c.log = setInvestigatorCount(
          c.log,
          e.id,
          i.code,
          e.op,
          typeof e.value === "number" ? e.value : 0,
          e.section ?? NOTES,
        );
      return;
    case "xp": {
      // a checkpoint between two parts earns nothing yet
      if (facts?.checkpoint) return;
      const n =
        e.bonus +
        (e.victory ? (facts?.victory ?? 0) : 0) +
        (e.fromCount
          ? Math.floor(
              logCount(c.log, e.fromCount.id, e.fromCount.section ?? NOTES) / e.fromCount.per,
            )
          : 0);
      if (e.split === "evenly") {
        // as evenly as possible: the first in order take one more each until the total is used
        const them = who(e.who);
        them.forEach((i, k) => {
          i.xp += Math.floor(n / them.length) + (k < n % them.length ? 1 : 0);
        });
        return;
      }
      for (const i of who(e.who)) i.xp += n;
      const last = c.history.at(-1);
      if (last && facts && last.scenarioId === facts.id && e.who !== "lead" && e.who !== "defeated")
        last.xp += n;
      return;
    }
    case "trauma":
      for (const i of who(e.who)) {
        i.physicalTrauma += e.physical;
        i.mentalTrauma =
          e.mental === "sanity"
            ? Math.max(i.mentalTrauma, db.cards[i.code].sanity ?? 0)
            : i.mentalTrauma + e.mental;
      }
      return;
    case "kill":
      for (const i of active(c))
        if (
          e.who === "each" ||
          // each investigator the scenario defeated (Lost in Time and Space's Investigator Defeat)
          (e.who === "defeated"
            ? !!facts?.defeated?.includes(i.code)
            : facts?.notResigned.includes(i.code) !== false)
        )
          kill(c, i.code);
      return;
    case "earnCard":
      for (const i of who(e.who === "choice" ? "lead" : e.who)) i.deck.push(e.code);
      return;
    case "removeCard":
      for (const i of e.who ? who(e.who) : c.investigators)
        i.deck = i.deck.filter((x) => x !== e.code);
      return;
    case "replaceCard":
      for (const i of who(e.who)) i.deck = i.deck.map((x) => (x === e.old ? e.new : x));
      return;
    case "addWeakness": {
      const pool = basicWeaknessPool(db, e.trait);
      for (const i of who(e.who))
        if (pool.length) i.deck.push(pool[randInt(rng, pool.length)].code);
      return;
    }
    case "gainSupply":
      for (const i of who(e.who)) c.log = addSupply(c.log, i.code, e.supply, 1, e.section);
      return;
    case "loseSupply":
      for (const i of who(e.who)) c.log = crossOffSupply(c.log, i.code, e.supply, e.section, true);
      return;
    case "addChaosToken":
      c.chaosBag.push(e.token);
      return;
    case "removeChaosToken": {
      const at = c.chaosBag.indexOf(e.token);
      if (at >= 0) c.chaosBag.splice(at, 1);
      return;
    }
    case "removeAllChaosTokens":
      c.chaosBag = c.chaosBag.filter((t) => t !== e.token);
      return;
    case "end":
      endCampaign(db, c, e.result);
      return;
    case "nextScenario":
      c.flow.override = e.scenario;
      c.flow.skipped = c.flow.skipped.filter((x) => x !== e.scenario);
      return;
    case "replayScenario":
      c.flow.override = e.scenario;
      c.flow.skipped = c.flow.skipped.filter((x) => x !== e.scenario);
      return;
    case "skipScenario":
      if (!c.flow.skipped.includes(e.scenario)) c.flow.skipped.push(e.scenario);
      return;
    case "setData":
      c.flow.data[e.key] = e.value;
      return;
  }
}

/** killed or driven insane by the trauma so far; a lead who is out hands the lead on */
export function settle(db: ContentDb, c: CampaignState) {
  for (const i of c.investigators) {
    if (i.status !== "active") continue;
    const d = db.cards[i.code];
    if (i.physicalTrauma >= (d.health ?? Infinity)) i.status = "killed";
    else if (i.mentalTrauma >= (d.sanity ?? Infinity)) i.status = "insane";
  }
  if (!c.investigators.find((i) => i.code === c.lead && i.status === "active"))
    c.lead = c.investigators.find((i) => i.status === "active")?.code ?? c.lead;
}

/**
 * Apply effects in order. An effect for "one investigator the players choose" with more than one to choose from stops
 * for the answer; the effects after it wait in the queue behind it.
 */
function runEffects(
  db: ContentDb,
  c: CampaignState,
  effects: FlowEffect[],
  input: Input,
  rng: { rng: number },
) {
  for (let k = 0; k < effects.length; k++) {
    const e = effects[k];
    if ("who" in e && e.who === "choice" && active(c).length > 1) {
      c.flow.queue.unshift(
        ...(k + 1 < effects.length
          ? [{ kind: "effects" as const, effects: effects.slice(k + 1) }]
          : []),
      );
      c.flow.waiting = {
        id: `who:${e.do}`,
        step: { kind: ZONE.Investigator, effects: [{ ...e, who: "input" } as FlowEffect] },
      };
      return;
    }
    apply(db, c, e, input, rng);
  }
  settle(db, c);
}

// ---------- the order of play ----------

/** the next item of the order: a next or replayed scenario if one was named, else the next in the guide's order that isn't skipped; null at the end */
function nextItem(db: ContentDb, c: CampaignState): string | null {
  const flow = flowOf(db, c.campaignId);
  const f = c.flow;
  if (f.override) {
    const id = f.override;
    f.override = null;
    const at = flow.order.indexOf(id);
    if (at >= 0) f.pos = at;
    return id;
  }
  while (f.pos + 1 < flow.order.length) {
    const id = flow.order[++f.pos];
    if (!f.skipped.includes(id)) return id;
  }
  return null;
}

const stepOf = (db: ContentDb, c: CampaignState, id: string): CampaignStep | undefined => {
  const flow = flowOf(db, c.campaignId);
  if (flow.steps[id]) return flow.steps[id];
  const m = id.match(/^res:(.+):([^:]+)$/);
  return m ? resolutionSteps(db, c.campaignId, m[1], m[2]).steps[id] : undefined;
};

/**
 * The answers a choice offers: those whose own test passes, or every answer when none does (a test whose record no
 * script makes yet, as after Hemlock Vale's prologue), so the campaign never waits on a choice with nothing to choose
 */
export function openChoices<T extends Pick<FlowChoice, "when">>(
  db: ContentDb,
  c: CampaignState,
  choices: T[],
): T[] {
  const open = choices.filter((x) => !x.when || test(db, c, x.when));
  return open.length ? open : choices;
}

const PROMPTS = new Set([
  "chooseOne",
  "counter",
  "investigatorChoice",
  "cardChoice",
  "checklist",
  "sideScenario",
  "unsupported",
  "upgradeDecks",
]);

// ---------- supplies (ADR-0053) ----------

/** a supply branch for each investigator (their effects, with them as the input), its steps once if anyone took it */
function supplyBranch(
  db: ContentDb,
  c: CampaignState,
  branch: SupplyBranch,
  invs: InvId[],
  rng: { rng: number },
) {
  if (!invs.length) return;
  c.flow.queue.unshift(...branch.steps);
  for (const inv of invs) runEffects(db, c, branch.effects, { inv }, rng);
}

/** a supply step reached: settled at once, or a prompt to wait at */
function runSupplyStep(
  db: ContentDb,
  c: CampaignState,
  st: Extract<CampaignStep, { kind: "checkSupply" | "crossOffSupply" }>,
  rng: { rng: number },
) {
  const all = active(c).map((i) => i.code);
  const havers = all.filter((i) => hasSupply(c.log, i, st.supply, st.section));
  const lackers = all.filter((i) => !havers.includes(i));
  const choose = (
    among: InvId[],
    min: number,
    max: number,
    cross: boolean,
    branch: SupplyBranch,
  ) => {
    const n = Math.min(max, among.length);
    // nothing to choose: everyone on offer takes it
    if (min >= among.length && n === among.length) return use(among, cross, branch);
    c.flow.waiting = {
      id: `supply:${st.supply}`,
      step: {
        kind: "supplyChoice",
        supply: st.supply,
        section: st.section,
        among,
        min,
        max: n,
        cross,
        branch,
      },
    };
  };
  const use = (invs: InvId[], cross: boolean, branch: SupplyBranch) => {
    if (cross) for (const i of invs) c.log = crossOffSupply(c.log, i, st.supply, st.section);
    supplyBranch(db, c, branch, invs, rng);
  };
  if (st.kind === "checkSupply") {
    if (st.who === "chosen")
      return havers.length
        ? choose(havers, 1, 1, false, st.has)
        : choose(all, 1, 1, false, st.missing);
    // the missing branch goes behind the has branch
    supplyBranch(db, c, st.missing, lackers, rng);
    supplyBranch(db, c, st.has, havers, rng);
    return;
  }
  if (st.who === "each") {
    supplyBranch(db, c, st.missing, lackers, rng);
    use(havers, true, st.used);
    return;
  }
  // too few have it to use it (nobody has gasoline): the missing branch once, for nobody in particular
  if (!havers.length || havers.length < st.min) {
    c.flow.queue.unshift(...st.missing.steps);
    runEffects(db, c, st.missing.effects, {}, rng);
    return;
  }
  choose(havers, st.min, st.max ?? havers.length, true, st.used);
}

/** the points an investigator has to buy supplies with: the step's for the number of investigators */
export const supplyPoints = (st: Extract<CampaignStep, { kind: "buySupplies" }>, players: number) =>
  st.points[Math.min(players, st.points.length) - 1] ?? 0;

/** run until a prompt, a scenario to play, or the campaign's end */
function run(db: ContentDb, c: CampaignState) {
  const f = c.flow;
  const flow = flowOf(db, c.campaignId);
  const rng = { rng: c.rng };
  try {
    for (let guard = 0; guard < 20000; guard++) {
      if (c.result || f.waiting || f.playing) return;
      const item = f.queue.shift();
      if (item === undefined) {
        // everything here has run: whatever was shown (a story, a recorded entry) waits for a "Continue" before the next
        // item of the order, so a scenario's own setup steps never run under what the last one showed
        if (f.shown.length) {
          f.waiting = { id: "continue", step: { kind: "continue" } };
          return;
        }
        // no one left to go on, unless the guide has already called the campaign won (Lost in Time and Space's R3)
        if (!active(c).length && c.investigators.length && !f.won) {
          c.result ??= "lose";
          return;
        }
        f.scenario = null;
        // a scenario whose own setup steps have just run is offered now
        if (f.next) {
          f.play = f.next;
          f.next = null;
          f.waiting = { id: "play", step: { kind: EVENT.Play, scenario: f.play } };
          return;
        }
        const id = nextItem(db, c);
        f.item = null;
        if (id === null) {
          c.result ??= "win";
          return;
        }
        const interlude = flow.interludes[id];
        if (interlude) {
          f.item = id;
          f.queue.push(...interlude.steps);
          continue;
        }
        // its own setup steps first (difficulty tokens, an intro choice), then it is offered
        const before = flow.before?.[id] ?? [];
        if (before.length) {
          f.next = id;
          f.queue.push(...before);
          continue;
        }
        f.play = id;
        f.waiting = { id: "play", step: { kind: EVENT.Play, scenario: id } };
        return;
      }
      let id = "inline";
      let st: CampaignStep | undefined;
      if (typeof item === "string") [id, st] = [item, stepOf(db, c, item)];
      else if ("of" in item) [id, st] = [item.of, item.step];
      else st = item;
      if (!st) continue;
      switch (st.kind) {
        case "story":
          f.shown.push({ story: id });
          break;
        case "effects":
          runEffects(db, c, st.effects, {}, rng);
          break;
        case "revealTokens":
          for (const i of active(c)) {
            let worst = -1;
            for (let k = 0; k < st.count && c.chaosBag.length; k++) {
              const t = c.chaosBag[randInt(rng, c.chaosBag.length)];
              worst = Math.max(
                worst,
                st.outcomes.findIndex((o) => o.tokens.includes(t)),
              );
            }
            if (worst >= 0) runEffects(db, c, st.outcomes[worst].effects, { inv: i.code }, rng);
          }
          break;
        case "branch":
          f.queue.unshift(...(test(db, c, st.condition) ? st.then : st.else));
          break;
        case "end":
          endCampaign(db, c, st.result ?? c.result ?? "win");
          break;
        case "checkSupply":
        case "crossOffSupply":
          runSupplyStep(db, c, st, rng);
          break;
        case "buySupplies":
          // each investigator buys in turn
          if (!st.inv) {
            f.queue.unshift(...active(c).map((i) => ({ of: id, step: { ...st, inv: i.code } })));
            break;
          }
          if (active(c).some((i) => i.code === st.inv)) f.waiting = { id, step: st };
          break;
        default:
          // a checkpoint between two parts runs no upgrade
          if (st.kind === "upgradeDecks" && f.scenario?.checkpoint) break;
          if (PROMPTS.has(st.kind)) f.waiting = { id, step: st as WaitingStep };
      }
    }
    throw new Error("the campaign flow does not end");
  } finally {
    c.rng = rng.rng;
  }
}

// ---------- answers ----------

const need = (ok: boolean, message: string) => {
  if (!ok) throw new Error(message);
};

function answer(db: ContentDb, c: CampaignState, value: FlowValue) {
  const f = c.flow;
  const w = f.waiting!;
  const st = w.step;
  const rng = { rng: c.rng };
  f.waiting = null;
  f.shown = [];
  f.answers.push({ step: w.id, value });
  const after = (steps: string[]) => f.queue.unshift(...steps);
  const text = (v: FlowValue) => String(v);
  try {
    switch (st.kind) {
      case "continue":
        return;
      case "play":
        f.playing = true;
        return;
      case "upgradeDecks":
        return;
      case "chooseOne": {
        // a single choice is a "do this, if it applies": it can be declined
        if (value === null && st.choices.length === 1) return;
        const ch = openChoices(db, c, st.choices).find((x) => x.id === text(value));
        need(!!ch, `${text(value)} is not a choice here`);
        after(ch!.steps);
        runEffects(db, c, ch!.effects, {}, rng);
        return;
      }
      case "counter": {
        need(
          typeof value === "number" && value >= st.min && (st.max === undefined || value <= st.max),
          "that number is out of range",
        );
        after(st.steps);
        runEffects(db, c, st.effects, { n: value as number }, rng);
        return;
      }
      case "investigatorChoice": {
        need(
          (value === null && st.optional) || active(c).some((i) => i.code === value),
          "that investigator can't be chosen",
        );
        after(st.steps);
        runEffects(db, c, st.effects, { inv: value as string | null }, rng);
        return;
      }
      case "investigator": {
        need(
          active(c).some((i) => i.code === value),
          "that investigator can't be chosen",
        );
        runEffects(db, c, st.effects, { inv: text(value) }, rng);
        return;
      }
      case "cardChoice": {
        const codes = Array.isArray(value) ? value : [];
        need(
          codes.length >= st.min && codes.length <= st.max,
          `choose from ${st.min} to ${st.max} cards`,
        );
        need(
          !st.codes.length || codes.every((x) => st.codes.includes(x)),
          "that card is not on offer",
        );
        after(st.steps);
        for (const code of codes) runEffects(db, c, st.effects, { code }, rng);
        return;
      }
      case "checklist": {
        const ids = Array.isArray(value) ? value : [];
        need(
          ids.length >= st.min && (st.max === undefined || ids.length <= st.max),
          "that many can't be ticked",
        );
        const open = openChoices(db, c, st.choices);
        const chosen = ids.map((id) => open.find((x) => x.id === id));
        need(
          chosen.every((x) => !!x),
          "that is not on the list",
        );
        after(chosen.flatMap((x) => x!.steps));
        for (const ch of chosen) runEffects(db, c, ch!.effects, {}, rng);
        return;
      }
      case "sideScenario": {
        if (value === null) return;
        const offer = st.scenarios.find((x) => x.scenario === value);
        need(!!offer, "that scenario is not on offer");
        need(
          active(c).every((i) => i.xp >= offer!.cost),
          `each investigator needs ${offer!.cost} experience`,
        );
        for (const i of active(c)) i.xp -= offer!.cost;
        f.override = offer!.scenario;
        return;
      }
      case "unsupported":
        after(st.steps);
        runEffects(db, c, st.effects, {}, rng);
        return;
      case "supplyChoice": {
        const invs = (Array.isArray(value) ? value : value === null ? [] : [value]).map(String);
        need(
          invs.length >= st.min && invs.length <= st.max && new Set(invs).size === invs.length,
          `choose from ${st.min} to ${st.max} investigators`,
        );
        need(
          invs.every((i) => st.among.includes(i)),
          "that investigator can't be chosen",
        );
        if (st.cross) for (const i of invs) c.log = crossOffSupply(c.log, i, st.supply, st.section);
        supplyBranch(db, c, st.branch, invs, rng);
        return;
      }
      case "buySupplies": {
        const ids = Array.isArray(value) ? value : [];
        const inv = c.investigators.find((i) => i.code === st.inv)!;
        const items = ids.map((id) => st.list.find((x) => x.id === id));
        need(
          items.every((x) => !!x),
          "that supply is not on offer",
        );
        need(
          items.every((x) => x!.multiple || ids.filter((y) => y === x!.id).length === 1),
          "that supply can be bought once",
        );
        const cost = items.reduce((n, x) => n + x!.cost, 0);
        const over = Math.max(0, cost - supplyPoints(st, c.investigators.length));
        const xp = over * (st.xpRate ?? Infinity);
        need(!over || (xp <= (st.xpMax ?? Infinity) && xp <= inv.xp), "not enough supply points");
        if (over) inv.xp -= xp;
        for (const id of ids) c.log = addSupply(c.log, inv.code, id, 1, st.section);
        if (!st.record && !localSupplies(c).includes(st.section))
          f.data[LOCAL_SUPPLIES] = [...localSupplies(c), st.section];
        return;
      }
    }
  } finally {
    c.rng = rng.rng;
  }
}

/**
 * Move the flow on: with an answer to the prompt it waits at (a choice id, a number, an investigator, card codes, a
 * list of ids, a scenario or null; "continue" for reading on), then run to the next prompt. Without one it just runs,
 * which is how a campaign starts. The state given is not changed.
 */
export function advance(db: ContentDb, c0: CampaignState, value?: FlowValue): CampaignState {
  const c = structuredClone(c0);
  if (c.flow.waiting) {
    need(value !== undefined, "the flow is waiting for an answer");
    answer(db, c, value as FlowValue);
  } else need(value === undefined, "the flow is not waiting for an answer");
  run(db, c);
  return c;
}

/** the supply sections bought for the next scenario only (`buySupplies` with `record: false`), erased at its end */
const LOCAL_SUPPLIES = "localSupplies";
const localSupplies = (c: CampaignState): string[] =>
  Array.isArray(c.flow.data[LOCAL_SUPPLIES]) ? (c.flow.data[LOCAL_SUPPLIES] as string[]) : [];

/** the resolution of a scenario just ended: its steps run, then the flow goes on (the engine's own part of the end is done) */
export function startResolution(
  db: ContentDb,
  c0: CampaignState,
  facts: ScenarioFacts,
): CampaignState {
  const c = structuredClone(c0);
  // a scenario that has ended: the "begin" prompt that started it (if the caller never answered it) is moot
  c.flow.waiting = null;
  c.flow.playing = false;
  c.flow.play = null;
  c.flow.scenario = facts;
  // supplies bought for this scenario only are gone (Relics of the Past)
  for (const section of localSupplies(c)) delete c.log[section];
  delete c.flow.data[LOCAL_SUPPLIES];
  c.flow.queue.unshift(...resolutionSteps(db, c.campaignId, facts.id, facts.resolution).ids);
  run(db, c);
  return c;
}
