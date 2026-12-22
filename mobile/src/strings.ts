import { en } from "../../src/client/locales/en";

export const t = {
  name: "Giulietto",
  guest: "Guest",
  you: en.you,
  level: en.level,
  levelShort: en.levelShort,
  lives: en.lives,
  seconds: en.seconds,
  secondsShort: en.secondsShort,
  spectators: en.spectators,
  cancel: en.cancel,
  save: en.save,
  retry: "Retry",
  join: en.join,
  back: "Back",
  close: "Close",
  editName: en.editName,
  namePlaceholder: "Your name",
  tabs: {
    play: "Play",
    leaderboard: en.leaderboard.title,
    profile: "Profile",
  },
  home: {
    findGame: en.home.findGame,
    createLobby: "Create a lobby",
    joinCopied: "Join copied invite",
    noInvite: "No Giulietto invite link found. Copy the link again.",
    returning: "Returning to your table",
  },
  profile: {
    ...en.profile,
    xp: (xp: number) => `${xp} / 100 XP`,
    failed: en.errors.statsFailed,
    finishes: "How matches ended",
    won: "Won",
    second: "Second",
    other: "Lower",
    seconds: (value: string) => `${value} s`,
  },
  leaderboard: {
    ...en.leaderboard,
    unranked: "Not ranked",
    matches: (count: number) => `${count} ${count === 1 ? "match" : "matches"}`,
    empty: "Nobody is ranked yet",
    emptyHint: "Win a match against other players to take first place.",
    failed: "Could not load the leaderboard.",
    stats: (name: string) => `${name}, more stats`,
  },
  lobby: {
    ...en.lobby,
    title: "Lobby",
    tableCode: "Table code",
    invite: "Invite",
    copy: "Copy link",
    share: (link: string) => `Join my Giulietto table: ${link}`,
    bot: "Bot",
    waiting: "Waiting for the host to start",
    lifeCount: (lives: number) => `Starting lives ${lives}`,
  },
  table: {
    ...en.table,
    yourTurn: "Your turn",
    connecting: "Connecting",
    reconnecting: "Reconnecting",
    offline: (name: string) => `${name} is offline`,
    predict: (bid: number) => `Predict ${bid}`,
    tapToPredict: "Tap to predict",
    tally: en.match.tally,
    aceLow: en.cards.lowOption,
    aceHigh: en.cards.highOption,
    rematchJoin: en.join,
  },
  results: {
    ...en.results,
    home: "Home",
    place: (place: number) => `${place}`,
  },
  errors: {
    ...en.errors,
    tableNotFound: "Table not found or expired. Ask for a new invite link.",
    otherTab: "Your seat is connected on another device.",
  },
};

export function errorMessage(error: unknown) {
  const code = error instanceof Error ? error.message : error;
  return typeof code === "string" && Object.hasOwn(t.errors, code)
    ? t.errors[code as keyof typeof t.errors]
    : t.errors.unknown;
}
