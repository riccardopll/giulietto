const ANYWHERE =
  /fuck|nigg(?:er|a)|faggot|cunt|whore|asshole|motherf|hitler|vaffanculo|coglion|puttan|minchia|froci[oa]?|ricchion|mignott|pompin|merd[ae]/;
const WHOLE =
  /\b(?:shit|bitch|slut|cock|pussy|penis|porn|porno|rape|rapist|nazi|fag|retard|paki|cazz[oi]|cazzone|stronz[oaie]|troi[ae]|zoccol[ae]|figa|fica|culo|negr[oaie]|bastard[oaie]?|dio ?cane)\b/;
const BLASPHEMY = /\b(?:dio ?porc|p?orc[oa] ?(?:d+io|madonn))/;
const LETTERS: Record<string, string> = {
  "0": "o",
  "1": "i",
  "3": "e",
  "4": "a",
  "5": "s",
  "7": "t",
  "@": "a",
  $: "s",
  "!": "i",
};

export function isOffensive(name: string) {
  const typed = name.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
  const read = typed.replace(/[013457@$!]/g, (sign) => LETTERS[sign]!);
  return [typed, read].some((text) => {
    const plain = text.replace(/[^a-z]+/g, " ");
    return ANYWHERE.test(plain) || WHOLE.test(plain) || BLASPHEMY.test(plain);
  });
}
