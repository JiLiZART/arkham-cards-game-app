# campaign-play Specification

## Purpose

Runs a campaign as a sequence of scenarios defined in data: scenario setup, resolutions, campaign log, experience and trauma between scenarios, starting with Night of the Zealot.

## Requirements

### Requirement: Start a campaign

The system SHALL let players start a campaign by choosing campaign, difficulty (Easy or Standard) and 1–4 investigators with decks. A new campaign MUST create an empty campaign log and begin at the campaign's first scenario.

On one device, the new-game screen makes every choice. In an online room, the lobby makes them: the host chooses campaign and difficulty, and each player chooses the investigators and decks of their own seats (see online-play). A campaign saved on a device MAY also be continued in an online room, keeping its log and investigators.

#### Scenario: New Night of the Zealot game

- **WHEN** players pick Night of the Zealot, Standard, Roland and Agnes
- **THEN** The Gathering is set up with the Standard chaos bag and both investigators

#### Scenario: New campaign from an online lobby

- **WHEN** the host picks Night of the Zealot, Standard, one player picks Roland and another picks Agnes, and the host presses Start
- **THEN** The Gathering is set up on both browsers with the Standard chaos bag, both investigators, and the same seed

#### Scenario: Saved campaign continued online

- **GIVEN** a device has a saved Night of the Zealot campaign between The Gathering and The Midnight Masks
- **WHEN** its player opens an online room on it
- **THEN** the room continues at The Midnight Masks with the same campaign log, experience and trauma

### Requirement: Data-defined scenario setup

Each scenario SHALL define in data: encounter sets, set-aside cards, starting locations in play, starting location for investigators, act and agenda decks, chaos token effects per difficulty, and setup steps that may depend on the campaign log. The engine MUST perform setup from this data alone.

#### Scenario: The Gathering setup

- **WHEN** The Gathering starts
- **THEN** only the Study is in play, all investigators start there, and the set-aside locations and Ghoul Priest are out of the encounter deck

#### Scenario: Log-dependent setup

- **WHEN** The Midnight Masks starts and the log records "Your house has burned to the ground"
- **THEN** the Rivertown setup variant is used instead of Your House

### Requirement: Resolutions

Each scenario SHALL define its resolutions (including "no resolution was reached") in data: the story text and the flow steps that follow it (log entries to record, cards added to decks, experience bonuses, trauma, choices for the players, and the next scenario). When the scenario ends the engine MUST apply the matching resolution by running its steps through the campaign flow on the campaign screen: the text is read, each prompt answered, and the flow then reaches the next scenario or the campaign's end. A hand-written scenario may keep its resolution's effects as a plain list; they run as one `effects` step.

#### Scenario: Resolution applied

- **WHEN** The Gathering ends with Resolution 1
- **THEN** the log records the house was burned, Lita Chantler is added as an earnable card, and play proceeds to The Midnight Masks

#### Scenario: A resolution with a choice

- **WHEN** The House Always Wins ends with Resolution 2 and the players are asked who Dr. Francis Morgan joins
- **THEN** the campaign screen shows the resolution text, then the investigators as a choice, and the chosen investigator's deck gains the card

### Requirement: Experience and trauma

At the end of each scenario the system SHALL award each surviving investigator XP equal to the victory display total plus resolution bonuses, carry trauma forward (starting damage/horror next scenario), and mark investigators killed or insane when trauma reaches health/sanity.

#### Scenario: XP award

- **WHEN** the victory display holds 3 victory points and the resolution grants +2
- **THEN** each investigator gains 5 XP

### Requirement: Campaign log persistence

The campaign log, investigators' decks, XP and trauma SHALL persist locally between sessions, and the in-progress scenario state SHALL be resumable after reload.

#### Scenario: Reload mid-scenario

- **WHEN** the browser is reloaded during The Midnight Masks
- **THEN** the game resumes at the same state

### Requirement: Night of the Zealot content

The system SHALL ship Night of the Zealot (The Gathering, The Midnight Masks, The Devourer Below) with all encounter sets, scenario reference cards for Easy and Standard, and all resolutions playable end to end.

#### Scenario: Full campaign

- **WHEN** players complete all three scenarios
- **THEN** a final campaign summary with log, XP and trauma is shown

### Requirement: Deck upgrades between scenarios

Between scenarios the campaign log SHALL offer Upgrade decks for each investigator: the deck area of the deck step (Deck configuration) opens on the campaign's deck with the investigator's unspent experience above it, and adding cards costs experience by the rules: a new card costs its level (at least 1), replacing a card with a higher-level version of the same title costs the level difference, an Exceptional card costs double, and Myriad copies come together for one price. The builder SHALL show the experience left, refuse what can't be paid, and keep the deck size and rules. Saving SHALL update the campaign's deck and experience; the next scenario uses the new deck.

#### Scenario: Upgrade a card

- **GIVEN** Roland has 5 experience after The Gathering
- **WHEN** the player replaces .45 Automatic with .45 Automatic (level 2) and adds nothing else
- **THEN** 2 experience is spent, 3 remain, and The Midnight Masks starts with the new card in Roland's deck

