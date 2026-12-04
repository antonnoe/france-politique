// Next.js-instellingen: basePath /politiek (API zonder basePath: zie vercel.json), beveiligingskoppen en meeleveren van de opgeslagen data.
import { BASIS } from "./lib/pad.mjs";

const config = {
  poweredByHeader: false,
  // Alles draait onder /politiek, want nieuws.infofrankrijk.com/politiek wijst naar https://france-politique.vercel.app/politiek.
  basePath: BASIS,
  // De routes lezen data/gevalideerd/*.json van schijf; zonder deze regel ontbreekt die map op Vercel.
  outputFileTracingIncludes: {
    "/api/**/*": ["./data/gevalideerd/**/*"],
    "/dossier/**/*": ["./data/gevalideerd/**/*"]
  },
  // De bestaande API-adressen zonder basePath (https://france-politique.vercel.app/api/v1/context en /api/v1/gezondheid,
  // gelezen door Nieuwsvoorziening en de Cockpit) blijven werken via een rewrite in vercel.json. Next staat een rewrite met
  // basePath:false alleen naar een externe bestemming toe; vercel.json is de gelijkwaardige, robuuste oplossing.
  async redirects() {
    return [{ source: "/", destination: BASIS, permanent: false, basePath: false }];
  },
  async headers() {
    return [{ source: "/:path*", headers: [
      { key: "Content-Security-Policy", value: "frame-ancestors 'self' https://infofrankrijk.com https://www.infofrankrijk.com https://infopoche.fr https://www.infopoche.fr" },
      // Tot de keuring en de toegankelijkheidstest klaar zijn: niet laten indexeren. Verwijder deze regel bij publicatie.
      { key: "X-Robots-Tag", value: "noindex, nofollow" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }
    ] }];
  }
};
export default config;
