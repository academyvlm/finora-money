import type { Metadata, Viewport } from "next";
import { Inter, Montserrat } from "next/font/google";
import { Header } from "@/components/Header";
import { HideOnAdmin } from "@/components/HideOnAdmin";
import { Footer } from "@/components/Footer";
import { JsonLd } from "@/components/JsonLd";
import { MobileActionBar } from "@/components/MobileActionBar";
import { SiteProvider } from "@/components/SiteProvider";
import { SITE, fullAddress, type Site } from "@/config/site";
import { demoMode } from "@/lib/demo";
import { getSite } from "@/lib/settings";
import "./globals.css";

// Self-hosted at build time: no request to Google, no layout shift.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const montserrat = Montserrat({ subsets: ["latin"], variable: "--font-montserrat", display: "swap", weight: ["600", "700"] });

export async function generateMetadata(): Promise<Metadata> {
  const description = `Check your personal loan eligibility in minutes. Compare offers from RBI-registered lenders, minimal documents, clear charges and a processing fee refunded upon approval.`;
  return {
    metadataBase: new URL(SITE.url),
    title: {
      default: `Personal Loan Online – Check Eligibility in Minutes | ${SITE.brand}`,
      template: `%s | ${SITE.brand}`,
    },
    description,
    applicationName: SITE.brand,
    keywords: ["personal loan", "instant personal loan", "personal loan online", "EMI calculator", "loan eligibility", "RBI registered lenders", "India"],
    openGraph: {
      type: "website",
      locale: "en_IN",
      siteName: SITE.brand,
      title: `Personal Loan Online | ${SITE.brand}`,
      description,
      url: "/",
    },
    twitter: { card: "summary_large_image" },
    robots: demoMode() ? { index: false, follow: false } : { index: true, follow: true, "max-image-preview": "large" },
    formatDetection: { telephone: false },
  };
}

export const viewport: Viewport = {
  themeColor: "#ffffff",
};

const orgLd = (site: Site) => ({
  "@context": "https://schema.org",
  "@type": "FinancialService",
  "@id": `${site.url}/#org`,
  name: site.brand,
  legalName: site.companyName,
  slogan: site.tagline,
  url: site.url,
  logo: `${site.url}/icon`,
  telephone: site.phone,
  email: site.email,
  areaServed: "IN",
  address: {
    "@type": "PostalAddress",
    streetAddress: site.address.street,
    addressLocality: site.address.city,
    addressRegion: site.address.state,
    postalCode: site.address.pin,
    addressCountry: "IN",
  },
  description: `${site.brand} (${fullAddress(site)}) is a ${site.role} connecting borrowers with RBI-regulated lenders.`,
});

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const site = await getSite();
  return (
    <html lang="en-IN" className={`${inter.variable} ${montserrat.variable}`}>
      <body className="flex min-h-dvh flex-col pb-[68px] font-sans md:pb-0 has-[[data-admin]]:pb-0">
        <JsonLd data={orgLd(site)} />
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-white focus:px-4 focus:py-2">
          Skip to content
        </a>
        <SiteProvider site={site}>
          {demoMode() && (
            <p className="bg-amber-400 px-4 py-1.5 text-center text-[12.5px] font-semibold text-amber-950">
              Demo website: no real loans, SMS or payments. OTPs are shown on screen.
            </p>
          )}
          <HideOnAdmin>
            <Header />
          </HideOnAdmin>
          <main id="main" className="flex-1">{children}</main>
          <HideOnAdmin>
            <Footer />
          </HideOnAdmin>
          {/* Not on /apply: the form has its own sticky Continue button there. */}
          <HideOnAdmin alsoHide={["/apply"]}>
            <MobileActionBar />
          </HideOnAdmin>
        </SiteProvider>
      </body>
    </html>
  );
}
