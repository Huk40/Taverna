import assert from "node:assert/strict";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { adminSession } from "./admin-session.mjs";

const origin = process.env.TEST_API_URL ?? "http://localhost:8080";
const auth = await adminSession(origin);
const headers = { "Content-Type": "application/json", "X-Taverna-Request": "1" };
const output = new URL(process.env.TEST_STAFF_FILE ? "../artifacts/staff-stl-real/" : "../artifacts/staff-stl/", import.meta.url);
await mkdir(output, { recursive: true });
let assetID;
let projectID;
async function request(path, options = {}, expected = 200) {
  const response = await fetch(origin + path, { ...options, headers: { "X-Taverna-Request": "1", ...options.headers } });
  assert.equal(response.status, expected, `${options.method ?? "GET"} ${path}: ${response.status === expected ? "" : await response.text()}`);
  return response;
}
async function json(path, options, expected) {
  return (await request(path, options, expected)).json();
}
const post = (body, authenticated = false) => ({
  method: "POST", headers: { ...headers, ...(authenticated ? auth : {}) }, body: JSON.stringify(body),
});
function pointInWorld(point, transform) {
  let [x, y, z] = point.map(value => value * transform.scale);
  for (const [axis, degrees] of transform.rotation.entries()) {
    const c = Math.cos(degrees * Math.PI / 180), s = Math.sin(degrees * Math.PI / 180);
    if (axis === 0) [y, z] = [y*c - z*s, y*s + z*c];
    if (axis === 1) [x, z] = [x*c + z*s, -x*s + z*c];
    if (axis === 2) [x, y] = [x*c - y*s, x*s + y*c];
  }
  return [x, y, z].map((value, i) => value + transform.position[i]);
}
const near = (a, b) => assert.ok(Math.hypot(...a.map((value, i) => value - b[i])) < 0.0003, `Grip differs from palm: ${a} vs ${b}`);
const zero = { position: [0,0,0], rotation: [0,0,0], scale: 1 };
try {
  const [catalog, assets] = await Promise.all([json("/api/catalog"), json("/api/model-assets")]);
  let staff = process.env.TEST_STAFF_FILE && assets.find(asset => asset.file_name === process.env.TEST_STAFF_FILE && asset.slot === "gear" && asset.attachment_point === "right_hand");
  if (process.env.TEST_STAFF_FILE) assert.ok(staff, "Requested staff is not in the catalog");
  if (!staff) {
    const file = await readFile(new URL("../tests/fixtures/library-sword.obj", import.meta.url));
    const data = new FormData();
    data.append("file", new Blob([file]), "staff-alignment-test.obj");
    data.append("label", `Staff alignment test ${Date.now()}`);
    data.append("slot", "gear");
    data.append("attachment_point", "right_hand");
    data.append("assembly_points", JSON.stringify([{id:"grip", label:"Grip", position:[0,0.12,0], rotation:[0,0,0]}]));
    staff = await json("/api/model-assets", { method:"POST", headers:auth, body:data }, 201);
    assetID = staff.id;
  }
  const grip = staff.assembly_points.find(point => point.id === "grip");
  assert.ok(grip && grip.position.some(value => value !== 0), "Expected a non-origin grip");
  const cases = [
    { name:"normal", transform:zero, mm:32 },
    { name:"rotated", transform:{position:[0,0,0], rotation:[90,90,0], scale:2}, mm:40 },
    { name:"no-staff", transform:null, mm:32 },
  ];
  for (const sex of ["male", "female"]) {
    const body = assets.find(asset => asset.file_name === `${sex}-body.glb`);
    const head = assets.find(asset => asset.file_name === `${sex}-head.glb`);
    assert.ok(body && head, "Seed the starter models before running this check");
    let normalTriangles;
    for (const tc of cases) {
      const key = `${sex}-${tc.name}`;
      const placements = [
        { id:"body", slot:"body", attachment_point:"body_core", asset_id:body.id, asset_point_id:"body_core", transform:zero },
        { id:"head", slot:"head", attachment_point:"head_mount", asset_id:head.id, asset_point_id:head.assembly_points[0].id, transform:zero },
      ];
      if (tc.transform) placements.push({id:"staff", slot:"gear", attachment_point:"right_hand", asset_id:staff.id, asset_point_id:"grip", transform:tc.transform});
      const config = { ...catalog.defaults, scale:{mm:tc.mm}, assembly:{placements} };
      const manifest = await json("/api/assembly/preview", post({config}));
      const resolved = manifest.placements.find(p => p.id === "staff");
      if (tc.transform) {
        const torso = manifest.placements.find(p => p.id === "body");
        const palm = torso.asset_points.find(p => p.id === "right_hand");
        near(pointInWorld(grip.position,resolved.world_transform),pointInWorld(palm.position,torso.world_transform));
      } else assert.equal(resolved, undefined);
      const project = await json("/api/projects",post({name:`Staff alignment ${key}`,config},true),201);
      projectID = project.id;
      const reopened = await json(`/api/projects/${projectID}`,{headers:auth});
      const reopenedManifest = await json(`/api/projects/${projectID}/assembly`,{headers:auth});
      assert.deepEqual(reopened.config.assembly, config.assembly, "Saved assembly changed on reopen");
      assert.deepEqual(reopenedManifest.placements.map(p=>p.world_transform),manifest.placements.map(p=>p.world_transform));
      const guestResponse = await request("/api/exports/stl",post({config}));
      const guest = Buffer.from(await guestResponse.arrayBuffer());
      const job = await json(`/api/projects/${projectID}/exports`,post({target:"stl_print",format:"stl"},true),201);
      assert.equal(job.status,"completed");
      assert.deepEqual(job.artifact.artifact_file.included_assets, placements.map(p => p.asset_id));
      const savedResponse = await request(job.artifact.artifact_file.url,{headers:auth});
      const saved = Buffer.from(await savedResponse.arrayBuffer());
      await writeFile(new URL(`${key}-guest.stl`,output),guest);
      await writeFile(new URL(`${key}-project.stl`,output),saved);
      await writeFile(new URL(`${key}.json`,output),JSON.stringify({config,manifest},null,2));
      assert.match(guestResponse.headers.get("content-type"),/model\/stl/);
      assert.match(savedResponse.headers.get("content-type"),/model\/stl/);
      assert.equal(saved.length, guest.length, `${key}: saved and guest STL lengths differ`);
      assert.ok(saved.equals(guest), `${key}: saved and guest STL geometry differs`);
      assert.equal(job.artifact.artifact_file.size_bytes, saved.length);
      const triangles = guest.readUInt32LE(80);
      if (tc.name === "normal") normalTriangles = triangles;
      if (tc.name === "rotated") assert.equal(triangles, normalTriangles, "Rotation or scale changed triangle count");
      if (tc.name === "no-staff") assert.ok(triangles < normalTriangles, "Staff geometry was missing from the equipped export");
      assert.equal(guest.length,84+triangles*50);
      let minZ=Infinity,maxZ=-Infinity;
      for(let i=0;i<triangles;i++) for(let j=0;j<3;j++){
        const z=guest.readFloatLE(84+i*50+12+j*12+8);
        minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);
      }
      assert.equal(minZ,0);
      assert.ok(Math.abs(maxZ-tc.mm)<0.001);
      console.log(`PASS: ${key}: ${triangles} triangles, ${tc.mm} mm, guest === project, saved config unchanged`);
      await request(`/api/projects/${projectID}`,{method:"DELETE",headers:auth},204);
      projectID=undefined;
    }
  }
} finally {
  if(projectID) await request(`/api/projects/${projectID}`,{method:"DELETE",headers:auth},204);
  if(assetID) await request(`/api/model-assets/${assetID}`,{method:"DELETE",headers:auth},204);
  await request("/api/auth/logout",{method:"POST",headers:auth},204);
}
