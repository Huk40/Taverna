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
import { rightHandItems, rightHandProblem, assetAnchorID } from '../src/assembly.ts';
const bodyAsset = (id, hand = true) => ({ id, slot: 'body', assembly_points: hand ? [{id:'right_hand'}] : [] });
const staffAsset = { id:'staff', slot:'gear', attachment_point:'right_hand', assembly_points:[{id:'origin'}, {id:'grip'}] };
test('right-hand catalog filters targets and selects grip by name', () => {
  assert.deepEqual(rightHandItems([staffAsset, {...staffAsset,id:'shield',attachment_point:'left_hand'},bodyAsset('body')]),[staffAsset]);
  assert.equal(assetAnchorID(staffAsset),'grip');
});
test('compatibility explains missing body, palm, grip and model', () => {
  const body = placement('body','body','body_core');
  assert.match(rightHandProblem(staffAsset,[],[]),/Выберите одно тело/);
  assert.match(rightHandProblem(staffAsset,[body],[bodyAsset('body',false)]),/не настроена правая кисть/);
  assert.match(rightHandProblem({...staffAsset,assembly_points:[]},[body],[bodyAsset('body')]),/место хвата/);
  assert.match(rightHandProblem(undefined,[body],[bodyAsset('body')]),/недоступна/);
  assert.equal(rightHandProblem(staffAsset,[body],[bodyAsset('body')]),'');
});
test('equip, reselect, change body, persist and remove preserve other parts', () => {
  const male=placement('male','body','body_core'), female=placement('female','body','body_core');
  const head=placement('head','head','head_mount'), staff=placement('staff-instance','gear','right_hand','staff');
  let parts=selectAssemblyPlacement([male,head],staff);
  parts=selectAssemblyPlacement(parts,{...staff,id:'another-id'});
  parts=selectAssemblyPlacement(parts,female);
  const restored=JSON.parse(JSON.stringify({assembly:{placements:parts}})).assembly.placements;
  assert.equal(restored.filter(p=>p.slot==='gear').length,1);
  assert.equal(restored.find(p=>p.slot==='gear').id,'staff-instance');
  assert.equal(rightHandProblem(staffAsset,restored,[bodyAsset('female'),staffAsset]),'');
  assert.deepEqual(restored.filter(p=>p.id!=='staff-instance'),[head,female]);
});

import * as THREE from "three";
import { applyResolvedWorldTransform } from "../src/worldTransform.ts";

test("server X-Y-Z staff rotation preserves grip, tip and off-axis vertex in the preview", () => {
  const characterScale = 1.25;
  const palm = [-0.615, 1.035, 0.05875];
  const grip = [0, 0.8, 0];
  const world = {position:[palm[0]-2, palm[1], palm[2]], rotation:[90,90,0], scale:2.5};
  const parent = new THREE.Group();
  parent.scale.setScalar(characterScale);
  const staff = new THREE.Group();
  parent.add(staff);
  applyResolvedWorldTransform(staff, world, characterScale);
  parent.updateMatrixWorld(true);
  for (const [source, expected] of [
    [grip, palm],
    [[0, 1.8, 0], [palm[0]+2.5,palm[1],palm[2]]],
    [[0.2, 0.8, 0.1], [palm[0],palm[1]-0.25,palm[2]-0.5]],
  ]) {
    const actual = staff.localToWorld(new THREE.Vector3(...source));
    assert.ok(actual.distanceTo(new THREE.Vector3(...expected)) < 1e-8, `${actual.toArray()} !== ${expected}`);
  }
});
