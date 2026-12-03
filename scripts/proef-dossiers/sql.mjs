// Leest COPY-blokken (PostgreSQL-dump, tab-gescheiden) uit een tekststroom.
// Alleen de gevraagde tabellen worden bewaard; de rest wordt overgeslagen.
// Codering: dosleg.sql is UTF-8, ameli.sql is Windows-1252 (gemeten, zie resultaat.json bron-metingen).

function ontsnap(v) {
  if (v === '\\N') return null;
  if (!v.includes('\\')) return v;
  return v.replace(/\\(.)/g, (_, c) => (c === 't' ? '\t' : c === 'n' ? '\n' : c === 'r' ? '\r' : c));
}

/**
 * @param {AsyncIterable<Buffer>} stroom
 * @param {Record<string,(rij:Record<string,string|null>)=>void>} verwerkers  tabelnaam -> callback per rij
 */
export async function leesCopyBlokken(stroom, verwerkers, codering = 'utf-8') {
  const dec = new TextDecoder(codering);
  let rest = '';
  let tabel = null;
  let kolommen = null;
  let actief = false;
  const verwerkLijn = (lijn) => {
    if (tabel === null) {
      if (lijn.startsWith('COPY ')) {
        const m = /^COPY (\w+) \((.*)\) FROM stdin;$/.exec(lijn);
        if (m) {
          tabel = m[1];
          actief = Object.hasOwn(verwerkers, tabel);
          kolommen = actief ? m[2].split(', ').map((k) => k.replace(/"/g, '')) : null;
        }
      }
      return;
    }
    if (lijn === '\\.') { tabel = null; actief = false; return; }
    if (!actief) return;
    const delen = lijn.split('\t');
    const rij = {};
    for (let i = 0; i < kolommen.length; i++) rij[kolommen[i]] = ontsnap(delen[i] ?? '\\N');
    verwerkers[tabel](rij);
  };
  for await (const chunk of stroom) {
    rest += dec.decode(chunk, { stream: true });
    let start = 0;
    let i;
    while ((i = rest.indexOf('\n', start)) >= 0) {
      verwerkLijn(rest.slice(start, i));
      start = i + 1;
    }
    rest = rest.slice(start);
  }
  rest += dec.decode();
  if (rest) verwerkLijn(rest);
}
