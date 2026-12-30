import { projectCryptocephalusScopeRaw, projectCryptocephalusScopeRows, verifyCryptocephalusScopeState, readCryptocephalusScope } from './cryptocephalusScopeHistory.mjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { parseCsv, serializeField } from './csvQuality.mjs';

const moduleDir = path.dirname(fileURLToPath(import.meta.url));
// The validation tests bundle this helper into scripts/validate-normalized.mjs.
const root = path.resolve(moduleDir, path.basename(moduleDir) === 'lib' ? '../..' : '..');
const auditFile = 'data/source_audits/shirozu-hara-1960-1962.json';
const expected = '30ca846a0a47fa5ca20e685a48d1448d211b3dafdc39cfee02c50aac946c0e46';
const sha = value => createHash('sha256').update(value).digest('hex');
const digestRows = rows => sha(JSON.stringify(rows.map(row =>
  Object.fromEntries(Object.keys(row).sort().map(key => [key, row[key]])))));
const line = row => Object.values(row).map(serializeField).join(',') + '\r\n';
const textRows = text => text.match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);

export function readButterflyLarvaeAudit(directory = root) {
  const raw = fs.readFileSync(path.join(directory, auditFile));
  assert.equal(sha(raw), expected, '白水・原の照合台帳が承認時から変化しています');
  return JSON.parse(raw);
}

let cachedAudit;
const getAudit = () => (cachedAudit ??= readButterflyLarvaeAudit());
const suffix = table => table.additions.map(entry => line(entry.approved_content)).join('');
const tableName = file => /^(?:normalized_data|public)\/(hostplants|general_notes)\.csv$/.exec(file)?.[1];


const h630File = 'data/source_audits/h630-part-correction-2026-12-29.json';
const h630Seal = '3e6e68b9d045ddfa9f7d15a7bbfe743a3bc48317c0d8a2de7be4187fa92499e2';
const h630Canon = r => Object.fromEntries(Object.keys(r).sort().map(k => [k, r[k]]));
export function readH630Part(directory = root) {
  const bytes = fs.readFileSync(path.join(directory, h630File));
  assert.equal(sha(bytes), h630Seal, 'H630 sealed fixture');
  const f = JSON.parse(bytes);
  assert.equal(f.baseCommit, '521eec051a298a23c750602bc4c845508b95844d');
  assert.equal(f.baseTree, '4f84ebd4dab885f4d4bc98c3dc43dca9118ebbc0');
  assert.equal(f.rowCount, 22351); assert.equal(f.index, 6328); assert.equal(f.crlf, 22352);
  assert.equal(f.before.record_id, 'hostplant-007250');
  assert.equal(f.before.insect_id, 'species-H630');
  assert.equal(f.before.plant_part, '葉');
  assert.deepEqual(f.after, {...f.before, plant_part: ''});
  assert.equal(sha(JSON.stringify(h630Canon(f.before))), f.rowBeforeSHA);
  assert.equal(sha(JSON.stringify(h630Canon(f.after))), f.rowAfterSHA);
  return f;
}
let cachedH630;
const getH630 = () => (cachedH630 ??= readH630Part());

// PR #347 was published while the second butterfly audit was under review.
// Keep its original fixture immutable. Earlier butterfly withdrawals shift the
// position of the same record; both complete CSV versions are checked below.
export function currentH630Part() {
  const original = getH630();
  const { tables: { hostplants: plan }, concurrent_h630: merged } = getAudit();
  assert.equal(merged.record_id, original.before.record_id);
  const shifts = plan.corrections.filter(c => c.decision === 'withdraw' && c.evidence && c.index < original.index);
  assert.equal(merged.index, original.index - shifts.length);
  return {
    ...original, index: merged.index, rowCount: plan.after_count, crlf: plan.after_count + 1,
    beforeSHA: plan.after_sha256, beforeRowsSHA: plan.after_rows_sha256,
    afterSHA: merged.after_sha256, afterRowsSHA: merged.after_rows_sha256,
  };
}

let activeH630;
const getActiveH630 = () => (activeH630 ??= currentH630Part());

function withH630Correction(result) {
  const f = getActiveH630();
  assert.equal(sha(result), f.beforeSHA);
  const lines = textRows(result);
  assert.equal(lines[f.index], f.rawBeforeLine);
  lines[f.index] = f.rawAfterLine;
  const current = lines.join('');
  assert.equal(sha(current), f.afterSHA);
  return current;
}

export function projectH630PartRaw(file, input, { strict = false } = {}) {
  if (tableName(file) !== 'hostplants') return input;
  const hash = sha(input);
  const original = getH630();
  const f = (hash === original.beforeSHA || hash === original.afterSHA) ? original : getActiveH630();
  if (hash === f.beforeSHA) return input;
  if (hash !== f.afterSHA) {
    if (strict) throw Error('Unexpected H630 exact successor bytes');
    return input;
  }
  const text = input.toString('utf8'), lines = textRows(text);
  assert.equal(lines.length, f.rowCount + 1);
  assert.equal((text.match(/\r\n/g) || []).length, f.crlf);
  assert.equal(lines[f.index], f.rawAfterLine);
  lines[f.index] = f.rawBeforeLine;
  const prior = lines.join('');
  assert.equal(sha(prior), f.beforeSHA);
  return Buffer.isBuffer(input) ? Buffer.from(prior) : prior;
}
export function projectH630PartRows(input, table, { strict = false } = {}) {
  if (table !== 'hostplants') return input;
  const f = input.length === getH630().rowCount ? getH630() : getActiveH630();
  if (!strict && (input.length !== f.rowCount || !isDeepStrictEqual(input[f.index-1],f.after))) return input;
  const hash = digestRows(input);
  if (input.length === f.rowCount && hash === f.beforeRowsSHA) return input;
  if (input.length !== f.rowCount || hash !== f.afterRowsSHA) {
    if (strict) throw Error('Unexpected H630 exact successor rows');
    return input;
  }
  assert.deepEqual(input[f.index - 1], f.after);
  const prior = [...input]; prior[f.index - 1] = f.before;
  assert.equal(digestRows(prior), f.beforeRowsSHA);
  return prior;
}

