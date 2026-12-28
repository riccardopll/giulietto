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

Show all errors in the shared toast notifications, without action buttons. Errors
must never shift the page or dialog layout. Only errors a player can meet in
normal use have their own message; all others show one generic message, and their
codes exist for the server logs.

The website and the app always play animations and ignore the reduced-motion
preference: the motion is mild and part of the game.

Read player statistics and rankings from `player_stats`, never from history
scans. Update totals and `matches.stats_counted` in the same finalization batch
so a retry cannot count a match twice. Keep timing totals and sample counts
separate. Matches with bots do not contribute to player statistics or rankings.

Deleting a player keeps their matches, which belong to the others too, and
renames them there. It waits for the end of a match they joined, because a
running match would write their name again. `players.deleting` marks who is
waiting, and every finished match clears whoever is due, so a missed one is
picked up by the next.

The finished table opens rematch lobbies itself, with a code derived from the
command ID, so one invite exists per table and retries reuse the same lobby.
Invites expire after a minute; the table then accepts a new one. The new lobby
keeps the rules, the bots, and their seats and that of the player who asked.

There are two ways to play. "Play with friends" opens a private table: its host
picks the rules, adds bots, invites, and starts. "Play online" joins the one
global queue, shared by the app and the website. An online table has no host and
no invites. Its rules lock when a second player joins, so strangers cannot change
the match for each other, and go back to the usual ones when it empties.
The server starts it 15 seconds after the last player joined, or at once when all
six seats are taken. Any player can start it sooner; bots take the empty seats only
if that player is alone.

The queue remembers one table, because the next one opens only when that one
stops taking players. It stays there for as long as someone waits. A player who
loses the connection gives up the seat after ten seconds, or at the start of the
match, so nobody is matched with someone who left, and takes it back on return
unless the match has started.
A rematch after an online match opens a private table.

Deploy workers before applying remote migrations. Worker changes must run against the
previous schema until migrations finish. This keeps old finalizers from restoring
bot-match totals after the statistics rebuild.

Card faces are drawn from the SVGs in `art/cards` by `node scripts/draw-art.mjs`;
run it after changing an SVG and never ship the SVGs. The web client and the
app's matches and leaderboard share the bitmaps in `public/cards/neapolitan`,
sized for the largest card there at three pixels per point. The cards on the
app's home screen are larger and have their own set in `mobile/assets/wheel`.
Their licence, CC BY-SA 3.0, requires the credits in the app's settings.
The same script draws the app icon from `art/icon.svg`. The icon follows Apple's
grid: everything is centred, the disc fills the outer circle (80% of the width)
and the star the middle one (50%).

On iOS the icon is `mobile/assets/giulietto.icon`, layers from which the system
makes the light, dark, tinted, and clear versions. On Android it is three squares
drawn from `art/android-*.svg`; the phone cuts its own shape, so only their middle
two thirds are safe. A change to the icon must reach all of them. The dev
icon in `mobile/assets/dev` is the same one with a DEV label across a corner;
`node scripts/draw-icons.mjs` makes it, so never edit it.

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
The dev variant adds an offline demo table and its panel. A player
is a random token in the device's secure store, separate from web players.

The app has two variants, chosen by `EXPO_PUBLIC_VARIANT` in `mobile/app.config.ts`,
which sets the name, id, and icon. Without it the variant is `dev`, so nothing
reaches the stores by accident. Run these in `mobile/`:

| Variant      | Command               | App                                       | Version shown in the settings |
| ------------ | --------------------- | ----------------------------------------- | ----------------------------- |
| `dev`        | `npm run phone`       | Giulietto Dev, installed by cable, own id | `1.0.0 dev (commit)`          |
| `production` | `npm run release ios` | Giulietto, for TestFlight and the stores  | `1.0.0 (4)`                   |

A `+` after the commit means uncommitted changes. `npm run ios` puts the dev variant
on a simulator. TestFlight has no variant of its own: it needs the public app's id,
and with one icon the build that was tested is the build that ships.

EAS makes, signs, and uploads the production builds; the project is
`@riccardopll/giulietto`. It builds only committed code. No profile sets
`EXPO_PUBLIC_API_URL`. The version lives only in `mobile/package.json`; raise it with
`npm version patch` in `mobile/`, only for a new public release. Build numbers live
on EAS, not in git, and every build raises them. An EAS
build gets the tracked files of the whole repository but installs only the packages
of `mobile/` and runs no root script, so the app can import only root files that are
in git and need no root package.

