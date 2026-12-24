import { expect, test } from "vitest";
import { displayName } from "../../src/server/protocol";

test.each([
  "Fuck you",
  "xXhitlerXx",
  "CAZZO",
  "Càzzo_1",
  "dio cane",
  "porcodio",
  "Od1o 1 N3gr1",
  "Porcoddio",
  "orca madonna",
])("refuses the name %s", (name) => expect(() => displayName(name)).toThrow("nameOffensive"));

test.each([
  "bot_1",
  "Ignazio",
  "Montenegro",
  "Figaro",
  "Claudio Canelli",
  "Claudio Porcelli",
  "Negroni",
  "Slayer 1.90",
  "Yoshito",
  "Hancock",
])("accepts the name %s", (name) => expect(displayName(name)).toBe(name));
