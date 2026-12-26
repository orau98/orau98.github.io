import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {instagramRollover as f,projectInstagramRolloverPrior as project,projectHistoricalInstagramRolloverRead} from './helpers/instagram-rollover-successor.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
test('independently committed Instagram rolling window preserves nine matching media records and restores exact historical bytes',()=>{
 const live=fs.readFileSync(new URL('../public/instagram_posts.json',import.meta.url),'utf8');
 assert.equal(sha(f.before_raw),f.before_sha256);assert.equal(sha(f.after_raw),f.after_sha256);
 assert.equal(project(live),f.before_raw);assert.equal(project(f.after_raw),f.before_raw);assert.equal(project(f.before_raw),f.before_raw);
 assert.equal(project(Buffer.from(f.after_raw)).toString(),f.before_raw);
 assert.equal(projectHistoricalInstagramRolloverRead('public/other.json',f.after_raw),f.after_raw);
 const now=JSON.parse(f.after_raw),old=JSON.parse(f.before_raw);
 assert.deepEqual(now.posts.slice(1).map(p=>p.id),old.posts.slice(0,-1).map(p=>p.id));
 const mutate=fn=>{const o=JSON.parse(f.after_raw);fn(o);return JSON.stringify(o);};
 for(const key of ['id','caption','permalink','local_url','timestamp','thumbnail_url','media_type'])
  for(const index of [0,1,9]) assert.throws(()=>project(mutate(x=>{x.posts[index][key]='tamper';})),key);
 assert.throws(()=>project(mutate(x=>{x.posts.reverse();})));
 assert.throws(()=>project(mutate(x=>{x.posts.pop();})));
 assert.throws(()=>project(mutate(x=>{x.posts[3].media_url=x.posts[3].media_url.replace('/v/','/changed/');})));
 assert.throws(()=>project(mutate(x=>{x.posts[3].media_url=x.posts[3].media_url.replace(/ig_cache_key=[^&]+/,'ig_cache_key=changed');})));
 // Signature refresh of the same exact approved assets also preserves historical bytes.
 assert.equal(project(mutate(x=>{x.generatedAt='2026-12-26T10:30:00.000Z';const u=new URL(x.posts[1].media_url);u.searchParams.set('oh','new-signature');x.posts[1].media_url=u.href;})),f.before_raw);
});
