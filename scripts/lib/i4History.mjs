import {projectPendingEightFile} from './pendingEightHistory.mjs';
import { projectJournalPriorRaw, projectJournalPriorRows } from './journalSourceHistory.mjs';
// scripts/lib/i4History.mjs (template; substitute sealed fixture byte SHA only at actual future re-pin).
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
const ROOT=fileURLToPath(new URL('../../',import.meta.url));
const DIGEST='54087a0e17f089c83acdc40560342b3e81ffc93b1f2f94d4e1258d7c01bec2d2';
const sha=x=>createHash('sha256').update(x).digest('hex');
const sorted=r=>Object.fromEntries(Object.keys(r).sort().map(k=>[k,r[k]]));
const rowSha=r=>sha(JSON.stringify(sorted(r)));
const rowDigest=rs=>sha(JSON.stringify(rs.map(sorted)));
const expected=new Map([['species-1753',['genus','scientific_name']],['species-20407',['author','scientific_name']],['species-21400',['author']],['species-21403',['author']]]);
const pins={'species-1753':'cochylis-nana','species-20407':'daimio-tethys-menetries-1857'};
const aliases={'species-1753':{japanese:[],scientific:['Cochylis nana','Cochylis nana (Haworth, [1811])']},'species-20407':{japanese:[],scientific:['Daimio tethys Ménétriès, 1857']}};
function req(ok,msg){if(!ok)throw Error('I4 history: '+msg);}
export function readI4Audit(root=ROOT){
 const raw=fs.readFileSync(path.join(root,'data/source_audits/i4-source-author-2026-12-27.json'));
 req(/^[0-9a-f]{64}$/.test(DIGEST)&&sha(raw)===DIGEST,'fixture byte digest');
 const f=JSON.parse(raw),rs=f.insects.rows;
 req(rs.length===4&&new Set(rs.map(x=>x.id)).size===4&&rs.every(x=>expected.has(x.id)),'only four approved IDs');
 req(f.insects.before_count===f.insects.after_count&&f.insects.before_count>0,'no inventory change');
 for(const r of rs){
  req(r.before.insect_id===r.id&&r.after.insect_id===r.id,'stable row ID');
  req(isDeepStrictEqual(Object.keys(r.before).sort(),Object.keys(r.after).sort()),'schema');
  req(isDeepStrictEqual(Object.keys(r.before).filter(k=>r.before[k]!==r.after[k]).sort(),expected.get(r.id)),'scalar field scope '+r.id);
  req(rowSha(r.before)===r.before_sha&&rowSha(r.after)===r.after_sha,'exact row SHA '+r.id);
  req(r.original_text.endsWith('\r\n')&&r.corrected_text.endsWith('\r\n')&&sha(r.original_text)===r.original_line_sha&&sha(r.corrected_text)===r.corrected_line_sha,'exact CRLF line SHA '+r.id);
 }
 req(isDeepStrictEqual(f.metaPins,pins)&&isDeepStrictEqual(f.searchTerms,aliases),'technical additions only');
 req(f.routeGuard.required200.length===12&&new Set(f.routeGuard.required200).size===12&&f.routeGuard.required404.length===21&&new Set(f.routeGuard.required404).size===21,'route fixture counts');
 req(f.routeGuard.required200.every(x=>!f.routeGuard.required404.includes(x)),'disjoint route sets');
 req(Object.keys(f.files).sort().join('|')==='scripts/lib/previousInsectMetaSlugs.json|src/utils/historicalInsectSearchTerms.js','only two technical files');
 return f;
}
// Unknown older snapshots may pass through composition in non-strict mode only. No partial successor projection.
export function projectI4PriorRaw(input,table,{root=ROOT,strict=false}={}){
 if(table!=='insects')return input;
 input = projectJournalPriorRaw(input,table, { root });
 const f=readI4Audit(root).insects,h=sha(input);
 if(h===f.before_sha256)return input;
 if(h!==f.after_sha256){if(strict)throw Error('Unexpected I4 exact raw successor');return input;}
 const text=input.toString('utf8'),lines=text.match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
 req(lines.length===f.after_count+1&&text.startsWith('\uFEFF')&&lines.every(l=>l.endsWith('\r\n')),'raw line format');
 const inverse=new Map(f.rows.map(r=>[r.corrected_text,r.original_text]));
 for(const k of inverse.keys())req(lines.filter(l=>l===k).length===1,'unique exact line');
 const prior=lines.map(l=>inverse.get(l)??l).join('');
 req(sha(prior)===f.before_sha256,'entire inverse raw digest');
 return Buffer.isBuffer(input)?Buffer.from(prior):prior;
}
export function projectI4PriorRows(input,table,{root=ROOT,strict=false}={}){
 if(table!=='insects')return input;
 input = projectJournalPriorRows(input,table, { root });
 const f=readI4Audit(root).insects,h=rowDigest(input);
 if(input.length===f.before_count&&h===f.before_rows_sha256)return input;
 if(input.length!==f.after_count||h!==f.after_rows_sha256){if(strict)throw Error('Unexpected I4 exact row successor');return input;}
 const by=new Map(input.map(r=>[r.insect_id,r]));
 req(by.size===input.length&&f.rows.every(r=>isDeepStrictEqual(by.get(r.id),r.after)),'exact current row evidence');
 const inverse=new Map(f.rows.map(r=>[r.id,r.before]));
 const prior=input.map(r=>inverse.get(r.insect_id)??r);
 req(rowDigest(prior)===f.before_rows_sha256,'entire inverse row digest');
 return prior;
}
// Byte-exact inverse of insertions, not JSON reserialize, not used in production routes.
export function projectI4PriorTechnical(file,input,{root=ROOT,strict=false}={}){
 input=projectPendingEightFile(file,input);
 const spec=readI4Audit(root).files[file];if(!spec)return input;
 const h=sha(input);if(h===spec.before_sha256)return input;
 if(h!==spec.after_sha256){if(strict)throw Error('Unexpected I4 exact technical successor '+file);return input;}
 const bytes=Buffer.from(input);const insertion=Buffer.from(spec.inserted_text,'utf8');
 req(sha(insertion)===spec.inserted_sha256&&bytes.subarray(spec.before_offset,spec.before_offset+insertion.length).equals(insertion),'exact technical insertion');
 const prior=Buffer.concat([bytes.subarray(0,spec.before_offset),bytes.subarray(spec.before_offset+insertion.length)]);
 req(sha(prior)===spec.before_sha256,'entire inverse technical digest');
 return Buffer.isBuffer(input)?prior:prior.toString('utf8');
}
