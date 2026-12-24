import { checkSugi } from './lib/sugi1987.mjs';

if (process.argv.includes('--write')) checkSugi(true);
console.log('杉編（1987）照合済み', checkSugi());
