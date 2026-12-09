import type { Computation } from "@/lib/tdee/compute";
import type { TdeeState } from "@/lib/tdee/state";

export interface SectionProps {
  state: TdeeState;
  update: (updater: (prev: TdeeState) => TdeeState) => void;
  comp: Computation;
}
