const token=process.env.IG_ACCESS_TOKEN;
const account=process.env.IG_USER_ID||'me';
const hosts=['https://graph.instagram.com/me/media','https://graph.instagram.com/'+account+'/media','https://graph.facebook.com/v23.0/'+account+'/media'];
const posts=new Map();
for(const endpoint of hosts){
 let after='';
 for(let i=0;i<60;i++){
  const url=new URL(endpoint);
  url.search=new URLSearchParams({fields:'permalink,caption,timestamp,media_type,media_url',limit:'100',access_token:token,...(after?{after}:{})});
  const response=await fetch(url,{redirect:'error'}).catch(()=>null);
  if(!response?.ok){console.log('Status',response?.status);break}
  const page=await response.json();
  for(const p of page.data){
    const id=p.permalink.match(/\/(?:p|reel)\/([\w-]+)/)?.[1];if(!id)continue;
    const c=(p.caption||'').normalize('NFC');
    const names=[...new Set(c.match(/[ァ-ヺー・]{3,}(?:[一-龠ァ-ヺー・]*亜種)?/g)||[])].slice(0,8);
    const tags=[...new Set(Array.from(c.matchAll(/[#＃]([a-zA-Z_]{7,}|[ァ-ヺー・一-龠]{3,})/g),m=>m[1]))].filter(t=>!/beautiful_insects_japan|insecta|arthropoda|olympus/i.test(t));
    posts.set(id,p);
  }
  if(!page.paging?.next||!page.paging?.cursors?.after)break;
  after=page.paging.cursors.after;
 }
 if(posts.size)break;
}
console.log('Total',posts.size);
import fs from 'node:fs';
const wanted={"DZILQdSvzR7":93,"DTabUJxgly7":135,"DNViwShxkEj":213,"DL47RtQx4jW":239,"DICmfCwzacL":290,"DFcxkMjTWVG":308,"C--fYV0T4pi":411,"C6tczyqxs30":506,"C0T4PUlx8gC":634,"CvpbpFUxW_k":736,"CuyJkUyRGPl":755,"CqGEQQMPZea":876,"CoXQUkJvP38":899,"ChccAkoPFIy":1070,"ChFTHPbvzLo":1083,"Cg4gvjSP2ak":1094,"Cg4eryfPrmy":1095,"CgzHhERvA0i":1098,"CeNYIV9PwqK":1191,"Cco2iMXvvRM":1261,"CcHbaEAvWJn":1288,"CcE8n56PTY7":1289,"Cb9DGM8vDmg":1298,"CbrSVAnvgD_":1315,"CbJykwjvQbg":1352,"CaoQQRmPc7j":1373,"CaYhGv-Phhs":1386,"CZ-k_kWPIWi":1407,"CZ3JhywvqFK":1411,"CYiQThoK2bf":1454,"CXQBiZNPr1W":1475,"CSlReQQFz0Z":1545,"CSddMvVlT-9":1555,"CSThDkTFWox":1566,"CSGPsbCF-as":1576,"CSD77YnlsYO":1580,"CSBY-aNFigi":1583,"CRio-xvAMeE":1598,"CRLYfUMA50j":1617,"COEzNL_AKxU":1684,"CN4NhvIgcBM":1690,"CHrkX_OgSH8":1806,"CHm12lRgiYq":1808,"CHl91WuAidW":1810,"CHce5b3ATKe":1811,"CGpHyJAgonn":1821,"CGW_X3Ugd-S":1832,"CGKFdPRg2j9":1841,"CFgks2xgIUK":1883,"CE_nGOpAPud":1902,"CE_h5I2ADLr":1903,"CE_KZTcg2cg":1905,"CEbvQ7hA16u":1941,"CEVVXqLAd-w":1944,"CDyPFibg5oK":1966,"CDwDo56AROA":1968,"CDeEm4Agt6h":1972,"CDbb3ACAP7E":1975,"CDbacrBgzN2":1976,"CDbYtiRASl1":1977,"CDLsGMuAA0j":1983,"CDGrXjOAcUO":1986,"CDA859_gaw8":1987,"CC-DCDGAWW_":1988,"CC9_54xgfS8":1990,"CC8QvQlA1ee":1991,"CC7KhX4g0Fe":1992,"CC2XmUvghka":1998,"CC0pD1RgNtS":2000,"CC0njZYAi_q":2002,"CC0l3fjgd03":2003,"CCqjkDGgIMH":2013,"CCqby4BgAAw":2014,"CClD-rBAcvg":2016,"CCA4bR6gRVB":2031,"CB7RZb1gbLd":2033,"CB7M_59AHsv":2034,"CBunt0wApSB":2045,"CBj3OuLAZ_n":2048,"CBhiVx0g0v1":2049,"CBhe0gmgFeg":2050,"CBIHxbNgFxu":2057,"CBFWb0RAHYj":2060,"CBAKP_4ADzX":2061,"CA-TYE4AAGP":2062,"CA7KIG3gTid":2065,"CA5DUmGgprm":2066,"CA4ftrvAbzF":2069,"CAzolNmAaL1":2071,"CAxcfxAAMnR":2073,"CAuZR8gA8Mp":2079,"CAphIGugZBZ":2080,"CAnPUnYgCjT":2081,"CAkULQjAuGr":2084,"CAcikhpgRtP":2088,"CAU89TsAYY4":2091,"CAP3Y6VAIBA":2095,"CANJ2wXg_N3":2097,"CAIV0q3gKsg":2099,"CAFiJUJAhe4":2100,"CAC1FhRgdL-":2102,"CAAIaDrA1zd":2106,"B_kIBSVgXSF":2120,"B_jgss5gk9t":2122,"B_e6KPpAYGF":2126,"B_W23KvgSle":2131,"B_SJ11YgUxg":2135,"B_SH6uPAXzR":2136,"B_PgdKbgTC6":2138,"B_PbVq0AZwo":2139,"B_H0sU3grP5":2143,"B_FA5CAAWDk":2145,"B_ATSZEg-SF":2148,"B-w1aWcg88N":2162,"B-Q89OPAdM3":2181,"B-Q64vtgsLN":2183,"B-EdomHgISa":2184,"B-Ec5TXAwLM":2185,"B93zwIpgObs":2187,"B9l3KKvA9sW":2191,"B8eDMP_gnW4":2219,"B8BthXYgqnU":2235,"B7r7TJkAUe3":2249,"B7YI-umAUET":2251,"B7H3dtgjrlu":2260,"B7BbRUVD25j":2265,"B66wXAOjgQr":2270,"B6r7FJoDlig":2278,"B6VF_bkjNyo":2286,"B6IhGREjWSh":2289,"B5xlZFHDD-R":2299,"B5uD6FnDxlk":2301,"B5sb5koDL6j":2303,"B5o0VsljP5_":2306,"B5Z4Zi1DVwU":2316,"B5St2ExjChX":2317,"B43pDxKDX_a":2330,"B4wrBH1juVV":2334,"B4rzbKpDv7F":2338,"B4mEa2bjta4":2339,"B4aH0SvDHW0":2350,"B4R9J_1Dhg0":2352,"B4R6DO5jN_4":2354,"B4KRwiSDST8":2362,"B4C5Tr3DZEI":2368,"B34gejijgm4":2376,"B33vMjMDo5N":2377,"B33tYUQjIN1":2378,"B33tBagj86d":2379,"B3uAgN6jqKe":2380,"B3t1GePDk_2":2381,"B188tZ_jXF5":2392,"By_leinj7Qi":2399,"ByVHXx2DYmK":2401};
fs.mkdirSync('check-images',{recursive:true});
for(const [id,i] of Object.entries(wanted)){
 const p=posts.get(id);if(!p)continue;
 console.log('CHECK',i,p.media_type,JSON.stringify((p.caption||'').split('#')[0].slice(0,210).replace(/[\r\n]/g,' ')));
 if(p.media_type==='VIDEO'||!p.media_url)continue;
 const u=new URL(p.media_url);
 if(u.protocol!=='https:'||!/(^|\.)(cdninstagram\.com|fbcdn\.net)$/.test(u.hostname))continue;
 try{
 const r=await fetch(u,{redirect:'error',signal:AbortSignal.timeout(15000)});
 if(!r.ok)continue;
 const b=Buffer.from(await r.arrayBuffer());
 if(b.length<5000||b[0]!==255||b[1]!==216)continue;
 let j=2;const segments=[b.subarray(0,2)];
 while(b[j]===255&&b[j+1]!==218){const k=j+2+b.readUInt16BE(j+2),t=b[j+1];if(t<225||t===226||t===238)segments.push(b.subarray(j,k));j=k}
 if(b[j+1]===218)fs.writeFileSync('check-images/'+i+'.jpg',Buffer.concat([...segments,b.subarray(j)]));
 }catch{console.log('Missing',i)}
}
