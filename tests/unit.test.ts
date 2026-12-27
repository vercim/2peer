import { test } from "node:test";
import assert from "node:assert/strict";
import { normalize, defaults, validId } from "../src/shared/settings";
import {
  Deadline,
  decode,
  Inbox,
  type Signal,
} from "../src/renderer/call/protocol";
const signal: Signal = {
  type: "start",
  seq: 2,
  session: "00000000-0000-4000-8000-000000000001",
  from: "AAAAAAAAAAAA",
  to: "BBBBBBBBBBBB",
};
const inbox = () =>
  new Inbox(signal.session, "transport", signal.from, signal.to);
test("IDs must contain exactly twelve uppercase letters or digits", () => {
  assert.ok(validId("1234AAAA5678"));
  for (const id of ["1234aaaa5678", "123", "ABCDEFGHIJK!", "", null])
    assert.equal(validId(id), false);
});
test("settings preserve explicit choices and migrate old themes", () => {
  assert.deepEqual(
    normalize({ theme: "light", startAtLogin: true, fontSize: 90 }),
    { ...defaults, theme: "blush", startAtLogin: true, fontSize: 18 },
  );
  assert.deepEqual(
    normalize({ theme: "invalid", resolution: "bad", fps: -1 }),
    defaults,
  );
});
test("cancelled deadlines cannot interrupt a later call", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const events: string[] = [];
  const first = new Deadline(),
    second = new Deadline();
  first.arm(() => events.push("first"));
  first.clear();
  t.mock.timers.tick(5000);
  second.arm(() => events.push("second"));
  t.mock.timers.tick(25000);
  assert.deepEqual(events, []);
  t.mock.timers.tick(5000);
  assert.deepEqual(events, ["second"]);
});
test("invalid or oversized signals are ignored", () => {
  for (const raw of [
    "{",
    "x".repeat(140000),
    JSON.stringify({ ...signal, type: "offer" }),
    JSON.stringify({ ...signal, from: null }),
    JSON.stringify({ ...signal, type: "unknown" }),
  ])
    assert.equal(decode(raw), null);
  assert.deepEqual(decode(JSON.stringify(signal)), signal);
});
test("duplicate and stale sharing updates cannot rewind playback", () => {
  const box = inbox();
  assert.ok(box.accept(signal, "transport"));
  assert.ok(!box.accept(signal, "transport"));
  assert.ok(!box.accept({ ...signal, type: "stop", seq: 1 }, "transport"));
  assert.ok(box.accept({ ...signal, type: "stop", seq: 3 }, "transport"));
});
test("messages are scoped to a call and its participants", () => {
  const box = inbox();
  for (const change of [
    { session: "other" },
    { from: signal.to },
    { to: signal.from },
  ])
    assert.ok(!box.accept({ ...signal, ...change }, "transport"));
  assert.ok(!box.accept(signal, "stranger"));
  assert.ok(box.accept(signal, "transport"));
});
