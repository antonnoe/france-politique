export function safeUrl(value) {
  try { const u=new URL(value); return u.protocol==="https:" && !u.username && !u.password ? u.href : null; } catch { return null; }
}
export function dateOk(value){return typeof value==="string" && /^\d{4}-\d{2}-\d{2}/.test(value) && Number.isFinite(Date.parse(value)) && Date.parse(value)<=Date.now()+86400000;}
export function validSeats(rows,vacant,total){
  return Array.isArray(rows)&&rows.length>=2&&rows.some(r=>r.name==="Non inscrit")&&new Set(rows.map(r=>r.name)).size===rows.length&&rows.every(r=>typeof r.name==="string"&&r.name.trim()&&Number.isInteger(r.seats)&&r.seats>=0)&&Number.isInteger(vacant)&&vacant>=0&&total===577&&rows.reduce((s,r)=>s+r.seats,0)+vacant===total;
}
export function validateNews(raw,channel){
  if(!raw||!Array.isArray(raw.berichten)||raw.aantal!==raw.berichten.length)throw Error("Ongeldig nieuwsschema");
  const valid=raw.berichten.every(b=>b&&typeof b.id==="string"&&/^[a-zA-Z0-9_-]+$/.test(b.id)&&typeof b.kop==="string"&&b.kop.trim()&&typeof b.samenvatting==="string"&&b.categorie==="politiek"&&dateOk(b.gepubliceerdOp)&&Array.isArray(b.bronnen)&&b.bronnen.length>0&&b.bronnen.every(s=>s&&typeof s.naam==="string"&&safeUrl(s.url)&&dateOk(s.datum))&&b.kanalen&&typeof b.kanalen.actueel==="boolean"&&typeof b.kanalen.infofrankrijk==="boolean"&&typeof b.kanalen.infopoche==="boolean"&&["pers","overheid"].includes(b.soort));
  if(!valid)throw Error("Onvolledige nieuwsgegevens");
  const selected=raw.berichten.filter(b=>b.kanalen.actueel===true&&(!channel||b.kanalen[channel]===true));
  return selected.map(b=>({id:b.id,title:b.kop,summary:b.samenvatting,date:b.gepubliceerdOp,kind:b.soort,url:"https://nieuws.infofrankrijk.com/bericht/"+encodeURIComponent(b.id),sources:b.bronnen.map(s=>({name:s.naam,url:safeUrl(s.url),date:s.datum}))}));
}
export function validateCsv(parsed){
  if(parsed.errors.length||!parsed.meta.fields||parsed.meta.fields.length<2||new Set(parsed.meta.fields).size!==parsed.meta.fields.length||!parsed.data.length||parsed.data.length>10000||parsed.data.some(r=>Object.keys(r).length!==parsed.meta.fields.length||Object.values(r).some(v=>typeof v!=="string")))throw Error("Onverwacht CSV-schema");
  return {columns:parsed.meta.fields,rows:parsed.data};
}