const wordingFile = 'data/source_audits/shirozu-hara-wording-corrections-2026-12-29.json';
const wordingSeal = '9dd0ba9e999f37f8f39a3be18e20ebcbc16a296ac09b2785a690d69d1d1a0a7e';
const wordingExpected = {
  hostplants: [['host-shirozu-hara-j010-01', 'notes']],
  general_notes: [
    ['note-shirozu-hara-j014-eco','content'], ['note-shirozu-hara-j039-eco','content'],
    ['note-shirozu-hara-j072-eco','content'], ['note-shirozu-hara-j091-season','content'],
    ['note-shirozu-hara-j119-eco','content'], ['note-shirozu-hara-j161-season','content'],
  ],
};
export function readShirozuWording(directory = root) {
  const bytes = fs.readFileSync(path.join(directory, wordingFile));
  assert.equal(sha(bytes), wordingSeal, 'Shirozu wording sealed fixture');
  const f = JSON.parse(bytes);
  assert.equal(f.baseCommit, '98fa15cbc3163cf33ec551d0658715373f29bea8');
  assert.equal(f.baseTree, '3348f294f1dbc9bcb562671f17c9001657b1e4ce');
  assert.deepEqual(Object.keys(f.tables).sort(), Object.keys(wordingExpected).sort());
  const ledger = readButterflyLarvaeAudit(directory), h = ledger.concurrent_h630, n = ledger.tables.general_notes;
  for (const [table, plan] of Object.entries(f.tables)) {
    const isHost = table === 'hostplants';
    assert.equal(plan.beforeSHA, isHost ? h.after_sha256 : n.after_sha256);
    assert.equal(plan.beforeRowsSHA, isHost ? h.after_rows_sha256 : n.after_rows_sha256);
    assert.equal(plan.rowCount, isHost ? ledger.tables.hostplants.after_count : n.after_count);
    assert.equal(plan.crlf, plan.rowCount + 1);
    assert.deepEqual(plan.changes.map(c => [c.id,c.column]), wordingExpected[table]);
    assert.equal(new Set(plan.changes.map(c => c.index)).size, plan.changes.length);
    for (const c of plan.changes) {
      assert.ok(c.index > 0 && c.index <= plan.rowCount);
      assert.equal(c.before.record_id, c.id);
      assert.deepEqual(c.after, {...c.before,[c.column]:c.after[c.column]});
      assert.notEqual(c.before[c.column], c.after[c.column]);
      assert.equal(sha(JSON.stringify(h630Canon(c.before))), c.rowBeforeSHA);
      assert.equal(sha(JSON.stringify(h630Canon(c.after))), c.rowAfterSHA);
      assert.equal(line(c.before), c.rawBeforeLine);
      assert.equal(line(c.after), c.rawAfterLine);
    }
  }
  assert.equal(f.tables.general_notes.changes.find(c => c.id === 'note-shirozu-hara-j091-season').rowAfterSHA,
    '7375a4fe79b28faf1f7d9292c03a17771e3c37a77be8fef408123d71a304e7fc');
  assert.equal(f.tables.general_notes.changes.at(-1).rowAfterSHA,
    '07cf5b33ae161128a21f1eb8dd7f5fc73b229926197f9daa74f79affdcd84834');
  return f;
}
let cachedWording;
const getWording = () => (cachedWording ??= readShirozuWording());
// The earlier withdrawal is part of an immutable source-audit ledger. Restore
// only the separately verified nonfeeding association, as an exact EOF append.
// The newer source-history projector must run before the wording projector.
const h006170File = 'data/source_audits/h006170-nonfeeding-restoration-2026-12-29.json';
const h006170Seal = '6bf20459f1ff33e10acba84356dfe223cd6166be5582676c202bdd77944e383a';
export function readH006170Restoration(directory = root) {
  const bytes = fs.readFileSync(path.join(directory, h006170File));
  assert.equal(sha(bytes), h006170Seal, 'H006170 sealed restoration fixture');
  const f = JSON.parse(bytes);
  assert.equal(f.baseCommit, '41ba4434b640a5bbf074dc062579a588438db7a9');
  assert.equal(f.baseTree, 'b2ec2cff40d638d5598622a29d96443fb257b7ea');
  const prior = readShirozuWording(directory).tables.hostplants;
  assert.equal(f.beforeRows, prior.rowCount);
  assert.equal(f.afterRows, f.beforeRows + 1);
  assert.equal(f.beforeCRLF, prior.crlf);
  assert.equal(f.afterCRLF, f.beforeCRLF + 1);
  assert.equal(f.beforeSHA, prior.afterSHA);
  assert.equal(f.beforeRowsSHA, prior.afterRowsSHA);
  const ledger = readButterflyLarvaeAudit(directory);
  const withdrawn = ledger.tables.hostplants.corrections.filter(c => c.before.record_id === 'hostplant-006170');
  assert.equal(withdrawn.length, 1);
  assert.deepEqual(f.oldWithdrawal, withdrawn[0]);
  assert.equal(f.oldWithdrawal.decision, 'withdraw');
  assert.equal(f.lastBeforeID, ledger.tables.hostplants.additions.at(-1).approved_content.record_id);
  assert.equal(f.oldWithdrawal.before.insect_id, 'species-20365');
  assert.equal(f.oldWithdrawal.before.plant_name, 'ササガヤ');
  assert.equal(f.oldWithdrawal.printed_page, '255');
  assert.deepEqual(f.row, {
    ...f.oldWithdrawal.before,
    observation_type: '摂食未確認',
    notes: '幼虫を発見 / この記録には摂食の記述はない（白水2006 p.255）',
  });
  assert.equal(f.rowAfterSHA, '3bc30ec6a7c1ccaf8f05172ee76175b9666cecdd43238b3b9063708c2d7f267e');
  assert.equal(sha(JSON.stringify(h630Canon(f.row))), f.rowAfterSHA);
  assert.equal(line(f.row), f.rawAppendLine);
  return f;
}
let cachedH006170;
const getH006170 = () => (cachedH006170 ??= readH006170Restoration());
// Exact H324/H056 successor: the immutable prior source guards see only the
// verified predecessor. A new state gate checks both table mirrors together.
const h324h056File = 'data/source_audits/h324-h056-correction-2026-12-30.json';
const h324h056Seal = '11164daf999195716c5a9bae892a9b6a29993d8ac41d5174067c24d35e4bbb92';
export function readH324H056(directory = root) {
  const raw = fs.readFileSync(path.join(directory, h324h056File));
  assert.equal(sha(raw), h324h056Seal, 'H324/H056 sealed source fixture');
  const fixture = JSON.parse(raw);
  assert.equal(fixture.conditionalPredecessorTree, '45d6e3c6f8648df5f98beaedfbd9a11b3cb4a7a4');
  const {insects:i,hostplants:h} = fixture.tables;
  assert.equal(i.beforeRow.insect_id,'species-H324');
  assert.deepEqual(i.afterRow,{...i.beforeRow,tribe:'Luperini',tribe_jp:''});
  assert.equal(h.beforeRow.record_id,'host-akiyama1981-H056-ezonomitsumotoso');
  assert.deepEqual(h.afterRow,{...h.beforeRow,notes:h.beforeRow.notes.replace('1979年','1980年')});
  assert.equal(h.rawBeforeSHA,getH006170().afterSHA);
  assert.equal(h.rowsBeforeSHA,getH006170().afterRowsSHA);
  for (const c of [i,h]) {
    assert.equal(c.physicalIndex0,c.rowIndex0+1);
    assert.equal(c.crlf,c.rowCount+1);
    assert.equal(sha(c.lineBefore),c.lineBeforeSHA);assert.equal(sha(c.lineAfter),c.lineAfterSHA);
    assert.equal(sha(JSON.stringify(h630Canon(c.beforeRow))),c.oldKey[2]);
    assert.equal(sha(JSON.stringify(h630Canon(c.afterRow))),c.newKey[2]);
  }
  return fixture;
}
let cachedH324H056;
const getH324H056 = () => (cachedH324H056 ??= readH324H056());
const h324h056Table = file => /^(?:normalized_data|public)\/(insects|hostplants)\.csv$/.exec(file)?.[1];
// Project the most recent exact role corrections before any older history.
const winter5File='data/source_audits/winter5-role-corrections-2026-12-30.json';
const winter5Seal='7bde88f03fca9e4aa98de6d8dd21c1b848428ebe411f2946a4328f8409752b21';
export function readWinter5(directory=root) {
  const raw=fs.readFileSync(path.join(directory,winter5File));
  assert.equal(sha(raw),winter5Seal,'Winter5 sealed source fixture');
  const f=JSON.parse(raw);
  assert.equal(f.conditionalPredecessorTree,'4a190f0095565ea4a6822b5d344d76a1c6d3db82');
  assert.equal(f.beforeSHA,getH324H056().tables.hostplants.rawAfterSHA);
  assert.equal(f.beforeRowsSHA,getH324H056().tables.hostplants.rowsAfterSHA);
  assert.equal(f.rowCount,22305);assert.equal(f.crlf,22306);
  assert.deepEqual(f.changes.map(c=>c.oldRow.record_id),['record-007794','record-007795','record-007796','record-007923','hostplant-004288']);
  for(const [i,c] of f.changes.entries()){
    assert.deepEqual(Object.keys(c.oldRow).filter(k=>c.oldRow[k]!==c.newRow[k]),['observation_type','notes']);
    assert.equal(c.oldRow.observation_type,'野外（国内）');assert.equal(c.newRow.observation_type,i<3?'摂食未確認':'文献');
    assert.equal(c.oldRow.insect_id,i<3?'species-6028':'species-6113');
    assert.equal(sha(c.rawBeforeLine),c.physicalHashes[0]);assert.equal(sha(c.rawAfterLine),c.physicalHashes[1]);
    assert.equal(line(c.oldRow),c.rawBeforeLine);assert.equal(line(c.newRow),c.rawAfterLine);
    assert.equal(sha(JSON.stringify(h630Canon(c.oldRow))),c.oldKey[2]);
    assert.equal(sha(JSON.stringify(h630Canon(c.newRow))),c.newKey[2]);
  }
  return f;
}
let cachedWinter5;
const getWinter5=()=> (cachedWinter5??=readWinter5());
// The exact two-source-record successor and its single new book entry are
// projected together for validation against every immutable predecessor.
const esakiiFile='data/source_audits/esakii-inoue1982-2026-12-30.json';
const esakiiSeal='db2a12d4c6b5c42998c5ebb489c7b4dc7ca003ed08b58612e414e18a84069125';
export function readEsakii(directory=root){
  const raw=fs.readFileSync(path.join(directory,esakiiFile));
  assert.equal(sha(raw),esakiiSeal,'Esakii sealed source fixture');
  const f=JSON.parse(raw),h=f.host,b=f.bibliography;
  assert.equal(f.conditionalPredecessorTree,'2431a2900a3510656b09a51e323ec154cf6581f3');
  assert.equal(h.beforeSHA,getWinter5().afterSHA);assert.equal(h.beforeRowsSHA,getWinter5().afterRowsSHA);
  assert.equal(h.beforeRows,22305);assert.equal(h.afterRows,22307);assert.equal(h.beforeCRLF,22306);assert.equal(h.afterCRLF,22308);
  assert.deepEqual(h.candidates.map(c=>c.row.record_id),['host-inoue1982-4389-01','host-inoue1982-4389-02']);
  assert.deepEqual(h.candidates.map(c=>[c.row.insect_id,c.row.plant_name,c.row.observation_type,c.row.plant_part,c.row.life_stage]),[
    ['species-4389','センニンソウ','摂食未確認','蕾','幼虫'],['species-4389','タラノキ','文献','花','幼虫']]);
  for(const c of h.candidates){assert.equal(sha(JSON.stringify(h630Canon(c.row))),c.key);assert.equal(line(c.row),c.rawAppendLine);assert.equal(c.row.reference,'日本産蛾類大図鑑 第1巻 p. 514');}
  assert.equal(b.file,'src/utils/bibliographySupplement.js');assert.equal(b.beforeSHA,getAudit().bibliography.after_sha256);
  assert.equal(b.appendObject.key,'inoue-et-al-1982-moths-japan-1');assert.deepEqual(b.appendObject.pageLinks,{'p. 514':'https://dl.ndl.go.jp/pid/12602181/1/261'});
  assert.deepEqual(JSON.parse(b.rawAppend.trim().slice(0,-1)),b.appendObject);
  return f;
}
let cachedEsakii;
const getEsakii=()=> (cachedEsakii??=readEsakii());
// Single original-scan collection correction; exact inverse precedes the
// Esakii append and every older history projector.
const h913375File='data/source_audits/h913375-nonfeeding-2026-12-30.json';
const h913375Seal='0ef3c6f1388a1c24329561ed620c73c80942b788e7f00d414e67536c22146aa3';
export function readH913375(directory=root){
  const raw=fs.readFileSync(path.join(directory,h913375File));assert.equal(sha(raw),h913375Seal,'H913375 sealed source fixture');
  const f=JSON.parse(raw);assert.equal(f.conditionalPredecessorTree,'a4f2754370d2311ddacbf548e598362d7062a489');
  const prev=getEsakii().host;assert.equal(f.beforeSHA,prev.afterSHA);assert.equal(f.beforeRowsSHA,prev.afterRowsSHA);assert.equal(f.count,prev.afterRows);assert.equal(f.crlf,prev.afterCRLF);
  assert.equal(f.beforeRow.record_id,'hostplant-913375');assert.equal(f.beforeRow.insect_id,'species-4485');
  assert.equal(f.beforeRow.observation_type,'野外（国内）');assert.equal(f.afterRow.observation_type,'摂食未確認');
  assert.deepEqual(Object.keys(f.beforeRow).filter(k=>f.beforeRow[k]!==f.afterRow[k]),['observation_type','notes']);
  assert.equal(sha(JSON.stringify(h630Canon(f.beforeRow))),f.oldKey[2]);assert.equal(sha(JSON.stringify(h630Canon(f.afterRow))),f.newKey[2]);
  assert.equal(line(f.beforeRow),f.beforeLine);assert.equal(line(f.afterRow),f.afterLine);
  assert.equal(sha(f.beforeLine),f.beforeLineSHA);assert.equal(sha(f.afterLine),f.afterLineSHA);assert.equal(f.physicalIndex,f.rowIndex+1);
  return f;
}
let cachedH913375;
const getH913375=()=> (cachedH913375??=readH913375());
export function projectH913375Raw(file,input,{strict=false}={}){
  input=projectCryptocephalusScopeRaw(file,input);
  if(tableName(file)!=='hostplants')return input;
  const f=getH913375(),hash=sha(input);if(hash===f.beforeSHA)return input;
  if(hash!==f.afterSHA){if(strict)throw Error('Unexpected exact H913375 successor bytes');return input;}
  const lines=textRows(input.toString('utf8'));assert.equal(lines.length,f.count+1);assert.equal((input.toString('utf8').match(/\r\n/g)||[]).length,f.crlf);
  assert.equal(lines[f.physicalIndex],f.afterLine);lines[f.physicalIndex]=f.beforeLine;
  const prior=lines.join('');assert.equal(sha(prior),f.beforeSHA);return Buffer.isBuffer(input)?Buffer.from(prior):prior;
}
export function projectH913375Rows(input,table,{strict=false}={}){
  input=projectCryptocephalusScopeRows(input,table);
  if(table!=='hostplants')return input;
  const f=getH913375();
  if(!strict&&(input.length!==f.count||!isDeepStrictEqual(input[f.rowIndex],f.afterRow)))return input;
  const hash=digestRows(input);if(input.length===f.count&&hash===f.beforeRowsSHA)return input;
  if(input.length!==f.count||hash!==f.afterRowsSHA){if(strict)throw Error('Unexpected exact H913375 successor rows');return input;}
  const prior=[...input];assert.deepEqual(prior[f.rowIndex],f.afterRow);prior[f.rowIndex]=f.beforeRow;
  assert.equal(digestRows(prior),f.beforeRowsSHA);return prior;
}
export function verifyH913375State(read,{requireAfter=true}={}){
  const f=getH913375(),raw=read('normalized_data/hostplants.csv'),mirror=read('public/hostplants.csv');
  assert.ok(Buffer.isBuffer(raw)&&Buffer.isBuffer(mirror)&&raw.equals(mirror),'H913375 mirror mismatch');
  const hash=sha(projectCryptocephalusScopeRaw('normalized_data/hostplants.csv',raw)),state=hash===f.afterSHA?'after':hash===f.beforeSHA?'before':null;
  assert.ok(state,'Unexpected exact H913375 state');if(requireAfter)assert.equal(state,'after');
  verifyEsakiiState(file=>projectH913375Raw(file,read(file),{strict:true}));
  return state;
}

