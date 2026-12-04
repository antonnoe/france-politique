// Gedeelde netwerkbalk van Communities Abroad (één script voor alle platforms). Valt het script uit, dan blijft de pagina werken.
import Script from "next/script";

export default function Netwerkbalk() {
  return <>
    <div id="canet-slot" style={{ minHeight: 66 }} />
    <Script src="https://nlfr-menu.vercel.app/canet.js" strategy="afterInteractive" />
  </>;
}
