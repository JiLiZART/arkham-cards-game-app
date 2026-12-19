# ADR Review Manifest

- Status: completed
- Review date: 2026-11-09

## Review Summary

ADR review completed for this change.

## In-Force ADRs Reviewed

ADR-0001 to ADR-0042, 0045, 0046, 0050, 0052, 0053, 0082 to 0085 are in force (only ADR-0020 supersedes another, ADR-0019).

- ADR-0004 viewing is view state: followed; the hovered grid card is local component state, the deck and experience stay game/campaign state.
- ADR-0005 one layout mode: followed; the grid reads `useLayoutMode()` for its phone columns, no per-component media query.
- ADR-0016 CSS Modules: followed; the grid, the badge and the lit frame are `DeckEditArea.module.css` rules; `GlanceBadge` and `DetailsColumn` bring their own modules, no new global hook class; the button groups and the search and close styles are scoped to `DeckEditArea.module.css`, the shared `wz-chip` stays; the campaign log row keeps its public hook class `log-inv`.
- ADR-0011, ADR-0037 the campaign flow, ADR-0018/0020 online moves, ADR-0030 the input gate, ADR-0031 option placement: unaffected; no flow, move, engine or table change.
- ADR-0008 card scans: `CardFace` keeps reading scans as it does.
- The others are unaffected.

## New Durable ADRs Created

- None - no major durable architectural decisions were introduced. The change reuses the hand card's chips and details column in the deck editor and adds a pure helper over the engine's existing cost rule; it sets no new boundary, contract or pattern.
