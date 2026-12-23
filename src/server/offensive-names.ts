const ANYWHERE =
  /fuck|nigg(?:er|a)|faggot|cunt|whore|asshole|motherf|hitler|vaffanculo|coglion|puttan|minchia|froci[oa]?|ricchion|mignott|pompin|merd[ae]/;
const WHOLE =
  /\b(?:shit|bitch|slut|cock|pussy|penis|porn|porno|rape|rapist|nazi|fag|retard|paki|cazz[oi]|cazzone|stronz[oaie]|troi[ae]|zoccol[ae]|figa|fica|culo|negr[oa]|bastard[oaie]?|dio ?(?:cane|porco)|porc[oa] ?(?:dio|madonna))\b/;

export function isOffensive(name: string) {
  const plain = name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z]+/g, " ");
  return ANYWHERE.test(plain) || WHOLE.test(plain);
}
