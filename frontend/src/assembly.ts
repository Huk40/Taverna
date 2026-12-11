import type { AssemblyPlacement, ModelAsset } from "./types";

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

export function rightHandItems(assets: ModelAsset[]): ModelAsset[] {
  return assets.filter(asset => asset.slot === "gear" && asset.attachment_point === "right_hand");
}

export function rightHandProblem(asset: ModelAsset | undefined, placements: AssemblyPlacement[], assets: ModelAsset[]): string {
  if (!asset) return "Модель предмета недоступна. Снимите его или выберите другой.";
  if (asset.slot !== "gear" || asset.attachment_point !== "right_hand") return "Этот предмет не подходит для правой руки.";
  if (!asset.assembly_points.some(point => point.id === "grip")) return "У предмета не настроено место хвата.";
  const bodies = placements.filter(placement => placement.slot === "body");
  if (bodies.length !== 1) return "Выберите одно тело, чтобы надеть предмет.";
  const body = assets.find(item => item.id === bodies[0].asset_id);
  if (!body?.assembly_points.some(point => point.id === "right_hand")) return "У выбранного тела не настроена правая кисть. Выберите другое тело или снимите предмет.";
  return "";
}

export function assetAnchorID(asset: ModelAsset): string {
  return asset.slot === "gear" && asset.attachment_point === "right_hand"
    ? "grip" : asset.assembly_points[0]?.id ?? asset.attachment_point;
}
