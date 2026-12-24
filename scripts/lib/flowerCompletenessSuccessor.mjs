import crypto from 'node:crypto';
import fs from 'node:fs';
const LEDGER = new URL('../../data/source_audits/butterfly-and-flower-source-additions-2026-12-23.json',import.meta.url);
const LEDGER_SHA256 = 'efb10a5ae01e0cbee4c3ce29631a7dd0c61e9362448ade0282150db60bdb26fa';
export function readFlowerCompletenessSuccessor(){
  const bytes=fs.readFileSync(LEDGER);
  if (crypto.createHash('sha256').update(bytes).digest('hex')!==LEDGER_SHA256) throw new Error('Flower completeness ledger SHA-256 mismatch');
  const entries=JSON.parse(bytes).flower_source_records;
  const ids=new Set(entries.map(e=>e.after.record_id));
  if(entries.length!==46||ids.size!==46||entries.some(e=>e.before!==null||!e.source_insect||!e.printed_pages||e.after.plant_part!=='花'||e.after.life_stage!=='成虫'||e.after.reference!=='花を訪れる蛾たち　知られざる姿を求めて')) throw new Error('Flower completeness ledger integrity mismatch');
  return entries;
}
export function flowerCompletenessSuccessorState(rows){
  const entries=readFlowerCompletenessSuccessor();
  const byId=new Map();
  for(const row of rows){
    if(!row.record_id||byId.has(row.record_id))throw new Error('Duplicate or blank record ID in flower completeness successor check');
    byId.set(row.record_id,row);
  }
  const before=entries.every(({after})=>!byId.has(after.record_id));
  const after=entries.every(({after:expected})=>{
    const current=byId.get(expected.record_id);
    return current&&Object.keys(current).filter(k=>k!=='__recordIndex').length===Object.keys(expected).length&&Object.entries(expected).every(([k,v])=>current[k]===v);
  });
  if(before===after)throw new Error('Flower completeness successor is partial or differs from the exact ledger');
  return {stage:after?'after':'before',net:after?46:0};
}
export function restoreFlowerCompletenessPreimage(rows){
  if(flowerCompletenessSuccessorState(rows).stage==='before')return rows;
  const ids=new Set(readFlowerCompletenessSuccessor().map(e=>e.after.record_id));
  const result=rows.filter(r=>!ids.has(r.record_id));
  if(flowerCompletenessSuccessorState(result).stage!=='before')throw new Error('Could not restore exact flower completeness preimage');
  return result;
}