#### Scenario: Not enough experience

- **WHEN** Roland has 1 experience and the player tries a level 3 card
- **THEN** the builder refuses and says 3 experience are needed

### Requirement: Campaign tiles

The new-game screen's campaign step SHALL be a picker: filters across the top (kind: campaigns, Return to, side scenarios; rules: complete, partly implemented, as the content's coverage reports them; length: one scenario, two to four, five or more; a search box matching campaign and scenario names), a grid of tiles below, and a sidebar for the campaign in focus. Each tile SHALL show the first chapter's art as its preview (the first agenda of the first scenario played, a landscape card), the campaign name, the number of scenarios and, for a campaign coverage does not report complete, the partly-implemented badge. The grid and the sidebar SHALL each scroll on their own, with no scroll area inside another. A tap on a tile SHALL select the campaign and open it in the sidebar; on a phone the sidebar opens over the grid. The sidebar SHALL show the campaign name, the number of scenarios, for a campaign that is not complete the partly-implemented note with how far it is ("n of m cards work") and the scenarios still without a scenario script, the campaign's prologue from the campaign guide in the game's language (an epigraph for most campaigns; a side scenario uses its scenario's intro) with a "More" control that shows the whole prologue when it is longer than a paragraph, and then every scenario in campaign order, numbered and named, with its first agenda and first act (the chapter's art, as the act and agenda viewer shows a scenario in play), with interludes listed by name between them. Tapping one of those cards SHALL open it at full size in a dialog, both sides, so its text can be read; the dialog closes with Close or Escape. The card codes and names SHALL be available before the campaign's scenarios are loaded, so the sidebar fills at once; its images load from the card image source.

#### Scenario: The Dunwich Legacy in Russian

- **WHEN** the locale is Russian and The Dunwich Legacy is tapped
- **THEN** its tile shows the art of Extracurricular Activity's first agenda and "Наследие Данвича", and the sidebar shows the Russian epigraph from "Ужас Данвича", the number 8, and the eight scenarios in order with their Russian names, each with its first agenda and act, Armitage's Fate and The Survivors named between them

#### Scenario: Read a chapter's card

- **WHEN** the player taps Extracurricular Activity's agenda in the sidebar
- **THEN** a dialog shows Quiet Halls at full size, its front and its back, and Close returns to the picker with the campaign still selected

#### Scenario: Read the whole prologue

- **WHEN** the player taps "More" in the sidebar of a campaign whose prologue is several paragraphs
- **THEN** the full prologue is shown, and the selection does not change

#### Scenario: Filter and search

- **WHEN** the player chooses "side scenarios" and types "carn"
- **THEN** only Carnevale of Horrors is in the grid, and clearing the search shows every side scenario

#### Scenario: How far a campaign is

- **WHEN** The Dunwich Legacy is tapped
- **THEN** the sidebar says how many of the cards its scenarios use work out of how many, and that its eight scenarios have no scenario script yet

### Requirement: Every official campaign can be played

The new-game screen SHALL list every campaign in the content, with Night of the Zealot first. A campaign the content's coverage does not report complete SHALL be marked on that screen as partly implemented, with a line saying that its campaign guide (interludes, choices, the log) is played but cards without written behaviour show their text and have no effect; a campaign coverage reports complete SHALL carry no such mark, whether it is hand-written or generated. Starting a campaign, and restoring a saved one, SHALL first load the card packs the campaign names; while they load the screen shows that it is loading, and a pack that fails to load is reported without leaving a half-started game. Scenarios follow the campaign's flow: the guide's order, its interludes and epilogues, its branches and the side scenarios the players accept.

#### Scenario: Start The Dunwich Legacy

- **GIVEN** the title screen in a fresh browser
- **WHEN** the player starts The Dunwich Legacy on Standard with Zoey Samaras
- **THEN** the Dunwich packs load, the prologue is read, the players choose which of Extracurricular Activity and The House Always Wins to play first, and that scenario begins with its locations, act and agenda on the table and the Dunwich Standard chaos bag

#### Scenario: Marked as partly implemented

- **WHEN** The Path to Carcosa is selected on the new-game screen
- **THEN** a note says its guide is played but its card rules are only partly implemented; a campaign coverage reports complete shows no such note

#### Scenario: Restore after reload

- **GIVEN** a Dunwich scenario in progress
- **WHEN** the page is reloaded
- **THEN** the Dunwich packs load and the game is back on the same round and choice

#### Scenario: Russian campaign text

- **WHEN** the locale is Russian and The Dunwich Legacy is chosen
- **THEN** the campaign name, the scenario intro, the interludes and the resolutions are in Russian

### Requirement: The Forgotten Age content

The content SHALL hold The Forgotten Age as a hand-written campaign under `content/campaigns/the-forgotten-age/` (`generated: false`) with its prologue and supply point, the scenarios in play order (The Untamed Wilds, The Doom of Eztli, Threads of Fate, The Boundary Beyond, Heart of the Elders Part 1, Heart of the Elders Part 2, The City of Archives, The Depths of Yoth, Shattered Aeons), Interludes I–V, the epilogue, and Turn Back Time reached from the epilogue. Each scenario SHALL set up as the campaign guide prints (its exploration deck, every copy of a set-aside card, random picks, the conditional encounter sets, the starts by log and by choice), carry the chaos token effects of all four difficulties from its printed scenario card, connect its locations as the printed connection symbols and the guide's placement maps say, have a scenario script, and end in each resolution the guide names. The log entries the guide records from the table (Yig's Fury, the Harbinger's damage, the jungle watches, the depth reached, the tasks completed, the investigators killed) SHALL come from the scenario, not from a question.

#### Scenario: The Untamed Wilds sets up

- **WHEN** The Untamed Wilds starts with two investigators
- **THEN** only the Expedition Camp is in play with everyone there, the exploration deck holds the five Jungle locations and one each of Lost in the Wilds, Overgrowth, Snake Bite, Low on Supplies and Arrows from the Trees, the three Ruins locations and the Agents of Yig set are set aside, four Poisoned are set aside, and no exploration card is in the encounter deck

#### Scenario: Exploring the jungle

- **GIVEN** Ursula at the Expedition Camp during The Untamed Wilds
- **WHEN** she uses the agenda's Explore and draws a Jungle location connected to the camp
- **THEN** it is in play with its clues and she is on it; a tablet revealed afterwards reads −X with X the cards left in the exploration deck, at most 5

#### Scenario: The Doom of Eztli replayed

- **GIVEN** The Doom of Eztli reached Resolution 4 once before
- **WHEN** it is set up again
- **THEN** one doom is on the Entryway, and Resolution 4 again would place two next time

#### Scenario: Threads of Fate with three act decks

- **GIVEN** the log records that Alejandro has the relic and the players chose to go to the police
- **WHEN** Threads of Fate starts
- **THEN** three act decks are in play, each at its first act of the version the log and the choice picked, the Northside, Downtown, Easttown, Miskatonic University, Rivertown, Curiositie Shoppe and Velma's Diner are in play with Town Hall set aside, everyone starts at Rivertown, and only two False Lead, three Hunting Shadow and no Midnight Masks act or agenda are in the encounter deck

#### Scenario: The Boundary Beyond's start and sets

- **GIVEN** a campaign bag with two cultist tokens
- **WHEN** The Boundary Beyond starts
- **THEN** the players choose to start at the Zócalo or Coyoacán, the Pnakotic Brotherhood and Dark Cult sets are in the encounter deck and Yig's Venom and Guardians of Time are not, and a Tenochtitlán location explored into takes the place of the Present-Day location with its symbol

#### Scenario: Heart of the Elders Part 1 starts at the Mouth

- **GIVEN** the log records two paths known
- **WHEN** Heart of the Elders Part 1 starts
- **THEN** Mouth of K'n-yan (Cavern's Maw) is the only location in play with two pillar tokens, everyone is there, one of the three Ruins locations is in the exploration deck and the other two removed

