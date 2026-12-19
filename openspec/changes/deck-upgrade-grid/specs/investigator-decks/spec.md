## MODIFIED Requirements

### Requirement: Deck configuration

The new-game deck step SHALL show, in three rows: the picked investigators as avatars with their class and whether their deck is ready (a click switches to that investigator); that investigator's decks as tabs like a browser's (their starter decks, then their saved decks, then a "+" tab that starts a new deck holding only the signature cards and the weakness slot); and the deck of the tab on show, which is the deck that investigator brings. The deck area SHALL show the deck as a grid of card images grouped by type with the copies of each, the signature cards and weaknesses apart, and an "Add cards" control that opens the cards the investigator may take in a picker (a dialog on the desktop, the whole screen on a phone), with a search and filters by class (icons), type and level. Hovering a card of the picker offers Add, disabled with the reason when it can't go in. Every card of the deck that may be changed SHALL always show, without a hover, a Remove icon (a close mark) in its top-right corner and a Replace icon (a swap mark) in its top-left corner, each a tap target of at least 44px with an accessible name naming the card; Remove takes one copy out, and Replace opens the picker on the cards that may stand in for it, where a click on one swaps them (Escape or the close button cancels). Signature cards, weaknesses and bonded cards show neither icon. The basic weakness is chosen there or left random. The deck's problems SHALL be shown in plain words as it changes, and Continue SHALL wait while a picked investigator's deck has any. A starter deck is never modified: the first change to it makes a new saved deck, named "<investigator> · <date>" (numbered when the name is taken), whose tab opens; a saved deck is kept as it is edited.

Every grid of the deck area (the deck's groups and the picker's pool) SHALL lay its cards out five to a row, each column at most 290px wide; when the row is narrower than five such columns the columns shrink together, and on a phone the grid shows fewer columns so a card stays readable. Every card of those grids SHALL carry the hand card's glance chips along its top edge (what the card does and the slots an asset takes; see game-table-ui "Glance badge"), scaled with the card. Hovering, focusing or long-pressing a grid card SHALL show the hand card's details column beside it (name, class and type, level, cost, traits, slots, icons, rules text), right of the card or left when there is no room, clamped to the window, with no enlarged copy; the column MUST NOT take the pointer, and the card's hover actions (Add, Replace, Remove) SHALL stay reachable while it shows. The card's name is not shown as a browser tooltip.

The picker's title, its search field, its filters and its count SHALL form one header that stays at the top of the dialog while the cards scroll, with no card visible above it or through it. The class filter SHALL be a segmented button group of the class icons and the level filter a segmented button group of 0 to 5 (joined buttons, the pressed ones filled, each a 44px target with `aria-pressed`); the type filter is a group of its three types in the same style. The search field and the close button SHALL keep the menus' paper colours in every state: hovering or focusing them never turns them black or their text or icon black on dark.

#### Scenario: Build Zoey from empty

- **WHEN** the player opens a "+" tab for Zoey Samaras and adds 30 Guardian and neutral cards of level 0 with at most two copies each
- **THEN** the deck is valid with her signatures and a basic weakness, it is saved as a deck of hers, and Continue is enabled

#### Scenario: A card she can't take

- **WHEN** the player looks at a level 0 Mystic card in Zoey's deck area after adding five off-class cards
- **THEN** its Add is disabled with "up to 5 other level 0 cards"

#### Scenario: Replace a card

- **WHEN** the player taps the Replace icon on a Flashlight of Roland's starter deck and clicks Extra Ammunition in the picker
- **THEN** a new tab "Roland · <date>" opens with Extra Ammunition in place of one Flashlight, still 30 cards and valid, and the starter deck tab is unchanged

#### Scenario: Swap two cards

- **WHEN** Roland's starter deck has Flashlight ×2 removed and Physical Training ×2 added
- **THEN** the deck stays at 30 cards and valid, in a new saved deck's tab, and the starter deck is unchanged

#### Scenario: Too many swaps

- **WHEN** the player has removed 5 cards from a starter deck and removes a sixth
- **THEN** the deck step allows it: there is no swap limit, only the deckbuilding rules

#### Scenario: Invalid deck

- **WHEN** the player adds a third copy of a card
- **THEN** Add is disabled with "three copies of Machete; the limit is two"

#### Scenario: Five to a row

- **WHEN** Roland's starter deck is shown in a 1600px wide window
- **THEN** its Assets group shows five cards a row, each 290px wide, and the picker opened from Add cards shows five a row as well

#### Scenario: A narrow row shrinks the cards

- **WHEN** the same deck is shown in a 1200px wide window
- **THEN** the grids still show five cards a row, each narrower than 290px, with no horizontal scroll

#### Scenario: Chips on a grid card

- **WHEN** Machete is in the deck
- **THEN** its grid card carries the combat chip, the damage chip and the hand slot chip along its top edge, the same chips its hand card shows

#### Scenario: Details beside a grid card

- **WHEN** the player hovers the Flashlight card in the deck
- **THEN** the details column with its name, class and type, level, cost, traits, slots, icons and text appears beside the card, no enlarged copy is shown, and its Replace and Remove icons can still be clicked

#### Scenario: Details on a touch screen

- **WHEN** the player long-presses a card of the picker on a phone
- **THEN** its details column shows until the finger lifts

#### Scenario: Corner icons without a hover

- **WHEN** Roland's starter deck is shown and the pointer is not over any card
- **THEN** every Assets, Events and Skills card shows the Replace icon top-left and the Remove icon top-right, and the cards under "Always in the deck" show neither

#### Scenario: Remove from the corner

- **WHEN** the player taps the Remove icon on Machete ×2
- **THEN** the deck keeps one Machete and the count reads ×1

#### Scenario: The picker's header stays whole

- **WHEN** the player opens Replace on Physical Training and scrolls the picker down three rows
- **THEN** the title, the search, the class, type and level groups and the count stay at the top of the dialog, all visible, and no card shows above the title or between the filters

#### Scenario: Level as a button group

- **WHEN** the player presses 0 and then 2 in the level group
- **THEN** both buttons show pressed, joined in one group, and the picker lists level 0 and level 2 cards only

#### Scenario: Search and close on hover

- **WHEN** the pointer rests on the picker's search field and then on its close button
- **THEN** both keep their paper background with dark ink, and neither turns black
