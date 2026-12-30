# Architecture

The website and the app are for phones only, portrait only, at least 375×667.
They always play animations and ignore the reduced-motion preference: the motion
is mild and part of the game.

## Website

Style for phone widths and add no desktop breakpoints. During play, keep the
table, hand, and controls within the viewport, and keep table and seat geometry
fixed across rounds, hand sizes, and player statuses. Only notification bubbles
and the enlarged avatar of the player on turn may clip.

Use Tailwind for layout and component styles, and shared CSS only for theme
tokens, reusable utilities, paint, and animations. Every colour comes from the
token block in `src/client/globals.css`; add a token only when no existing one is
close. Pass runtime values through CSS custom properties, not inline styles.
Callers may only position design-system components.

Show all errors as toasts without action buttons; they never shift the layout.
Only errors a player can meet in normal use have their own message; all others
show one generic message, and their codes exist for the server logs.

## Server

Workers deploy before migrations run, so new code must also work with the
previous schema.

Read player statistics and rankings from `player_stats`, never from history
scans. Update totals and `matches.stats_counted` in the same batch so a retry
cannot count a match twice. Matches with bots do not count.

Deleting a player keeps their matches, which belong to the others too, and
renames them there. It waits for the end of a match they joined, because a
running match would write their name again. Every finished match clears whoever is
due, so a missed one is picked up by the next.

Logging in is optional, and with Apple only. Clerk only proves once who someone is, because free Clerk logins end after 7 days. The first login
links the player on that device to the Apple account. On any other device the server
answers with a token for that player, and the device replaces its own with it. The old
guest stays as it was: nothing links or merges the two. That token is the player ID
signed with the Clerk key, so changing the key turns those devices into new guests until
they log in again. Logging out gives the device a new token.
The website finishes Apple's answer itself, because Clerk's `handleRedirectCallback` leaves
the page after a first login, before the server is asked.

The finished table opens rematch lobbies itself, with a code derived from the
command ID, so one invite exists per table and retries reuse the same lobby. The
new lobby keeps the rules, the bots, and the seats. A rematch after an online match
opens a private table.

"Play with friends" opens a private table: its host picks the rules, adds bots,
invites, and starts. "Play online" joins one global queue shared by the app and the
website. An online table has no host and no invites. Its rules lock when a second
player joins, so strangers cannot change the match for each other. It starts by
itself, or sooner when a player asks; bots take the empty seats only if that player
is alone.

The queue remembers one table, because the next one opens only when that one stops
taking players. A player who loses the connection gives up the seat after a few
seconds, or at the start of the match, so nobody is matched with someone who left.

When everyone runs out of lives at once, everyone comes back, but most of those who were
out have closed the app. The app gives each table the phone's push address, and the table
notifies its players through Expo. The address lives and dies with the table and never
reaches the other players. Someone who is out and leaves keeps the seat only with an
address, because a player who cannot be called back would make the others wait. The app
hides notifications while it is open, so the server need not know who is looking.

Apple requires the privacy and support pages, the delete button, and a filter for
offensive names. Keep them minimal.

## Artwork

`node scripts/draw-art.mjs` draws the cards, the phrases, and the icons of the app
and the website. Run it
after changing an SVG in `art` or a phrase; never ship those SVGs and never edit what it draws. The licence of the cards, CC BY-SA 3.0, requires the credits in the app's
settings.

The app icon follows Apple's grid: everything is centred, the disc fills the outer
circle (80% of the width) and the star the middle one (50%). On iOS it is
`mobile/assets/giulietto.icon`, layers from which the system makes the light, dark,
tinted, and clear versions; edit those by hand. On Android it is three squares; the phone cuts its own
shape, so only their middle two thirds are safe. A change to the icon must reach
both.

## App builds

`mobile/` is an Expo app with its own `package.json` and lockfile. It imports
`src/shared`, the pure files in `src/client`, and `public` art by relative path;
never copy them. EAS builds only committed code and installs only the packages of
`mobile/`, so the app can import only root files that are in git and need no root
package. The native folders stay out of git.

`mobile/tsconfig.base.json` is a copy of Expo's base config, because the root tests
read it before the packages of `mobile/` are installed.

Without `EXPO_PUBLIC_VARIANT` the variant is `dev`, so nothing reaches the stores by
accident. Run these in `mobile/`:

