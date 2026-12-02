// Exercise the real publisher against an in-memory HTTP API, without a database.
import assert from 'node:assert/strict';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const entries = JSON.parse(await readFile(new URL('../assets/starter-characters/manifest.json', import.meta.url)));
const assets = []; const files = new Map(); let updates = 0;
const directory = await mkdtemp(join(tmpdir(), 'taverna-seed-'));
process.env.TEST_ADMIN_EMAIL = 'test@example.test';
process.env.TEST_ADMIN_PASSWORD = 'test';
process.env.PUBLISHED_MANIFEST_PATH = join(directory, 'published.json');
const json = (body, status=200, headers={}) => new Response(JSON.stringify(body), {status,headers});
globalThis.fetch = async (url, options={}) => {
 const path = new URL(url).pathname;
 if(path.endsWith('/login')) return json({user:{role:'admin'}},200,{'Set-Cookie':'taverna_session=test'});
 if(path.endsWith('/logout')) return new Response(null,{status:204});
 if(files.has(path)) return new Response(files.get(path));
 if(options.method === 'PUT') {
  const asset = assets.find(a=>path.endsWith('/'+a.id)); assert.ok(asset);
  Object.assign(asset, JSON.parse(options.body)); updates++; return json(asset);
 }
 if(options.method === 'POST') {
  const form=options.body; const file=form.get('file'); const entry=entries.find(e=>e.file===file.name);
  const asset={id:String(assets.length+1),file_name:file.name,label:form.get('label'),slot:form.get('slot'),attachment_point:form.get('attachment_point'),assembly_points:JSON.parse(form.get('assembly_points')),url:'/files/'+file.name,metadata:{status:'parsed',triangle_count:entry.triangles}};
  files.set(asset.url,await file.arrayBuffer());assets.push(asset);return json(asset,201);
 }
 assert.equal(path,'/api/model-assets');return json(assets);
};
try {
 await import('./publish-starter-characters.mjs?first');
 const ids=assets.map(a=>a.id);
 assets[0].assembly_points=assets[0].assembly_points.filter(p=>!p.id.endsWith('_hand'));
 await import('./publish-starter-characters.mjs?second');
 assert.deepEqual(assets.map(a=>a.id),ids);
 assert.deepEqual(assets[0].assembly_points,entries[0].assembly_points);
 assert.equal(updates,1);
 await import('./publish-starter-characters.mjs?third');
 assert.equal(updates,1);
 console.log('PASS: missing hand anchors updated in place; repeated seed creates no duplicates');
} finally { await rm(directory,{recursive:true,force:true}); }
