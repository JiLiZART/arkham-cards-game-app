## MODIFIED Requirements

### Requirement: Deck upgrades between scenarios

Between scenarios the campaign log SHALL offer Upgrade decks for each investigator: the deck area of the deck step (Deck configuration) opens on the campaign's deck with the investigator's unspent experience above it, and adding cards costs experience by the rules: a new card costs its level (at least 1), replacing a card with a higher-level version of the same title costs the level difference, an Exceptional card costs double, and Myriad copies come together for one price. The builder SHALL show the experience left, refuse what can't be paid, and keep the deck size and rules. Saving SHALL update the campaign's deck and experience; the next scenario uses the new deck.

In the upgrade builder, a deck card whose title has a higher-level version the investigator may take (one the Replace picker would offer) SHALL be marked: its frame is lit and an upgrade badge shows the cheapest such upgrade's cost by the rules above. The badge SHALL dim when the experience left is less than that cost. The mark is not shown on signature cards, weaknesses, bonded cards or other cards that cannot be replaced, and never on the new-game deck step, which has no experience. The marked card's Replace picker SHALL list its upgrades (same title, higher level) before the other cards that may take its place, lowest level first.

On the campaign log each investigator SHALL be a card row: the portrait, the name and the class; three stat tiles side by side, the unspent experience as a large number labelled XP, physical trauma with the health icon and mental trauma with the sanity icon, each number at least as large as the name and labelled in the game's language; and, while the deck may be upgraded, an Upgrade deck button styled as a primary button (filled, at least 44px tall, full width of the row on a phone) whose label names the experience to spend ("Upgrade deck · 5 XP to spend"). A killed or insane investigator's row stays greyed with the status named, and has no Upgrade deck button.

#### Scenario: Upgrade a card

- **GIVEN** Roland has 5 experience after The Gathering
- **WHEN** the player replaces .45 Automatic with .45 Automatic (level 2) and adds nothing else
- **THEN** 2 experience is spent, 3 remain, and The Midnight Masks starts with the new card in Roland's deck

#### Scenario: Not enough experience

- **WHEN** Roland has 1 experience and the player tries a level 3 card
- **THEN** the builder refuses and says 3 experience are needed

#### Scenario: An upgradable card is marked

- **GIVEN** Roland has 5 experience and the Dunwich Legacy pack is loaded
- **WHEN** the upgrade builder shows his deck
- **THEN** .45 Automatic is marked with "↑ 2" (its level 2 version costs 2) and Flashlight, which has no higher level loaded, is not marked

#### Scenario: Too poor for the upgrade

- **GIVEN** Roland has 1 experience
- **WHEN** the upgrade builder shows his deck
- **THEN** .45 Automatic is still marked with "↑ 2", dimmed, and its title says the experience is not enough

#### Scenario: Upgrades first in Replace

- **WHEN** the player opens Replace on the marked .45 Automatic
- **THEN** .45 Automatic (level 2) is the first card offered, before the other Guardian cards that may take its place

#### Scenario: No mark on the new-game deck step

- **WHEN** the player edits Roland's deck on the new-game deck step
- **THEN** no card carries an upgrade badge

#### Scenario: Investigators on the campaign log

- **GIVEN** after The Gathering Roland has 5 experience, 1 physical trauma and no mental trauma
- **WHEN** the campaign log is shown
- **THEN** Roland's row shows his portrait, name and class, a tile "5 XP", a tile with the health icon and 1, a tile with the sanity icon and 0, and a primary button "Upgrade deck · 5 XP to spend"

#### Scenario: A killed investigator

- **GIVEN** Daisy was killed in The Midnight Masks
- **WHEN** the campaign log is shown
- **THEN** her row is greyed, names her as killed, still shows her experience and trauma tiles, and has no Upgrade deck button
