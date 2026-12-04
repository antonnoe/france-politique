// Hoofdindeling van de site: lettertypen (Poppins en Mulish), gedeelde netwerkbalk, stijl en paginatitel.
import "./style.css";
import "./dossier.css";
import Netwerkbalk from "./components/Netwerkbalk.js";

export const metadata = {
  // Tot publicatie niet laten indexeren (zie ook next.config.mjs).
  robots: { index: false, follow: false },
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
