## Why

Between scenarios the campaign screen opens the deck editor (`DeckBuilder` over `DeckEditArea`) to spend experience, but nothing in it says which cards have an upgrade to buy: the player has to know the card pool and open Replace on each card to find out. The grid itself shows a card scan and a copies count, with the card's name as a browser tooltip; on the table a hand card carries glance chips (what it does, its slots) and a details column on hover (name, class, level, cost, traits, icons, text), and the deck editor should read the same way. The deck grid's 350px columns give three or four big cards a row, the picker's 200px columns six or seven small ones; neither is the measure the player asked for. The editor's controls also read poorly: in the card picker the title bar and the filters both stick at the top, so on scroll the filters slide under the title and cards show through above it; the class and level filters are loose round chips; the search field and the picker's close button turn black with black text on hover. Removing or replacing a deck card needs a hover to find the buttons. On the campaign log, each investigator is a small dark box where experience and trauma are muted 15px text and Upgrade deck is a text link with a faint hover.

## What Changes

- **Upgrade mark.** In the upgrade builder (the editor opened with an investigator's experience), a deck card whose title has a higher-level version the investigator may take is marked: a lit frame and an "↑ n" badge with the cheapest such upgrade's cost by the campaign rules (level difference, at least 1; Exceptional doubled). The badge dims when the experience left can't pay it. The mark is not shown on the new-game deck step (no experience there), nor on signature cards, weaknesses, bonded or fixed cards.
- **Upgrades first.** A marked card's Replace picker lists its upgrades (same title, higher level) before the other replacements.
- **One grid.** Both grids of the editor (the deck and the picker) become five columns a row, each at most 290px wide, shrinking together when the row is narrower; on a phone, fewer columns. This applies wherever a deck is edited: the upgrade builder and the new-game deck step.
- **Glance chips.** Every card of either grid carries the hand card's glance chips along its top edge (what the card does, the slots an asset takes), scaled with the card.
- **Corner icons on deck cards.** A deck card's Remove is a close icon in its top-right corner and Replace a swap icon in its top-left corner, always shown (not only on hover), each a 44px tap target with a label for screen readers. The hover action strip on deck cards goes; the picker's Add and "replace with" keep theirs.
- **Picker header.** The picker's title, search and filters form one header that sticks to the top of the dialog with nothing scrolling above or through it.
- **Filters as button groups.** Class (icons) and level (0–5) become segmented button groups (joined buttons, the pressed one filled); type stays a group of three. The search field and the close button get the paper styles of the menus: no black background or black text on hover or focus.
- **Investigators on the campaign log.** Each investigator becomes a card row: portrait, name and class; three stat tiles (experience as a large number, physical trauma with the health icon, mental trauma with the sanity icon); and, when the deck may be upgraded, Upgrade deck as a full primary button naming the experience to spend. Killed or insane investigators stay greyed with their status.
- **Details on hover.** Hovering, focusing or long-pressing a grid card shows the hand card's details column beside it (name, class and type, level, cost, traits, slots, icons, text), to the card's right or left as room allows, as the showcase does; no enlarged copy. The browser tooltip with the card's name goes. The corner icons and the picker's Add stay clickable with the column open.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `investigator-decks`: Deck configuration: the deck area's grids (five columns of at most 290px; glance chips on each card; the details column on hover, focus or long press in place of the name tooltip); the deck cards' corner Remove and Replace icons, always shown; the picker's single sticky header; class and level filters as button groups; the search field and close button styles.
- `campaign-play`: Deck upgrades between scenarios: the upgrade mark with the cheapest upgrade's cost, dimmed when unaffordable; upgrades listed first in Replace; the campaign log's investigator rows (stat tiles for experience and trauma, Upgrade deck as a primary button).

## Impact

- `src/ui/menu/DeckEditArea/` (`DeckEditArea.tsx`, its CSS Module): the grid columns, `GridCard` gains the chips, the hover details, the upgrade badge and the corner icons; an `xp` prop (the experience left) from `DeckBuilder`; Replace ordering; the picker header, button groups, search and close.
- `src/ui/menu/DeckBuilder/DeckBuilder.tsx`: passes the experience left into the editing area.
- `src/ui/game/decks.ts`: a pure helper for the upgrades of a deck card in a pool and their cheapest cost (reusing `deckChangeCost` from `src/engine/campaign/upgrade.ts`), tested in `decks.test.ts`.
- Reused as they are: `GlanceBadge` (`src/ui/hud/GlanceBadge/`), `DetailsColumn` and `cardDetails` (`src/ui/hud/HandDetails/`, `src/ui/game/details.ts`), the showcase's hover/focus/long-press pattern (`src/ui/hud/Showcase/`).
- `src/ui/menu/CampaignScreen/` (the investigator rows and their CSS Module).
- `content/i18n/{en,ru}/ui.json`: "Upgrade deck · {n} XP to spend", the stat tiles' labels, the badge's title ("Upgrade for {n} experience", "not enough experience").
- No engine, content or net changes; no new dependencies.
