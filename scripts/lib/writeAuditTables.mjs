import fs from 'node:fs';
import path from 'node:path';

// 検証に使った入力が同じ間にだけ更新する。各ファイルの差し替えには同じディスク上の rename を使う。
export function writeAuditTables(tables, outputs) {
  if (Object.entries(outputs).every(([name, output]) => tables[name].source === output)) return;

  const work = [];
  const installed = [];
  try {
    for (const [name, { filePath, source }] of Object.entries(tables)) {
      // 同じCSVを使う別の監査が先に書き始めていれば、ここで終了する。
      const lock = filePath + '.audit-lock';
      const descriptor = fs.openSync(lock, 'wx');
      const item = { filePath, lock };
      work.push(item);
      fs.closeSync(descriptor);
      if (fs.readFileSync(filePath, 'utf8') !== source) {
        throw new Error(`CSV changed after validation: ${filePath}`);
      }
      if (!Object.hasOwn(outputs, name) || outputs[name] === source) continue;
      item.directory = fs.mkdtempSync(filePath + '.audit-');
      item.backup = path.join(item.directory, 'original');
      item.next = path.join(item.directory, 'next');
      fs.copyFileSync(filePath, item.backup);
      fs.copyFileSync(filePath, item.next);
      fs.writeFileSync(item.next, outputs[name], 'utf8');
    }

    for (const item of work) {
      if (!item.next) continue;
      fs.renameSync(item.next, item.filePath);
      installed.push(item);
    }
  } catch (error) {
    const failures = [error];
    for (const item of installed.reverse()) {
      try {
        fs.renameSync(item.backup, item.filePath);
      } catch (restoreError) {
        // 復元自体が失敗したときは元データとその場所を残す。
        item.keepBackup = true;
        failures.push(new Error(`Could not restore ${item.filePath} from ${item.backup}`, { cause: restoreError }));
      }
    }
    if (failures.length > 1) throw new AggregateError(failures, 'Could not restore all audit tables');
    throw error;
  } finally {
    // 後片付けの失敗は、すでに完了した差し替えや復元を巻き戻す理由にならない。
    for (const item of work) {
      if (item.keepBackup) continue;
      if (item.directory) {
        try {
          fs.rmSync(item.directory, { recursive: true });
        } catch (error) {
          console.warn(`Could not remove audit staging directory ${item.directory}: ${error.message}`);
        }
      }
      try {
        fs.unlinkSync(item.lock);
      } catch (error) {
        console.warn(`Could not release audit lock ${item.lock}: ${error.message}`);
      }
    }
  }
}
