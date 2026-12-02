import type { AssemblyPlacement } from "./types";

export function selectAssemblyPlacement(placements: AssemblyPlacement[], next: AssemblyPlacement): AssemblyPlacement[] {
  const sameTarget = (placement: AssemblyPlacement) => placement.slot === next.slot && (
    next.slot === "body" || next.slot === "head" ||
    (next.slot === "gear" && placement.attachment_point === next.attachment_point)
  );
  // Selecting an equipped item again keeps its position, scale and saved ID.
  const selected = next.slot === "gear"
    ? placements.find((placement) => sameTarget(placement) && placement.asset_id === next.asset_id) ?? next
    : next;
  return [...placements.filter((placement) => !sameTarget(placement)), selected];
}
