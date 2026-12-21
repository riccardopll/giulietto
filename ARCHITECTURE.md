# Architecture

Phones only, portrait only, at least 375×667: style for phone widths and add no
desktop breakpoints. During play, keep the table, hand, and controls within the
viewport.

Keep table and seat geometry fixed across rounds, hand sizes, and player
statuses. Only notification bubbles and the enlarged avatar of the player on turn
may clip.

Use Tailwind for layout and component styles. Reserve shared CSS for theme
tokens, reusable utilities, paint, and animations. Every colour comes from the
token block in `src/client/globals.css`; add a token only when no existing one
is close. Pass runtime values through CSS custom properties, not inline styles.
Callers may only position design-system components; appearance comes from their
variants and sizes.

Show all errors in the shared toast notifications, with retry actions inside the
notification. Errors must never shift the page or dialog layout.

Always play animations; ignore the reduced-motion preference.

Read player statistics and rankings from `player_stats`, never from history
scans. Update totals and `matches.stats_counted` in the same finalization batch
so a retry cannot count a match twice. Keep timing totals and sample counts
separate. Matches with bots do not contribute to player statistics or rankings.

The finished table opens rematch lobbies itself, with a code derived from the
command ID, so one invite exists per table and retries reuse the same lobby.
Invites expire after a minute; the table then accepts a new one.

Deploy workers before applying remote migrations. Worker changes must run against the
previous schema until migrations finish. This keeps old finalizers from restoring
bot-match totals after the statistics rebuild.

## Mobile

`mobile/` is an Expo SDK 58 app with its own `package.json` and lockfile, outside
the root dependency tree. It imports `src/shared`, the pure files in
`src/client`, and `public` art by relative path; never copy them. Native folders
come from `expo prebuild` and stay out of git. `mobile/tsconfig.json` extends
`mobile/tsconfig.base.json`, a copy of Expo's base config. The root tests read
it before the packages of `mobile/` are installed, so it cannot extend
`expo/tsconfig.base`, and Expo CLI adds that line itself when `extends` is
missing.

The app talks to the same server as the web client. `EXPO_PUBLIC_API_URL` sets
the address at build time; without it a release build uses
`https://giulietto.online` and a debug build `http://localhost:5173`.
`EXPO_PUBLIC_DEV_TOOLS=1` adds the scripted offline demo and its panel. A player
is a random token in the device's secure store, separate from web players.

EAS makes and signs the builds for devices and stores; the project is
`@riccardopll/giulietto`. `mobile/eas.json` has three profiles: `simulator` is
an unsigned release build for the iOS simulator, `preview` installs on
registered test devices and is an APK on Android, and `production` goes to the
stores. No profile sets `EXPO_PUBLIC_API_URL` or the dev tools. Build numbers
live on EAS, not in git, and `production` raises them on every build; `version`
in `app.json` is the version the stores show. An EAS build gets the tracked
files of the whole repository but installs only the packages of `mobile/` and
runs no root script, so the app can import only root files that are in git and
need no root package.

EAS Update replaces the JavaScript and the assets of an installed release build
without a store release. The build checks when it starts, downloads in the
background, and runs the update from the next cold start; the app has no code
for this. `production` builds read the channel `production`; `preview` and
`simulator` builds read `preview`. An update goes to `preview` first and to
`production` only after it was tried on a test build. The runtime version is
`version` in `app.json`, so an update reaches every installed build with the
same `version`. A change that needs a new native build, such as a package with
native code, an Expo SDK upgrade, or a native setting in `app.json`, must raise
`version` and ship as a store build, never as an update. `eas update` needs
`--environment`, which adds that EAS environment's variables to the shell's. An
update bakes in whatever `EXPO_PUBLIC_API_URL` and `EXPO_PUBLIC_DEV_TOOLS` it
finds there, so keep both out of the EAS environments and unset in the shell
that publishes. `platforms` in `app.json` names only iOS and Android, because
`eas update` exports every platform named there and the app has no web build.

`mobile/src/session` holds the table session and the stats, in plain TypeScript
with no React Native import, so the root unit tests cover it. It reuses
`GameConnection` and `requestGame`; the app passes them a host with the base
URL and the foreground signal. Every text the player reads is in
`mobile/src/strings.ts` and reuses the wording of `src/client/locales/en.ts`.

Menus are built from the pieces in `mobile/src/ui` and nothing else. The app is
in one of three worlds: menu, lobby, or table. A change of world closes and
opens the star wipe; pages inside the menu swap in place. The wipe is a fixed
view above one container that holds the backdrop and the screen: when a swap
moved the wipe to another parent or index, its canvas went blank. The app root
advances the one clock.

The turn timer counts from the moment a snapshot arrived, not from the moment
the queue shows it. When the queue is more than `CATCH_UP_MS` behind, it drops
what waits and shows the latest snapshot. A viewer without a seat watches with
the first player at the bottom, drawn as an opponent.

Every card is one element for its whole life, with position, rotation, and scale
in Reanimated shared values. Layout derives a target per card from the current
snapshot; animation moves cards to their targets.

Continuous motion reads one clock that advances by frame deltas, and the table's
children are memoised, so a re-render never restarts or stalls an animation.

The hand is one flat row inside the safe area. Hand cards are one size for
every hand; a full hand overlaps, and the player drags a card out to see it.
A hand card drags at any time and draws over everything on the table; a drop
on the table plays it only on the viewer's turn. A tap raises a hand card to
the front, and the cards after it slide aside until it shows in full, so the
raised card covers no other card and the tap area of every card is the part of
it that shows. A second tap on the raised card lowers it; a tap never plays a
face-up card. In the blind round a tap on an opponent's card enlarges it toward
the middle of the table, and a second tap puts it back.
Cards and seats hold still at rest. The prediction button sits between the
viewer's seat and the hand, and the hand stays clear of it.

Card faces are the SVGs in `public/cards/neapolitan`. The app draws each one
once into a bitmap at the screen's pixel density and never draws vectors per
frame.

A table seats two to six players and must fit every count. A seat shows
up to three hearts; above three it shows the count beside one heart. An
opponent's hearts and prediction markers stack above the avatar; the turn burst
draws over them and under the avatar. The viewer's sit in one row left of the
prediction button, hearts first, outside the avatar's motion; the markers fly
out of the button when the viewer predicts. An opponent's prediction and a
seat's lost lives show inside the avatar frame, in place of the portrait. A dead
seat shows no hearts and no prediction markers. At the end of a round only seats
that lost lives react.

Outline a view that tilts with a fill behind a smaller fill, never a border:
iOS draws the inside edge of a border jagged on a rotated view.
`UIViewEdgeAntialiasing` smooths the outer edges.

Snapshots pass through a queue that plays them in order. A later snapshot never
cuts off a running animation, and the choreography after a trick fits within
`TRICK_PAUSE_MS`.

## Emotes

Keep thick outlines and readable silhouettes at the displayed size. Drawn
emotes should lean on the palette of `public/emotes/chicken.webp` and
`public/emotes/perso.webp`; imported artwork such as `public/emotes/goblin.webp`
keeps its own colours.

Active motion lasts about 1.5 seconds: entrance, reaction, still hold. No
continuous idle effects. Do not distort lettering.

Show alternatives at the displayed size and get user review before replacing
game assets.