export function projectEsakiiRaw(file,input,{strict=false}={}){
  input=projectCryptocephalusScopeRaw(file,input);
  const host=tableName(file)==='hostplants',bib=file==='src/utils/bibliographySupplement.js';
  if(!host&&!bib)return input;
  if(host)input=projectH913375Raw(file,input);
  const f=getEsakii(),p=host?f.host:f.bibliography,hash=sha(input);
  if(hash===p.beforeSHA)return input;
  if(hash!==p.afterSHA){if(strict)throw Error('Unexpected exact Esakii successor bytes: '+file);return input;}
  const text=input.toString('utf8');let prior;
  if(host){
    const lines=textRows(text);assert.equal(lines.length,p.afterRows+1);assert.equal((text.match(/\r\n/g)||[]).length,p.afterCRLF);
    const suffix=p.candidates.map(c=>c.rawAppendLine).join('');assert.ok(text.endsWith(suffix));
    assert.ok(lines.at(-3).startsWith(p.lastBeforeID+','));
    prior=text.slice(0,-suffix.length);
  }else{
    const suffix=p.rawAppend+'];\n';assert.ok(text.endsWith(suffix));prior=text.slice(0,-suffix.length)+'];\n';
  }
  assert.equal(sha(prior),p.beforeSHA);return Buffer.isBuffer(input)?Buffer.from(prior):prior;
}
export function projectEsakiiRows(input,table,{strict=false}={}){
  input=projectCryptocephalusScopeRows(input,table);
  if(table!=='hostplants')return input;
  input=projectH913375Rows(input,table);
  const h=getEsakii().host;
  if(!strict&&(input.length!==h.afterRows||!h.candidates.every((c,i)=>isDeepStrictEqual(input[h.beforeRows+i],c.row))))return input;
  const hash=digestRows(input);if(input.length===h.beforeRows&&hash===h.beforeRowsSHA)return input;
  if(input.length!==h.afterRows||hash!==h.afterRowsSHA){if(strict)throw Error('Unexpected exact Esakii successor rows');return input;}
  for(const [i,c] of h.candidates.entries())assert.deepEqual(input[h.beforeRows+i],c.row);
  const prior=input.slice(0,h.beforeRows);assert.equal(digestRows(prior),h.beforeRowsSHA);return prior;
}
export function verifyEsakiiState(read,{requireAfter=true}={}){
  const f=getEsakii(),host=read('normalized_data/hostplants.csv'),mirror=read('public/hostplants.csv'),bib=read(f.bibliography.file);
  assert.ok(Buffer.isBuffer(host)&&Buffer.isBuffer(mirror)&&host.equals(mirror),'Esakii host mirror mismatch');
  const state=(raw,p)=>sha(raw)===p.afterSHA?'after':sha(raw)===p.beforeSHA?'before':null;
  const h=state(projectH913375Raw('normalized_data/hostplants.csv',host),f.host),b=state(bib,f.bibliography);assert.ok(h&&b,'Unexpected exact Esakii state');assert.equal(h,b,'Mixed Esakii state');
  if(requireAfter)assert.equal(h,'after');verifyWinter5State(file=>projectEsakiiRaw(file,read(file),{strict:true}));return h;
}