EAS Update replaces the JavaScript and the assets of an installed release build
without a store release. The build checks when it starts, downloads in the
background, and runs the update from the next cold start; the app has no code
for this. `npm run update "message"` sends one to testers and public players at once,
so try it in the dev app first. Dev builds take no updates. The runtime
version is a fingerprint of the app's native part, so an update reaches only installed
builds with the same one, whatever their version. A
change that needs a new native build, such as a package with native code, an Expo SDK
upgrade, or a native setting in `app.json`, changes the fingerprint and must ship as a
new build. An update bakes in the `EXPO_PUBLIC_API_URL` it finds, so keep it out of the
EAS environments and unset in the shell that publishes. `platforms` in `app.json` names only iOS and Android, because
`eas update` exports every platform named there and the app has no web build.

`mobile/src/session` holds the table session and the stats, in plain TypeScript
with no React Native import, so the root unit tests cover it. It reuses
`GameConnection` and `requestGame`; the app passes them a host with the base URL
and the foreground signal. Every text the player reads is in
`mobile/src/strings.ts`, which adds the app's own texts to the website's
`src/client/locales`. The app starts in the phone's language and keeps the one
chosen in the settings. Read `t` while rendering, never at module load, because
it changes with the language. The list of languages is flipped twice because iOS
sometimes blurs the top of a scroll view, and React Native turns that off only
for a flipped one.

Text is never smaller than 11 points and buttons take taps on about 44, Apple's
limits. Reanimated follows Reduce Motion unless told not to, so the app turns that
off. The app does not support VoiceOver: components take no accessibility props.

Menus are built from the pieces in `mobile/src/ui` and nothing else. Every colour
comes from `mobile/src/theme.ts`; the lint rule `mobile/theme-colors` enforces
this. Menus also take their text sizes, button heights, and panel shapes from
there; use the closest one before adding another. Pieces drawn to fit the table
keep their own sizes. A name tag has the ring colour of its seat and the same
distance from the avatar everywhere. The seat, its part of the ring and
its name tag turn grey when the player is out of the match. Every question with
two answers uses `SheetActions`. The app is in one of three worlds: menu, lobby, or table. Every change of world hides its
loading behind a purple sheet with a thin yellow edge: it slides over the screen
as soon as the player taps, the screens swap once nothing shows, and it slides
off the other side to show the finished screen, or the old one with a message
when the request failed. A small star turns in the middle if the wait is long.
Buttons never show a spinner. The launch screen is the app badge on the same
plain purple on both platforms, because a colour fills any screen and Expo's
plugin does not stretch a picture. An app that rejoins a table starts covered.

Menu motion is calmer than the table's: pieces start near their final size and
barely overshoot. Each has its own `popIn`.

The pages of the menu swap under one tab bar: leaderboard, home in the middle,
and profile, which opens the settings. The
sheet is a fixed view, always mounted, above one container that holds the
backdrop and the screen: when a swap moves a canvas to another parent or index,
it goes blank, so these views never collapse. A canvas paints a few frames late,
so the sheet waits for the new screen, and the table creates its cards only after
the sheet has started to leave. The app root advances the one clock.

The tab bar is drawn like the rest of the game, solid with ink edges, and not in
Apple's glass: a cartoon button on glass read as two styles. Only the open page
shows its label, under an icon that pops out of the bar.

The menu shows people and ranks as playing cards: the top three of the
leaderboard are the King, Knight, and Jack of Coins. The logo is drawn from the
outlines of the Shrikhand typeface (SIL Open Font License), with the card of a
won trick and a heart for the dots; no other text uses that typeface. The
app lists the top 10 of the 20 the server sends. A player outside it sees their
own row and place below it, after three dots unless they are next. The player's
row stays above the tab bar until the list reaches its place; it is the real row
moved inside the list, because a floating copy blocks scrolls that start on it.
The app does not show levels or XP.

The lobby is the table before the match: six fixed seats on the same ring, the
player at the bottom. The server stores each seat, so every player sees the same
table and keeps their neighbours and colours in the match; it picks who starts
at random. The middle of the ring shows the player count and, online, the seconds
left to the start. Rules live in a bar below it and in its sheet, so a new rule is
one more row and never crowds the ring.

Apple requires the privacy and support pages, the delete button and a filter for
offensive names. Keep them minimal. The pages are plain HTML in `public`, where
`#it` shows the Italian text.

