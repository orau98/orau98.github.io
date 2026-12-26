import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {instagramRollover as f,projectInstagramRolloverPrior as project,projectHistoricalInstagramRolloverRead} from './helpers/instagram-rollover-successor.mjs';
import {instagramRefresh,projectHistoricalInstagramRead} from './helpers/instagram-refresh-successor.mjs';
import {projectSeventhHistoricRead} from './helpers/seventh-six-source-successor.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
test('independently committed Instagram rolling window preserves nine matching media records and restores exact historical bytes',()=>{
 const live=fs.readFileSync(new URL('../public/instagram_posts.json',import.meta.url),'utf8');
 assert.equal(sha(f.before_raw),f.before_sha256);assert.equal(sha(f.after_raw),f.after_sha256);
 assert.equal(project(live),f.before_raw);assert.equal(project(f.after_raw),f.before_raw);assert.equal(project(f.before_raw),f.before_raw);
 assert.equal(project(Buffer.from(f.after_raw)).toString(),f.before_raw);
 assert.equal(projectHistoricalInstagramRolloverRead('public/other.json',f.after_raw),f.after_raw);
 const now=JSON.parse(f.after_raw),old=JSON.parse(f.before_raw);
 assert.deepEqual(now.posts.slice(1).map(p=>p.id),old.posts.slice(0,-1).map(p=>p.id));
});

// 投稿一覧は毎日の自動更新で入れ替わる。その日の投稿と控えを照合していたため、新しい投稿が入ると公開が止まっていた
test('投稿一覧がどう更新されても、昆虫データの監査は控えの版を読む',()=>{
 const later=change=>{const list=JSON.parse(f.after_raw);list.generatedAt='2027-01-05T09:50:00.000Z';change(list);return JSON.stringify(list,null,2)+'\n';};
 const added={...JSON.parse(f.after_raw).posts[0],id:'1',permalink:'https://www.instagram.com/p/new/',local_url:'/instagram/1.jpg',caption:'新しい投稿',timestamp:'2027-01-05T00:00:00.000Z'};
 const updates={
  '画像のURLだけが変わる':list=>{for(const p of list.posts)p.media_url=p.media_url.replace(/([?&]oh=)[^&]+/,'$1new');},
  '新しい投稿が入り、古い投稿が外れる':list=>{list.posts=[added,...list.posts.slice(0,-1)];},
  '投稿が消える':list=>{list.posts.splice(3,1);list.count=list.posts.length;},
  '説明文が書き直される':list=>{list.posts[2].caption='直した説明文';},
  '公開ページから取り込む':list=>{list.source='public-profile-fallback';for(const p of list.posts){p.media_type=null;p.media_url=null;}},
 };
 const path='public/instagram_posts.json';
 for(const [name,change] of Object.entries(updates)){
  const list=later(change);
  // 監査が投稿一覧を読む道は2つあり、別々の日の控えと比べている
  assert.equal(projectSeventhHistoricRead(path,list),f.before_raw,name);
  assert.equal(projectHistoricalInstagramRead(path,projectSeventhHistoricRead(path,list)),instagramRefresh.before_raw,name);
  assert.equal(projectHistoricalInstagramRead(path,list),instagramRefresh.before_raw,name);
  assert.equal(projectHistoricalInstagramRead(path,Buffer.from(list)).toString(),instagramRefresh.before_raw,name);
 }
 // 壊れたファイルは、読み替えずに不合格にする
 assert.throws(()=>project('{'));
 assert.throws(()=>project(later(list=>{delete list.generatedAt;})));
});
