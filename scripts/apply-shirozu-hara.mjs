import { checkButterflyLarvae } from './lib/shirozuHara.mjs';

if (process.argv.includes('--write')) checkButterflyLarvae(true);
checkButterflyLarvae();
console.log('白水・原（1960、1962）の台帳・分類・出典・正規化データを照合しました。');