| Command                    | Result                                                   |
| -------------------------- | -------------------------------------------------------- |
| `npm run ios`              | Giulietto Dev on a simulator                             |
| `npm run phone`            | Giulietto Dev on an iPhone, by cable                     |
| `npm run release ios`      | Giulietto, built and sent to TestFlight                  |
| `npm run update "message"` | New JavaScript and assets for the builds people have now |
| `npm version patch`        | Next version, only for a new public release              |

TestFlight has no variant of its own: the build that was tested is the build that
ships. Build numbers live on EAS, not in git.

An update reaches testers and public players at once, so try it in the dev app
first. It runs from the next cold start, and only on builds with the same native
part: a package with native code, an Expo upgrade, or a native setting needs a new
build. Keep `EXPO_PUBLIC_API_URL` out of the EAS environments and unset in the
shell that publishes, because an update bakes in the address it finds. `platforms`
in `app.json` leaves out the web, because `eas update` exports every platform named
there.

An invite link opens the app when it is installed and the website otherwise. The
files in `public/.well-known` name only the production app, so the dev app never
opens links. A link takes the player out of a lobby or a finished match, but not out
of a live one they can still win. The app has no field for a lobby code and shows
none.

## App code

A player is a random token in the device's secure store. The app loads Clerk only when the
player taps a login button, so guests never contact it. Apple's own sheet opens on iOS;
Android and the website log in on Apple's page. The login buttons follow Apple's brand
rules, so they do not use the game's style. On iOS the Apple button is the system's own, in
the phone's language. Apple allows its black button only on light backgrounds.
`session.ts` and `stats.ts` import nothing native, so the root unit tests cover
them. Saving a name sends the stored avatar back unchanged, because the app neither
shows nor changes the web portraits.

Every text the player reads is in `mobile/src/strings.ts`, which adds the app's own
texts to `src/client/locales`. Read `t` while rendering, never at module load,
because it changes with the language.

Text is never smaller than 11 points and buttons take taps on about 44, Apple's
limits. The app does not support VoiceOver: components take no accessibility props.

The app does not support iPads, but an iPad can run it in a window. A top safe area
smaller than a status bar means such a window: the top 48 points stay empty, because
the window's buttons sit there and take the taps.

### Menus

Build menus only from the pieces in `mobile/src/ui`. Colours, text sizes, button
heights, and panel shapes come from `mobile/src/theme.ts`; use the closest one before
adding another. Pieces drawn to fit the table keep their own sizes. Every question
with two answers uses `SheetActions`. Menu motion is calmer than the table's, so each
has its own `popIn`.

The app is in one of three worlds: menu, lobby, or table. Every change of world hides
its loading behind a purple sheet that slides over the screen as soon as the player
taps. Buttons never show a spinner. The sheet is always mounted above one container
that holds the backdrop and the screen, and these views never collapse: a canvas that
moves to another parent or index goes blank. A canvas also paints a few frames late,
so the sheet waits for the new screen, and the table creates its cards only after the
sheet has started to leave.

The launch screen is a plain colour with the app badge, because a colour fills any
screen and Expo's plugin does not stretch a picture.

The tab bar is drawn like the rest of the game and not in Apple's glass: a cartoon
button on glass read as two styles.

The logo is drawn from the outlines of the Shrikhand typeface (SIL Open Font License);
no other text uses it. The app does not show levels or XP. On the leaderboard, the
player's own row above the tab bar is the real row moved inside the list, because a
floating copy blocks scrolls that start on it. The list of languages is flipped twice,
because iOS sometimes blurs the top of a scroll view and React Native turns that off
only for a flipped one.

The lobby is the table before the match. The server stores each seat, so every player
keeps their neighbours and colours in the match. Rules live in a bar below the ring and in
its sheet, so a new rule never crowds the ring. The lobby marks players from the website,
which the server knows by the `Origin` header: browsers send it with every POST and the app
never does.

### How to play

"How to play" is a match, not a page to read. It runs on the phone alone, so it needs no
connection, never touches the stats, and nobody can join it.

The coach explains the game at an empty table and deals only then, because cards in the
hand ask to be played. The first round accepts only the move the coach asks for, and its
hands are chosen so that both ways to play the Ace of Coins end the round as the coach
tells it. The next two rounds have fixed cards but free moves: the two-card hands cost at
most one life each, so everyone reaches the one-card round, where the player bids first
because the last of two players would have only one legal bid.

