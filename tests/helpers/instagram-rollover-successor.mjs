import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/instagram-rollover-2026-12-26.json',import.meta.url));
assert.equal(sha(bytes),'c3b035855f0f887b78168f5712a56a8174e2e52e04f73215eb98199c5d877d31');
export const instagramRollover=JSON.parse(bytes);
const f=instagramRollover;
assert.equal(sha(f.before_raw),f.before_sha256);
assert.equal(sha(f.after_raw),f.after_sha256);
const prior=JSON.parse(f.before_raw), next=JSON.parse(f.after_raw);
function stable(p){const {media_url:_media_url,...rest}=p;return rest;}
function asset(p){
 const u=new URL(p.media_url);
 assert.equal(u.protocol,'https:');assert.match(u.hostname,/^scontent-[a-z0-9-]+\.cdninstagram\.com$/);
 assert.equal(u.username,'');assert.equal(u.password,'');assert.equal(u.port,'');
 assert(u.searchParams.get('ig_cache_key'),'same media key must be present');
 return [u.pathname,u.searchParams.get('ig_cache_key')];
}
assert.equal(prior.posts.length,10);assert.equal(next.posts.length,10);
assert.equal(prior.posts.at(-1).id,f.aged_out_id);assert.equal(next.posts[0].id,f.added_id);
assert(!prior.posts.some(p=>p.id===f.added_id));
assert(!next.posts.some(p=>p.id===f.aged_out_id));
assert(Date.parse(next.posts[0].timestamp)>Date.parse(prior.posts[0].timestamp));
for(let i=0;i<9;i++){
 assert.deepEqual(stable(next.posts[i+1]),stable(prior.posts[i]));
 assert.deepEqual(asset(next.posts[i+1]),asset(prior.posts[i]));
}
export function projectInstagramRolloverPrior(input){
 const raw=Buffer.isBuffer(input)?input.toString('utf8'):input;
 const hash=sha(raw);
 if(hash===f.before_sha256)return input;
 // Historical snapshots earlier than this independent rollover remain untouched.
 const actual=JSON.parse(raw);
 if(Date.parse(actual.generatedAt)<Date.parse(next.generatedAt))return input;
 const {generatedAt:when,posts,...rest}=actual;
 const {generatedAt:nextTime,posts:expected,...priorRest}=next;
 assert.equal(new Date(when).toISOString(),when);assert(Date.parse(when)>=Date.parse(nextTime));
 assert.deepEqual(rest,priorRest);
 assert.equal(posts.length,expected.length);
 for(let i=0;i<posts.length;i++){
  assert.deepEqual(stable(posts[i]),stable(expected[i]),'exact rolling-feed record '+i);
  assert.deepEqual(asset(posts[i]),asset(expected[i]),'exact rolling-feed asset '+i);
 }
 return Buffer.isBuffer(input)?Buffer.from(f.before_raw):f.before_raw;
}
export function projectHistoricalInstagramRolloverRead(path,input){
 return /(^|\/)instagram_posts\.json$/.test(path)?projectInstagramRolloverPrior(input):input;
}