// The exact I21542 classification successor is projected only for historical
// source checks. It must never rewrite an unsealed or partially edited table.
const i21542File='data/source_audits/i21542-tribe-correction-2026-12-30.json';
const i21542Seal='a47f4f32f6ac08883f257e689548493ee18e0128f595e6f4aef65be2f41eb648';
const i21542Table=file=>/^(?:normalized_data|public)\/insects\.csv$/.test(file);
export function readI21542(directory=root) {
  const raw=fs.readFileSync(path.join(directory,i21542File));
  assert.equal(sha(raw),i21542Seal,'I21542 sealed source fixture');
  const f=JSON.parse(raw);
  assert.equal(f.conditionalPredecessorTree,'bda086865324059f8dcd8eb0279cfd8043c2eee3');
  assert.equal(f.id,'species-21542');assert.equal(f.beforeRow.tribe,'Tuberolachnini');
  assert.deepEqual(f.afterRow,{...f.beforeRow,tribe:'Miyalachnini'});
  assert.equal(f.beforeSHA,getH324H056().tables.insects.rawAfterSHA);
  assert.equal(f.beforeRowsSHA,getH324H056().tables.insects.rowsAfterSHA);
  assert.equal(f.rowCount,10069);assert.equal(f.crlf,f.rowCount+1);
  assert.equal(f.physicalIndex0,f.rowIndex0+1);
  assert.equal(sha(f.lineBefore),f.lineBeforeSHA);assert.equal(sha(f.lineAfter),f.lineAfterSHA);
  assert.equal(line(f.beforeRow),f.lineBefore);assert.equal(line(f.afterRow),f.lineAfter);
  assert.equal(sha(JSON.stringify(h630Canon(f.beforeRow))),f.oldKey[2]);
  assert.equal(sha(JSON.stringify(h630Canon(f.afterRow))),f.newKey[2]);
  return f;
}
let cachedI21542;
const getI21542=()=>cachedI21542??=readI21542();
// The eleven Spilomelinae rank corrections are independently sealed. A
// projected view is permitted only on complete exact matching postimages.
const i6File='data/source_audits/i6-spilomelinae-correction-2026-12-30.json';
const i6Seal='0ae6c5ac423d4c9fd71012fc835e271df9a1446218984a30a762960d20739f49';
export function readI6(directory=root) {
 const raw=fs.readFileSync(path.join(directory,i6File));assert.equal(sha(raw),i6Seal,'I6 sealed source fixture');
 const f=JSON.parse(raw);assert.equal(f.conditionalPredecessorTree,'ca64c85eb2afd019da3b28aa9e562bc09d96a948');
 assert.equal(f.beforeSHA,getI21542().afterSHA);assert.equal(f.beforeRowsSHA,getI21542().afterRowsSHA);
 assert.equal(f.rowCount,10069);assert.equal(f.crlf,10070);assert.deepEqual(f.changes.map(c=>c.id),
 ['species-3334','species-3385','species-3387','species-3390','species-3391','species-3394','species-3395','species-3396','species-3397','species-3398','species-3399']);
 for(const [i,c] of f.changes.entries()){
  assert.equal(c.beforeRow.insect_id,c.id);
  assert.deepEqual(c.afterRow,{...c.beforeRow,subfamily:'Spilomelinae',subfamily_jp:'ヒゲナガノメイガ亜科',tribe:i===0?'Margaroniini':'Herpetogrammatini',tribe_jp:''});
  assert.equal(c.physicalIndex0,c.rowIndex0+1);assert.equal(sha(c.beforeLine),c.beforeLineSHA);assert.equal(sha(c.afterLine),c.afterLineSHA);
  assert.equal(line(c.beforeRow),c.beforeLine);assert.equal(line(c.afterRow),c.afterLine);
  assert.equal(sha(JSON.stringify(h630Canon(c.beforeRow))),c.oldKey[2]);assert.equal(sha(JSON.stringify(h630Canon(c.afterRow))),c.newKey[2]);
 }
 return f;
}
let cachedI6;
const getI6=()=>cachedI6??=readI6();
export function projectI6Raw(file,input,{strict=false}={}){
  input=projectCryptocephalusScopeRaw(file,input);
 if(!i21542Table(file))return input;
 const f=getI6(),hash=sha(input);if(hash===f.beforeSHA)return input;
 if(hash!==f.afterSHA){if(strict)throw Error('Unexpected exact I6 successor bytes');return input;}
 const lines=textRows(input.toString('utf8'));assert.equal(lines.length,f.rowCount+1);assert.equal((input.toString('utf8').match(/\r\n/g)||[]).length,f.crlf);
 for(const c of f.changes){assert.equal(lines[c.physicalIndex0],c.afterLine);lines[c.physicalIndex0]=c.beforeLine;}
 const prior=lines.join('');assert.equal(sha(prior),f.beforeSHA);return Buffer.isBuffer(input)?Buffer.from(prior):prior;
}
export function projectI6Rows(input,table,{strict=false}={}){
  input=projectCryptocephalusScopeRows(input,table);
 if(table!=='insects')return input;
 const f=getI6();
 if(!strict&&(input.length!==f.rowCount||!f.changes.every(c=>isDeepStrictEqual(input[c.rowIndex0],c.afterRow))))return input;
 const hash=digestRows(input);if(input.length===f.rowCount&&hash===f.beforeRowsSHA)return input;
 if(input.length!==f.rowCount||hash!==f.afterRowsSHA){if(strict)throw Error('Unexpected exact I6 successor rows');return input;}
 const prior=[...input];for(const c of f.changes){assert.deepEqual(prior[c.rowIndex0],c.afterRow);prior[c.rowIndex0]=c.beforeRow;}
 assert.equal(digestRows(prior),f.beforeRowsSHA);return prior;
}
export function verifyI6State(read,{requireAfter=true}={}){
 const f=getI6(),raw=read('normalized_data/insects.csv'),mirror=read('public/insects.csv');
 assert.ok(Buffer.isBuffer(raw)&&Buffer.isBuffer(mirror)&&raw.equals(mirror),'I6 insect mirror mismatch');
 const hash=sha(projectCryptocephalusScopeRaw('normalized_data/insects.csv',raw)),state=hash===f.afterSHA?'after':hash===f.beforeSHA?'before':null;assert.ok(state,'Unexpected exact I6 state');
 if(requireAfter)assert.equal(state,'after');verifyI21542State(file=>projectI6Raw(file,read(file),{strict:true}));return state;
}
export function projectI21542Raw(file,input,{strict=false}={}) {
  input=projectCryptocephalusScopeRaw(file,input);
  if(!i21542Table(file))return input;
  input=projectI6Raw(file,input);
  const f=getI21542(),hash=sha(input);
  if(hash===f.beforeSHA)return input;
  if(hash!==f.afterSHA){if(strict)throw Error('Unexpected exact I21542 successor bytes');return input;}
  const lines=textRows(input.toString('utf8'));
  assert.equal(lines.length,f.rowCount+1);
  assert.equal((input.toString('utf8').match(/\r\n/g)||[]).length,f.crlf);
  assert.equal(lines[f.physicalIndex0],f.lineAfter);
  lines[f.physicalIndex0]=f.lineBefore;
  const prior=lines.join('');assert.equal(sha(prior),f.beforeSHA);
  return Buffer.isBuffer(input)?Buffer.from(prior):prior;
}
export function projectI21542Rows(input,table,{strict=false}={}) {
  input=projectCryptocephalusScopeRows(input,table);
  if(table!=='insects')return input;
  input=projectI6Rows(input,table);
  const f=getI21542();
  if(!strict&&(input.length!==f.rowCount||!isDeepStrictEqual(input[f.rowIndex0],f.afterRow)))return input;
  const hash=digestRows(input);
  if(input.length===f.rowCount&&hash===f.beforeRowsSHA)return input;
  if(input.length!==f.rowCount||hash!==f.afterRowsSHA){if(strict)throw Error('Unexpected exact I21542 successor rows');return input;}
  const prior=[...input];assert.deepEqual(prior[f.rowIndex0],f.afterRow);prior[f.rowIndex0]=f.beforeRow;
  assert.equal(digestRows(prior),f.beforeRowsSHA);return prior;
}
export function verifyI21542State(read,{requireAfter=true}={}) {
  const f=getI21542(),raw=read('normalized_data/insects.csv'),mirror=read('public/insects.csv');
  assert.ok(Buffer.isBuffer(raw)&&Buffer.isBuffer(mirror)&&raw.equals(mirror),'I21542 insect mirror mismatch');
  const hash=sha(projectI6Raw('normalized_data/insects.csv',raw)),state=hash===f.afterSHA?'after':hash===f.beforeSHA?'before':null;
  assert.ok(state,'Unexpected exact I21542 state');if(requireAfter)assert.equal(state,'after');
  verifyH913375State(file=>projectI21542Raw(file,read(file),{strict:true}));return state;
}

