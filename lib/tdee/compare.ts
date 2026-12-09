import { hydrateState, type TdeeState } from "./state";

/** Saved states are named by letter, in the order they were created. */
export const SLOT_IDS = ["A", "B", "C", "D", "E", "F"] as const;
export type SlotId = (typeof SLOT_IDS)[number];
export const MAX_SLOTS = SLOT_IDS.length;

export interface Slot {
  id: SlotId;
  state: TdeeState;
}

/**
 * Comparison mode. The form always edits the live state; the active slot mirrors it and is
 * written back (`syncActive`) before switching, so the other slots stay frozen.
 */
export interface CompareState {
  v: 1;
  enabled: boolean;
  activeId: SlotId | null;
  slots: Slot[];
}

export const DEFAULT_COMPARE: CompareState = { v: 1, enabled: false, activeId: null, slots: [] };

/** Result of an operation that may also replace the live form state. */
export interface CompareChange {
  compare: CompareState;
  state: TdeeState;
}

function syncActive(c: CompareState, current: TdeeState): Slot[] {
  return c.slots.map((s) => (s.id === c.activeId ? { ...s, state: current } : s));
}

function nextId(slots: Slot[]): SlotId | null {
  return SLOT_IDS.find((id) => !slots.some((s) => s.id === id)) ?? null;
}

/** Turn comparison on; the live state becomes (or updates) the active slot. */
export function enableCompare(c: CompareState, current: TdeeState): CompareState {
  if (c.slots.length === 0 || !c.activeId) {
    return { v: 1, enabled: true, activeId: "A", slots: [{ id: "A", state: current }] };
  }
  return { ...c, enabled: true, slots: syncActive(c, current) };
}

/** Turn comparison off. Slots are kept so turning it back on restores them. */
export function disableCompare(c: CompareState, current: TdeeState): CompareState {
  return { ...c, enabled: false, slots: syncActive(c, current) };
}

/** Freeze the active slot and continue editing a copy of it as a new slot. */
export function addSlot(c: CompareState, current: TdeeState): CompareState {
  const id = nextId(c.slots);
  if (!id) return c;
  return { ...c, activeId: id, slots: [...syncActive(c, current), { id, state: current }] };
}

/** Make another slot the one the form edits. */
export function selectSlot(c: CompareState, current: TdeeState, id: SlotId): CompareChange {
  const target = c.slots.find((s) => s.id === id);
  if (!target || id === c.activeId) return { compare: c, state: current };
  return { compare: { ...c, activeId: id, slots: syncActive(c, current) }, state: target.state };
}

/** Remove a slot. The last one can't be removed; removing the active one activates its neighbour. */
export function removeSlot(c: CompareState, current: TdeeState, id: SlotId): CompareChange {
  const index = c.slots.findIndex((s) => s.id === id);
  if (index === -1 || c.slots.length <= 1) return { compare: c, state: current };
  const slots = syncActive(c, current).filter((s) => s.id !== id);
  if (id !== c.activeId) return { compare: { ...c, slots }, state: current };
  const next = slots[Math.min(index, slots.length - 1)];
  return { compare: { ...c, activeId: next.id, slots }, state: next.state };
}

/** Validate stored JSON; anything malformed falls back to "off, no slots". */
export function hydrateCompare(raw: unknown): CompareState {
  if (!raw || typeof raw !== "object" || (raw as { v?: unknown }).v !== 1) return DEFAULT_COMPARE;
  const r = raw as { enabled?: unknown; activeId?: unknown; slots?: unknown };
  const slots: Slot[] = [];
  if (Array.isArray(r.slots)) {
    for (const s of r.slots) {
      const id = (s as { id?: unknown })?.id;
      if (SLOT_IDS.includes(id as SlotId) && !slots.some((x) => x.id === id)) {
        slots.push({ id: id as SlotId, state: hydrateState((s as { state?: unknown }).state) });
      }
    }
  }
  if (slots.length === 0) return DEFAULT_COMPARE;
  const activeId = slots.some((s) => s.id === r.activeId) ? (r.activeId as SlotId) : slots[0].id;
  return { v: 1, enabled: r.enabled === true, activeId, slots };
}
