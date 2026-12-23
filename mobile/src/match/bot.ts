import { createBot, type Bot } from "../../../src/shared/bot";

let bot: Bot | undefined;

export function loadBot() {
  bot ??= createBot(require("../../../public/bot/weights.json"));
  return bot;
}
