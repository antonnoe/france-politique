// Hoofdindeling van de site: lettertypen, stijl en paginatitel.
import "./style.css";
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
      <body>{children}</body>
    </html>
  );
}
