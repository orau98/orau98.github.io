import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import Papa from 'papaparse';
import { collectGeneralNoteIssues } from './generalNoteQuality.mjs';

const SHA256 = '2d43d946c5df4bd6308e86f583753efc55ebffa1f5d470044c820e2cec599f9e';
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');

function readReview(root) {
  const raw = fs.readFileSync(path.join(root, 'data/source_audits/winter-note-recheck-2026-12-15.json'));
  if (sha(raw) !== SHA256) throw new Error('Winter-note recheck SHA-256 mismatch');
  return JSON.parse(raw.toString('utf8'));
}
const hashNote = (row) => sha(JSON.stringify(row, Object.keys(row).sort()));
const FOLLOWING_SHA = 'a98c50bb0106c24678f58d1303d65910968978ec37d7b48b215b15fed667f7c1';
function followingWinterEdits(root) {
  const raw=fs.readFileSync(path.join(root,'data/source_audits/following-original-general_notes-2026-12-23.json'));
  if(sha(raw)!==FOLLOWING_SHA)throw new Error('Winter successor ledger SHA-256 mismatch');
  const ledger=JSON.parse(raw);
  const keys=['note-1004729','note-1004736','note-1004748','note-1004776'];
  const rows=ledger.changes.filter(x=>keys.includes(x.id));
  if(rows.length!==keys.length || new Set(rows.map(x=>x.id)).size!==keys.length)throw new Error('Incomplete winter successor ledger');
  for(const e of rows){
    if(e.before.record_id!==e.id||e.after.record_id!==e.id||!e.evidence||hashNote(e.before)===hashNote(e.after))throw new Error('Invalid winter successor '+e.id);
    if(hashNote({...e.before,content:e.after.content})!==hashNote(e.after))throw new Error('Unexpected winter successor field '+e.id);
    if(collectGeneralNoteIssues(e.after).length)throw new Error('Invalid winter successor content '+e.id);
  }
  const methodRaw=fs.readFileSync(path.join(root,'data/source_audits/c-methodscope21-original-2026-12-25.json'));
  if(sha(methodRaw)!=='7f0e4d13ae3c20a5a4daef718185edebe0804a1b2ba2c7a4e709b47a17276370')throw new Error('Winter method successor ledger SHA-256 mismatch');
  const method=JSON.parse(methodRaw).changes.filter(x=>['note-1004717','note-1004726'].includes(x.id));
  if(method.length!==2||new Set(method.map(x=>x.id)).size!==2)throw new Error('Incomplete winter method successor ledger');
  for(const e of method){
    if(e.before.record_id!==e.id||e.after.record_id!==e.id||!e.source_evidence||hashNote(e.before)===hashNote(e.after)||hashNote({...e.before,content:e.after.content})!==hashNote(e.after)||collectGeneralNoteIssues(e.after).length)throw new Error('Invalid winter method successor '+e.id);
    if(rows.some(x=>x.id===e.id))throw new Error('Duplicate winter method successor '+e.id);
  }
  return new Map([...rows,...method].map(e=>[e.id,e]));
}


// Gate all 46 reviewed rows, including the 18 geometrid notes which have a
// separate historical migration. An old snapshot is never a release target.
export function verifyWinterNoteRows(root, notes) {
  const { ecology, emergence, geometrid } = readReview(root);
  const edits = new Map([...ecology, ...emergence, ...geometrid].map((row) => [row.record_id, row]));
  const followers=followingWinterEdits(root);
  for(const [id,e] of followers) {
    const prev=edits.get(id);
    if(prev && prev.after_sha256!==hashNote(e.before))throw new Error('Wrong prior winter-note approval: '+id);
    edits.set(id,{after_sha256:hashNote(e.after)});
  }
  const seen = new Set();
  for (const row of notes) {
    const edit = edits.get(row.record_id);
    if (!edit) continue;
    if (seen.has(row.record_id) || hashNote(row) !== edit.after_sha256) {
      throw new Error('Winter-note identity or field drift: ' + row.record_id);
    }
    seen.add(row.record_id);
  }
  if (seen.size !== edits.size) throw new Error('Missing reviewed winter note');
}

