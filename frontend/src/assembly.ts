import type { AssemblyPlacement, Hand, ModelAsset } from "./types";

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

export function isHand(point: string): point is Hand {
  return point === "right_hand" || point === "left_hand";
}

export function handItems(assets: ModelAsset[], hand: Hand): ModelAsset[] {
  return assets.filter(asset => asset.slot === "gear" && asset.attachment_point === hand);
}

export function handProblem(asset: ModelAsset | undefined, placements: AssemblyPlacement[], assets: ModelAsset[], hand: Hand): string {
  if (!asset) return "Модель предмета недоступна. Снимите его или выберите другой.";
  const handName = hand === "right_hand" ? "правой" : "левой";
  if (asset.slot !== "gear" || asset.attachment_point !== hand) return `Этот предмет не подходит для ${handName} руки.`;
  if (!asset.assembly_points.some(point => point.id === "grip")) return "У предмета не настроено место хвата.";
  const bodies = placements.filter(placement => placement.slot === "body");
  if (bodies.length !== 1) return "Выберите одно тело, чтобы надеть предмет.";
  const body = assets.find(item => item.id === bodies[0].asset_id);
  if (!body?.assembly_points.some(point => point.id === hand)) {
    const wrist = hand === "right_hand" ? "правая" : "левая";
    return `У выбранного тела не настроена ${wrist} кисть. Выберите другое тело или снимите предмет.`;
  }
  return "";
}

export function assemblyHandProblem(placements: AssemblyPlacement[], assets: ModelAsset[]): string {
  for (const placement of placements) {
    if (placement.slot !== "gear" || !isHand(placement.attachment_point)) continue;
    const problem = handProblem(assets.find(asset => asset.id === placement.asset_id), placements, assets, placement.attachment_point);
    if (problem) return problem;
  }
  return "";
}

export function assetAnchorID(asset: ModelAsset): string {
  return asset.slot === "gear" && isHand(asset.attachment_point)
    ? "grip" : asset.assembly_points[0]?.id ?? asset.attachment_point;
}
