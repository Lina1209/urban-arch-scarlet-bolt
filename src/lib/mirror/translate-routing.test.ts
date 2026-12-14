import assert from "node:assert/strict";
import test from "node:test";
import { shouldUseOwnedArgos } from "./translate-routing.ts";

test("Argos free-tier route is English to Russian only", () => {
  assert.equal(shouldUseOwnedArgos("en", "ru"), true);
  assert.equal(shouldUseOwnedArgos("ru", "en"), false);
  assert.equal(shouldUseOwnedArgos("en", "en"), false);
  assert.equal(shouldUseOwnedArgos("ru", "ru"), false);
  assert.equal(shouldUseOwnedArgos("auto", "ru"), false);
});
