## Context

The deck editor is one component, `DeckEditArea` (`src/ui/menu/DeckEditArea/`), used in two places: under `DeckBuilder` between scenarios (the campaign screen's Upgrade decks, with the investigator's experience) and on the new-game deck step. It draws every card with `GridCard`: a `CardFace` scan, a copies count, an optional reason line, and hover actions (Add, Replace, Remove); the card's name is the element's `title`. Its two grids are `auto-fill` grids with 350px (deck) and 200px (picker) minimum columns.

On the table a hand card carries `GlanceBadge` chips (`src/ui/hud/GlanceBadge/`, from `chipsFor` in `src/ui/game/glance.ts`) and shows `DetailsColumn` (`src/ui/hud/HandDetails/`) with the rows `cardDetails(db, code, locale)` gives (`src/ui/game/details.ts`). The showcase (`src/ui/hud/Showcase/`) already shows that column beside an HTML card on hover, focus or long press, with no enlarged copy, and places it with `prefer` left or right. Both take a card code, not a game instance, so they work outside a game.

The experience rules live in `deckChangeCost(db, investigator, before, after)` (`src/engine/campaign/upgrade.ts`); the Replace picker's candidates come from `replacementsFor(db, deck, out, pool)` over `builderPool` (`src/ui/game/decks.ts`).

In-force ADRs that constrain this: ADR-0004 (what is being looked at is view state), ADR-0005 (one layout mode read by components), ADR-0016 (styles in the component's CSS Module; other components' elements reached only through listed hook classes). None is revisited.

## Goals / Non-Goals

**Goals:**

- Tell the player, on the upgrade screen, which deck cards have an upgrade and what the cheapest one costs.
- Make the deck editor's cards read like hand cards: the same chips and the same details column.
- One grid measure for both grids: five columns, at most 290px each.
- Remove and Replace on a deck card visible without a hover; the picker's header stuck whole; filters as button groups; search and close in the paper colours.
- The campaign log's investigators readable at a glance: experience and trauma as tiles, Upgrade deck as a real button.

**Non-Goals:**

- No change to the upgrade rules, the deck rules or the campaign flow.
- No enlarged hover copy (the grid card is already large).
- No change to the catalog's card page or to the table's hover.
- No per-card "buy the upgrade" one-click; the Replace picker stays the way to swap.
- No restyle of the shared `wz-chip` filters used by the catalog and the new-game wizard.

## Decisions

### Component view

Lightweight C4-inspired component diagram of the deck editor inside the browser app, after the change (ASCII; the only new pieces are the upgrade helper and the two props it feeds).

```
+-------------------------------------------------------------------------------+
| Browser app (React)                                                           |
|                                                                               |
|  +------------------+  xp left      +------------------------------------+    |
|  | DeckBuilder      |-------------->| DeckEditArea                       |    |
|  | (menu/DeckBuilder)|              | (menu/DeckEditArea)                |    |
|  | experience header |              |  grids: 5 x <=290px                |    |
|  +--------+---------+              |  picker (Replace: upgrades first)  |    |
|           |                         +----+-------------+---------+-------+    |
|           | deckChangeCost               |             |         |            |
|           v                              | per card    |         | hover/     |
|  +------------------+                    v             |         | focus/     |
|  | engine/campaign/ |<----+   +-------------------+     |         | long press |
|  | upgrade.ts       |     |   | GridCard          |     |         v            |
|  | deckChangeCost   |     |   |  CardFace         |     |  +----------------+  |
|  +------------------+     |   |  GlanceBadge ---->|-----+->| DetailsColumn  |  |
|                           |   |  copies, badge    |  chipsFor| (hud/HandDetails)|
|  +------------------+     |   |  actions          |     |  |  cardDetails   |  |
|  | ui/game/decks.ts |-----+   +-------------------+     |  +----------------+  |
|  | upgradesOf(...)  |  cheapest cost per deck card      |                      |
|  | builderPool      |-----------------------------------+                      |
|  | replacementsFor  |                                                          |
|  +------------------+                                                          |
+-------------------------------------------------------------------------------+
```

- `DeckEditArea` is the only component that changes shape; it gains one prop (the experience left, absent on the new-game step) and reuses `GlanceBadge` and `DetailsColumn` as they are.
- The upgrade helper is a pure function in `ui/game/decks.ts` beside `replacementsFor`, calling the engine's `deckChangeCost` for the price so the badge and the builder's header can never disagree.
- No store, engine or net change: the hovered grid card is local component state, like the showcase's (ADR-0004: viewing).

