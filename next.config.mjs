// Next.js-instellingen: beveiligingskoppen en meeleveren van de opgeslagen, gevalideerde data.
const config = {
  poweredByHeader: false,
  // De routes lezen data/gevalideerd/*.json van schijf; zonder deze regel ontbreekt die map op Vercel.
  outputFileTracingIncludes: { "/api/**/*": ["./data/gevalideerd/**/*"] },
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