The ranks are shown in Cups, because the Ace of Coins turns out to be special a few steps
later. The coach's bubble talks about the game; symbols on the table get labels on a
dimmed screen instead.

### Table

A table seats two to six players and must fit every count. Every card on it has one size,
the largest that clears the avatars and the name tags with six players. Played cards never
overlap.

Snapshots pass through a queue that plays them in order. A later one never cuts off a
running animation, and the choreography after a trick fits within `TRICK_PAUSE_MS`. When
the queue is too far behind, it drops what waits and shows the latest. The turn timer
counts from the moment a snapshot arrived, not from the moment the queue shows it.

Every card is one element for its whole life. Layout derives a target per card from the
snapshot; animation moves cards to their targets. Cards and seats hold still at rest.

The viewer has no avatar in a match, only their part of the ring, which leaves room under
the table. Every other player shows the same drawn bust and every bot the robot. A name is
never smaller than 11 points; one too long for its tag is cut.

The seat to play is the only bright one: every other avatar, name, and part of the ring
fades, while lives, little cards, and a prediction shown in an avatar never do. The time
left is a draining bar, never a number.

The viewer predicts with one tap on a row of buttons between the table and the hand, with
no confirm step. The buttons stay off the table because in the blind round the opponents'
cards fill it.

A hand card can be dragged at any time and is played only on the viewer's turn; a move made
just before the turn plays as the turn starts. A dragged card keeps its place in the drawing
order when others move, because reordering the cards ends the drag. The server can play a
card while a finger holds it. The card then loses its drag handler with no end event, so a
card that leaves the hand clears its own drag state. The viewer's own played card takes no
taps, so quick taps that play it never enlarge it.

A knocked-out player counts as a spectator from the next deal, not while their last hearts
still break. Spectators are not shown any hands, because they could help a friend. A
viewer without a seat watches with the first player at the bottom.

Shake and vibration follow what an event means to the viewer: least for a trick someone
else takes, most for the last life. The numbers are in `mobile/src/match/tuning.ts`.

### Drawing

All continuous motion reads the one clock that the app root advances, and the table's
children are memoised, so a re-render never restarts or stalls an animation.

A canvas redraws completely whenever one of its values changes, and Skia draws a concave
path on the CPU, in a mask as large as the path. So nothing that moves all the time is a
large path: use textures, small rectangles, or a circle with a sweep gradient. Slow
background motion reads `slow`, which advances about 30 times a second. A value that rests
must stay equal, so derive a number first and build the transform from it: a new array
counts as a change every frame. A canvas that is usually empty sits in a view with no
opacity until it is needed. Measure on a release build.

iOS smooths the edges of a view that rotates itself, but a fill that tilts only because an
ancestor does turns jagged at some sizes. Every fill inside a tilted element therefore
takes `smooth` from the theme, a rotation too small to see that turns the smoothing on, and
nothing that sits straight takes it. `Panel` and `Badge` add it when given `tilt`, and
`NameTag` when given `moving`; tilt them with that prop, never with a transform.
`UIViewEdgeAntialiasing` does not cover nested fills.

A clip and the inside edge of a border are never smoothed, so no view clips, no view has a
solid border, and no image has a corner radius: shape with a fill behind a smaller fill,
and bake rounded corners into the bitmap. Rasterising a tilted view smooths it too but
blurs the card art.

`scale` also scales depth, and iOS draws a view scaled that way inside another one at a
third of the resolution. Seats nest scales, so they use `zoom`.

## Emotes

The app has only ready-made phrases; the website has the same phrases and its older
pictures. The app ignores those pictures, which must not ship in it. Any picture we add to
the app must be our own art and suit the cards. Phrases travel as ids, so every player
reads them in their own language; the app has no free text, unlike the website's chat.

A new phrase can replace the sender's last one after `emoteWaitMs`, and one picked too
early goes out when the wait is up. A picture has to end first.

In the app each bubble is one picture per phrase, language, and side, and must fit on one
line even when two players facing each other talk. The menu stays mounted so it opens on
touch down. Emotes skip the queue of snapshots and never restart what the table is doing.
Someone without a seat cannot send them.