### Upgrades are "same title, higher level, in the Replace candidates"

`upgradesOf(db, investigator, deck, out, pool)` returns the cards of `replacementsFor(db, deck, out, pool)` whose `name` equals the out card's and whose `xp` is higher, sorted by level, each with `cost = deckChangeCost(db, investigator, deck.cards, replaceCard(deck.cards, out, c.code))`. The pool is `builderPool` with an empty filter (every class the investigator's options allow, every level).

- Why the Replace candidates: a card that can't take the place (a class limit, a trait the option asks for) is not an upgrade the player can buy, so it must not be marked.
- Why the engine's cost: Exceptional doubling and the level-difference rule already live there; the badge shows exactly what Save would charge.
- Alternative rejected: matching on title across `db.cards` with no deck check. Simpler, but marks cards whose upgrade the deck can't hold.

### The mark lives on the deck card only when experience is known

`DeckEditArea` takes `xp?: number` (the experience left after the changes so far, as `DeckBuilder` already computes `xp - cost`). When defined, each deck group card gets the badge "↑ n" with the cheapest upgrade's cost and a lit frame (`styles.dkUp`), dimmed (`styles.dkPoor`) when `n > xp`. When undefined (new-game step) nothing is computed. Signature cards, weaknesses, bonded and fixed cards are drawn by the "always"/"bonded" groups and never get the mark.

- Alternative rejected: a boolean `upgrades` prop. The affordability dim needs the number anyway.

### Upgrades first in the Replace picker

In replace mode, `offered` is `[...upgrades, ...rest]`: `upgradesOf` first (by level), then the other `replacementsFor` cards in their pool order. The user-chosen filters still apply to the rest; the upgrades are listed regardless of the level filter so the thing the mark promised is on top.

### One grid: `repeat(5, minmax(0, 290px))`

Both `.dk-grid` and `.dk-pick-grid` become `grid-template-columns: repeat(5, minmax(0, 290px))` with `justify-content: start`. Five columns always; each is 290px when the row allows and shrinks evenly below that, so a 1200px row shows five narrower cards and never scrolls sideways. On a phone (`useLayoutMode() === "phone"`, ADR-0005, as the picker already does) the grid is `repeat(auto-fill, minmax(150px, 1fr))`: fewer, readable cards. The picker's own 200px rule and the phone override collapse into the one grid; the picker keeps its dialog.

- Alternative rejected: `auto-fill, minmax(290px, 1fr)`: the count varies with the window (four at 1280px), which is not what was asked.

### Chips and details come from the hand card's pieces unchanged

