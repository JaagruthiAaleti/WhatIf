import assert from "node:assert/strict";
import { test } from "node:test";
import { simulate } from "../src/agents/simulationAgent.js";

test("simulation serializes Nominatim lookups and reuses duplicate and cached addresses", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (input, options) => {
    const url = new URL(input);
    if (url.hostname === "nominatim.openstreetmap.org") {
      calls.push({ query: url.searchParams.get("q"), time: Date.now(), userAgent: options.headers["User-Agent"] });
      return {
        ok: true,
        json: async () => [{
          display_name: `${url.searchParams.get("q")} result`,
          lat: "17.4",
          lon: "78.4"
        }]
      };
    }

    const count = url.pathname.split("/").pop().split(";").length;
    return {
      ok: true,
      json: async () => ({
        code: "Ok",
        durations: Array.from({ length: count }, () => Array(count).fill(60)),
        distances: Array.from({ length: count }, () => Array(count).fill(1000))
      })
    };
  };

  const input = {
    startLocation: "Start Place",
    priority: "min_travel"
  };
  const activities = [
    { name: "First stop", location: "Place One" },
    { name: "Second stop", location: "Place Two" },
    { name: "Repeat stop", location: " place   one " }
  ];

  try {
    const [first, overlappingPlan] = await Promise.all([
      simulate(input, activities),
      simulate(input, activities)
    ]);
    assert.equal(first.activities.length, 3);
    assert.equal(overlappingPlan.activities.length, 3);
    assert.equal(calls.length, 3);
    assert.deepEqual(calls.map(call => call.query), ["Start Place", "Place One", "Place Two"]);
    assert.ok(calls[1].time - calls[0].time >= 1100);
    assert.ok(calls[2].time - calls[1].time >= 1100);
    const expectedUserAgent = process.env.NOMINATIM_USER_AGENT || "WhatIfAI/1.0";
    assert.ok(calls.every(call => call.userAgent === expectedUserAgent));
    assert.equal(first.activities[0].place.lat, 17.4);
    assert.equal(first.activities[2].place.lon, 78.4);

    await simulate(input, activities);
    assert.equal(calls.length, 3);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Nominatim HTTP failures are explained and never retried", async () => {
  const { geocode } = await import("../src/services/places.js?http-errors");
  const originalFetch = globalThis.fetch;
  const originalSetTimeout = globalThis.setTimeout;
  const originalNow = Date.now;
  const statuses = [429, 403, 503, 629];
  let fetchCount = 0;
  let now = 0;

  globalThis.fetch = async () => {
    const status = statuses[fetchCount++];
    return { ok: false, status };
  };
  Date.now = () => now;
  globalThis.setTimeout = (callback, delay, ...args) => {
    now += delay;
    queueMicrotask(() => callback(...args));
    return 1;
  };

  try {
    await assert.rejects(geocode("rate limited"), /rate limit reached \(HTTP 429\)/);
    await assert.rejects(geocode("forbidden"), /denied the request \(HTTP 403\)/);
    await assert.rejects(geocode("unavailable"), /temporarily unavailable \(HTTP 503\)/);
    await assert.rejects(geocode("unusual"), /rejected the request \(HTTP 629\)/);
    assert.equal(fetchCount, statuses.length);
  } finally {
    globalThis.fetch = originalFetch;
    globalThis.setTimeout = originalSetTimeout;
    Date.now = originalNow;
  }
});