"How to play" is a match, not a page to read. It runs on the phone alone, with
the shared rules and the server's bot, so it needs no connection, never touches
the stats, and nobody can join it. The coach explains the game at an empty table
and deals only then, because cards in the hand ask to be played. The first round
has fixed cards and accepts only the move the coach asks for; the hands are
chosen so that both ways to play the Ace of Coins end the round as the coach
tells it. The next two rounds have fixed cards but free moves: the two-card
hands cost at most one life each, so everyone reaches the one-card round, where
the player bids first because the last of two players would have only one legal
bid. Then the match goes on against the bot, and the player leaves at any time.
The coach shows cards under the table, where the hand comes later, because they
do not fit inside the ring. Ranks and suits share one arrow from weakest to
strongest that stays in place while the cards below it change. The picture cards
have names because the coach asks for them by name. The ranks use
Cups: the Ace of Coins turns out to be special a few steps later.
The coach's bubbles open towards the middle of the table, so at this table the
played cards lie side by side below them instead of in front of each player.
The coach's bubble talks about the game; symbols on the table get labels on a
dimmed screen instead. A turn there lasts 30 seconds, counted from the tap that
closes a waiting bubble; when it runs out, the move the coach asks for plays
itself. An invite link opened meanwhile takes over. The first visit to the Play
screen points at the button with a tooltip, once.

The app has no field for a lobby code and shows none. An invite link opens the
app when it is installed and the website otherwise. The phone trusts the app
because of the files in `public/.well-known`, which name only the production app:
the dev app never opens links. A link takes the player out of a lobby or a
finished match, but not out of a live one they can still win.

The turn timer counts from the moment a snapshot arrived, not from the moment
the queue shows it. When the queue is more than `CATCH_UP_MS` behind, it drops
what waits and shows the latest snapshot. A viewer without a seat watches with
the first player at the bottom, drawn as an opponent.

A knocked-out player counts as a spectator from the next deal, not while their
last hearts still break. At that deal their table slides from above the hand to
the middle of the screen, and back up if a tie returns them to the match. The top
row then says they are spectating, and whose table it is. The space below stays
empty: match scores repeat what the table shows, and showing
opponents' hands would let them help a friend.

Every card is one element for its whole life, with position, rotation, and scale
in Reanimated shared values. Layout derives a target per card from the current
snapshot; animation moves cards to their targets.

Continuous motion reads one clock that advances by frame deltas, and the table's
children are memoised, so a re-render never restarts or stalls an animation.

A canvas redraws completely whenever one of its values changes, and Skia draws a
concave path on the CPU, in a mask as large as the path. So nothing that moves
all the time is a large path: the motes and the star on the table are textures,
each piece of confetti is its own rectangle, and the timer is a circle with a
sweep gradient. Slow background motion reads `drift`, which advances about 30
times a second. A value that rests must stay equal, so derive a number first and
build the transform from it: a new array counts as a change every frame. A
canvas that is usually empty sits in a view with no opacity until it is needed.
Measure on a release build.

The app does not support iPads, but an iPad can run it in a window. A top safe
area smaller than a status bar means such a window: the top 48 points stay
empty, because the window's buttons sit there and take the taps.

The hand is one flat row inside the safe area. Hand cards are one size for every
hand; a full hand overlaps, and the player drags a card out to see it. A hand
card drags at any time and draws over everything on the table; a drop on the
table plays it only on the viewer's turn. A dragged card keeps its place in the
drawing order when others move, because reordering the cards ends the drag. A
throw counts as a drop where its speed would take the card. A drop, or a second
tap on the raised card, up to a quarter of a second before the turn plays as the
turn starts. The server can play a card while a
finger holds it: the last card plays itself, and the turn timer plays one. The
card then loses its drag handler with no end event, so a card that leaves the
hand clears its own drag state. A tap raises a hand card to the front, and the
cards after it slide aside until it shows in full, so the raised card covers no
other card and the tap area of every card is the part of it that shows. On the
viewer's turn a second tap on the raised card plays it; before that it lowers
it. A tap on another player's played card, or on an opponent's card in the blind
round, enlarges it toward the middle of the table, and a second tap puts it
back. The viewer's own played card takes no taps, so quick taps that play it
never enlarge it. The Aces in the lesson's deck are the same cards and do the
same. Cards and seats hold still at rest. The viewer predicts with one tap on a
row of number buttons right above the hand, off the table, because in the blind
round the opponents' cards fill it. There is no confirm step. A number the rules
forbid is dark with a red line, and shakes when tapped. The picked number flies
to the viewer's little cards. The hand then moves up into the row the buttons
leave empty, and the next hand is dealt back at the bottom.

Every card on the table has the same size, one share of the screen for any
number of players; only the arrangement changes. It is the largest size that
clears the avatars and the name tags with six players. In the blind round the
opponents' cards lie where they would in a normal trick, with the viewer's place
empty.

