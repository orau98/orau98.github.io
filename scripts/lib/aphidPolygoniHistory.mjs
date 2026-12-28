import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
const ROOT=fileURLToPath(new URL('../../',import.meta.url));
const AUDIT='data/source_audits/aphid-polygoni-conflation-2026-12-27.json';
const DIGEST='632233e141d5efd1558f08ef1bc55d02cdb9a072df985a009ebc0a3c4e719efb';
const sha=x=>createHash('sha256').update(x).digest('hex');
const sorted=r=>Object.fromEntries(Object.keys(r).sort().map(k=>[k,r[k]]));
const rowSha=r=>sha(JSON.stringify(sorted(r)));
const rowsSha=rs=>sha(JSON.stringify(rs.map(sorted)));
const req=(ok,m)=>{if(!ok)throw Error('Aphid polygoni: '+m);};
export function readAphidPolygoniAudit(root=ROOT){
 const bytes=fs.readFileSync(path.join(root,AUDIT));req(sha(bytes)===DIGEST,'sealed audit');const f=JSON.parse(bytes),x=f.insects.row;
 req(x.id==='species-21509'&&x.before.insect_id===x.id&&x.after.insect_id===x.id,'same owner');
 req(isDeepStrictEqual(Object.keys(x.before).filter(k=>x.before[k]!==x.after[k]).sort(),['author','japanese_name','scientific_name','subgenus','year']),'five exact fields');
 req(rowSha(x.before)===x.before_sha&&rowSha(x.after)===x.after_sha,'exact row digests');
 req(sha(x.before_line)===x.before_line_sha&&sha(x.after_line)===x.after_line_sha,'exact row lines');
 return f;
}
export function projectAphidPolygoniRaw(input,table,{root=ROOT,strict=false}={}){
 if(table!=='insects')return input;
 const f=readAphidPolygoniAudit(root).insects,h=sha(input);if(h===f.before_sha256)return input;
 if(h!==f.after_sha256){if(strict)throw Error('Unexpected aphid polygoni raw');return input;}
 const x=f.row,lines=input.toString('utf8').match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
 req(lines.length===f.count+1&&lines[x.index]===x.after_line,'unique exact line');lines[x.index]=x.before_line;const prior=lines.join('');
 req(sha(prior)===f.before_sha256,'exact whole-byte inverse');return Buffer.isBuffer(input)?Buffer.from(prior):prior;
}
export function projectAphidPolygoniRows(input,table,{root=ROOT,strict=false}={}){
 if(table!=='insects')return input;const f=readAphidPolygoniAudit(root).insects,h=rowsSha(input);
 if(input.length===f.count&&h===f.before_rows_sha256)return input;
 if(input.length!==f.count||h!==f.after_rows_sha256){if(strict)throw Error('Unexpected aphid polygoni rows');return input;}
 const prior=input.map(r=>{if(r.insect_id!==f.row.id)return r;req(isDeepStrictEqual(r,f.row.after),'exact current row');return f.row.before;});
 req(rowsSha(prior)===f.before_rows_sha256,'exact whole-row inverse');return prior;
}
export function projectAphidPolygoniTechnical(file,input,{root=ROOT,strict=false}={}){
 const f=readAphidPolygoniAudit(root).technical[file];if(!f)return input;const h=sha(input);
 if(h===f.before_sha256)return input;if(h!==f.after_sha256){if(strict)throw Error('Unexpected aphid polygoni technical');return input;}
 const b=Buffer.from(input),current=Buffer.from(f.after_text);req(b.subarray(f.offset,f.offset+current.length).equals(current),'exact technical text');
 const prior=Buffer.concat([b.subarray(0,f.offset),Buffer.from(f.before_text),b.subarray(f.offset+current.length)]);
 req(sha(prior)===f.before_sha256,'exact technical inverse');return Buffer.isBuffer(input)?prior:prior.toString('utf8');
}
