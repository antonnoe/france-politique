import { isGestopt } from "../../lib/gedeeld/bronstop.mjs";

/** Link naar een bron buiten de site; staat de bron op stop (lib/gedeeld/bronstop.mjs), dan gewone tekst zonder link. */
export default function Uit({ href, children, ...rest }) {
  return isGestopt(href) ? <span className="linkuit">{children}</span> : <a href={href} {...rest}>{children}</a>;
}
