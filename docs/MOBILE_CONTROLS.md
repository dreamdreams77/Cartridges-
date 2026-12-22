# Mobile controls

What the touch controls did before, what was wrong with them, what they do now, and exactly how that was tested.

**Read this first: no physical Android phone (or any phone) was used.** Every touch test below ran in desktop Chromium, with real multi-finger touch events injected through the Chrome DevTools protocol (`Input.dispatchTouchEvent`). That produces genuine `pointerdown`, `pointermove`, `pointerup` and `pointercancel` events, several fingers at once, in phone-sized viewports. It is a good test of the logic and the layout. It does not test a real screen, real thumbs, palm rejection, an Android browser's own gestures, haptics, latency, or how it feels. A checklist for trying it on a real phone is at the end.

## Screenshots

All from the emulated touchscreen (Chromium, `tools/scripts/touch-shots.mjs`), not a phone.

**667x375 landscape, the tightest case. Before, then after:**

| | Before | After |
| --- | --- | --- |
| Playing | ![before play](img/mobile/before-play-landscape-small.png) | ![after play](img/mobile/after-play-landscape-small.png) |
| Conversation (A covered the "more" arrow) | ![before dialogue](img/mobile/before-dialogue-landscape-small.png) | ![after dialogue](img/mobile/after-dialogue-landscape-small.png) |
| Pause menu, Options (buttons over the rows, keyboard hints) | ![before menu](img/mobile/before-menu-landscape-small.png) | ![after menu](img/mobile/after-menu-landscape-small.png) |

**New behaviour.** Left: a finger steering, with the anchor ring and dot. Right: just after tapping an enemy, with the hero in range and a hit landed.

| Steering (915x412) | Tap an enemy (667x375) |
| --- | --- |
| ![steering](img/mobile/after-steering-landscape.png) | ![tap attack](img/mobile/after-tap-attack-landscape-small.png) |

**Portrait (412x915). Before, then after, then the menu:**

| Before | After | Menu |
| --- | --- | --- |
| ![before portrait](img/mobile/before-play-portrait.png) | ![after portrait](img/mobile/after-play-portrait.png) | ![portrait menu](img/mobile/after-menu-portrait.png) |

## The flow, end to end

```
finger  ->  pointer events on a DOM overlay (src/input/touch.ts)
        ->  TouchModel (src/input/touchmodel.ts): which finger is doing what
        ->  InputManager.setStick / press / release / pulse      (the same sink the keyboard and gamepad use)
        ->  Game.nextInput(): touch.update(), pad.poll(), then input.snapshot()  ->  one InputFrame per 60 Hz step
        ->  top scene.update(game, frame)
              WorldScene -> World.update(frame) -> updatePlay: talk or fight? -> Combat.update(frame)
              PauseMenu / TitleScene / EndingScene read the same frame
```

* `touch.ts` is the only part that knows about the DOM. It owns the buttons, the drag layer and the old fixed joystick, and turns pointer events into calls on the model.
* `touchmodel.ts` has no DOM, canvas or clock. It is a state machine, so it is unit tested in Node (`tests/touchmodel.test.ts`).
* The simulation still only sees an `InputFrame`. A touch frame can carry one optional flag, `assist`. Keyboard and gamepad frames never carry it, so their behaviour is byte for byte what it was (replays and the determinism tests still pass unchanged).

## What was wrong (the "before" build)

Found by reading the code, then by driving the old build with real multi-touch at phone sizes. Screenshots: `docs/img/mobile/before-*`.

| # | Problem | How it showed up |
| --- | --- | --- |
| 1 | Only the left 46% of the screen took touches. The right 54% was dead apart from buttons. | Tapping an NPC, an enemy, or the dialogue box did nothing. Dialogue could only be advanced with the A button. |
| 2 | A near an NPC always started a conversation, even with an enemy 22 pixels away. | Reproduced in a Node test: "talk wins" ran before the attack. |
| 3 | No aim help. Attacking with the stick neutral swung the way you last faced, even at an adjacent enemy. | Reproduced: facing up, enemy to the right, A swings up. |
| 4 | On a 667x375 landscape phone, A sat on top of the dialogue box's "more" arrow. | Screenshot. |
| 5 | The pause menu was covered by G, S, C and the `< > =` row, and showed keyboard hints ("Z change, Q/R tabs, X close"). Navigation was only stick plus A. | Screenshot. |
| 6 | Landscape buttons covered up to ~12% of the picture on small phones, and the top row was 40 px tall (under the 44 px minimum). | Layout audit across four phone sizes, both orientations. |
| 7 | In portrait the picture is small and the `< > =` row was at the very top of the screen, far from it. | Layout audit. |
| 8 | Touch state was reset only on `pointerup` and `pointercancel`. A hidden tab, a lost pointer capture or a button hidden by a layout change could leave something held. Long-press could raise the browser's context menu. | By code reading. Not reproduced as a live bug; it is hardening. |