export function projectWinter5Raw(file,input,{strict=false}={}) {
  input=projectCryptocephalusScopeRaw(file,input);
  input=projectI21542Raw(file,input);
  if(tableName(file)!=='hostplants')return input;
  input=projectEsakiiRaw(file,input);
  const f=getWinter5(),hash=sha(input);
  if(hash===f.beforeSHA)return input;
  if(hash!==f.afterSHA){if(strict)throw Error('Unexpected exact Winter5 successor bytes');return input;}
  const lines=textRows(input.toString('utf8'));
  assert.equal(lines.length,f.rowCount+1);assert.equal((input.toString('utf8').match(/\r\n/g)||[]).length,f.crlf);
  for(const c of f.changes){assert.equal(lines[c.index],c.rawAfterLine);lines[c.index]=c.rawBeforeLine;}
  const prior=lines.join('');assert.equal(sha(prior),f.beforeSHA);
  return Buffer.isBuffer(input)?Buffer.from(prior):prior;
}
export function projectWinter5Rows(input,table,{strict=false}={}) {
  input=projectCryptocephalusScopeRows(input,table);
  input=projectI21542Rows(input,table);
  if(table!=='hostplants')return input;
  input=projectEsakiiRows(input,table);
  const f=getWinter5();
  if(!strict&&(input.length!==f.rowCount||!f.changes.every(c=>isDeepStrictEqual(input[c.index-1],c.newRow))))return input;
  const hash=digestRows(input);
  if(input.length===f.rowCount&&hash===f.beforeRowsSHA)return input;
  if(input.length!==f.rowCount||hash!==f.afterRowsSHA){if(strict)throw Error('Unexpected exact Winter5 successor rows');return input;}
  const prior=[...input];for(const c of f.changes){assert.deepEqual(prior[c.index-1],c.newRow);prior[c.index-1]=c.oldRow;}
  assert.equal(digestRows(prior),f.beforeRowsSHA);return prior;
}
export function verifyWinter5State(read,{requireAfter=true}={}) {
  const f=getWinter5(),raw=read('normalized_data/hostplants.csv'),mirror=read('public/hostplants.csv');
  assert.ok(Buffer.isBuffer(raw)&&Buffer.isBuffer(mirror)&&raw.equals(mirror),'Winter5 mirror mismatch');
  // Check the unprojected I mirrors before the I21542 inverse can hide a
  // mixed current/predecessor state from the earlier H324/H056 gate.
  const insects=read('normalized_data/insects.csv'),insectsMirror=read('public/insects.csv');
  assert.ok(Buffer.isBuffer(insects)&&Buffer.isBuffer(insectsMirror)&&insects.equals(insectsMirror),'Winter5 insect mirror mismatch');
  const hash=sha(projectEsakiiRaw('normalized_data/hostplants.csv',raw)),state=hash===f.afterSHA?'after':hash===f.beforeSHA?'before':null;
  assert.ok(state,'Unexpected exact Winter5 state');if(requireAfter)assert.equal(state,'after');
  verifyH324H056State(file=>projectWinter5Raw(file,read(file),{strict:true}));
  return state;
}

