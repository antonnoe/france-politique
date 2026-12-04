// Hoofdindeling van de site: lettertypen (Poppins en Mulish), gedeelde netwerkbalk, stijl en paginatitel.
import "./style.css";
import "./dossier.css";
import Netwerkbalk from "./components/Netwerkbalk.js";

export const metadata = {
  // Indexeerbaar (besluit opdrachtgever 04-12-2026); de canonical staat per pagina op nieuws.infofrankrijk.com/politiek (zie lib/pad.mjs, publiekeUrl).
  robots: { index: true, follow: true },
  metadataBase: new URL("https://nieuws.infofrankrijk.com"),
  title: "France Politique | De Franse politiek begrijpen",
  description:
    "Verken Franse politieke partijen, instituties, actualiteit en de Europese Unie.",
};
export default function Layout({ children }) {
  return (
    <html lang="nl">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Mulish:wght@400;600;700;800&family=Poppins:wght@500;600;700&display=swap" />
      </head>
      <body><Netwerkbalk />{children}</body>
    </html>
  );
}