**Why the automated tests missed these:** the Node tests have no DOM, and `touch.ts` had no coverage at all. The simulation tests only ever saw keyboard-shaped frames. Nothing exercised two fingers at once, a cancelled touch, a button disappearing under a finger, or the layout at a real phone size.

**One correction to my own earlier audit:** my first behavioural audit checked held input bits for dodge and guard in the Developer's Room. That room is a "safe" map where combat is switched off, so those checks proved the input arrived but not that a dodge or guard happened. The new tests run in the forest and check the actual fight state.

## The design

Direct finger movement is the primary control. The old joystick is still there as an option.

| Gesture | What it does |
| --- | --- |
| Drag anywhere (not on a button) | Steer. The first touch point is an anchor. If the finger gets more than 44 px from the anchor, the anchor follows it, so turning around never needs a long drag back. A 6 px dead zone ignores finger wobble. A faint ring and dot show the anchor and the finger. |
| Tap a person, sign, chest or lamp | The hero walks to it and talks. It sends confirm only, never attack. |
| Tap an enemy | The hero walks until a swing would actually reach it (the same swing box the fight uses), aims at it, attacks once, then lets go. Ranged heroes shoot from up to 96 px. |
| Tap open ground | Walk there and stop. |
| Second finger tapping a target while the first steers | If the target is already in reach, it acts at once and steering carries on. If not, the walk waits and resumes when the steering finger lifts. |
| Tap anywhere during a conversation | Advance. The on-screen buttons are hidden during conversations, so nothing covers the text. |
| Menus | Tap a tab to open it. Tap a row to select it; tap the selected row again to change it (left third goes back, the rest goes forward). Drag up or down to scroll the list. Tap outside the panel, or `=`, to close. |
| Title screen | Tap CONTINUE or NEW GAME. Taps elsewhere do nothing, so nothing starts by accident. |

**Buttons** sit in a thumb arc around A, in the bottom-right, sized from the real screen (about 12.5% of the short side, 46 to 66 px). A is the largest. B, G, S and C are one short reach away; C (used least) is furthest. `< > =` are at least 44 px tall: just under the picture in portrait (above it if the thumb cluster is in the way), top-right in landscape. Everything is clamped inside the safe area, so notches do not hide buttons. The layout is a pure function (`placeButtons`) and is unit tested on seven phone sizes in both orientations, with and without a notch.

**Contextual layouts:** `full` while walking and fighting; `talk` (no buttons) in conversations; `menu` (just `=`) in the pause menu; `basic` (A, B, `=`) on the title and in the studio.

**Aim assist** (touch only, on by default, Options > Aim assist):

* With the stick neutral, a melee swing turns toward the nearest live enemy within 40 px; a ranged shot turns toward the nearest within 130 px.
* When an enemy is within 72 px, A attacks instead of starting a conversation. Tapping the person (confirm alone) still talks.
* It changes only the direction of a swing and which of "talk" or "attack" A means. Damage, cooldowns, enemy stats and balance are untouched (a test checks that a swing deals the same damage with and without it). It is never applied to keyboard or gamepad frames.

**Options** (touch devices only): *Touch steering*: `drag anywhere` (default) or `joystick` (the old fixed stick on the left, with taps and the drag layer off while walking). *Aim assist*: on or off.

**Hardening:** all touches and buttons are released on window blur, `pagehide` and when the page becomes hidden. A lost pointer capture counts as a cancel. A button that is hidden by a layout change is released. Long-press context menus are blocked on the overlay. A finger that is steering when a conversation or menu opens is released until it lifts, and it does not resume afterwards.

