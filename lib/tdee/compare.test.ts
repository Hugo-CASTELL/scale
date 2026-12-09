import { describe, expect, it } from "vitest";
import { addSlot, DEFAULT_COMPARE, disableCompare, enableCompare, hydrateCompare, MAX_SLOTS, removeSlot, selectSlot } from "./compare";
import { DEFAULT_STATE, type TdeeState } from "./state";

const s = (weight: string): TdeeState => ({ ...DEFAULT_STATE, weight });

describe("comparison slots", () => {
  it("enabling turns the live state into slot A", () => {
    const c = enableCompare(DEFAULT_COMPARE, s("70"));
    expect(c).toMatchObject({ enabled: true, activeId: "A", slots: [{ id: "A", state: { weight: "70" } }] });
  });

  it("adding freezes the active slot and edits a copy", () => {
    let c = enableCompare(DEFAULT_COMPARE, s("70"));
    c = addSlot(c, s("72")); // A was edited to 72 before adding
    expect(c.activeId).toBe("B");
    expect(c.slots.map((x) => [x.id, x.state.weight])).toEqual([
      ["A", "72"],
      ["B", "72"],
    ]);
  });

  it("selecting writes back the live state and loads the other slot", () => {
    let c = addSlot(enableCompare(DEFAULT_COMPARE, s("70")), s("70"));
    const r = selectSlot(c, s("80"), "A"); // B edited to 80
    c = r.compare;
    expect(r.state.weight).toBe("70");
    expect(c.activeId).toBe("A");
    expect(c.slots.find((x) => x.id === "B")!.state.weight).toBe("80");
  });

  it("removing the active slot activates its neighbour; the last slot stays", () => {
    let c = addSlot(addSlot(enableCompare(DEFAULT_COMPARE, s("70")), s("71")), s("72")); // A=71, B=72, C active
    c = selectSlot(c, s("73"), "B").compare; // C=73, B active
    const r = removeSlot(c, s("72"), "B");
    expect(r.compare.slots.map((x) => x.id)).toEqual(["A", "C"]);
    expect(r.compare.activeId).toBe("C");
    expect(r.state.weight).toBe("73");
    const kept = removeSlot(r.compare, r.state, "A");
    expect(kept.compare.slots.map((x) => x.id)).toEqual(["C"]);
    expect(removeSlot(kept.compare, kept.state, "C").compare.slots).toHaveLength(1);
  });

  it("caps the number of slots and reuses freed letters", () => {
    let c = enableCompare(DEFAULT_COMPARE, s("70"));
    for (let i = 0; i < 10; i++) c = addSlot(c, s("70"));
    expect(c.slots).toHaveLength(MAX_SLOTS);
    c = removeSlot(c, s("70"), "B").compare;
    expect(addSlot(c, s("70")).activeId).toBe("B");
  });

  it("disabling keeps the slots and re-enabling restores them", () => {
    const c = addSlot(enableCompare(DEFAULT_COMPARE, s("70")), s("70"));
    const off = disableCompare(c, s("75"));
    expect(off.enabled).toBe(false);
    const on = enableCompare(off, s("76"));
    expect(on.slots.map((x) => x.state.weight)).toEqual(["70", "76"]);
  });

  it("hydrates stored JSON defensively", () => {
    expect(hydrateCompare(null)).toEqual(DEFAULT_COMPARE);
    expect(hydrateCompare({ v: 1, enabled: true, slots: [] })).toEqual(DEFAULT_COMPARE);
    const h = hydrateCompare({
      v: 1,
      enabled: true,
      activeId: "Z",
      slots: [{ id: "B", state: { v: 1, weight: "60", sex: "robot" } }, { id: "B" }, { id: "Q" }],
    });
    expect(h.activeId).toBe("B");
    expect(h.slots).toHaveLength(1);
    expect(h.slots[0].state.sex).toBe("male");
  });
});