#### Scenario: Heart of the Elders Part 2 is one Mouth

- **WHEN** Heart of the Elders Part 2 starts
- **THEN** one Mouth of K'n-yan is in play, Depths Beneath side up, the vengeance cards recorded as the jungle watches are in the victory display, and the Descent to Yoth is set aside

#### Scenario: The City of Archives by the log

- **GIVEN** the log records that the investigators resisted
- **WHEN** The City of Archives starts
- **THEN** the Restraining Chamber is the start with the other two Interview Rooms in play at random, the Yithian Observer is in the victory display, every unique Item asset and Alejandro Vela are set aside, and each investigator plays as Body of a Yithian with their own deck

#### Scenario: The Depths of Yoth by Yig's Fury

- **GIVEN** Yig's Fury at 12
- **WHEN** The Depths of Yoth starts
- **THEN** the agenda deck starts at agenda 3a, one random Yoth location other than Steps of Yoth is in play as the start, the depth level is 1, the exploration deck is Steps of Yoth plus four random others, and the Harbinger is set aside with its recorded damage

#### Scenario: Shattered Aeons by the tally

- **GIVEN** Yig's Fury at 23
- **WHEN** Shattered Aeons starts
- **THEN** two encounter cards are face down in the victory display, each counting one vengeance, the exploration deck holds the three Otherworld locations with Wracked by Time, Between Worlds and Ancient Evils, and the Dark Cult set is gathered when cultist tokens outnumber tablet tokens in the bag

#### Scenario: Turn Back Time after the epilogue

- **GIVEN** Shattered Aeons ended in Resolution 4 and the epilogue was read
- **WHEN** the campaign continues
- **THEN** Turn Back Time starts with Eztli's agendas and the acts 04345–04347, Relic of Ages "…A Device, of Some Sort" out of the game and the owner's "Repossess the Past" set aside, an extra elder thing token in the bag, and the log's entries after Scenario I crossed off
