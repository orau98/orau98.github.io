import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import {instagramRefresh as f,projectInstagramRefreshPrior as project,projectHistoricalInstagramRead} from './helpers/instagram-refresh-successor.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
test('independent Instagram URL refresh keeps every historical post and asset identity',()=>{
 assert.equal(sha(f.before_raw),f.before_sha256);assert.equal(sha(f.after_raw),f.after_sha256);
 const live=fs.readFileSync(new URL('../public/instagram_posts.json',import.meta.url),'utf8');
 assert.equal(project(live),f.before_raw);assert.equal(project(f.after_raw),f.before_raw);
 assert.equal(project(f.before_raw),f.before_raw);
 assert.equal(projectHistoricalInstagramRead('public/other.json',f.after_raw),f.after_raw);
 const mutate=fn=>{const x=JSON.parse(f.after_raw);fn(x);return JSON.stringify(x);};
 for(const key of ['id','permalink','caption','local_url','thumbnail_url','media_type'])
  assert.throws(()=>project(mutate(x=>{x.posts[0][key]='tamper';})),key);
 assert.throws(()=>project(mutate(x=>{x.posts[0].media_url=x.posts[0].media_url.replace('/v/','/changed/');})));
 assert.throws(()=>project(mutate(x=>{x.posts[0].media_url=x.posts[0].media_url.replace(/ig_cache_key=[^&]+/,'ig_cache_key=changed');})));
 assert.throws(()=>project(mutate(x=>{x.posts.reverse();})));
 assert.throws(()=>project(mutate(x=>{x.posts.pop();})));
 assert.throws(()=>project(mutate(x=>{x.generatedAt='invalid';})));
 // Routine future signatures on the identical asset do not invalidate historical data tests.
 assert.equal(project(mutate(x=>{x.generatedAt='2026-12-25T20:20:42.231Z';const u=new URL(x.posts[0].media_url);u.searchParams.set('oh','new-signature');x.posts[0].media_url=u.href;})),f.before_raw);
});