While the connection is down for more than 0.6 seconds, an animated signal
symbol covers the middle of the dimmed table; it blocks no touches.

A table seats two to six players and must fit every count. Played cards never
overlap: each lies on its player's side of the table, in up to two rows of
three. Side seats keep far enough from the middle for two cards to fit between
their names. Lives show as a number beside one heart, and as the heart alone
when one is left. A prediction is a row of little cards, one per trick: an
outline fills with the seat colour when the trick is won, and a red one with an
X is a trick too many. A prediction of zero shows nothing. The little cards have
one size for every opponent; a long row at a side seat moves outward, so a
played card never covers it. An opponent's row sits above the lives over one
dark patch that fades out at its edges. The viewer's lives and row sit under the
table on the left; the lives appear with the first hand and stay. The viewer has
no avatar in a match, only their part of the ring, which leaves room under the
table for the row, the bar and the number buttons. A white number at the right
of that row shows all predictions added up minus the tricks in the round, from
the first prediction until the round is scored.

The seat to play is the only bright one: every other avatar, name and part of
the ring fades, while lives, little cards and a prediction shown in an avatar
never do. Its name tag gets taller, never wider, and drains to show the time
left. The viewer's turn shows as a bar across the screen between the lives and
the hand, which drains the same way; a raised card never touches it. While
predicting, the number buttons sit between the bar and the hand. All turn red
for the last five seconds and stay full when the turn has no time limit. The
time is never a number and the middle of the table never shows it. Between
rounds the bar counts down to the next one.

An opponent's prediction and a seat's lost lives show inside the avatar frame,
in place of the portrait. The prediction stays until four seconds after the last
player predicted. A dead seat shows no lives and no little cards. At the end of
a round only seats that lost lives react. An opponent's name sits in a tag of
one size, centred under the avatar and always level. The name is never smaller
than 11 points; a name too long for the tag is cut with an ellipsis.

Every player shows the same drawn bust and every bot the robot. The app neither
shows nor changes the web portraits: saving a name sends the stored avatar back
unchanged.

iOS smooths the edges of a view that rotates itself. A fill that tilts only
because an ancestor does is smoothed only when it happens to sit off the pixel
grid, so it turns jagged at some sizes and not at others. Every fill inside a
tilted element therefore takes `smooth` from the theme, a rotation too small to
see that turns the smoothing on. `Panel` and `Badge` add it when given `tilt`;
tilt them with that prop, never with a transform. `NameTag` adds it when given
`moving`. Nothing that sits
straight takes `smooth`. `UIViewEdgeAntialiasing` is on in `app.json` and does
not cover nested fills.

A clip and the inside edge of a border are never smoothed, so no view clips, no
view has a solid border, and no image has a corner radius: shape with a fill
behind a smaller fill, and bake rounded corners into the bitmap. The lint rule
`mobile/smooth-when-tilted` enforces this; the dev panel is exempt. Rasterising
a tilted view smooths it too but blurs the card art.

`scale` also scales depth, and iOS draws a view scaled that way inside another
one at a third of the resolution. Seats nest scales, so they use `zoom`, which
scales width and height only.

Shake and vibration follow what an event means to the viewer: least for a trick
someone else takes, more for a wanted one, more again for one too many, most for
the last life. The numbers behind this, dragging, and early plays are in
`mobile/src/match/tuning.ts`.

Snapshots pass through a queue that plays them in order. A later snapshot never
cuts off a running animation, and the choreography after a trick fits within
`TRICK_PAUSE_MS`.

## Emotes

The app has six ready-made phrases and no pictures; the website has the same
phrases and its older pictures. Both go through the same server, which knows how
long each one lasts. A new phrase can replace the sender's last one after two
seconds; a picture has to end first. In the app the menu always opens, and a
phrase picked too early goes out when they are up. Phrases travel as ids,
so every player reads them in their own language; the app has no free text. The
app ignores the website's pictures, which must not ship in it. Any picture we
add to the app must be our own art and suit the cards.

In the app the menu takes the place of the hand and the prediction keys, with no
background, and leaves the turn bar in view. It stays mounted so it opens on
touch down; the hand and the menu then swap with a short fade and shift. Phrases
at the table fit on one line even when two players facing each other talk. The
viewer has no avatar, so theirs sits inside the table and points at their part of the ring.
Each bubble is one picture per phrase, language and side, drawn by
`node scripts/draw-phrases.mjs`; run it after changing a phrase. It grows from the
tip of its arrow.
Emotes skip the queue of snapshots and never restart what the table is doing.
Someone without a seat cannot send them from the app.
