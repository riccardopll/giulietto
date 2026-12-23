import { expect, test } from "vitest";
import { inviteCode } from "../../mobile/src/session/invite";

test.each([
  ["https://giulietto.online/?table=ABCDEFGH", "ABCDEFGH"],
  ["Join my Giulietto table: https://giulietto.online/?table=abcdefgh", "ABCDEFGH"],
  ["giulietto://?table=ABCDEFGH&from=chat", "ABCDEFGH"],
  ["https://giulietto.online/?table=ABCDEFGHJ", ""],
  ["https://example.com/", ""],
  [null, ""],
])("finds the table code in %s", (text, code) => {
  expect(inviteCode(text)).toBe(code);
});
