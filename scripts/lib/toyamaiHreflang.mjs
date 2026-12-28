import {readToyamaiAudit} from './toyamaiHistory.mjs';
import {getAlternateLinks,getLinkHref,getMetaContent} from './htmlHead.mjs';
// Both old meta compatibility shells now share the exact surviving canonical.
// Resolve only those known collisions, after verifying the actual clean owner.
const noindex=r=>String(r||'').toLowerCase().split(/[\s,]+/).includes('noindex');
const same=(a,b)=>{try{return new URL(a).href===new URL(b).href;}catch{return false;}};
const req=(ok,msg)=>{if(!ok)throw Error('Toyamai hreflang: '+msg);};
export function verifyToyamaiHreflangOwners({recordsByPath,pageStates,indexableRecords,readCleanHref}){
 const f=readToyamaiAudit(),jaHref=f.routes.find(r=>r.locale==='ja').canonical,enHref=f.routes.find(r=>r.locale==='en').canonical;
 const reciprocal=r=>r.alternates.some(a=>a.hreflang==='ja'&&same(a.href,jaHref))&&r.alternates.some(a=>a.hreflang==='en'&&same(a.href,enHref));
 const replacements=[];
 for(const locale of ['ja','en']){
  const obsolete=f.routes.find(r=>r.locale===locale&&r.route.endsWith('.html'));
  const targetPath=locale==='ja'?'/meta/beetle/species-10084.html':f.target_en_meta.path;
  const target=recordsByPath.get('dist'+targetPath),old=recordsByPath.get('dist'+obsolete.route);
  req(target&&old,'missing exact metadata owner '+locale);
  const href=obsolete.canonical;
  req(same(target.canonical,href)&&same(old.canonical,href),'canonical mismatch '+locale);
  req(!noindex(target.robots)&&noindex(old.robots)&&reciprocal(target),'metadata indexability/reciprocity '+locale);
  const clean=readCleanHref(href);
  req(typeof clean==='string'&&clean.length>0&&same(getLinkHref(clean,'canonical'),href)&&!noindex(getMetaContent(clean,'name','robots'))&&reciprocal({alternates:getAlternateLinks(clean)}),'actual clean owner '+locale);
  req(pageStates.get(href)===target||pageStates.get(href)===old,'unexpected page state '+locale);
  req(indexableRecords.get(href)===target,'unexpected indexable owner '+locale);
  replacements.push([href,target]);
 }
 return replacements;
}
