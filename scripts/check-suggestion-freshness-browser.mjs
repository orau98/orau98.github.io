import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright';

// Isolated localhost harness: real SearchInput, matcher, debounce; no site build.
const root = fileURLToPath(new URL('../', import.meta.url));
const entry = String.raw`
import React, {useEffect,useMemo,useState} from 'react';
import {createRoot} from 'react-dom/client';
import SearchInput from './src/components/SearchInput.jsx';
import useDebounce from './src/hooks/useDebounce.js';
import {buildExplorerSuggestions} from './src/utils/explorerSuggestions.js';
const fixture=[
  {id:'species-2089',name:'ツマアカカギバヒメハマキ',scientificName:'Ancylis apicipicta Oku, 2005',type:'moth'},
  {id:'species-6180',name:'チビクリオビクロヒメハマキ',scientificName:'Olethreutes miyanoi Nasu, 2023',type:'moth'},
  ...Array.from({length:12},(_,i)=>({id:'fixture-'+i,name:'FixtureMoth '+i,type:'moth'})),
];
const A='Ancylis sp. 2', B='Rudisociaria sp. 2';
window.events=[];
window.effectState=null;
const App=()=>{
  const [value,setValue]=useState('');
  const [locale,setLocale]=useState('en');
  const [scope,setScope]=useState('insects');
  const producer=useDebounce(value,150);
  const suggestions=useMemo(()=>buildExplorerSuggestions({
    searchTerm:producer,activeTab:scope,locale,allInsects:fixture,
    insectImageIndex:{imageNames:new Set(),imageExtensions:{},normalizedEntries:[]},
    hostPlants:{},flowerVisitPlants:{},deadLeafPlants:{},plantDetails:{},baseToPlantFiles:new Map()
  }),[producer,scope,locale]);
  // A passive effect recorded AFTER useDebounce's own effect guarantees that
  // its new timer has been registered before the test advances the paused clock.
  useEffect(()=>{window.effectState={value,producer,locale,scope}},[value,producer,locale,scope]);
  const props={value,onChange:e=>{
      const v=e.target.value;window.events.push(['change',v]);setValue(v);
    },suggestionQuery:producer,suggestions,locale,historyScope:scope,
    onSelectSuggestion:s=>window.events.push(['select',typeof s==='string'?s:s.detailPath]),
    onSubmit:s=>window.events.push(['submit',s])};
  return <>
    <div id="hero"><SearchInput {...props} ariaLabel="hero"/></div>
    <div id="sticky"><SearchInput {...props} ariaLabel="sticky" compact/></div>
    <button id="external" onMouseDown={e=>e.preventDefault()} onClick={()=>setValue(B)}>external</button>
    <button id="flipLocale" onMouseDown={e=>e.preventDefault()} onClick={()=>setLocale(v=>v==='en'?'ja':'en')}>locale</button>
    <button id="flipScope" onMouseDown={e=>e.preventDefault()} onClick={()=>setScope(v=>v==='insects'?'plants':'insects')}>scope</button>
    <button id="externalA" onMouseDown={e=>e.preventDefault()} onClick={()=>setValue(A)}>external A</button>
  </>;
};
createRoot(document.getElementById('root')).render(<App/>);
`;
const built=await build({
  stdin:{contents:entry,resolveDir:root,sourcefile:'suggestion-freshness-harness.jsx',loader:'jsx'},
  bundle:true,jsx:'automatic',format:'iife',write:false,
  define:{'process.env.NODE_ENV':'"production"','import.meta.env':'{}'}
});
assert.equal(built.outputFiles.length,1);
const js=built.outputFiles[0].text;
const server=createServer((req,res)=>{
  if(req.url==='/harness.js'){
    res.writeHead(200,{'Content-Type':'application/javascript'});res.end(js);
  }else if(req.url==='/'){
    res.writeHead(200,{'Content-Type':'text/html'});
    res.end('<!doctype html><meta charset=utf-8><div id=root></div><script src=/harness.js></script>');
  }else{res.writeHead(404);res.end();}
});
let browser;
try{
  server.listen(0,'127.0.0.1');await once(server,'listening');
  const origin=`http://127.0.0.1:${server.address().port}`;
  browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? {executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE} : {})});
  const page=await browser.newPage({viewport:{width:1000,height:700}});
  page.setDefaultTimeout(5000);
  let pageErrors=[];
  page.on('pageerror',e=>pageErrors.push(e.message));
  // Test-only HTTP server; deny external requests explicitly.
  await page.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  const initial=new Date('2025-01-01T10:00:00Z');
  await page.clock.install({time:initial});
  await page.goto(origin);
  const hero=page.getByRole('combobox',{name:'hero'});
  const sticky=page.getByRole('combobox',{name:'sticky'});
  const h=page.locator('#hero'), s=page.locator('#sticky');
  const opts=widget=>widget.getByRole('option');
  const noResults=widget=>widget.getByText('No matching suggestions',{exact:true});
  // A condition poll uses real Node time, not the paused browser clock.
  const wait=async(label,predicate)=>{
    const until=Date.now()+5000;
    while(Date.now()<until){
      if(await predicate())return;
      if(pageErrors.length)throw Error(pageErrors.join('\n'));
      await delay(10);
    }
    throw Error('Condition did not become true: '+label);
  };
  const state=()=>page.evaluate(()=>window.effectState);
  const history=()=>page.evaluate(()=>localStorage.getItem('ihpe-search-history:insects'));
  const events=()=>page.evaluate(()=>window.events.slice());
  const count=async kind=>(await events()).filter(e=>e[0]===kind).length;
  const latest=async kind=>(await events()).filter(e=>e[0]===kind).at(-1);
  const busy=async field=>(await field.getAttribute('aria-busy'))==='true';
  const highlighted=field=>field.getAttribute('aria-activedescendant');
  const expectCount=async(widget,n)=>wait('options='+n,async()=>await opts(widget).count()===n);
  const expectPending=async(widget,field)=>{
    await wait('pending state',async()=>await busy(field)&&await opts(widget).count()===0);
    assert.equal(await highlighted(field),null);
    assert.equal(await noResults(widget).count(),0);
  };
  const setText=async(field,value)=>{
    await field.fill(value);
    await wait('controlled value '+value,async()=>(await state())?.value===value);
  };
  const advance=async(ms)=>page.clock.runFor(ms);
  const fresh=async(value,ms=150)=>{
    await advance(ms);
    await wait('producer '+value,async()=>(await state())?.producer===value);
  };
  const A='Ancylis sp. 2', B='Rudisociaria sp. 2', C='unmatched fixture term';
  const Aname='ツマアカカギバヒメハマキ', Bname='チビクリオビクロヒメハマキ';
  const route=(name,lang='en')=>(lang==='en'?'/en':'')+'/moth/'+encodeURIComponent(name)+'/';

  await hero.waitFor();await wait('initial effect',async()=>Boolean(await state()));
  await page.clock.pauseAt(new Date('2025-01-01T11:00:00Z'));
  await hero.focus();await setText(hero,A);await expectPending(h,hero);
  await advance(149);
  assert.equal((await state()).producer,'');
  await expectPending(h,hero);
  await fresh(A,1);await expectCount(h,1);
  assert.equal(await busy(hero),false);

  // Pre-commit pointer race: existing rendered option A is still present, but
  // DOM input has changed. A stale event must neither navigate nor save history.
  let beforeSelect=await count('select'), beforeHistory=await history();
  const pointer=await page.evaluate(({next})=>{
    const input=document.querySelector('#hero input');
    const option=document.querySelector('#hero [role=option]');
    if(!input||!option)throw Error('Old option not rendered');
    const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
    const previous=input.value;
    setter.call(input,next); // native text edit, before React receives input
    option.dispatchEvent(new MouseEvent('mousedown',{bubbles:true,cancelable:true}));
    setter.call(input,previous);
    return {oldOptionStillPresent:option.isConnected,previous};
  },{next:B});
  assert.equal(pointer.oldOptionStillPresent,true);
  assert.equal(pointer.previous,A);
  assert.equal(await count('select'),beforeSelect);
  assert.equal(await history(),beforeHistory);
  console.log('PASS pre-commit pointer guard');

  // Same old keyboard selection, then a new query before debounce completes.
  await hero.press('ArrowDown');assert.ok(await highlighted(hero));
  await setText(hero,B);await expectPending(h,hero);
  await hero.press('ArrowDown');assert.equal(await highlighted(hero),null);
  await hero.press('ArrowUp');assert.equal(await highlighted(hero),null);
  await advance(149);assert.equal((await state()).producer,A);
  await expectPending(h,hero);
  const submitBefore=await count('submit');
  await hero.press('Enter');
  assert.equal(await count('select'),beforeSelect);
  assert.equal(await count('submit'),submitBefore+1);
  assert.deepEqual(await latest('submit'),['submit',B]);
  await fresh(B,1);
  assert.equal(await opts(h).count(),0); // closed by Enter
  await sticky.focus();await expectCount(s,1);
  assert.equal(await busy(sticky),false);
  await sticky.press('ArrowDown');assert.ok(await highlighted(sticky));
  await sticky.press('Enter');
  assert.equal(await count('select'),beforeSelect+1);
  assert.deepEqual(await latest('select'),['select',route(Bname)]);
  console.log('PASS pending keyboard submission, current keyboard selection, shared second input');

  // A -> B -> A reuse is allowed only while the exact original producer matches.
  await hero.focus();await setText(hero,A);await fresh(A);await expectCount(h,1);
  await setText(hero,B);await expectPending(h,hero);
  await setText(hero,A);await expectCount(h,1);
  assert.equal(await busy(hero),false);
  await opts(h).first().dispatchEvent('mousedown',{button:0});
  assert.deepEqual(await latest('select'),['select',route(Aname)]);
  console.log('PASS exact matching reuse and current pointer selection');

  // Rapid A->B->C: no stale options or premature no-results; C is truly empty.
  await hero.focus();await setText(hero,B);await expectPending(h,hero);
  await setText(hero,C);await expectPending(h,hero);
  await advance(149);assert.equal((await state()).producer,A);
  await expectPending(h,hero);
  await fresh(C,1);
  await wait('fresh no-results',async()=>await noResults(h).count()===1);
  assert.equal(await busy(hero),false);

  // A pending candidate popup closes with first Escape, clears with second.
  await setText(hero,B);await expectPending(h,hero);
  await hero.press('Escape');assert.equal(await hero.inputValue(),B);
  assert.equal(await busy(hero),false);
  await hero.press('Escape');
  await wait('clear text',async()=>(await state())?.value==='');

  // Independent history branch: actual stored terms remain usable.
  await advance(20);await sticky.focus();
  await expectCount(s,3); // B typed, B canonical scientific and A canonical scientific
  const historyOption=opts(s).first();
  assert.match(await historyOption.innerText(),/Ancylis apicipicta/);
  await historyOption.dispatchEvent('mousedown',{button:0});
  assert.deepEqual(await latest('select'),['select','Ancylis apicipicta Oku, 2005']);
  await hero.focus();await expectCount(h,3);
  await h.getByRole('button',{name:/Remove.*Ancylis apicipicta/}).dispatchEvent('click');
  await expectCount(h,2);
  await h.getByRole('button',{name:'Clear history'}).dispatchEvent('click');
  await expectCount(h,0);assert.equal(await history(),null);
  console.log('PASS rapid pending, true no-results, Escape and history');

  // Same raw term, locale/scope changes -> candidate generation and highlight reset.
  await setText(hero,A);await fresh(A);await expectCount(h,1);
  await hero.press('ArrowDown');assert.ok(await highlighted(hero));
  await page.locator('#flipLocale').dispatchEvent('click');
  await wait('locale change',async()=>(await state()).locale==='ja');
  await expectCount(h,1);assert.equal(await highlighted(hero),null);
  const beforeLocaleSelect=await count('select');
  await hero.press('Enter');assert.equal(await count('select'),beforeLocaleSelect);
  assert.deepEqual(await latest('submit'),['submit',A]);
  // Restore an open popup and check localized owner routing.
  await sticky.focus();await expectCount(s,1);
  await opts(s).first().dispatchEvent('mousedown',{button:0});
  assert.deepEqual(await latest('select'),['select',route(Aname,'ja')]);
  await hero.focus();await expectCount(h,1);
  await hero.press('ArrowDown');
  await page.locator('#flipScope').dispatchEvent('click');
  await wait('plant scope',async()=>(await state()).scope==='plants');
  await expectCount(h,0);assert.equal(await highlighted(hero),null);
  assert.equal(await busy(hero),false);
  await page.locator('#flipScope').dispatchEvent('click');
  await wait('insect scope',async()=>(await state()).scope==='insects');
  await expectCount(h,1);assert.equal(await highlighted(hero),null);
  await hero.press('ArrowDown');assert.ok(await highlighted(hero));
  await page.locator('#external').dispatchEvent('click');
  await wait('external controlled B',async()=>(await state()).value===B&&await hero.inputValue()===B);
  await expectPending(h,hero);await fresh(B);await expectCount(h,1);
  assert.equal(await highlighted(hero),null);
  console.log('PASS scope/locale generation and external controlled input');

  // IME sequence: real DOM composition events and native input value setter.
  // During composition React's local value changes, but parent callback does not.
  const changeBefore=await count('change'), selectBeforeIME=await count('select'), submitBeforeIME=await count('submit');
  await hero.dispatchEvent('compositionstart',{data:''});
  await wait('composition hides old options',async()=>await opts(h).count()===0);
  const compositionText='ツマキカギバヒメハマキ';
  await page.evaluate(text=>{
    const input=document.querySelector('#hero input');
    const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
    setter.call(input,text);
    input.dispatchEvent(new CompositionEvent('compositionupdate',{bubbles:true,data:text}));
    input.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertCompositionText',data:text,isComposing:true}));
  },compositionText);
  await wait('IME displayed text',async()=>await hero.inputValue()===compositionText);
  assert.equal(await count('change'),changeBefore);
  assert.equal((await state()).value,B);
  assert.equal(await opts(h).count(),0);
  assert.equal(await highlighted(hero),null);
  await hero.press('ArrowDown');await hero.press('Enter');assert.equal(await count('select'),selectBeforeIME);
  assert.equal(await count('submit'),submitBeforeIME);
  // No synthetic post-composition input: this tests the existing single
  // parent notification on compositionend, with current DOM final value.
  await hero.dispatchEvent('compositionend',{data:compositionText});
  await wait('IME committed value',async()=>(await state())?.value===compositionText);
  assert.equal(await count('change'),changeBefore+1);
  await expectPending(h,hero);
  await fresh(compositionText);await expectCount(h,1);
  await opts(h).first().dispatchEvent('mousedown',{button:0});
  assert.deepEqual(await latest('select'),['select',route(Aname,'ja')]);
  console.log('PASS composition hides prior options and commits once');

  // Desktop/mobile cap must remain unchanged.
  await hero.focus();await setText(hero,'FixtureMoth');await fresh('FixtureMoth');
  await expectCount(h,10);
  await page.setViewportSize({width:500,height:700});
  await expectCount(h,5);
  assert.deepEqual(pageErrors,[]);
  console.log('PASS desktop/mobile candidate caps; all actual component checks');
} finally {
  if(browser)await browser.close();
  if(server.listening)await new Promise((resolve)=>server.close(resolve));
}
