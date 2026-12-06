import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { DlvryLogo } from "@/components/brand/logo";
import { MadeByFooter } from "@/components/site-footer";
import { pageHead } from "@/lib/metadata";
import { FAQ, FAQ_JSON_LD, PLAY_STORE_URL, CONTACT_EMAIL, SITE_URL } from "@/lib/seo";

export const Route = createFileRoute("/about")({
  head: () => ({
    ...pageHead(
      "About MOVEBY — Indian hyperlocal delivery app",
      "What MOVEBY is, how it works for shops, delivery partners and customers, and where to download it.",
    ),
    links: [{ rel: "canonical", href: `${SITE_URL}/about` }],
    scripts: [{ type: "application/ld+json", children: FAQ_JSON_LD }],
  }),
  component: AboutPage,
});

function AboutPage() {
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-4">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </Link>
          <Link to="/">
            <DlvryLogo className="text-xl" />
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-5 pb-24 pt-10 text-sm leading-relaxed text-foreground/90">
        <p className="font-serif-italic text-sm text-muted-foreground">About</p>
        <h1 className="mt-1 text-4xl font-black tracking-tight text-foreground">What is MOVEBY?</h1>

        <p className="mt-6 text-base">
          <strong>MOVEBY</strong> (moveby.in) is an Indian hyperlocal delivery app that connects
          local shops with independent delivery partners who are nearby, usually within 1–3 km of
          the shop. It lets any neighbourhood shop offer home delivery without hiring delivery
          staff, and lets people in the same town earn a delivery charge on each order they deliver.
        </p>

        <h2 className="mt-10 text-2xl font-black text-foreground">How it works</h2>
        <ol className="mt-4 list-decimal space-y-2 pl-5">
          <li>A customer orders from their local shop, usually by phone or WhatsApp.</li>
          <li>The shop posts the delivery order in the MOVEBY app.</li>
          <li>
            Delivery partners within about 1–3 km of the shop see the order and one accepts it.
          </li>
          <li>The partner pays the shop for the goods and picks up the order.</li>
          <li>
            The partner delivers to the customer and collects the order amount plus a delivery
            charge.
          </li>
        </ol>

        <h2 className="mt-10 text-2xl font-black text-foreground">Who it is for</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5">
          <li>
            <strong>Shops</strong> — groceries, medical stores, bakeries, mobile and hardware shops
            and any local store that gets “can you deliver it home?” calls but has no one to send.
          </li>
          <li>
            <strong>Delivery partners</strong> — students, young people and anyone nearby who wants
            to earn close to home, with no boss and their own hours. They need some cash to buy the
            goods from the shop first.
          </li>
          <li>
            <strong>Customers</strong> — get their trusted local shop delivered to the door. They do
            not need to install anything.
          </li>
        </ul>

        <h2 className="mt-10 text-2xl font-black text-foreground">Payments</h2>
        <p className="mt-4">
          MOVEBY is only a connector. It does not hold a wallet, run a payment gateway or take a cut
          of the order amount. Money moves directly between the delivery partner, the shop and the
          customer, in cash or UPI.
        </p>

        <h2 className="mt-10 text-2xl font-black text-foreground">Download</h2>
        <p className="mt-4">
          MOVEBY is available for Android on the{" "}
          <a href={PLAY_STORE_URL} className="font-semibold text-primary underline">
            Google Play Store
          </a>{" "}
          (package <code>com.movebyapp.android</code>) and on the web at{" "}
          <a href={SITE_URL} className="font-semibold text-primary underline">
            moveby.in
          </a>
          .
        </p>

        <h2 className="mt-10 text-2xl font-black text-foreground">Frequently asked questions</h2>
        <div className="mt-4 space-y-5">
          {FAQ.map(({ q, a }) => (
            <div key={q}>
              <h3 className="font-bold text-foreground">{q}</h3>
              <p className="mt-1">{a}</p>
            </div>
          ))}
        </div>

        <h2 className="mt-10 text-2xl font-black text-foreground">Contact</h2>
        <p className="mt-4">
          Email:{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold text-primary underline">
            {CONTACT_EMAIL}
          </a>
        </p>
      </main>
      <MadeByFooter />
    </div>
  );
}