`GridCard` renders `<GlanceBadge card={card} />` inside the face wrapper so it scales with the card (the badge is positioned by its own module; the grid card's `position: relative` is already there). Hover, focus and a 350ms touch press set a local `detail: { code, rect, left }` in `DeckEditArea` (one at a time); `DetailsColumn rows={cardDetails(db, code, locale)}` is rendered with `prefer` left for the last column of the row (`index % cols === cols - 1`) and right otherwise, exactly the showcase's pattern. The `title` attribute is dropped. The column is on the body and never takes the pointer (its existing rule), so the corner icons and the picker's Add stay clickable.

- `GlanceBadge` and `DetailsColumn` are hud components imported by a menu component. The project already does this across areas (`DeckEditArea` imports `moment` from `hud/SoundLayer`; `HoverCard` imports from `HandDetails`), and `GlanceBadge`'s styles are its own module, so ADR-0016 holds without a new hook class.
- The `.dk-copies` pill moves off the top-right corner (the slots chips sit there) to the bottom-right, above the actions gradient.

### Corner icons replace the deck card's hover strip

A deck group card renders two icon buttons over the scan, always visible: Replace (`UiIcon` swap glyph) in the top-left corner (`data-testid="dk-replace"`) and Remove (`UiIcon name="none"`, the picker close's glyph) in the top-right (`data-testid="dk-remove"`); the `dk-actions` strip and its `:hover` rule are kept only for the picker's cards (Add, replace-with). Each is a 32px round paper disc with an `::after` inset to a 44px target (the picker close button's pattern), `aria-label` from the existing `deckEditor.replace` / `deckEditor.remove` strings. The scan's own cost circle sits top-left on player cards, so the Replace disc is drawn over it; the glance chips sit above the card (`top: -26px` in `GlanceBadge.module.css`), so the grid's row gap grows to 34px and nothing overlaps them. The copies pill and the upgrade badge move to the bottom corners (copies right, "↑ n" left).

- Alternative rejected: icons inside the hover strip at the bottom. Still hidden until hover, which is what the player asked to remove; a touch screen has no hover.
- The existing tests that find `dk-replace` and `dk-remove` by test id keep working; the buttons change shape, not identity.

### One sticky header in the picker

Today `.dk-pool-bar` (title) and `.dk-filters` both have `position: sticky; top: 0` inside the scrolling `.dk-picker`, which also has 10px top padding: on scroll the filters slide under the title and cards show through the padding above it (the reported screenshot). The title bar, search, groups and count move into one `<header>` (`.dk-pick-head`), the only sticky element, `top: 0` with the paper background and a bottom rule; the picker's top padding moves inside that header so no scrolled content is above it. A keyboard-focused card scrolls clear of it through `scroll-padding-top`, set to the header's tallest wrapped height (200px desktop, 160px phone).

- The deck's own head (`.dk-head`, size and Add cards) stays sticky on the deck page; it is a different scroller.

### Filters as segmented button groups, scoped to the deck editor

The class and level filters become `<div role="group" class={styles.dkSeg}>` of joined buttons: no gap, a shared 2px border, the first and last with rounded outer corners, `aria-pressed` buttons filled with the accent when on; type uses the same group. The rules live in `DeckEditArea.module.css`; the global `wz-chips` / `wz-chip` stay as they are for the catalog, the new-game wizard and the filter panels (ADR-0016; changing the shared chips is out of scope).

### Search and close keep the paper colours

The black-on-hover comes from the global `button:hover:not(:disabled)` rule (`--ctl-bg-on`, a dark control colour meant for the dark HUD) and the dark focus styles applied to inputs. The module gives `.dk-pool-close` and the search input their own hover, focus and focus-visible rules on the paper tokens (`--paper-button`, `--paper-rule`, `--paper-ink`, an accent focus ring), with enough specificity to beat the global rule; nothing global changes.

### The campaign log's investigator rows

`CampaignScreen` renders each investigator as a row in its own module: portrait (72px), name and class (class from `db.investigators`, class icon via `classBadge`), then three tiles (`.statTile`: number in the display face at 28px over a small label; XP, physical trauma with `Icon name="health"`, mental trauma with `Icon name="sanity"`), then, when `mayUpgrade`, `<button className="primary">` with `upgrade.spend` ("Upgrade deck · {n} XP to spend"). On a phone (layout mode) the tiles wrap under the name and the button takes the row's width. The public hook class `log-inv` stays (NewGame's module reaches it), so its global name is kept on the row. Killed or insane rows keep the grey filter and show the status as a label beside the name.

## Risks / Trade-offs

- [A 1024px window shows five 190px cards; the chips at 20px icons get crowded] -> the chips scale with the card as on the fan; below the phone breakpoint the grid changes anyway. Verify at 1024 and 1280 in the browser.
- [`upgradesOf` runs `validateDeck` once per candidate per deck card, every render] -> compute in `useMemo` keyed on `deck.cards`, `investigator`, `xp`; the pool with an empty filter is memoised too. Decks have ~25 distinct cards and few same-title candidates each.
- [Hover details and hover actions compete for the eye on a card] -> the column sits outside the card; the actions stay at the card's bottom. Same arrangement as the showcase with its pick buttons.
- [The new-game deck step changes look for everyone] -> intended (one editor); the deck step's CampaignScreen and wizard tests find elements by `data-testid`, not by layout.

- [The Replace disc covers the printed cost on the card scan] -> the cost is in the details column on hover and is not needed to choose; the disc is semi-opaque paper so the circle still reads at its edge.
- [Always-on icons crowd five narrow columns at 1024px] -> the discs stay 32px whatever the card width; at the narrowest desktop card (~190px) they take a third of the top edge, which the browser check confirms.
- [The log rows grow taller, pushing the log sections down] -> the rows wrap in a flex row as today, two or more per line on the desktop.

## Migration Plan

Ships as one UI change; no data, saves or content are touched. Rollback is a revert.

## Open Questions

None. No in-force ADR is revisited; the change follows ADR-0004, ADR-0005 and ADR-0016 as they stand.
