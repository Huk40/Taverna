import assert from "node:assert/strict";
import test from "node:test";
import { selectAssemblyPlacement } from "../src/assembly.ts";

function placement(id, slot, attachmentPoint, assetID = id) {
  return {
    id, slot, attachment_point: attachmentPoint, asset_id: assetID, asset_point_id: "grip",
    transform: { position: [0, 0, 0], rotation: [0, 0, 0], scale: 1 },
  };
}

test("equipping a staff preserves the body, head and item in the other hand", () => {
  const existing = [placement("body", "body", "body_core"), placement("head", "head", "head_mount"),
    placement("shield", "gear", "left_hand")];
  const staff = placement("staff", "gear", "right_hand");
  assert.deepEqual(selectAssemblyPlacement(existing, staff), [...existing, staff]);
  assert.equal(existing.length, 3);
});

test("replacing an item changes only the selected hand", () => {
  const right = placement("sword", "gear", "right_hand");
  const left = placement("shield", "gear", "left_hand");
  const staff = placement("staff", "gear", "right_hand");
  assert.deepEqual(selectAssemblyPlacement([right, left], staff), [left, staff]);
});

test("the same model can be held in both hands independently", () => {
  const right = placement("right-staff", "gear", "right_hand", "staff-asset");
  const left = placement("left-staff", "gear", "left_hand", "staff-asset");
  assert.deepEqual(selectAssemblyPlacement([right], left), [right, left]);
});

test("selecting an equipped model again preserves its ID and adjustments", () => {
  const adjusted = placement("saved-staff", "gear", "right_hand", "staff-asset");
  adjusted.transform = { position: [-0.2, -0.3, 0.1], rotation: [0, 0, 15], scale: 0.7 };
  const selectedAgain = placement("new-staff", "gear", "right_hand", "staff-asset");
  assert.deepEqual(selectAssemblyPlacement([adjusted], selectedAgain), [adjusted]);
});

test("selecting an item replaces all previous items in that hand", () => {
  const left = placement("shield", "gear", "left_hand");
  const staff = placement("staff", "gear", "right_hand");
  const existing = [placement("sword", "gear", "right_hand"), left, placement("axe", "gear", "right_hand")];
  assert.deepEqual(selectAssemblyPlacement(existing, staff), [left, staff]);
});

test("replacing a body or head preserves both equipped items", () => {
  for (const slot of ["body", "head"]) {
    const point = slot === "body" ? "body_core" : "head_mount";
    const right = placement("staff", "gear", "right_hand");
    const left = placement("shield", "gear", "left_hand");
    const replacement = placement(`new-${slot}`, slot, point);
    assert.deepEqual(selectAssemblyPlacement([placement(`old-${slot}`, slot, point), right, left], replacement),
      [right, left, replacement]);
  }
});
