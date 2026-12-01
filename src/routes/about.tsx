import { pageHead } from "@/lib/metadata";
import { createFileRoute, Link } from "@tanstack/react-router";
import { DlvryLogo } from "@/components/brand/logo";
import { ArrowLeft } from "lucide-react";

export const Route = createFileRoute("/about")({
  head: () => ({
    ...pageHead(
      "About MOVEBY",
      "What MOVEBY is, who it's for, and how a shop delivery request reaches a nearby independent rider.",
      "/about",
    ),
    scripts: [
      {
        tag: "script" as const,
        attrs: { type: "application/ld+json" },
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "AboutPage",
          name: "About MOVEBY",
          url: "https://www.moveby.in/about",
          mainEntity: {
            "@type": "SoftwareApplication",
            name: "MOVEBY",
            applicationCategory: "BusinessApplication",
            operatingSystem: "ANDROID",
            url: "https://www.moveby.in",
            description:
              "MOVEBY is a technology platform that connects independent local shops (grocery, pharmacy, bakery, restaurant, stationery, electronics and other categories) with independent delivery partners in the same area, so a shop can get a customer's order delivered without running its own delivery staff. MOVEBY does not sell products, does not employ delivery partners, and does not process or hold any payment — money moves directly between the shop, the delivery partner and the customer, in cash or UPI, with no commission taken by MOVEBY on the delivery charge. Delivery handover is confirmed with a one-time code (OTP) shared with the customer, and shops and delivery partners rate each other after every delivery.",
            author: {
              "@type": "Organization",
              name: "MOVEBY",
              url: "https://www.moveby.in",
              email: "moveby.in@gmail.com",
            },
            areaServed: "IN",
          },
        }),
      },
    ],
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
      <main className="mx-auto max-w-3xl px-5 pb-24 pt-10">
        <p className="font-serif-italic text-sm text-muted-foreground">What MOVEBY is</p>
        <h1 className="mt-1 text-4xl font-black tracking-tight">About MOVEBY</h1>

        <div className="prose prose-neutral mt-10 max-w-none text-sm leading-relaxed text-foreground/90">
          <Section title="What MOVEBY is">
            <p>
              MOVEBY is a technology platform, available as an Android app, that connects
              independent local shops with independent delivery partners operating in the same
              area. A shop that doesn't run its own delivery staff can request a nearby delivery
              partner through MOVEBY instead of turning the order away. MOVEBY does not sell
              products, does not employ delivery partners, and does not transport goods itself — it
              only introduces the two sides and lets them coordinate the delivery.
            </p>
          </Section>

          <Section title="Who it's for">
            <p>
              Shops of any local category — grocery, pharmacy, restaurants, bakeries, stationery,
              electronics and others — on one side, and independent, freelance delivery partners who
              choose their own working hours and how far from their own location they're willing to
              ride, on the other.
            </p>
          </Section>

          <Section title="How a delivery actually happens">
            <ol className="mt-2 list-decimal space-y-2 pl-5">
              <li>A customer calls the shop directly and places their order, as they always have.</li>
              <li>
                The shop opens MOVEBY and sends a delivery request with a pickup location and a
                delivery charge it sets itself.
              </li>
              <li>
                Nearby delivery partners within the shop's chosen radius are alerted and one of
                them accepts the request.
              </li>
              <li>The delivery partner picks up the order from the shop and heads to the customer.</li>
              <li>
                Handover is confirmed with a short one-time code (OTP) the customer shares with the
                delivery partner — this is what the app marks as "delivered."
              </li>
              <li>
                The customer pays in cash or by UPI, directly at the doorstep. MOVEBY is never in
                that payment at any point.
              </li>
            </ol>
          </Section>

          <Section title="No commission, no wallet">
            <p>
              The delivery charge is set by the shop, not by MOVEBY, and MOVEBY does not take a cut
              of it. There's no in-app wallet and no payment gateway sitting between the parties —
              cash and UPI payments happen directly between the customer, the shop and the delivery
              partner, the same way they would without the app.
            </p>
          </Section>

          <Section title="Trust and safety">
            <p>
              Shops and delivery partners rate each other after every delivery. A shop that has a
              bad experience with a particular delivery partner can block that partner from seeing
              its future requests — reversibly, and without affecting that partner's ability to work
              with any other shop. Delivery handover requires the OTP the customer was given, so a
              delivery can't be marked complete without the customer actually having received it.
            </p>
          </Section>

          <Section title="Where it operates">
            <p>
              MOVEBY started in Kerala, India, and is built to work in any town where local shops and
              independent delivery partners exist — it doesn't depend on warehouses, a delivery
              fleet, or any infrastructure of its own.
            </p>
          </Section>

          <Section title="Contact">
            <p>
              <a href="mailto:moveby.in@gmail.com" className="text-primary underline">
                moveby.in@gmail.com
              </a>
            </p>
          </Section>
        </div>
      </main>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-lg font-bold">{title}</h2>
      <div className="mt-2 text-sm text-muted-foreground">{children}</div>
    </section>
  );
}
