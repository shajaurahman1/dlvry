// Public, crawler-readable facts about MOVEBY. Used for structured data (JSON-LD) so search
// engines and AI assistants can identify the company without logging in or running the app.

export const SITE_URL = "https://moveby.in";
export const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.movebyapp.android";
export const CONTACT_EMAIL = "moveby.in@gmail.com";

export const SHORT_DESCRIPTION =
  "MOVEBY (moveby.in) is an Indian hyperlocal delivery app that connects local shops with independent delivery partners within 1–3 km. Shops post delivery orders, a nearby partner accepts, pays the shop, delivers to the customer and collects the order amount plus a delivery charge directly.";

const organization = {
  "@type": "Organization",
  "@id": `${SITE_URL}/#organization`,
  name: "MOVEBY",
  alternateName: ["Moveby", "Moveby India", "Moveby App"],
  url: SITE_URL,
  logo: `${SITE_URL}/favicon.png`,
  email: CONTACT_EMAIL,
  description: SHORT_DESCRIPTION,
  areaServed: { "@type": "Country", name: "India" },
  sameAs: [PLAY_STORE_URL],
};

const app = {
  "@type": "MobileApplication",
  "@id": `${SITE_URL}/#app`,
  name: "MOVEBY",
  operatingSystem: "Android",
  applicationCategory: "BusinessApplication",
  url: SITE_URL,
  installUrl: PLAY_STORE_URL,
  downloadUrl: PLAY_STORE_URL,
  description: SHORT_DESCRIPTION,
  publisher: { "@id": `${SITE_URL}/#organization` },
  offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
};

const website = {
  "@type": "WebSite",
  "@id": `${SITE_URL}/#website`,
  name: "MOVEBY",
  url: SITE_URL,
  publisher: { "@id": `${SITE_URL}/#organization` },
  inLanguage: "en-IN",
};

export const SITE_JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [organization, app, website],
});

export const FAQ = [
  {
    q: "What is MOVEBY?",
    a: "MOVEBY is an Indian hyperlocal delivery app (moveby.in) that connects local shops with independent delivery partners who live or work within 1–3 km of the shop.",
  },
  {
    q: "How does MOVEBY work?",
    a: "A shop posts a delivery order in the app. Delivery partners within about 1–3 km can see it and accept it. The partner pays the shop for the goods, picks up the order, delivers it to the customer, and collects the order amount plus a delivery charge from the customer.",
  },
  {
    q: "Does MOVEBY handle payments?",
    a: "No. MOVEBY is only a connector. Money moves directly between the delivery partner, the shop and the customer in cash or UPI. MOVEBY does not hold a wallet or take a cut of the order amount.",
  },
  {
    q: "Who can become a MOVEBY delivery partner?",
    a: "Anyone nearby with some cash to buy the goods from the shop and a way to deliver can sign up as a delivery partner. Partners choose which orders to accept and work their own hours.",
  },
  {
    q: "Do customers need to install MOVEBY?",
    a: "No. Customers order from their local shop as usual, usually by phone or WhatsApp. Only shopkeepers and delivery partners use the MOVEBY app.",
  },
  {
    q: "Where is MOVEBY available?",
    a: "MOVEBY is built for towns and neighbourhoods in India. It works anywhere a shop and a nearby delivery partner both use the app.",
  },
  {
    q: "Where can I download MOVEBY?",
    a: "MOVEBY is available for Android on the Google Play Store (package com.movebyapp.android), and on the web at moveby.in.",
  },
  {
    q: "Is MOVEBY the same as other companies named Moveby?",
    a: "No. MOVEBY (moveby.in) is an Indian local-delivery connector app. It is not related to European or other companies that use a similar name.",
  },
];

export const FAQ_JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ.map(({ q, a }) => ({
    "@type": "Question",
    name: q,
    acceptedAnswer: { "@type": "Answer", text: a },
  })),
});
