import {load} from "cheerio";
import Papa from "papaparse";
import {assembly,snapshot,checked,electionSets} from "./knowledge.mjs";
import {safeUrl,dateOk,validSeats,validateNews,validateCsv} from "./validation.mjs";
const now=()=>new Date().toISOString();
async function request(url,limit,accept){
  const res=await fetch(url,{cache:"no-store",signal:AbortSignal.timeout(9000),headers:{Accept:accept}});
  if(!res.ok)throw Error("HTTP "+res.status);
  const bytes=await res.arrayBuffer();if(bytes.byteLength>limit)throw Error("Bron te groot");
  return new TextDecoder().decode(bytes);
}
export function parseAssembly(html){
  const $=load(html);let rows=[],vacant=null,total=null;
  $("table").each((_,t)=>{
    const candidate=[];let v=null,n=null;
    $(t).find("tr").each((_,tr)=>{
      const cells=$(tr).find("th,td").toArray().map(c=>$(c).text().replace(/\s+/g," ").trim());
      const name=cells[0]||"",last=cells.at(-1),value=Number(last);
      if(!/^\d+$/.test(last||""))return;
      if(/^Sièges vacants/i.test(name)){v=value;return;}
      if(/^Total des sièges$/i.test(name)){n=value;return;}
      if(/^Total/i.test(name)||cells.length!==4)return;
      candidate.push({name,seats:value});
    });
    if(validSeats(candidate,v,n)){rows=candidate;vacant=v;total=n;}
  });
  if(!validSeats(rows,vacant,total))throw Error("Zeteltelling niet verifieerbaar");
  return {rows,vacant,total};
}
export async function getAssembly(){
  try{return {status:"live",checked:now(),source:assembly,...parseAssembly(await request(assembly,3000000,"text/html"))};}
  catch{return {status:"snapshot",checked,attempted:now(),source:assembly,rows:snapshot,vacant:3,total:577};}
}
export async function getNews(channel){
  try{const raw=JSON.parse(await request("https://nieuws.infofrankrijk.com/api/nieuws?categorie=politiek&limiet=30",3000000,"application/json"));return {status:"live",checked:now(),items:validateNews(raw,channel)};}
  catch{return {status:"unavailable",checked:now(),items:[]};}
}
export async function getElection(key){
  const cfg=electionSets[key];if(!cfg)throw Error("Onbekende dataset");
  const source="https://www.data.gouv.fr/datasets/"+cfg.slug;
  try{
    const meta=JSON.parse(await request("https://www.data.gouv.fr/api/1/datasets/"+cfg.slug+"/",3000000,"application/json"));
    const resource=meta.resources?.find(r=>r.id===cfg.id&&String(r.format).toLowerCase()==="csv");
    const updated=resource?.last_modified||meta.last_modified;
    if(!resource||!dateOk(updated)||!safeUrl(resource.url))throw Error("Bronmetadata ontbreekt");
    // Use fixed publisher resource ID, not arbitrary supplied URL.
    const raw=await request("https://www.data.gouv.fr/api/1/datasets/r/"+cfg.id,6000000,"text/csv,application/octet-stream");
    const data=validateCsv(Papa.parse(raw.replace(/^\uFEFF/,""),{header:true,skipEmptyLines:"greedy",transformHeader:h=>h.trim()}));
    return {status:"external",source,title:cfg.title,updated,checked:now(),...data};
  }catch{return {status:"unavailable",source,title:cfg.title,checked:now(),columns:[],rows:[]};}
}
