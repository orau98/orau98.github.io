const token=process.env.IG_ACCESS_TOKEN;
const account=process.env.IG_USER_ID||'me';
const hosts=['https://graph.instagram.com/me/media','https://graph.instagram.com/'+account+'/media','https://graph.facebook.com/v23.0/'+account+'/media'];
const posts=new Map();
for(const endpoint of hosts){
 let after='';
 for(let i=0;i<60;i++){
  const url=new URL(endpoint);
  url.search=new URLSearchParams({fields:'permalink,caption,timestamp,media_type',limit:'100',access_token:token,...(after?{after}:{})});
  const response=await fetch(url,{redirect:'error'}).catch(()=>null);
  if(!response?.ok){console.log('Status',response?.status);break}
  const page=await response.json();
  for(const p of page.data){
    const id=p.permalink.match(/\/(?:p|reel)\/([\w-]+)/)?.[1];if(!id)continue;
    const c=(p.caption||'').normalize('NFC');
    const names=[...new Set(c.match(/[ァ-ヺー・]{3,}(?:[一-龠ァ-ヺー・]*亜種)?/g)||[])].slice(0,8);
    const tags=[...new Set(Array.from(c.matchAll(/[#＃]([a-zA-Z_]{7,}|[ァ-ヺー・一-龠]{3,})/g),m=>m[1]))].filter(t=>!/beautiful_insects_japan|insecta|arthropoda|olympus/i.test(t));
    posts.set(id,[id,p.timestamp.slice(0,10),names,tags]);
  }
  if(!page.paging?.next||!page.paging?.cursors?.after)break;
  after=page.paging.cursors.after;
 }
 if(posts.size)break;
}
console.log('Total',posts.size);
for(const row of posts.values())console.log('SPECIES '+JSON.stringify(row));
if(!posts.size)process.exitCode=1;