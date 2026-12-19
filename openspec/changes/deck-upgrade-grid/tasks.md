## 1. Upgrade helper

- [ ] 1.1 Add `upgradesOf(db, investigator, deck, out, pool)` to `src/ui/game/decks.ts`: the `replacementsFor` cards with the same name and a higher `xp`, sorted by level, each with its `deckChangeCost` for swapping one copy; tests in `src/ui/game/decks.test.ts` with Roland's .45 Automatic (level 2 costs 2), a card with no higher level, a candidate the deck rules refuse, and an Exceptional upgrade.

## 2. Deck editor

- [ ] 2.1 `DeckEditArea` takes `xp?: number`; `DeckBuilder` passes the experience left (`xp - cost`). Compute the cheapest upgrade per deck group card in a `useMemo` over the unfiltered `builderPool`, only when `xp` is defined.
- [ ] 2.2 `GridCard` gains an `up?: { cost: number; poor: boolean }` prop: a lit frame class and the "↑ n" badge (`data-testid="dk-upgrade"`) in the bottom-left corner, dimmed when `poor`, with a translated `title` (`deckEditor.upgradeFor` / `deckEditor.upgradePoor`); the copies pill moves to the bottom-right corner.
- [ ] 2.3 Replace mode lists `upgradesOf` first, then the other `replacementsFor` cards; a test in `DeckEditArea.test.tsx` (new, server-rendered as the other menu tests) checks .45 Automatic (2) comes first and that the new-game editor (no `xp`) shows no `dk-upgrade`.
- [ ] 2.4 Strings: `deckEditor.upgradeFor` ("Upgrade for {n} experience") and `deckEditor.upgradePoor` ("Upgrade for {n} experience · not enough") in `content/i18n/en/ui.json` and `ru/ui.json`.

## 3. Chips and details

- [ ] 3.1 `GridCard` renders `<GlanceBadge card={card} />` over the face and drops the `title` attribute.
- [ ] 3.2 `DeckEditArea` keeps one `detail: { code, rect, left } | null` state set on mouse enter, focus and a 350ms touch press (cleared on leave, blur, pointer up and cancel), as the showcase does; renders `<DetailsColumn rows={cardDetails(db, code, locale)} rect prefer>` with `prefer="left"` for the last column of a row.
- [ ] 3.3 Check the corner icons and the picker's Add still receive clicks with the column open (the column is on the body and takes no pointer).

## 4. Deck card corner icons

- [ ] 4.1 Deck group cards render Replace (swap glyph, top-left, `data-testid="dk-replace"`) and Remove (close glyph, top-right, `data-testid="dk-remove"`) as always-visible 32px paper discs with a 44px `::after` target and the existing `aria-label`s; the hover strip stays only on picker cards. Fixed, bonded and "always in the deck" cards get neither.
- [ ] 4.2 Test in `DeckEditArea.test.tsx`: every Assets/Events/Skills card renders `dk-replace` and `dk-remove` without a hover; the "Always in the deck" group renders none.

## 5. Picker header, filters, search and close

- [ ] 5.1 Move the picker's title bar, search, filter groups and count into one sticky `<header>` (the only sticky element in `.dk-picker`), with the dialog's top padding inside it; drop the separate sticky rules on `.dk-pool-bar` and `.dk-filters` in the picker; set `scroll-padding-top` to 200px (phone 160px).
- [ ] 5.2 Class, type and level filters become segmented button groups (`styles.dkSeg`: joined buttons, shared border, rounded outer ends, `aria-pressed`, filled when on, 44px targets) in `DeckEditArea.module.css`; the global `wz-chip` is not changed.
- [ ] 5.3 Give the search input and `.dk-pool-close` paper-token hover, focus and focus-visible rules that win over the global `button:hover` and input focus styles; no black background or black text in any state.

## 6. Campaign log investigator rows

- [ ] 6.1 Rework each investigator in `CampaignScreen.tsx` and its CSS Module: portrait, name and class (with class icon), three stat tiles (XP; physical trauma with the health icon; mental trauma with the sanity icon) with numbers at least as large as the name, status label for killed or insane; keep the `log-inv` hook class.
- [ ] 6.2 Upgrade deck becomes `<button className="primary">` with `upgrade.spend` ("Upgrade deck · {n} XP to spend"), at least 44px tall, full row width on a phone; add `upgrade.spend` and the tile labels (`log.xp`, reuse `log.physical` / `log.mental` or short forms) to en and ru `ui.json`.
- [ ] 6.3 Extend `CampaignScreen.test.ts`: the row shows the XP and both trauma numbers in tiles and the upgrade button's label with the experience; a killed investigator has no upgrade button.

## 7. Grid

- [ ] 7.1 `.dk-grid` becomes `repeat(5, minmax(0, 290px))` with `justify-content: start` and a 34px row gap (room for the glance chips above each card); remove the picker's own 200px rule and the deck's 350px one; the phone override (`useLayoutMode() === "phone"`, class on the area) uses `repeat(auto-fill, minmax(150px, 1fr))` for both grids.
- [ ] 7.2 Browser check on a dev server (port other than 5173) at 1600, 1280 and 1024px wide and at phone size: five columns, 290px at 1600, narrower below, no horizontal scroll, chips legible, the details column beside the card, the corner icons on every deck card, the upgrade badge on Roland's .45 Automatic in an upgrade session, the picker header whole while scrolling, button groups, search and close on hover, the campaign log rows; screenshots under `.playwright-mcp/`.

## 8. Finish

- [ ] 8.1 `pnpm lint:fix`, `pnpm format:fix`, `pnpm typecheck`, `pnpm test`, `pnpm check:content`.
- [ ] 8.2 `openspec validate deck-upgrade-grid --type change --strict`.
