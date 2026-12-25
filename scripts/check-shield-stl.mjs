import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { adminSession } from "./admin-session.mjs";

const origin = process.env.TEST_API_URL ?? "http://localhost:8080";
const auth = await adminSession(origin);
const output = new URL("../artifacts/shield-stl/", import.meta.url);
await mkdir(output, { recursive: true });
const zero = { position: [0, 0, 0], rotation: [0, 0, 0], scale: 1 };
let projectID;
async function request(path, options = {}, expected = 200) {
  const response = await fetch(origin + path, { ...options, headers: { "X-Taverna-Request": "1", ...options.headers } });
  assert.equal(response.status, expected, `${options.method ?? "GET"} ${path}: ${response.status === expected ? "" : await response.text()}`);
  return response;
}
async function json(path, options, expected) {
  return (await request(path, options, expected)).json();
}
const send = (method, body, authenticated = false) => ({
  method, headers: { "Content-Type": "application/json", ...(authenticated ? auth : {}) }, body: JSON.stringify(body),
});
function pointInWorld(point, transform) {
  let [x, y, z] = point.map(value => value * transform.scale);
  for (const [axis, degrees] of transform.rotation.entries()) {
    const c = Math.cos(degrees * Math.PI / 180), s = Math.sin(degrees * Math.PI / 180);
    if (axis === 0) [y,z] = [y*c-z*s,y*s+z*c];
    if (axis === 1) [x,z] = [x*c+z*s,-x*s+z*c];
    if (axis === 2) [x,y] = [x*c-y*s,x*s+y*c];
  }
  return [x,y,z].map((value,i) => value + transform.position[i]);
}
function placement(asset, id, point, anchor) {
  return { id, slot: asset.slot, attachment_point: point, asset_id: asset.id, asset_point_id: anchor, transform: zero };
}
function verifyGrip(manifest, item, asset) {
  const body = manifest.placements.find(p => p.slot === "body");
  const part = manifest.placements.find(p => p.id === item.id);
  const palm = body.asset_points.find(p => p.id === item.attachment_point);
  const grip = asset.assembly_points.find(p => p.id === item.asset_point_id);
  const a = pointInWorld(palm.position, body.world_transform);
  const b = pointInWorld(grip.position, part.world_transform);
  assert.ok(Math.hypot(...a.map((value,i) => value-b[i])) < 0.0003, `${item.id}: grip differs from palm: ${a} vs ${b}`);
}
try {
  const [catalog, assets] = await Promise.all([json("/api/catalog"), json("/api/model-assets")]);
  const find = name => {
    const asset = assets.find(a => a.file_name === name);
    assert.ok(asset, `Missing starter asset: ${name}`);
    assert.equal(asset.metadata.status, "parsed");
    return asset;
  };
  const staff = find("magic_staff.glb"), shield = find("knight_shield.glb");
  assert.equal(staff.attachment_point, "right_hand");
  assert.equal(shield.attachment_point, "left_hand");
  const right = placement(staff, "staff", "right_hand", "grip");
  const left = placement(shield, "shield", "left_hand", "grip");
  for (const sex of ["male", "female"]) {
    const body = find(`${sex}-body.glb`), head = find(`${sex}-head.glb`);
    const base = [placement(body, "body", "body_core", "body_core"), placement(head, "head", "head_mount", head.assembly_points[0].id)];
    const configWith = gear => ({ ...catalog.defaults, scale: { mm: 32 }, assembly: { placements: [...base, ...gear] } });
    const name = `Shield regression ${sex} ${Date.now()}`;
    const normal = configWith([right,left]);
    const created = await json("/api/projects", send("POST", { name, config:normal }, true),201);
    projectID = created.id;
    let bothTriangles;
    for (const [key,gear] of [["both", [right,left]], ["staff-only",[right]], ["shield-only",[left]], ["reverse-order",[left,right]]]) {
      const config = configWith(gear);
      const manifest = await json("/api/assembly/preview", send("POST", {config}));
      for (const item of gear) verifyGrip(manifest,item,item.id === "staff" ? staff : shield);
      assert.equal(manifest.placements.filter(p => p.slot === "gear").length,gear.length);
      const updated = await json(`/api/projects/${projectID}`, send("PUT",{name,config},true));
      assert.deepEqual(updated.config.assembly,config.assembly);
      const reopened = await json(`/api/projects/${projectID}`,{headers:auth});
      assert.deepEqual(reopened.config.assembly,config.assembly);
      const savedManifest = await json(`/api/projects/${projectID}/assembly`,{headers:auth});
      assert.deepEqual(savedManifest.placements.map(p=>p.world_transform),manifest.placements.map(p=>p.world_transform));
      const guestResponse = await request("/api/exports/stl",send("POST",{config}));
      const guest = Buffer.from(await guestResponse.arrayBuffer());
      const job = await json(`/api/projects/${projectID}/exports`,send("POST",{target:"stl_print",format:"stl"},true),201);
      assert.equal(job.status,"completed");
      assert.deepEqual(job.artifact.artifact_file.included_assets,config.assembly.placements.map(p=>p.asset_id));
      const savedResponse = await request(job.artifact.artifact_file.url,{headers:auth});
      const saved = Buffer.from(await savedResponse.arrayBuffer());
      assert.match(guestResponse.headers.get("content-type"),/model\/stl/);
      assert.match(savedResponse.headers.get("content-type"),/model\/stl/);
      assert.ok(saved.equals(guest),`${sex}-${key}: saved and guest STL differ`);
      const triangles = guest.readUInt32LE(80);
      assert.equal(guest.length,84+triangles*50);
      if (key === "both") bothTriangles=triangles;
      if (key === "staff-only") assert.equal(bothTriangles-triangles,shield.metadata.triangle_count);
      if (key === "shield-only") assert.equal(bothTriangles-triangles,staff.metadata.triangle_count);
      if (key === "reverse-order") assert.equal(triangles,bothTriangles);
      let minZ=Infinity,maxZ=-Infinity;
      for(let i=0;i<triangles;i++) for(let j=0;j<3;j++){
        const z=guest.readFloatLE(84+i*50+12+j*12+8);
        minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);
      }
      assert.equal(minZ,0);
      assert.ok(Math.abs(maxZ-32)<0.001);
      await writeFile(new URL(`${sex}-${key}-guest.stl`,output),guest);
      await writeFile(new URL(`${sex}-${key}-project.stl`,output),saved);
      await writeFile(new URL(`${sex}-${key}.json`,output),JSON.stringify({config,manifest},null,2));
      console.log(`PASS: ${sex}-${key}: ${triangles} triangles; grips, PUT/GET, guest === project, 32 mm`);
    }
    for (const item of [right,left]) {
      for (const gear of [[item,{...item,id:"duplicate"}],[{...item,asset_point_id:"missing"}]]) {
        const config = configWith(gear);
        await request("/api/assembly/preview",send("POST",{config}),400);
        await request(`/api/projects/${projectID}`,send("PUT",{name,config},true),400);
        await request("/api/exports/stl",send("POST",{config}),400);
      }
      const config = {...normal,assembly:{placements:[item]}};
      await request("/api/assembly/preview",send("POST",{config}),400);
    }
    assert.deepEqual((await json(`/api/projects/${projectID}`,{headers:auth})).config.assembly,configWith([left,right]).assembly);
    console.log(`PASS: ${sex}: duplicate hands, missing grip, gear without body, rejected PUT does not change saved project`);
    await request(`/api/projects/${projectID}`,{method:"DELETE",headers:auth},204);
    projectID=undefined;
  }
} finally {
  if (projectID) await request(`/api/projects/${projectID}`,{method:"DELETE",headers:auth},204);
  await request("/api/auth/logout",{method:"POST",headers:auth},204);
}
