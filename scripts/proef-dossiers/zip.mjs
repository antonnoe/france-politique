// Minimale zip-lezer op node:fs en node:zlib (geen dependencies).
// Ondersteunt zip64 (nodig: Amendements.json.zip heeft meer dan 65535 bestanden)
// en leest per bestand of als stroom (voor de SQL-dumps van 1,2 GB).
import fs from 'node:fs';
import zlib from 'node:zlib';

function leesBlok(fd, positie, lengte) {
  const buf = Buffer.alloc(lengte);
  fs.readSync(fd, buf, 0, lengte, positie);
  return buf;
}

export function openZip(pad) {
  const fd = fs.openSync(pad, 'r');
  const grootte = fs.fstatSync(fd).size;
  // End of central directory zoeken in de laatste 64 KB
  const staartLen = Math.min(grootte, 65557);
  const staart = leesBlok(fd, grootte - staartLen, staartLen);
  let eocd = -1;
  for (let i = staart.length - 22; i >= 0; i--) {
    if (staart.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error(`Geen zip-einde gevonden in ${pad}`);
  let aantal = staart.readUInt16LE(eocd + 10);
  let cdGrootte = staart.readUInt32LE(eocd + 12);
  let cdOffset = staart.readUInt32LE(eocd + 16);
  if (aantal === 0xffff || cdOffset === 0xffffffff || cdGrootte === 0xffffffff) {
    // zip64: locator staat 20 bytes voor het EOCD
    const loc = eocd - 20;
    if (loc < 0 || staart.readUInt32LE(loc) !== 0x07064b50) throw new Error('zip64-locator ontbreekt');
    const z64Offset = Number(staart.readBigUInt64LE(loc + 8));
    const z64 = leesBlok(fd, z64Offset, 56);
    if (z64.readUInt32LE(0) !== 0x06064b50) throw new Error('zip64-EOCD ongeldig');
    aantal = Number(z64.readBigUInt64LE(32));
    cdGrootte = Number(z64.readBigUInt64LE(40));
    cdOffset = Number(z64.readBigUInt64LE(48));
  }
  const cd = leesBlok(fd, cdOffset, cdGrootte);
  const entries = new Map();
  let p = 0;
  for (let n = 0; n < aantal; n++) {
    if (cd.readUInt32LE(p) !== 0x02014b50) throw new Error('centrale map beschadigd');
    const methode = cd.readUInt16LE(p + 10);
    let csize = cd.readUInt32LE(p + 20);
    let usize = cd.readUInt32LE(p + 24);
    const nl = cd.readUInt16LE(p + 28);
    const el = cd.readUInt16LE(p + 30);
    const cl = cd.readUInt16LE(p + 32);
    let offset = cd.readUInt32LE(p + 42);
    const naam = cd.toString('utf8', p + 46, p + 46 + nl);
    // zip64 extra veld
    let q = p + 46 + nl;
    const eind = q + el;
    while (q + 4 <= eind) {
      const id = cd.readUInt16LE(q);
      const len = cd.readUInt16LE(q + 2);
      if (id === 1) {
        let r = q + 4;
        if (usize === 0xffffffff) { usize = Number(cd.readBigUInt64LE(r)); r += 8; }
        if (csize === 0xffffffff) { csize = Number(cd.readBigUInt64LE(r)); r += 8; }
        if (offset === 0xffffffff) { offset = Number(cd.readBigUInt64LE(r)); r += 8; }
      }
      q += 4 + len;
    }
    entries.set(naam, { naam, methode, csize, usize, offset });
    p += 46 + nl + el + cl;
  }

  function dataStart(e) {
    const lh = leesBlok(fd, e.offset, 30);
    if (lh.readUInt32LE(0) !== 0x04034b50) throw new Error('lokale header ongeldig: ' + e.naam);
    return e.offset + 30 + lh.readUInt16LE(26) + lh.readUInt16LE(28);
  }

  return {
    pad,
    entries,
    namen: () => [...entries.keys()],
    lees(naam) {
      const e = entries.get(naam);
      if (!e) throw new Error(`Niet in zip: ${naam}`);
      const ruw = leesBlok(fd, dataStart(e), e.csize);
      if (e.methode === 0) return ruw;
      if (e.methode === 8) return zlib.inflateRawSync(ruw);
      throw new Error(`Compressiemethode ${e.methode} niet ondersteund`);
    },
    leesJson(naam) { return JSON.parse(this.lees(naam).toString('utf8')); },
    // Stroom voor grote bestanden (SQL-dump)
    stroom(naam) {
      const e = entries.get(naam);
      const bron = fs.createReadStream(pad, { fd, autoClose: false, start: dataStart(e), end: dataStart(e) + e.csize - 1 });
      return e.methode === 8 ? bron.pipe(zlib.createInflateRaw()) : bron;
    },
    sluit() { fs.closeSync(fd); },
  };
}
