import Link from "next/link";
import { APP_NAME } from "@/lib/constants";
import { BrandLogo } from "@/components/ui/brand-logo";

export function StoreFooter({
  storeName = APP_NAME,
  contactEmail,
  contactPhone,
}: {
  storeName?: string;
  contactEmail?: string | null;
  contactPhone?: string | null;
}) {
  return (
    <footer className="bg-card border-t">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-3 lg:px-8">
        <div>
          <Link
            href="/"
            className="inline-block"
            aria-label={`${storeName} — Accueil`}
          >
            <BrandLogo surface="theme" alt="" sizes="160px" className="w-40" />
          </Link>
          <p className="text-muted-foreground mt-3 max-w-sm text-sm leading-6">
            Des essentiels choisis avec soin, un service humain et une livraison
            fiable partout au Maroc.
          </p>
        </div>
        <div>
          <p className="text-sm font-semibold">Aide</p>
          <nav className="text-muted-foreground mt-3 grid gap-2 text-sm">
            <Link href="/faq">Questions fréquentes</Link>
            <Link href="/shipping-returns">Livraison et retours</Link>
            <Link href="/track-order">Suivre ma commande</Link>
          </nav>
        </div>
        <div>
          <p className="text-sm font-semibold">Informations</p>
          <nav className="text-muted-foreground mt-3 grid gap-2 text-sm">
            <Link href="/privacy">Confidentialité</Link>
            <Link href="/terms">Conditions générales</Link>
            <Link href="/contact">Nous contacter</Link>
            {contactEmail && (
              <a href={`mailto:${contactEmail}`}>{contactEmail}</a>
            )}
            {contactPhone && <a href={`tel:${contactPhone}`}>{contactPhone}</a>}
          </nav>
        </div>
      </div>
      <div className="text-muted-foreground border-t px-4 py-5 text-center text-xs">
        © {new Date().getFullYear()} {storeName}. Tous droits réservés.
      </div>
    </footer>
  );
}
