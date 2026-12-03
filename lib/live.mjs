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
    const candidate=[];let v=null,n=null,occupied=null,groupTotal=null;
    $(t).find("tr").each((_,tr)=>{
      const cells=$(tr).find("th,td").toArray().map(c=>$(c).text().replace(/\s+/g," ").trim());
      const trimmed=cells.filter(Boolean);const name=trimmed[0]||"",last=trimmed.at(-1),value=Number(last);
      if(!/^\d+$/.test(last||""))return;
      if(/^Sièges vacants/i.test(name)){v=value;return;}
      if(/^Total des sièges$/i.test(name)){n=value;return;}
      if(/^Total des sièges pourvus$/i.test(name)){occupied=value;return;}
      if(/^Total groupe$/i.test(name)){groupTotal=value;return;}
      if(/^Total/i.test(name)||trimmed.length!==4)return;
      if(!/^\d+$/.test(trimmed[1])||!/^\d+$/.test(trimmed[2])||Number(trimmed[1])+Number(trimmed[2])!==value)return;
      candidate.push({name,seats:value});
    });
    if(validSeats(candidate,v,n)&&occupied===n-v&&groupTotal===candidate.filter(r=>r.name!=="Non inscrit").reduce((sum,r)=>sum+r.seats,0)){rows=candidate;vacant=v;total=n;}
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

const deputySource="https://data.assemblee-nationale.fr/acteurs/deputes-en-exercice";
const deputyCsv="https://data.assemblee-nationale.fr/static/openData/repository/17/amo/deputes_actifs_csv_opendata/liste_deputes_libre_office.csv";
export function parseDeputies(raw,assemblyData){
  const parsed=validateCsv(Papa.parse(raw.replace(/^\uFEFF/,""),{header:true,skipEmptyLines:"greedy",transformHeader:h=>h.trim()}));
  const required=["identifiant","Prénom","Nom","Région","Département","Numéro de circonscription","Groupe politique (complet)","Groupe politique (abrégé)"];
  if(required.some(k=>!parsed.columns.includes(k)))throw Error("Onbekend schema afgevaardigden");
  const rows=parsed.rows.map(r=>({id:r.identifiant.trim(),name:r["Prénom"].trim()+" "+r["Nom"].trim(),region:r["Région"].trim(),department:r["Département"].trim(),district:r["Numéro de circonscription"].trim(),group:r["Groupe politique (complet)"].trim(),abbreviation:r["Groupe politique (abrégé)"].trim()}));
  if(assemblyData.status!=="live"||rows.length!==assemblyData.total-assemblyData.vacant||new Set(rows.map(r=>r.id)).size!==rows.length||rows.some(r=>!r.id||!r.name.trim()||!r.group))throw Error("Afgevaardigden niet volledig bevestigd");
  return rows.sort((a,b)=>a.name.localeCompare(b.name,"fr"));
}
export async function getDeputies(){
  try{
    const [raw,assemblyData]=await Promise.all([request(deputyCsv,3000000,"text/csv"),getAssembly()]);
    return {status:"live",checked:now(),source:deputySource,rows:parseDeputies(raw,assemblyData)};
  }catch{return {status:"unavailable",checked:now(),source:deputySource,rows:[]};}
}
