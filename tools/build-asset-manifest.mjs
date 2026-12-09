// Generates assets/manifests/runtime-assets.json: size + SHA-256 for every file served from public/.
// Run: node tools/build-asset-manifest.mjs [--check]   (--check exits 1 if the manifest is stale)
import {createHash} from 'node:crypto';
import {readdir,readFile,writeFile,stat} from 'node:fs/promises';
import {join,relative,resolve} from 'node:path';
const root=resolve(import.meta.dirname,'..'),pub=join(root,'public'),out=join(root,'assets/manifests/runtime-assets.json');
async function* walk(d){for(const e of await readdir(d,{withFileTypes:true})){const p=join(d,e.name);if(e.isDirectory())yield* walk(p);else yield p;}}
const files=[];
for await(const p of walk(pub)){const b=await readFile(p);files.push({path:relative(pub,p).split('\\').join('/'),bytes:(await stat(p)).size,sha256:createHash('sha256').update(b).digest('hex')});}
files.sort((a,b)=>a.path.localeCompare(b.path));
const manifest={schema:1,note:'Runtime files under public/. Source, license and credits per asset group are in docs/ASSET_LICENSES.md and each phase folder credits.txt.',totalBytes:files.reduce((n,f)=>n+f.bytes,0),files};
const text=JSON.stringify(manifest,null,1)+'\n';
if(process.argv.includes('--check')){let cur='';try{cur=await readFile(out,'utf8');}catch{}if(cur!==text){console.error('assets/manifests/runtime-assets.json is stale. Run: node tools/build-asset-manifest.mjs');process.exit(1);}console.log('asset manifest up to date ('+files.length+' files)');}
else{await writeFile(out,text);console.log('wrote',relative(root,out),files.length,'files',manifest.totalBytes,'bytes');}
