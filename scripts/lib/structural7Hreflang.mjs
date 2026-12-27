import {readStructural7Audit} from './structural7History.mjs';
import {getAlternateLinks,getLinkHref,getMetaContent} from './htmlHead.mjs';

// Two explicitly retired provisional EN meta paths have the same canonical
// clean href as their independently verified, indexable named counterparts.
// The noindex compatibility shell is not the owner of that clean href. Check
// both exact files and their real clean targets before resolving this collision.
const retiredIds=['species-2093','species-2034'];
const noindex=robots=>String(robots||'').toLowerCase().split(/[\s,]+/).includes('noindex');
const sameHref=(a,b)=>{try{return new URL(a).href===new URL(b).href;}catch{return false;}};
function requireFact(condition,reason){if(!condition)throw new Error('Structural7 hreflang: '+reason);}
function reciprocal(record,jaHref,enHref){
 return record.alternates.some(a=>a.hreflang==='ja'&&sameHref(a.href,jaHref))
   &&record.alternates.some(a=>a.hreflang==='en'&&sameHref(a.href,enHref));
}
export function verifyStructural7HreflangOwners({recordsByPath,pageStates,indexableRecords,readCleanHref}){
 const f=readStructural7Audit(),replacements=[];
 for(const oldId of retiredIds){
  const pair=f.pairs.find(p=>p.old.before.row.insect_id===oldId);
  const old=f.redirects.find(e=>e.oldId===oldId&&e.locale==='en'&&e.route.endsWith('.html'));
  requireFact(pair&&old&&old.robots==='noindex, follow',oldId+' exact obsolete meta fixture');
  const expected=Object.fromEntries(pair.canonicalMetaRoutes.map(r=>[r[1],r]));
  requireFact(expected.ja&&expected.en&&old.route!==expected.en[2],oldId+' distinct surviving metas');
  const [ja,en,obsolete]=[expected.ja[2],expected.en[2],old.route].map(r=>recordsByPath.get('dist'+r));
  requireFact(ja&&en&&obsolete,oldId+' missing exact metadata file');
  const jaHref=expected.ja[4],enHref=expected.en[4];
  requireFact(sameHref(ja.canonical,jaHref)&&sameHref(en.canonical,enHref)&&sameHref(obsolete.canonical,enHref)&&sameHref(old.canonical,enHref),oldId+' canonical mismatch');
  requireFact(!noindex(ja.robots)&&!noindex(en.robots)&&noindex(obsolete.robots),oldId+' indexability mismatch');
  requireFact(reciprocal(ja,jaHref,enHref)&&reciprocal(en,jaHref,enHref),oldId+' canonical metadata reciprocal/self hreflang mismatch');
  for(const href of [jaHref,enHref]){
   const html=readCleanHref(href);
   requireFact(typeof html==='string'&&html.length>0,oldId+' missing actual clean target '+href);
   requireFact(sameHref(getLinkHref(html,'canonical'),href)&&!noindex(getMetaContent(html,'name','robots')),oldId+' actual clean target not indexable/selfcanonical '+href);
   requireFact(reciprocal({alternates:getAlternateLinks(html)},jaHref,enHref),oldId+' actual clean target reciprocal/self hreflang mismatch '+href);
  }
  const prior=pageStates.get(en.canonical);
  requireFact(prior===en||prior===obsolete,oldId+' unexpected canonical state owner');
  requireFact(indexableRecords.get(en.canonical)===en&&indexableRecords.get(ja.canonical)===ja,oldId+' unexpected indexable canonical representative');
  replacements.push([en.canonical,en]);
 }
 return replacements;
}