export function projectH324H056Raw(file,input,{strict=false}={}) {
  input=projectCryptocephalusScopeRaw(file,input);
  const table=h324h056Table(file);if (!table) return input;
  input=projectWinter5Raw(file,input);
  const f=getH324H056().tables[table], hash=sha(input);
  if(hash===f.rawBeforeSHA)return input;
  if(hash!==f.rawAfterSHA){if(strict)throw Error('Unexpected exact H324/H056 successor bytes: '+file);return input;}
  const lines=textRows(input.toString('utf8'));
  assert.equal(lines.length,f.rowCount+1);assert.equal(lines[f.physicalIndex0],f.lineAfter);
  assert.equal((input.toString('utf8').match(/\r\n/g)||[]).length,f.crlf);
  lines[f.physicalIndex0]=f.lineBefore;
  const prior=lines.join('');
  assert.equal(sha(prior),f.rawBeforeSHA);
  return Buffer.isBuffer(input)?Buffer.from(prior):prior;
}
export function projectH324H056Rows(input,table,{strict=false}={}) {
  input=projectCryptocephalusScopeRows(input,table);
  if(table!=='insects'&&table!=='hostplants')return input;
  input=projectWinter5Rows(input,table);
  const f=getH324H056().tables[table];
  if(!strict&&(input.length!==f.rowCount||!isDeepStrictEqual(input[f.rowIndex0],f.afterRow)))return input;
  const hash=digestRows(input);
  if(input.length===f.rowCount&&hash===f.rowsBeforeSHA)return input;
  if(input.length!==f.rowCount||hash!==f.rowsAfterSHA){if(strict)throw Error('Unexpected exact H324/H056 successor rows: '+table);return input;}
  const prior=[...input];assert.deepEqual(prior[f.rowIndex0],f.afterRow);prior[f.rowIndex0]=f.beforeRow;
  assert.equal(digestRows(prior),f.rowsBeforeSHA);
  return prior;
}
export function verifyH324H056State(read,{requireAfter=true}={}) {
  let state;
  for (const [t,f] of Object.entries(getH324H056().tables)) {
    const file='normalized_data/'+t+'.csv', raw=read(file), mirror=read('public/'+t+'.csv');
    assert.ok(Buffer.isBuffer(raw)&&Buffer.isBuffer(mirror)&&raw.equals(mirror),'H324/H056 mirror mismatch: '+t);
    const hash=sha(projectWinter5Raw(file,raw)), current=hash===f.rawAfterSHA?'after':hash===f.rawBeforeSHA?'before':null;
    assert.ok(current,'Unexpected exact H324/H056 state: '+t);
    if(state)assert.equal(current,state,'Mixed H324/H056 state');state=current;
  }
  if(requireAfter)assert.equal(state,'after');
  verifyH006170State(file=>projectH324H056Raw(file,read(file),{strict:true}));
  return state;
}

export function projectH006170Raw(file, input, { strict = false } = {}) {
  input=projectCryptocephalusScopeRaw(file,input);
  if (tableName(file) !== 'hostplants') return input;
  input = projectH324H056Raw(file,input);
  const f = getH006170(), hash = sha(input);
  if (hash === f.beforeSHA) return input;
  if (hash !== f.afterSHA) {
    if (strict) throw Error('Unexpected H006170 exact successor bytes');
    return input;
  }
  const text = input.toString('utf8'), lines = textRows(text);
  assert.equal(lines.length, f.afterRows + 1);
  assert.equal((text.match(/\r\n/g) || []).length, f.afterCRLF);
  assert.equal(lines.at(-1), f.rawAppendLine);
  assert.ok(lines.at(-2).startsWith(f.lastBeforeID + ','));
  const prior = text.slice(0, -f.rawAppendLine.length);
  assert.equal(sha(prior), f.beforeSHA);
  return Buffer.isBuffer(input) ? Buffer.from(prior) : prior;
}
export function projectH006170Rows(input, table, { strict = false } = {}) {
  input=projectCryptocephalusScopeRows(input,table);
  if (table !== 'hostplants') return input;
  input = projectH324H056Rows(input,table);
  const f = getH006170();
  if (!strict && (input.length !== f.afterRows || !isDeepStrictEqual(input.at(-1), f.row))) return input;
  const hash = digestRows(input);
  if (input.length === f.beforeRows && hash === f.beforeRowsSHA) return input;
  if (input.length !== f.afterRows || hash !== f.afterRowsSHA) {
    if (strict) throw Error('Unexpected H006170 exact successor rows');
    return input;
  }
  assert.deepEqual(input.at(-1), f.row);
  assert.equal(input.at(-2).record_id, f.lastBeforeID);
  const prior = input.slice(0, -1);
  assert.equal(digestRows(prior), f.beforeRowsSHA);
  return prior;
}
// Gate the current two mirrors and immutable post-wording notes together. A
// predecessor is accepted only when the caller explicitly requests that state.
export function verifyH006170State(read, { requireAfter = true } = {}) {
  const f = getH006170();
  const raw = read('normalized_data/hostplants.csv'), mirror = read('public/hostplants.csv');
  assert.ok(Buffer.isBuffer(raw) && Buffer.isBuffer(mirror) && raw.equals(mirror), 'H006170 mirror mismatch');
  const h = sha(projectH324H056Raw('normalized_data/hostplants.csv',raw)), state = h === f.afterSHA ? 'after' : h === f.beforeSHA ? 'before' : null;
  assert.ok(state, 'Unexpected H006170 exact state');
  if (requireAfter) assert.equal(state, 'after');
  verifyShirozuWordingState(file => projectH006170Raw(file, read(file), { strict: true }));
  return state;
}

