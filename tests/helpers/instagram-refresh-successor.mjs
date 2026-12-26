import {projectInstagramRolloverPrior} from './instagram-rollover-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/instagram-refresh-2026-12-25.json',import.meta.url));
assert.equal(sha(bytes),'3d1f02117d638edfd54e5a910c3a6dcc8b9bc663745709f9176fa4db5b8154e4');
export const instagramRefresh=JSON.parse(bytes);
const old=JSON.parse(instagramRefresh.before_raw);
assert.equal(sha(instagramRefresh.before_raw),instagramRefresh.before_sha256);
assert.equal(sha(instagramRefresh.after_raw),instagramRefresh.after_sha256);
function asset(url){
 const u=new URL(url);
 assert.equal(u.protocol,'https:');assert.match(u.hostname,/^scontent-[a-z0-9-]+\.cdninstagram\.com$/);
 assert.equal(u.username,'');assert.equal(u.password,'');assert.equal(u.port,'');
 assert(u.searchParams.get('ig_cache_key'),'same media key must be present');
 return [u.pathname,u.searchParams.get('ig_cache_key')];
}
export function projectInstagramRefreshPrior(input){
 input=projectInstagramRolloverPrior(input);
 const raw=Buffer.isBuffer(input)?input.toString('utf8'):input;
 if(sha(raw)===instagramRefresh.before_sha256)return input;
 const now=JSON.parse(raw);
 const {generatedAt:when,posts,...rest}=now;
 const {generatedAt:priorTime,posts:priorPosts,...priorRest}=old;
 assert.equal(new Date(when).toISOString(),when);assert(Date.parse(when)>=Date.parse(priorTime),'refresh date');
 assert.deepEqual(rest,priorRest);assert.equal(posts.length,priorPosts.length);
 for(const [i,p] of posts.entries()){
  const {media_url:url,...stable}=p,{media_url:priorUrl,...priorStable}=priorPosts[i];
  assert.deepEqual(stable,priorStable,'immutable Instagram post fields '+i);
  assert.deepEqual(asset(url),asset(priorUrl),'same media asset pathname and cache key '+i);
 }
 // Restore only the archived exact raw predecessor for historical audits.
 // New/different posts, changed captions, paths or accounts fail closed.
 return Buffer.isBuffer(input)?Buffer.from(instagramRefresh.before_raw):instagramRefresh.before_raw;
}
export function projectHistoricalInstagramRead(path,input){
 return /(^|\/)instagram_posts\.json$/.test(path)?projectInstagramRefreshPrior(input):input;
}
