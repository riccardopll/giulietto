import { useSyncExternalStore } from "react";
import { I18nManager, Platform, Settings } from "react-native";
import { en, type Messages } from "../../src/client/locales/en";
import { it } from "../../src/client/locales/it";
import { recall, remember } from "./session/identity";

const english = {
  guest: "Guest",
  retry: "Retry",
  back: "Back",
  close: "Close",
  namePlaceholder: "Your name",
  tabs: { play: "Play", profile: "Profile" },
  home: {
    createLobby: "Create a lobby",
    joinCopied: "Join copied invite",
    noInvite: "No Giulietto invite link found. Copy the link again.",
  },
  profile: { won: "First", second: "Second", other: "Lower" },
  settings: { title: "Settings", language: "Language" },
  leaderboard: {
    unranked: "Not ranked yet",
    empty: "Nobody is ranked yet",
    emptyHint: "Win a match against other players to take first place.",
    failed: "Could not load the leaderboard.",
    stats: (name: string) => `${name}, more stats`,
  },
  lobby: {
    title: "Lobby",
    invite: "Invite friends",
    share: (link: string) => `Join my Giulietto table: ${link}`,
    bot: "Bot",
    waiting: "Waiting for the host to start",
    addHint: "Tap a seat\nto add a bot",
    count: (players: number, seats: number) => `${players} of ${seats} players`,
    rules: "Rules",
    moveTime: "Time per move",
    less: (rule: string) => `${rule}: less`,
    more: (rule: string) => `${rule}: more`,
    done: "Done",
  },
  table: {
    yourTurn: "Your turn",
    connecting: "Connecting",
    reconnecting: "Reconnecting",
    offline: (name: string) => `${name} is offline`,
    predict: (bid: number) => `Predict ${bid}`,
    tapToPredict: "Tap to predict",
    rematchAsk: (name: string) => `${name} wants a rematch!`,
  },
  results: { home: "Home" },
  errors: {
    tableNotFound: "Table not found or expired. Ask for a new invite link.",
    otherTab: "Your seat is connected on another device.",
  },
};

const italian: typeof english = {
  guest: "Ospite",
  retry: "Riprova",
  back: "Indietro",
  close: "Chiudi",
  namePlaceholder: "Il tuo nome",
  tabs: { play: "Gioca", profile: "Profilo" },
  home: {
    createLobby: "Crea una lobby",
    joinCopied: "Usa l'invito copiato",
    noInvite: "Nessun invito di Giulietto trovato. Copia di nuovo il link.",
  },
  profile: { won: "Primo", second: "Secondo", other: "Oltre" },
  settings: { title: "Impostazioni", language: "Lingua" },
  leaderboard: {
    unranked: "Non ancora in classifica",
    empty: "Ancora nessuno in classifica",
    emptyHint: "Vinci una partita contro altri giocatori per prendere il primo posto.",
    failed: "Impossibile caricare la classifica.",
    stats: (name) => `${name}, altre statistiche`,
  },
  lobby: {
    title: "Lobby",
    invite: "Invita amici",
    share: (link) => `Entra nel mio tavolo di Giulietto: ${link}`,
    bot: "Bot",
    waiting: "In attesa che l'host inizi",
    addHint: "Tocca un posto\nper aggiungere un bot",
    count: (players, seats) => `${players} giocatori su ${seats}`,
    rules: "Regole",
    moveTime: "Tempo a mossa",
    less: (rule) => `${rule}: meno`,
    more: (rule) => `${rule}: più`,
    done: "Fatto",
  },
  table: {
    yourTurn: "Tocca a te",
    connecting: "Connessione",
    reconnecting: "Riconnessione",
    offline: (name) => `${name} è offline`,
    predict: (bid) => `Dichiara ${bid}`,
    tapToPredict: "Dichiara ora",
    rematchAsk: (name) => `${name} vuole la rivincita!`,
  },
  results: { home: "Home" },
  errors: {
    tableNotFound: "Tavolo non trovato o scaduto. Chiedi un nuovo link d'invito.",
    otherTab: "Il tuo posto è connesso su un altro dispositivo.",
  },
};

function build(web: Messages, app: typeof english) {
  return {
    name: "Giulietto",
    guest: app.guest,
    you: web.you,
    lives: web.lives,
    seconds: web.seconds,
    secondsShort: web.secondsShort,
    spectators: web.spectators,
    cancel: web.cancel,
    save: web.save,
    retry: app.retry,
    join: web.join,
    back: app.back,
    close: app.close,
    editName: web.editName,
    namePlaceholder: app.namePlaceholder,
    cards: web.cards,
    tabs: { ...app.tabs, leaderboard: web.leaderboard.title },
    home: { findGame: web.home.findGame, ...app.home },
    profile: {
      ...web.profile,
      ...app.profile,
      failed: web.errors.statsFailed,
      seconds: (value: string) => `${value} s`,
    },
    settings: app.settings,
    leaderboard: { ...web.leaderboard, ...app.leaderboard },
    lobby: { ...web.lobby, ...app.lobby },
    table: {
      ...web.table,
      ...app.table,
      tally: web.match.tally,
      aceLow: web.cards.lowOption,
      aceHigh: web.cards.highOption,
    },
    results: { ...web.results, ...app.results, place: (place: number) => `${place}` },
    errors: { ...web.errors, ...app.errors },
  };
}

const texts = { en: build(en, english), it: build(it, italian) };
export type Locale = keyof typeof texts;
export const LANGUAGES: { locale: Locale; name: string; flag: string }[] = [
  { locale: "en", name: "English", flag: "🇬🇧" },
  { locale: "it", name: "Italiano", flag: "🇮🇹" },
];

function isLocale(value: string): value is Locale {
  return Object.hasOwn(texts, value);
}

function detect(): Locale {
  const saved = recall("locale");
  if (isLocale(saved)) return saved;
  const preferred: unknown =
    Platform.OS === "ios"
      ? Settings.get("AppleLanguages")
      : [I18nManager.getConstants().localeIdentifier];
  const tags = Array.isArray(preferred) ? preferred : [];
  return tags.map((tag) => String(tag).slice(0, 2).toLowerCase()).find(isLocale) ?? "en";
}

export let locale = detect();
export let t = texts[locale];
const listeners = new Set<() => void>();

export function setLocale(next: Locale) {
  locale = next;
  t = texts[next];
  remember("locale", next);
  for (const listener of listeners) listener();
}

export function useLocale() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => locale,
  );
}

export function errorMessage(error: unknown) {
  const code = error instanceof Error ? error.message : error;
  return typeof code === "string" && Object.hasOwn(t.errors, code)
    ? t.errors[code as keyof typeof t.errors]
    : t.errors.unknown;
}

export function formatDecimal(value: number) {
  return value.toFixed(1).replace(".", locale === "it" ? "," : ".");
}

export function cardLabel(card: number) {
  const rank = ((card - 1) % 10) + 1;
  const ranks: Record<number, string | undefined> = t.cards.ranks;
  return t.cards.name(ranks[rank] ?? String(rank), t.cards.suits[Math.floor((card - 1) / 10)]);
}