export function projectShirozuWordingRaw(file, input, { strict = false } = {}) {
  input=projectCryptocephalusScopeRaw(file,input);
  const table = tableName(file);
  if (!table) return input;
  input = projectH006170Raw(file, input);
  const f = getWording().tables[table], hash = sha(input);
  if (hash === f.beforeSHA) return input;
  if (hash !== f.afterSHA) {
    if (strict) throw Error('Unexpected Shirozu wording exact successor bytes: ' + file);
    return input;
  }
  const text = input.toString('utf8'), lines = textRows(text);
  assert.equal(lines.length, f.rowCount + 1);
  assert.equal((text.match(/\r\n/g) || []).length, f.crlf);
  for (const c of f.changes) {
    assert.equal(lines[c.index], c.rawAfterLine, c.id);
    lines[c.index] = c.rawBeforeLine;
  }
  const prior = lines.join('');
  assert.equal(sha(prior), f.beforeSHA);
  return Buffer.isBuffer(input) ? Buffer.from(prior) : prior;
}
export function projectShirozuWordingRows(input, table, { strict = false } = {}) {
  input=projectCryptocephalusScopeRows(input,table);
  if (!Object.hasOwn(wordingExpected,table)) return input;
  input = projectH006170Rows(input, table);
  const f = getWording().tables[table];
  if (!strict && (input.length !== f.rowCount ||
    !f.changes.every(c => isDeepStrictEqual(input[c.index-1],c.after)))) return input;
  const hash = digestRows(input);
  if (input.length === f.rowCount && hash === f.beforeRowsSHA) return input;
  if (input.length !== f.rowCount || hash !== f.afterRowsSHA) {
    if (strict) throw Error('Unexpected Shirozu wording exact successor rows: ' + table);
    return input;
  }
  const prior = [...input];
  for (const c of f.changes) {
    assert.deepEqual(prior[c.index-1],c.after);
    prior[c.index-1] = c.before;
  }
  assert.equal(digestRows(prior),f.beforeRowsSHA);
  return prior;
}
// File-level projections are independent so historical callers can accept old
// snapshots. The current-state gate separately rejects any mixed two-table
// state, including a normalized/public mismatch.
export function verifyShirozuWordingState(read, { requireAfter = true } = {}) {
  let state;
  for (const [table,f] of Object.entries(getWording().tables)) {
    const raw = read('normalized_data/' + table + '.csv');
    const mirror = read('public/' + table + '.csv');
    assert.ok(Buffer.isBuffer(raw) && Buffer.isBuffer(mirror) && raw.equals(mirror),
      'Shirozu wording mirror mismatch: ' + table);
    const hash = sha(projectCryptocephalusScopeRaw('normalized_data/'+table+'.csv',raw)), current = hash === f.afterSHA ? 'after' : hash === f.beforeSHA ? 'before' : null;
    assert.ok(current,'Unexpected Shirozu wording state: ' + table);
    if (state) assert.equal(current,state,'Mixed Shirozu wording table state');
    state = current;
  }
  if (requireAfter) assert.equal(state,'after');
  return state;
}

function bibliographyText() {
  return getAudit().bibliography.entries.map(entry => '  {\n' +
    Object.entries(entry).map(([key, value]) => '    ' + key + ': ' +
      (Array.isArray(value) ? '[' + value.map(v => JSON.stringify(v)).join(', ') + ']' : JSON.stringify(value)) +
      ',\n').join('') + '  },\n').join('');
}

// The earlier audits verify the exact bytes they originally reviewed. Only a
// complete, sealed successor may be projected. No historical view is published.
export function beforeButterflyLarvaeRaw(file, input, { strict = false } = {}) {
  input=projectCryptocephalusScopeRaw(file,input);
  if (!tableName(file) && file !== 'src/utils/bibliographySupplement.js') return input;
  input = projectShirozuWordingRaw(file, projectEsakiiRaw(file,input));
  input = projectH630PartRaw(file, input);
  const audit = getAudit();
  const bib = file === audit.bibliography.file;
  const plan = bib ? audit.bibliography : audit.tables[tableName(file)];
  if (!plan) return input;
  const hash = sha(input);
  if (hash === plan.before_sha256) return input;
  if (hash !== plan.after_sha256) {
    if (strict) throw Error('Unexpected butterfly source bytes: ' + file);
    return input;
  }
  const text = input.toString('utf8');
  let previous;
  if (bib) {
    const bytes = bibliographyText() + '];\n';
    assert.ok(text.endsWith(bytes));
    previous = text.slice(0, -bytes.length) + '];\n';
  } else {
    const appended = suffix(plan);
    assert.ok(text.endsWith(appended));
    const lines = textRows(text.slice(0, -appended.length));
    for (const edit of plan.corrections) {
      if (edit.decision === 'withdraw') lines.splice(edit.index, 0, edit.raw_before);
      else {
        assert.equal(lines[edit.index], line(edit.approved_content));
        lines[edit.index] = edit.raw_before;
      }
    }
    previous = lines.join('');
  }
  assert.equal(sha(previous), plan.before_sha256, 'Unexpected butterfly source predecessor: ' + file);
  return Buffer.isBuffer(input) ? Buffer.from(previous) : previous;
}

export function beforeButterflyLarvaeRows(input, table, { strict = false } = {}) {
  input=projectCryptocephalusScopeRows(input,table);
  if (table !== 'hostplants' && table !== 'general_notes') return input;
  input = projectShirozuWordingRows(input, table);
  input = projectH630PartRows(input, table);
  const plan = getAudit().tables[table];
  if (!plan) return input;
  if (input.length !== plan.after_count) {
    if (strict) assert.ok(input.length === plan.before_count &&
      digestRows(input) === plan.before_rows_sha256, 'Unexpected butterfly source prior rows: ' + table);
    return input;
  }
  const end = input.length - plan.additions.length;
  if (!plan.additions.every((x, i) => isDeepStrictEqual(x.approved_content, input[end + i])) ||
      digestRows(input) !== plan.after_rows_sha256) {
    if (strict) throw Error('Unexpected butterfly source successor rows: ' + table);
    return input;
  }
  const previous = input.slice(0, end);
  for (const edit of plan.corrections) {
    const idx = edit.index - 1;
    if (edit.decision === 'withdraw') previous.splice(idx, 0, edit.before);
    else {
      assert.deepEqual(previous[idx], edit.approved_content);
      previous[idx] = edit.before;
    }
  }
  assert.equal(digestRows(previous), plan.before_rows_sha256);
  return previous;
}

function objects(bytes) {
  const { header, records } = parseCsv(bytes.toString('utf8'));
  return records.slice(1).map(({ fields }) => Object.fromEntries(header.map((key, i) => [key, fields[i]])));
}

