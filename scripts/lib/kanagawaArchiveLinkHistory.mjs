import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const beforeSHA='a523af4777513d0e3c49c1a78382c946a7d54f4a981a05d552a488f02299a39b';
const afterSHA='8b1889de8af07dd83f1af9ab4865951d131ab7ec71139788dce18c47829dacba';
// Reverse only the precisely sealed archive-link correction for historical audits.
export function projectKanagawaPriorBib(input,{strict=false}={}){
 const h=sha(input);if(h===beforeSHA)return input;
 if(h!==afterSHA){if(strict)throw Error('Unexpected exact Kanagawa bibliography');return input;}
 const from="    url: 'https://drive.google.com/file/d/1X_SIRZWD7Yp9eXdgErxMt-n66GhPptVH/view',\n";
 const to="    url: 'https://drive.google.com/file/d/1X_SIRZWD7p9eXdgErxMt-n66GhPptVH/view',\n";
 const text=input.toString('utf8');if(text.split(from).length!==2)throw Error('Kanagawa archive link not unique');
 const prior=text.replace(from,to);if(sha(prior)!==beforeSHA)throw Error('Exact Kanagawa predecessor mismatch');
 return Buffer.isBuffer(input)?Buffer.from(prior):prior;
}
