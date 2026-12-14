// Hoofdindeling van de site: lettertypen (Poppins en Mulish), gedeelde netwerkbalk, stijl en paginatitel.
import "./fonts.css";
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
      <body><Netwerkbalk />{children}</body>
    </html>
  );
}
