import { test } from "node:test";
import assert from "node:assert/strict";
import {
  REFERENCE_PAGE_KEYS,
  buildAliasPathMap,
  buildPagePathMap,
  buildReversePagePathMap,
  isReferencePageKey,
  normalizePath,
  resolveHash,
  resolvePageKey,
  saltedToken,
} from "../src/lib/routes.ts";

const SALT = "000000000000000000000000";

test("salted tokens match reference vectors", () => {
  assert.equal(saltedToken(SALT, "details"), "1qt1crw1cy");
  assert.equal(saltedToken(SALT, "ipan"), "poue1m1jb0");
  assert.equal(saltedToken(SALT, "pinu"), "pfj4ai4vqq");
  assert.equal(saltedToken(SALT, "home-insurance:start"), "el50os1png");
  assert.equal(
    saltedToken("abcdef0123456789abcdef01", "details"),
    "1dzumkk1pd",
  );
});

test("all 36 reference page keys produce unique salted paths", () => {
  assert.equal(REFERENCE_PAGE_KEYS.length, 36);
  assert.ok(REFERENCE_PAGE_KEYS.includes("ipan"));
  const map = buildPagePathMap(SALT);
  assert.equal(map.home, "/");
  const paths = REFERENCE_PAGE_KEYS.map((key) => map[key]);
  assert.equal(new Set(paths).size, 36);
  const reverse = buildReversePagePathMap(SALT);
  for (const key of REFERENCE_PAGE_KEYS) {
    assert.equal(reverse[map[key]], key);
  }
});

test("salted alias paths are derived from home-insurance composite keys", () => {
  const aliases = buildAliasPathMap(SALT);
  assert.equal(aliases.start, "/el50os1png");
  assert.equal(new Set(Object.values(aliases)).size, 4);
  for (const [alias, path] of Object.entries(aliases)) {
    assert.equal(path, `/${saltedToken(SALT, `home-insurance:${alias}`)}`);
  }
});

test("resolveHash redirects short aliases, canonical static paths and decoys", () => {
  const alias = resolveHash("#/start", SALT);
  assert.equal(alias.redirect, "/el50os1png");
  assert.equal(alias.pageKey, "details");
  assert.equal(alias.alias, "start");

  const canonical = resolveHash("#/8k2m9q4h7n", SALT);
  assert.equal(canonical.known, false);
  assert.equal(canonical.redirect, "/");

  const decoy = resolveHash("#/9f3k8m2q1p", SALT);
  assert.equal(decoy.known, false);
  assert.equal(decoy.redirect, "/");
});

test("resolveHash resolves salted pages, aliases, queries and unknown paths", () => {
  const details = resolveHash("#/1qt1crw1cy?step=otp", SALT);
  assert.deepEqual(
    { active: details.active, pageKey: details.pageKey, query: details.query, known: details.known },
    { active: true, pageKey: "details", query: "step=otp", known: true },
  );

  const ipan = resolveHash("#/poue1m1jb0", SALT);
  assert.equal(ipan.active, true);
  assert.equal(ipan.pageKey, "ipan");
  assert.equal(ipan.known, true);

  const alias = resolveHash("#/el50os1png", SALT);
  assert.equal(alias.pageKey, "details");
  assert.equal(alias.alias, "start");

  const unknown = resolveHash("#/nope", SALT);
  assert.equal(unknown.active, true);
  assert.equal(unknown.pageKey, "home");
  assert.equal(unknown.path, "/nope");
  assert.equal(unknown.known, false);
  assert.equal(unknown.redirect, undefined);
});

test("static compatibility helpers preserve semantic routes", () => {
  assert.equal(normalizePath("quote/motor/"), "/quote/motor");
  assert.equal(resolvePageKey("/quote/motor"), "details");
  assert.equal(resolvePageKey("/ipan"), "ipan");
  assert.equal(isReferencePageKey("ipan"), true);
  assert.equal(isReferencePageKey("support"), false);
});
