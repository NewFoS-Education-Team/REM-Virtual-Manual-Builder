import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import vm from 'node:vm';
import {webcrypto, createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const html=await fs.readFile(path.join(root,'index.html'),'utf8');
const catalog=JSON.parse(await fs.readFile(path.join(root,'catalog.json'),'utf8'));
const manifest=JSON.parse(await fs.readFile(path.join(root,'resource_manifest.json'),'utf8'));
const work=await fs.mkdtemp(path.join(os.tmpdir(),'rem-qa-'));
let fault='';
const context=vm.createContext({TextEncoder,Uint8Array,DataView,crypto:webcrypto,fetch:async url=>{
 if(fault==='missing')return {ok:false,status:404};
 let bytes=await fs.readFile(path.join(root,decodeURIComponent(url)));
 if(fault==='corrupt'){bytes=Buffer.from(bytes);bytes[0]^=1;}
 return {ok:true,arrayBuffer:async()=>bytes};
}});
const script=html.slice(html.indexOf('const REM_PRESETS'),html.indexOf('\n(() => {'));
vm.runInContext(script,context);
const data=JSON.parse(vm.runInContext('JSON.stringify(REM_PREVIEW_DATA)',context));
const embeddedManifest=JSON.parse(vm.runInContext('JSON.stringify(REM_REAL_MANIFEST)',context));
assert.deepEqual(data.assets,catalog.assets);assert.deepEqual(embeddedManifest,manifest);
assert.equal(catalog.assets.length,31);assert.equal(catalog.modules.length,28);assert.equal(catalog.phases.length,7);
assert.equal(html.includes('remDemoSampleBytes'),false);
const linkedPaths={'review-scoring':'03 Selection/Linked Excel workbooks/Application Review & Scoring Workbook.xlsx','matching-offers':'03 Selection/Linked Excel workbooks/Student-Project Matching & Offer Tracker.xlsx'};
for(const [id,p] of Object.entries(linkedPaths))assert.equal(manifest[id].path,p);
for(const a of catalog.assets){const m=manifest[a.id];assert.equal(m.path,a.packagePath);const bytes=await fs.readFile(path.join(root,'resources',m.file));assert.equal(bytes.length,m.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),m.sha256);}
assert.equal(new Set(catalog.assets.map(a=>a.packagePath.toLowerCase())).size,31);
assert.equal(catalog.assets.reduce((n,a)=>n+(a.dependsOn||[]).length,0),9);
const slides=JSON.parse(vm.runInContext('JSON.stringify(REM_SLIDES)',context));assert.equal(slides.full.length,15);assert.equal(slides.summer.length,11);assert.equal(slides.placement.length,3);
assert(slides.full.some(x=>x.tag.startsWith('FALL')));assert(slides.full.some(x=>x.tag.startsWith('SPRING')));assert.equal(slides.full.filter(x=>x.tag.includes('BOOTCAMP  /  DAY')).length,5);
const results=[];const byId=new Map(catalog.assets.map(a=>[a.id,a]));
function closure(ids){const s=new Set(ids);let added=true;while(added){added=false;for(const id of [...s])for(const dep of byId.get(id).dependsOn||[])if(!s.has(dep)){s.add(dep);added=true;}}return [...s];}
async function run(name,ids,protect=false,mode='custom'){
 context.request={mode,assetIds:ids,enforceDependencies:protect};
 const bytes=await vm.runInContext('(async()=>{const {entries}=resolveRemDownloadEntries(REM_PREVIEW_DATA.assets,REM_PREVIEW_DATA.modules,REM_PREVIEW_DATA.phases,request);const output=[];for(const e of entries)output.push({name:e.path,bytes:await remRealBytes(e.asset)});return makePreviewZip(output)})()',context);
 await fs.writeFile(path.join(work,name+'.zip'),bytes);results.push({name,ids});
}
try{
 for(const [mode,count] of [['full',31],['summer',25],['placement',16]]){const ids=catalog.assets.filter(a=>a.presets[mode]).map(a=>a.id);assert.equal(ids.length,count);await run(mode,ids,true,mode);}
 for(const a of catalog.assets){await run('single-'+a.id,[a.id]);context.ids=[a.id];const actual=Array.from(vm.runInContext('remIncludeDependencies(REM_PREVIEW_DATA.assets,ids)',context)).sort();const expected=closure([a.id]).sort();assert.deepEqual(actual,expected);await run('protected-'+a.id,expected,true);}
 for(let i=0;i<data.assets.length;i++)for(let j=i+1;j<data.assets.length;j++)await run('pair-'+i+'-'+j,[data.assets[i].id,data.assets[j].id]);
 const rejects=[['empty',[],/Choose at least/],['unknown',['invalid'],/no longer available/],['duplicate',[data.assets[0].id,data.assets[0].id],/Choose at least/]];
 for(const [name,ids,pattern] of rejects)await assert.rejects(run('fault-'+name,ids),pattern);
 for(const f of ['missing','corrupt']){fault=f;await assert.rejects(run('fault-'+f,[data.assets[0].id]),f==='missing'?/unavailable/:/integrity/);}fault='';
 await assert.rejects(run('fault-prereq',['matching-offers'],true),/prerequisite is missing/);
 await assert.rejects(run('fault-preset',[data.assets[0].id],true,'full'),/preset has changed/);
 await fs.writeFile(path.join(work,'cases.json'),JSON.stringify(results));
 const python=process.env.PYTHON|| (process.platform==='win32'?'python':'python3');
 const verified=spawnSync(python,[path.join(root,'tests','verify_zip_results.py'),work],{stdio:'inherit'});if(verified.error)throw verified.error;assert.equal(verified.status,0);
 const report={zip_tests:results.length,negative_tests:7,documents:31,dependency_rules:9,protected_selections:31,slides:Object.fromEntries(Object.entries(slides).map(([k,v])=>[k,v.length])),status:'PASS',scope:'Actual application JavaScript in Node with a local fetch stand-in; independent Python ZIP/hash verification; not browser or Excel execution.'};
 console.log(JSON.stringify(report,null,2));if(process.env.REM_REPORT)await fs.writeFile(process.env.REM_REPORT,JSON.stringify(report,null,2)+'\n');
}finally{await fs.rm(work,{recursive:true,force:true});}
