import {readScolytinae2Audit} from './scolytinae2History.mjs';
import {getAlternateLinks,getLinkHref,getMetaContent,getMetaHttpEquivContent} from './htmlHead.mjs';
const noindex=r=>String(r||'').toLowerCase().split(/[\s,]+/).includes('noindex');
const req=(ok,msg)=>{if(!ok)throw Error('Scolytinae 2 hreflang: '+msg);};
const pair=(r,ja,en)=>r.alternates.some(a=>a.hreflang==='ja'&&a.href===ja)&&r.alternates.some(a=>a.hreflang==='en'&&a.href===en);
// A noindex obsolete alias is not the owner of the surviving locale canonical.
export function verifyScolytinae2HreflangOwners({recordsByPath,pageStates,indexableRecords,readCleanHref}){
  const f=readScolytinae2Audit(), result=[];
  for(const owner of f.table.owners){
    const survivor=f.survivorRoutes.filter(r=>r.id===owner.id&&r.route.endsWith('.html'));
    const canon=Object.fromEntries(survivor.map(r=>[r.locale,r.canonical]));
    req(survivor.length===2&&canon.ja&&canon.en,'owner metadata fixture');
    for(const r of survivor){
      const old=f.redirects.find(x=>x.targetId===owner.id&&x.locale===r.locale&&x.route.endsWith('.html'));
      const current=recordsByPath.get('dist'+r.route),obsolete=recordsByPath.get('dist'+old.route);
      req(current&&obsolete&&current.canonical===r.canonical&&obsolete.canonical===r.canonical,'exact same canonical metadata');
      req(!noindex(current.robots)&&noindex(obsolete.robots)&&pair(current,canon.ja,canon.en),'index and reciprocal metadata');
      const clean=readCleanHref(r.canonical);
      req(clean&&getLinkHref(clean,'canonical')===r.canonical&&!noindex(getMetaContent(clean,'name','robots'))&&pair({alternates:getAlternateLinks(clean)},canon.ja,canon.en),'actual clean locale target');
      req([current,obsolete].includes(pageStates.get(r.canonical))&&indexableRecords.get(r.canonical)===current,'precise surviving owner');
      result.push([r.canonical,current]);
    }
  }
  return result;
}

// Only these four sealed former clean aliases deliberately remain noindex.
// Independently read each alias and its actual indexed, same-locale target.
export function verifyScolytinae2NoindexCleanRedirects({readRoute,readCleanHref}){
  const f=readScolytinae2Audit(),paths=new Set();
  const rows=f.redirects.filter(r=>r.route.endsWith('/'));
  req(rows.length===4,'exact four former clean paths');
  for(const r of rows){
    const route=decodeURIComponent(r.outputPath.slice(1)),html=readRoute(route);
    req(html&&getMetaContent(html,'name','robots')==='noindex, follow'
      &&getMetaContent(html,'name','x-redirect-kind')==='taxonomy-merge','exact noindex historical clean shell '+route);
    req(getLinkHref(html,'canonical')===r.canonical&&getMetaHttpEquivContent(html,'refresh')==='0;url='+r.canonical,'exact historical canonical and refresh '+route);
    const target=readCleanHref(r.canonical),robots=getMetaContent(target||'','name','robots');
    req(target&&getLinkHref(target,'canonical')===r.canonical&&robots.split(/[\s,]+/).includes('index')&&!noindex(robots),'actual indexed target '+route);
    paths.add(route);
  }
  req(paths.size===4,'unique historical clean paths');
  return paths;
}
