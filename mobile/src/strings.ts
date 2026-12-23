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
  settings: {
    title: "Settings",
    language: "Language",
    credits: "Credits",
    support: "Support",
    privacy: "Privacy",
    delete: "Delete my data",
    deleteTitle: "Delete your data?",
    deleteText:
      "You'll lose your name, avatar, stats and leaderboard place for good, and start again from zero.",
    deleteAction: "Delete",
  },
  credits: {
    cards:
      "The cards are redrawn from scans by Despues on Wikimedia Commons. The drawings are shared under the same licence, CC BY-SA 3.0.",
    fonts:
      "Lettering: Lilita One © Juan Montoreano and Shrikhand © Jonny Pinhorn, SIL Open Font License 1.1.",
    scans: "Original scans",
    licence: "Card licence",
    fontLicence: "Font licence",
  },
  tutorial: {
    title: "How to play",
    tip: "New here? Learn by playing a match!",
    legend: {
      lives: "Your lives",
      ring: "It fills up when you win the trick you promised",
      total: "3 tricks, 2 promised,\nso 1 is left over",
      go: "Tap to continue",
    },
    steps: {
      hello:
        "Hi, I'm Bender! I'll teach you how to play Giulietto with a quick match. Let's begin!",
      goal: "Everyone starts with 3 lives. The last player with lives wins.",
      trick: "In a trick, everyone plays one card. The strongest card wins it.",
      deck: "The deck has 40 cards, 4 suits of 10. In each suit the Ace is the weakest, the King the strongest.",
      suits: "The suit counts first. Coins are the strongest and Clubs the weakest.",
      predict:
        "Every round, you say how many tricks you'll win. Each one you're off by costs a life.",
      start: "A match starts with 6 cards each, but we'll start with 3 for now.",
      look: "Here are your cards. How many tricks do you think you'll win? I'll go first.",
      bid: "I said 1. With 3 cards, the last player can't make the total 3, so 2 is blocked. Tap the 1.",
      beat: "A King, but of Clubs, the weakest suit. Any Sword beats it, so drag your 2 to the table.",
      special:
        "The Ace of Coins is special. You choose if it's the strongest or the weakest card of the whole deck.",
      ace: "You have your 1, so try not to win the rest. Drag the Ace and tap the down arrow.",
      kept: "You said 1 and won 1, perfect! I won one too many ◆ so I lose a life.",
      lost: "One too many ◆ so you lose a life. I said 1 and won 1, so I'm safe.",
      next: "Each round has one card less. Let's play another one!",
      last: "Now the last round, with just one card each. The twist is that you can't see your own!",
      blind:
        "This is my card, and yours is hidden.\nSay 1 if you think yours beats it, or 0 if not.",
      end: "That's it! Now we start again from 6 cards. Tap ⎋ to leave anytime.",
    },
  },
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
    predict: (bid: number) => `Predict ${bid}`,
    tapToConfirm: "Tap to confirm",
    rematchAsk: (name: string) => `${name} wants a rematch!`,
  },
  results: { home: "Home", tie: "Everyone returns", tieNote: "One life each" },
  errors: {
    tableNotFound: "Table not found or expired. Ask for a new invite link.",
    otherTab: "Your seat is connected on another device.",
    deleteFailed: "Could not delete your data. Try again.",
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
  settings: {
    title: "Impostazioni",
    language: "Lingua",
    credits: "Crediti",
    support: "Assistenza",
    privacy: "Privacy",
    delete: "Cancella i miei dati",
    deleteTitle: "Cancellare i tuoi dati?",
    deleteText:
      "Perderai per sempre il nome, l'avatar, le statistiche e il posto in classifica. Ripartirai da zero.",
    deleteAction: "Cancella",
  },
  credits: {
    cards:
      "Le carte sono ridisegnate dalle scansioni di Despues su Wikimedia Commons. I disegni hanno la stessa licenza, CC BY-SA 3.0.",
    fonts:
      "Caratteri: Lilita One © Juan Montoreano e Shrikhand © Jonny Pinhorn, SIL Open Font License 1.1.",
    scans: "Scansioni originali",
    licence: "Licenza delle carte",
    fontLicence: "Licenza dei caratteri",
  },
  tutorial: {
    title: "Come si gioca",
    tip: "Prima volta? Impara giocando una partita!",
    legend: {
      lives: "Le tue vite",
      ring: "Si riempie quando fai la presa che hai dichiarato",
      total: "3 prese, 2 dichiarate,\nne avanza 1",
      go: "Tocca per continuare",
    },
    steps: {
      hello:
        "Ciao, sono Bender! Ti insegno a giocare a Giulietto con una partita veloce. Cominciamo!",
      goal: "Si comincia con 3 vite e vince l'ultimo rimasto.",
      trick: "In una presa ognuno gioca una carta. La carta più forte la vince.",
      deck: "Il mazzo ha 40 carte, 4 semi da 10. In ogni seme l'Asso è la più debole, il Re la più forte.",
      suits: "Il seme conta più del numero. Denari è il più forte e Bastoni è il più debole.",
      predict:
        "Ogni round dichiari quante prese farai. Per ogni presa in più o in meno perdi una vita.",
      start: "Una partita comincia con 6 carte a testa, ma per ora partiamo da 3.",
      look: "Ecco le tue carte. Quante prese pensi di fare? Comincio io.",
      bid: "Ho detto 1. Con 3 carte, l'ultimo non può fare 3 in totale, quindi niente 2. Tocca l'1.",
      beat: "Un Re, ma di Bastoni, il seme più debole. Trascina il 2 di Spade e lo batti.",
      special:
        "L'Asso di Denari è speciale. Scegli tu se è la carta più forte o più debole di tutto il mazzo.",
      ace: "Hai la tua presa, prova a non prendere le altre. Trascina l'Asso e tocca la freccia giù.",
      kept: "Hai detto 1 e fatto 1, perfetto! Io ne ho fatta una di troppo ◆ e perdo una vita.",
      lost: "Una di troppo ◆ e perdi una vita. Io ho detto 1 e fatto 1, salvo!",
      next: "Ogni round ha una carta in meno. Facciamone un altro!",
      last: "Ora l'ultimo round, con una sola carta a testa. Il bello è che non vedi la tua!",
      blind: "Questa è la mia carta, la tua è coperta.\nDi' 1 se pensi di batterla, altrimenti 0.",
      end: "Tutto qui! Ora si riparte da 6 carte. Tocca ⎋ per uscire quando vuoi.",
    },
  },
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
    predict: (bid) => `Dichiara ${bid}`,
    tapToConfirm: "Premi per confermare",
    rematchAsk: (name) => `${name} vuole la rivincita!`,
  },
  results: { home: "Home", tie: "Di nuovo in gioco", tieNote: "Una vita a testa" },
  errors: {
    tableNotFound: "Tavolo non trovato o scaduto. Chiedi un nuovo link d'invito.",
    otherTab: "Il tuo posto è connesso su un altro dispositivo.",
    deleteFailed: "Impossibile cancellare i tuoi dati. Riprova.",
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
    credits: app.credits,
    tutorial: app.tutorial,
    leaderboard: { ...web.leaderboard, ...app.leaderboard },
    lobby: { ...web.lobby, ...app.lobby },
    table: {
      ...web.table,
      ...app.table,
      tally: web.match.tally,
      aceLow: web.cards.lowOption,
      aceHigh: web.cards.highOption,
    },
    results: { ...web.results, ...app.results },
    errors: { ...web.errors, ...app.errors },
  };
}

const texts = { en: build(en, english), it: build(it, italian) };
type Locale = keyof typeof texts;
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

let locale = detect();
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