export function verifyButterflyLarvaeLedger(ledger, taxa) {
  const items = new Map(ledger.items.map(x => [x.item, x]));
  assert.equal(items.size, 243);
  const accounts = ledger.items.flatMap(x => x.account ? [x.account.number] : []);
  assert.deepEqual(accounts.sort((a, b) => a - b), Array.from({ length: 196 }, (_, i) => i + 1));
  const used = new Set();
  const ids = new Set();
  for (const [table, plan] of Object.entries(ledger.tables)) {
    for (const change of [...plan.additions, ...plan.corrections]) {
      const item = items.get(change.item);
      const row = change.approved_content;
      assert.equal(item.decision, 'include');
      assert.ok(change.printed_page && change.pdf_page > 0);
      const taxon = item.site_taxon;
      const current = taxa.get(taxon.id);
      assert.equal(current.japanese_name, taxon.name);
      assert.equal(current.scientific_name, taxon.scientific_name);
      if (change.before) {
        assert.equal(change.source, 'guide2006');
        assert.equal(change.before.insect_id, taxon.id);
        assert.equal(change.before.reference, ledger.sources[2].title);
        assert.ok(item.second_source?.reason || item.review);
        assert.equal(change.pdf_page, Math.floor((Number(change.printed_page) + 4) / 2));
        if (change.evidence) {
          assert.equal(item.second_source.page, Number(change.printed_page));
          assert.ok(item.second_source.check.includes(change.before.plant_name));
          assert.ok(item.second_source.reason.includes(change.evidence));
        }
        if (row) {
          for (const k of ['insect_id', 'record_id', 'reference', 'plant_name']) {
            assert.equal(row[k], change.before[k]);
          }
          if (row.plant_family !== change.before.plant_family) {
            assert.equal(change.before.record_id, 'hostplant-004791');
            assert.equal(change.before.plant_family, '');
            assert.equal(row.plant_family, 'ミカン科');
          }
        }
      }
      if (change.decision === 'withdraw') {
        assert.ok(change.before && !row);
        continue;
      }
      assert.ok(change.decision === 'include' && row?.record_id && !ids.has(row.record_id));
      assert.equal(row.insect_id, taxon.id);
      used.add(change.item);
      ids.add(row.record_id);
      const guide = change.source === 'guide2006';
      const source = ledger.sources[guide ? 2 : change.volume - 1];
      if (guide) {
        assert.equal(change.pdf_page, Math.floor((Number(change.printed_page) + 4) / 2));
        if (!change.before) {
          assert.equal(item.second_source.page, Number(change.printed_page));
          assert.ok(item.second_source.check.includes(row.plant_name));
        }
      } else {
        const { volume, printed_page, frame, pdf_start, pdf_page } = change;
        const reference = change.origin === 'account' ? item.account : change.origin === 'plate61' ?
          { volume: 2, printed_page: '6', frame: 7, pdf_start: 5, pdf_page: 3 } : item.tables.at(-1);
        assert.equal(frame, pdf_start + pdf_page - 1);
        for (const [k, v] of Object.entries({ volume, printed_page, frame, pdf_start, pdf_page })) {
          assert.equal(reference[k], v, row.record_id + ' ' + k);
        }
      }
      if (table === 'general_notes') {
        assert.ok(row.content.trim() && ['生態情報', '出現時期'].includes(row.note_type));
        assert.equal(row.reference, source.title);
        assert.equal(row.page, change.printed_page);
        assert.equal(row.year, String(source.year));
      } else {
        assert.ok(row.plant_name && row.plant_family);
        assert.equal(row.life_stage, row.observation_type === '産卵植物' ? '卵' : '幼虫');
        const page = (change.printed_page.includes('–') ? ' pp. ' : ' p. ') + change.printed_page;
        assert.equal(row.reference, source.title + (change.before ? '' : page));
      }
    }
  }
  for (const item of ledger.items) {
    assert.equal(used.has(item.item), item.decision === 'include');
    if (!used.has(item.item)) assert.ok(item.review);
  }
}
// Check every input and postimage before writing even the first file. The
// command accepts either the exact predecessor or this already applied state.
export function checkButterflyLarvae(write = false, directory = root) {
  const actualRead = file => fs.readFileSync(path.join(directory, file));
  const scope=readCryptocephalusScope();
  const isCurrent=Object.entries(scope.tables).some(([t,f])=>['normalized_data','public'].some(dir=>sha(actualRead(dir+'/'+t+'.csv'))===f.afterSHA));
  if(isCurrent)verifyCryptocephalusScopeState(actualRead);
  const read = file => projectCryptocephalusScopeRaw(file,actualRead(file));
  const ledger = readButterflyLarvaeAudit(directory);
  const taxa = objects(read('normalized_data/insects.csv'));
  verifyButterflyLarvaeLedger(ledger, new Map(taxa.map(x => [x.insect_id, x])));
  const wording = getWording(), restoration = getH006170();
  const latestI6=getI6();
  if(['normalized_data','public'].some(dir=>sha(read(dir+'/insects.csv'))===latestI6.afterSHA))verifyI6State(read);
  const latestI21542=getI21542();
  if(['normalized_data','public'].some(dir=>sha(read(dir+'/insects.csv'))===latestI21542.afterSHA))verifyI21542State(read);
  const latestH913375=getH913375();
  if(['normalized_data','public'].some(dir=>sha(read(dir+'/hostplants.csv'))===latestH913375.afterSHA))verifyH913375State(read);
  const latestEsakii = getEsakii();
  if(['normalized_data','public'].some(dir=>sha(read(dir+'/hostplants.csv'))===latestEsakii.host.afterSHA)||sha(read(latestEsakii.bibliography.file))===latestEsakii.bibliography.afterSHA)verifyEsakiiState(read);
  const latestWinter = getWinter5();
  if(['normalized_data','public'].some(dir=>sha(read(dir+'/hostplants.csv'))===latestWinter.afterSHA)) verifyWinter5State(read);
  const currentCorrection = getH324H056().tables;
  if (Object.entries(currentCorrection).some(([t,f]) => ['normalized_data','public'].some(dir=>sha(read(dir+'/'+t+'.csv'))===f.rawAfterSHA))) verifyH324H056State(read);
  const latestHost = ['normalized_data/hostplants.csv', 'public/hostplants.csv'].some(
    file => [restoration.beforeSHA, restoration.afterSHA].includes(sha(read(file))));
  if (latestHost || ['normalized_data/general_notes.csv', 'public/general_notes.csv'].some(
    file => sha(read(file)) === wording.tables.general_notes.afterSHA)) verifyH006170State(read);
  const pending = [];
  for (const [table, plan] of Object.entries(ledger.tables)) {
    const file = 'normalized_data/' + table + '.csv';
    const current = read(file);
    const previous = beforeButterflyLarvaeRaw(file, current, { strict: true });
    const lines = textRows(previous.toString('utf8'));
    assert.equal(lines.length, plan.before_count + 1);
    for (const edit of [...plan.corrections].reverse()) {
      assert.equal(lines[edit.index], edit.raw_before, edit.before.record_id);
      if (edit.decision === 'withdraw') lines.splice(edit.index, 1);
      else lines[edit.index] = line(edit.approved_content);
    }
    const result = lines.join('') + suffix(plan);
    assert.equal(sha(result), plan.after_sha256);
    const rows = objects(result);
    assert.equal(new Set(rows.map(r => r.record_id)).size, plan.after_count);
    const priorRows = beforeButterflyLarvaeRows(rows, table, { strict: true });
    for (const change of plan.corrections) assert.deepEqual(priorRows[change.index - 1], change.before);
    const publication = table === 'hostplants' ? withH630Correction(result) : result;
    if (!projectShirozuWordingRaw(file, current).equals(Buffer.from(publication))) pending.push({ file, result: publication });
  }
  const bib = ledger.bibliography;
  const current = read(bib.file);
  const prior = beforeButterflyLarvaeRaw(bib.file, current, { strict: true }).toString('utf8');
  assert.ok(prior.endsWith('];\n'));
  const result = prior.slice(0, -3) + bibliographyText() + '];\n';
  assert.equal(sha(result), bib.after_sha256);
  if (sha(projectEsakiiRaw(bib.file,current)) !== bib.after_sha256) pending.push({ file: bib.file, result });
  if (!write) assert.deepEqual(pending.map(p => p.file), [], '原色日本蝶類幼虫大図鑑の変更が未適用です');
  for (const update of pending) fs.writeFileSync(path.join(directory, update.file), update.result);
  return pending.map(p => p.file);
}
