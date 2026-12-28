import {readMiccolamiaAudit} from './miccolamia22679History.mjs';
import {getAlternateLinks,getLinkHref,getMetaContent} from './htmlHead.mjs';
const noindex=r=>String(r||'').toLowerCase().split(/[\s,]+/).includes('noindex');
const req=(ok,msg)=>{if(!ok)throw Error('Miccolamia hreflang: '+msg);};
const pair=(r,ja,en)=>r.alternates.some(a=>a.hreflang==='ja'&&a.href===ja)&&r.alternates.some(a=>a.hreflang==='en'&&a.href===en);

// The two obsolete, noindex meta compatibility shells share the canonical
// of this exact survivor. Verify the actual indexed clean owner before choosing it.
export function verifyMiccolamiaHreflangOwners({recordsByPath,pageStates,indexableRecords,readCleanHref}){
  const f=readMiccolamiaAudit(), name=f.tables.insects.ownerAfter.japanese_name;
  const cleanPaths=['/longhornbeetle/','/en/longhornbeetle/'].map(p=>'https://orau98.github.io'+p+encodeURIComponent(name)+'/');
  const [ja,en]=cleanPaths;
  const names=[
    ['/meta/longhornbeetle/species-22678.html','/meta/longhornbeetle/species-22679.html'],
    ['/en/meta/longhornbeetle/miccolamia-isomiccolamia-verrucosa-bates-1884.html','/en/meta/longhornbeetle/miccolamia-palurae-takakuwa-n-ohbayashi-1995.html'],
  ];
  const result=[];
  for(const [i,[active,legacy]] of names.entries()){
    const href=cleanPaths[i];
    req(f.liveMetaRoutes.some(r=>r.code==='200'&&r.url==='https://orau98.github.io'+active&&r.canonical[0]===href)
      &&f.liveMetaRoutes.some(r=>r.code==='200'&&r.url==='https://orau98.github.io'+legacy)
      &&f.liveCleanRoutes.some(r=>r.code==='200'&&r.url===href&&!noindex(r.robots[0])),'exact route fixture');
    const owner=recordsByPath.get('dist'+active),obsolete=recordsByPath.get('dist'+legacy);
    req(owner&&obsolete&&owner.canonical===href&&obsolete.canonical===href,'exact metadata owner');
    req(!noindex(owner.robots)&&noindex(obsolete.robots)&&pair(owner,ja,en),'metadata index and reciprocal pair');
    const clean=readCleanHref(href),robots=getMetaContent(clean||'','name','robots');
    req(clean&&getLinkHref(clean,'canonical')===href&&robots.split(/[\s,]+/).includes('index')&&!noindex(robots)
      &&pair({alternates:getAlternateLinks(clean)},ja,en),'actual indexed clean locale target');
    req([owner,obsolete].includes(pageStates.get(href))&&indexableRecords.get(href)===owner,'precise surviving owner');
    result.push([href,owner]);
  }
  return result;
}