## Files

| File | Role |
| --- | --- |
| `src/input/touchmodel.ts` | The pure state machine: taps, drags, goals, contexts. |
| `src/input/touch.ts` | DOM adapter, button placement (`placeButtons`, `unitFor`), the optional joystick. |
| `src/input/manager.ts`, `actions.ts` | `assist` flag, `pulse()`. |
| `src/combat/combat.ts` | `assistAim`, and `meleeBox` (the swing box, now shared with the touch layer). |
| `src/world/world.ts` | A-versus-talk rule, `currentTarget()`, `interactRects()`. |
| `src/scenes/world.ts` | Implements `TouchWorld`: what a tap at a point means. |
| `src/scenes/menu.ts`, `title.ts` | Tappable tabs and rows, a steady scroll window with arrows, touch hints. |
| `src/core/settings.ts` | `touchSteer`, `aimAssist`. |
| `src/game.ts` | Wiring, device tracking (touch or keyboard or pad), tap routing. |
| `tools/lab.mjs` | The touch lab: serves `dist/` and injects real multi-finger touches. |
| `tools/scripts/touch-tests.mjs` | The real-touch regression suite. |
| `tools/scripts/touch-audit.mjs` | The layout audit used for the investigation (button rectangles, targets, overlaps, share of the picture covered). |
| `tools/scripts/touch-shots.mjs` | Before and after screenshots. |

## Mistakes the new tests caught

Writing the tests against real touches caught three bugs in my first implementation and one weakness in my first test. All are fixed, and each is now covered.

1. **Special was off screen** on every phone (the arc put it past the right edge), and on small portrait phones G and S overlapped the top row. Fixed by changing the arc and by clamping and choosing the top row's position against the other buttons.
2. **Tap-to-attack stopped too early**, diagonal to the enemy, and swung at empty air. "Close enough" now uses the real swing box facing the way the attack will face.
3. **The options list jumped** when you selected a row, so the second tap of "tap again to change" landed on a different row. The list now scrolls only when the cursor leaves the visible window.
4. **A weak test.** "A swings the way you face" passed while a conversation had actually opened, because the hero was standing in front of a sign. The test now stands somewhere clear and asserts that a swing happened.

## Test report

Run on 2026-12-21 against the final build. All of these are automated. None used a physical device.

**Static and unit checks (`npm run ci`):**

| Check | Result |
| --- | --- |
| `tsc --noEmit` (strict) | clean |
| `vitest run` | 382 tests in 15 files, all pass (292 before this work; 90 new) |
| Map check | "Maps are clean." |
| `npm run build` and `npm run build:single` | both succeed |

New unit tests: `tests/touchmodel.test.ts` (31: tap versus drag, dead zone, drifting anchor, walking to people, enemies and ground, stuck and timeout give-up, a second finger, cancel, cancel-all, conversations, menus, the joystick mode), `tests/touchlayout.test.ts` (33: every button on screen, at least 44 px, none overlapping, on seven phone sizes in both orientations, with and without a notch; covered area in landscape; nothing over the picture in portrait), `tests/assist.test.ts` (26: assist aim for melee and ranged, off without the flag, A versus talk, `currentTarget`, `meleeBox`, the input manager flag, replay round trip, settings). A mutation check (switching assist off in the code) makes four of them fail, so they do test the behaviour.

**Real-touch suite (`npm run test:touch`, which is `npm run build && node tools/scripts/touch-tests.mjs`), emulated touchscreen in Chromium. It needs Playwright, which is not a project dependency and is not part of `npm run ci`:** 63 checks in each of three viewports (Pixel 7 sized portrait 412x915, Pixel 7 sized landscape 915x412, iPhone SE sized landscape 667x375), 189 in total, all pass, and no console or page errors in any run.

