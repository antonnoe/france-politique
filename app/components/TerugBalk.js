// Terugweg naar het nieuwsbericht (server): vaste balk bovenaan en grote knop onderaan, in hetzelfde tabblad.
// De url komt uit valideerTerugknop (vaste basis plus bevestigd id), nooit uit vrije invoer.
export function TerugBalk({ terug }) {
  if (!terug?.geldig) return null;
  return <div className="terugbalk"><a href={terug.url}><span className="pijl" aria-hidden="true">←</span><span><b>Terug naar het bericht</b><small>{terug.titel}</small></span></a></div>;
}
export function GrootTerug({ terug }) {
  if (!terug?.geldig) return null;
  return <a className="grootterug" href={terug.url}>← Terug naar het bericht</a>;
}
