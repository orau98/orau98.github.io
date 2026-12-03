import fs from 'node:fs';
import path from 'node:path';
import { parseCsv, serializeField, toObjects } from './csvQuality.mjs';

const plainRow = (row, columns) => Object.fromEntries(columns.map(column => [column, row[column] ?? '']));
const equal = (left, right) => JSON.stringify(left) === JSON.stringify(right);

export function readAuditTable(filePath, idColumn) {
  const source = fs.readFileSync(filePath, 'utf8');
  const parsed = parseCsv(source);
  if (!parsed.header.includes(idColumn)) throw new Error(`${path.basename(filePath)} is missing ${idColumn}`);
  const rows = toObjects(parsed);
  const byId = new Map();
  for (const row of rows) {
    const id = row[idColumn];
    if (!id || byId.has(id)) throw new Error(`${path.basename(filePath)} has blank or duplicate ${idColumn}: ${id}`);
    byId.set(id, row);
  }
  const separators = new Set(parsed.records.map((record) => record.eol).filter(Boolean));
  if (separators.size > 1) throw new Error(`${path.basename(filePath)} has mixed record separators`);
  return {
    filePath,
    idColumn,
    source,
    parsed,
    rows,
    byId,
    eol: separators.values().next().value || '\n',
  };
}

function classifyAction(action, table) {
  const id = action.before?.[table.idColumn] ?? action.after?.[table.idColumn];
  const current = table.byId.get(id);
  const before = action.before ? plainRow(action.before, table.parsed.header) : null;
  const after = action.after ? plainRow(action.after, table.parsed.header) : null;
  const actual = current ? plainRow(current, table.parsed.header) : null;
  if (!before) {
    if (!current) return { action, state: 'pending' };
    if (equal(actual, after)) return { action, state: 'applied' };
    return { action, state: 'conflict', reason: `addition target ${id} collides` };
  }
  if (!after) {
    if (equal(actual, before)) return { action, state: 'pending' };
    if (!current) return { action, state: 'applied' };
    return { action, state: 'conflict', reason: `deletion target ${id} drifted` };
  }
  if (equal(actual, before)) return { action, state: 'pending' };
  if (equal(actual, after)) return { action, state: 'applied' };
  return { action, state: 'conflict', reason: `patch target ${id} drifted` };
}

export function classifyAuditActions(actionGroups, tables) {
  return Object.entries(actionGroups).flatMap(([tableName, actions]) => (
    actions.map((action) => ({ tableName, ...classifyAction(action, tables[tableName]) }))
  ));
}

export function transformAuditTable(table, pendingStates) {
  const replacements = [];
  const additions = [];
  for (const { action } of pendingStates) {
    const id = action.before?.[table.idColumn] ?? action.after?.[table.idColumn];
    const current = table.byId.get(id);
    if (!action.before) {
      additions.push(table.parsed.header.map((column) => serializeField(action.after[column] ?? '')).join(','));
      continue;
    }
    const record = current && table.parsed.records[current.__recordIndex];
    if (!record) throw new Error(`${action.action_id}: target disappeared during transform`);
    if (!action.after) {
      replacements.push({ start: record.start, end: record.end, value: '' });
      continue;
    }
    for (const [index, column] of table.parsed.header.entries()) {
      if ((action.before[column] ?? '') === (action.after[column] ?? '')) continue;
      const [start, end] = record.ranges[index];
      replacements.push({ start, end, value: serializeField(action.after[column] ?? '') });
    }
  }
  replacements.sort((left, right) => right.start - left.start);
  let output = table.source;
  for (const replacement of replacements) {
    output = output.slice(0, replacement.start) + replacement.value + output.slice(replacement.end);
  }
  if (additions.length) {
    if (output && !output.endsWith('\n') && !output.endsWith('\r')) output += table.eol;
    output += `${additions.join(table.eol)}${table.eol}`;
  }
  return output;
}