// Keep the immutable July source ledgers intact. A migration can replay a
// historical input, or recognise the entire reviewed subset (never a mixture).
// Release validation, which omits replayCsv, always requires the revised values.
export function winterNoteRecheck(root, scope, audits, replayCsv = null) {
  const review = readReview(root);
  const edits = new Map(review[scope].map((edit) => [edit.record_id, edit]));
  const geometrid = scope === 'geometrid';
  const pageKey = geometrid ? 'approved_page' : 'printed_page';

  let successorEdits=new Map();
  if (replayCsv !== null) {
    const notes = Papa.parse(replayCsv, { header: true, skipEmptyLines: true });
    if (notes.errors.length) throw new Error('Malformed winter-note input: ' + notes.errors[0].message);
    const scopedIds=new Set(audits.map(a=>a.record_id??'note-'+a.audit_id));
    const followers=new Map([...followingWinterEdits(root)].filter(([id])=>scopedIds.has(id)));
    const byId=new Map(notes.data.map(row=>[row.record_id,row]));
    const matches=[...followers].filter(([id,e])=>byId.has(id)&&hashNote(byId.get(id))===hashNote(e.after));
    if(matches.length){
      if(matches.length!==followers.size)throw new Error('Incomplete winter-note recheck: '+scope);
      successorEdits=followers;
    }
    const seen = new Set();
    for (const input of notes.data) {
      const row=successorEdits.has(input.record_id)?successorEdits.get(input.record_id).before:input;
      const next = edits.get(row.record_id);
      if (!next || row.content !== next.content || row.page !== next.page) continue;
      if (seen.has(row.record_id) || hashNote(row) !== next.after_sha256) throw new Error('Invalid winter-note row: ' + row.record_id);
      seen.add(row.record_id);
    }
    if (seen.size === 0) return audits;
    if (seen.size !== edits.size) throw new Error('Incomplete winter-note recheck: ' + scope);
  }

  const applied = new Set();
  const result = audits.map((audit) => {
    const id = audit.record_id ?? 'note-' + audit.audit_id;
    const edit = edits.get(id);
    if (!edit) return audit;
    const previous = {
      content: audit.approved_content,
      insect_id: audit.insect_id,
      note_type: audit.note_type,
      page: audit[pageKey],
      record_id: id,
      reference: geometrid ? '日本の冬尺蛾' : audit.canonical_reference,
      year: '',
    };
    if (hashNote(previous) !== edit.before_sha256 || applied.has(id)) {
      throw new Error('Wrong prior winter-note approval: ' + id);
    }
    const issues = collectGeneralNoteIssues({ ...previous, content: edit.content, page: edit.page });
    if (issues.length) throw new Error('Invalid winter-note recheck: ' + id + ': ' + issues.join(', '));
    applied.add(id);
    return { ...audit, approved_content: edit.content, [pageKey]: edit.page };
  });
  if (applied.size !== edits.size) throw new Error('Missing winter-note approvals: ' + scope);
  if(successorEdits.size){
    const appliedFollowing=new Set();
    const final=result.map(a=>{
      const id=a.record_id??'note-'+a.audit_id, e=successorEdits.get(id);
      if(!e)return a;
      const approved={content:a.approved_content,insect_id:a.insect_id,note_type:a.note_type,page:a[pageKey],record_id:id,reference:geometrid?'日本の冬尺蛾':a.canonical_reference,year:''};
      if(hashNote(approved)!==hashNote(e.before)) {
        // The December image audit refined one July observation before
        // this correction. Require the complete sealed bridge, not a
        // partial comparison of the current content.
        const raw=fs.readFileSync(path.join(root,'data/source_audits/december-2026-12-15-winter256.csv'));
        if(sha(raw)!=='163448842c7461c38c6a78fa2a36194aa1198e5bdcfa82659a95907c986c93e1')throw new Error('Winter December predecessor ledger mismatch');
        const entry=Papa.parse(raw.toString('utf8'),{header:true,skipEmptyLines:true}).data.find(x=>x.row_id===id);
        if(!entry||entry.legacy_content!==approved.content||entry.legacy_printed!==approved.page||entry.insect_id!==approved.insect_id||entry.source!==approved.reference||entry.field!==approved.note_type||entry.after!==e.before.content||entry.new_page!==e.before.page||hashNote({...approved,content:entry.after,page:entry.new_page})!==hashNote(e.before))throw new Error('Wrong prior winter successor approval: '+id);
      }
      if(appliedFollowing.has(id))throw new Error('Duplicate prior winter successor approval: '+id);
      appliedFollowing.add(id);
      return {...a,approved_content:e.after.content};
    });
    if(appliedFollowing.size!==successorEdits.size)throw new Error('Incomplete winter-note recheck: '+scope);
    return final;
  }
  return result;
}
