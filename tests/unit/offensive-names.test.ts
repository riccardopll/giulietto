import { expect, test } from "vitest";
import { displayName } from "../../src/server/protocol";

test.each(["Fuck you", "xXhitlerXx", "CAZZO", "Càzzo_1", "dio cane", "porcodio"])(
  "refuses the name %s",
  (name) => expect(() => displayName(name)).toThrow("nameOffensive"),
);

test.each(["bot_1", "Ignazio", "Montenegro", "Figaro", "Claudio Canelli", "Yoshito", "Hancock"])(
  "accepts the name %s",
  (name) => expect(displayName(name)).toBe(name),
);
