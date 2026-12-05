import { EnvironmentId, ThreadId } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import { deriveThreadListShelves, resolveThreadListSection } from "./threadList.ts";

const environmentId = EnvironmentId.make("environment-1");
const shell = (id: string) => ({ environmentId, id: ThreadId.make(id) });

describe("resolveThreadListSection", () => {
  it("puts threads waiting on the user ahead of work, but never over parked or pinned ones", () => {
    const base = { snoozed: false, settled: false, pinned: false };
    expect(resolveThreadListSection({ ...base, needsInput: true, working: true })).toBe("input");
    expect(resolveThreadListSection({ ...base, working: true })).toBe("working");
    expect(resolveThreadListSection({ ...base, pinned: true, needsInput: true })).toBe("pinned");
    expect(resolveThreadListSection({ ...base, snoozed: true, needsInput: true })).toBe("snoozed");
  });
});

describe("deriveThreadListShelves", () => {
  it("lists the Input shelf only while it is expanded", () => {
    const input = {
      inputThreads: [shell("a")],
      workingThreads: [],
      snoozedThreads: [],
      settledThreads: [],
      workingShelfExpanded: true,
      snoozedShelfExpanded: true,
      settledShelfExpanded: true,
      workingRouteThreadKey: null,
      parkedRouteThreadKey: null,
      settledLimit: 10,
    };
    expect(
      deriveThreadListShelves({ ...input, inputShelfExpanded: true }).visibleInputThreads,
    ).toEqual([shell("a")]);
    expect(
      deriveThreadListShelves({ ...input, inputShelfExpanded: false }).visibleInputThreads,
    ).toEqual([]);
  });
});