| Area | Checked |
| --- | --- |
| Layout | all eight buttons shown, on screen, at least 44 px, no overlaps |
| Steering | drag from anywhere including the right side; lifting stops the hero; a short drag back reverses |
| Simultaneous input | steer plus A swings while still moving; everything is released after lifting both fingers |
| Dodge | roll happens while steering, in the steered direction |
| Guard | guard goes up while the stick is held, the hero holds still, the stick stays held; releasing guard lets the hero walk |
| Cancel and lift | `touchCancel` releases the stick and every button; a fresh drag works afterwards; lifting the steering finger leaves guard held, then lifting guard releases it; a hidden page releases everything; a long press neither walks nor leaves a context menu; a second dragging finger does not hijack steering |
| Dialogue and NPCs | tapping a person walks and talks; buttons hidden and layout `talk` during the conversation; tapping anywhere advances it and never swings a weapon; the full layout and steering come back afterwards |
| Ground and combat | tap ground walks there and stops; tap an enemy walks in range and damages it; assist turns a neutral-stick swing toward the enemy; assist off swings the way you face; keyboard attack is unaffected; A beside a person with an enemy close fights; a second finger taps an enemy while the first steers |
| Menus | `=` opens the pause menu; only `=` is shown; tabs open on tap; first tap on a row selects, second changes (right forward, left third back); selecting never makes the list jump; dragging scrolls; Touch steering and Aim assist rows work; taps never move the hero or start a fight; tapping outside closes; the full layout returns |
| Joystick option | the fixed zone shows; the left zone steers; dragging elsewhere does not |
| Keyboard | arrow keys still steer; using the keyboard switches the touch aids off |
| Title | tapping empty space does nothing; tapping NEW GAME starts |

**Existing browser scripts re-run** (desktop, phone landscape, phone portrait, tablet; they ran just before a last small edit to one menu hint, and the ending, offline, Developer's Room and desk scripts only do their work at the desktop size): menu tour, options check, world tour, ending tour, Chapter 1 tour (with live combat), dialogue check, CRT check, Developer's Room and desk, and the offline check. All finished with "OK: no console errors, canvas rendering". One note on method: `npm run ci` finishes with the single-file build in `dist/`, which has no service worker, so the offline check has to be run after a normal `npm run build`. It passes then.

Layout audit (`tools/scripts/touch-audit.mjs`), share of the picture covered by buttons in landscape: Pixel 7 5.1%, Galaxy S8 7.3%, iPhone 14 5.0%, iPhone SE 10.0% (before: up to 11.6%, and a 40 px top row). In portrait the buttons cover none of the picture.

## Known limits

* **Not tried on a physical device.** Real thumb size, real latency, and palm rejection are all unknown. See the checklist below.
* **Tap-to-walk goes in a straight line.** There is no pathfinding. If a wall or tree is in the way, the hero walks until it stops getting closer (about half a second) and gives up. Dragging always works.
* **Portrait still has a small picture.** The game is 16:9, so on a tall phone it is about a quarter of the screen high. The buttons now stay off the picture, but landscape is still the better way to play, so a message above the picture suggests turning the phone. It never blocks the game, fades after half a minute, and is not shown on tablets. Very small screens get the words without the little drawing of a phone.
* **A tap cannot pick between two enemies standing on top of each other.** It takes the nearest to the finger.
* **The `=` button overlaps the corner of the pause panel on small landscape phones** (it covers nothing readable).
* **Replays recorded before this change** still replay exactly; frames with assist add a sixth number that old replays do not have.

## Trying it on a real phone

A short checklist, in order of how likely a problem is:

1. Open the game on the phone in landscape. Drag with your left thumb from different places. Does the hero follow without the ring getting in the way?
2. Hold your right thumb on A and steer with the left. Swing while walking.
3. Hold G while steering. Tap B while steering.
4. Tap a person, a sign, then an enemy. Does it feel like it understands what you meant?
5. Open the menu with `=`. Tap tabs and rows. Drag the list.
6. Switch to another app mid-drag and come back. Nothing should be stuck.
7. Turn the phone upright and check that the buttons are reachable.
8. In Options, try *Touch steering: joystick* and switch *Aim assist* off.

If something feels wrong, the numbers that are easiest to tune are `DRAG_PX`, `DEAD_PX` and `RADIUS_PX` in `src/input/touchmodel.ts` (how far a finger moves before it steers, the dead zone, and the full-speed distance) and the aim assist radii `ASSIST_MELEE`, `ASSIST_RANGED` (`src/combat/combat.ts`) and `ASSIST_TALK_RADIUS` (`src/world/world.ts`).
