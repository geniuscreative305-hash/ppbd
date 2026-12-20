import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { getCmsSettings } from "@/lib/queries";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const cms = await getCmsSettings();
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://ppbd.vercel.app";

  let metadataBase: URL | undefined;
  try {
    metadataBase = new URL(appUrl);
  } catch {
    metadataBase = undefined;
  }

  const titleDefault = `${cms.siteIdentity.tagline} ${cms.siteIdentity.institutionName}`;
  const description = cms.landingContent.heroSubtitle;
  const logoUrl = cms.siteIdentity.logoUrl;
  const ogImage = logoUrl || cms.siteIdentity.bannerUrl;

  return {
    metadataBase,
    title: {
      default: titleDefault,
      template: `%s | ${cms.siteIdentity.shortName}`,
    },
    description,
    icons: logoUrl
      ? {
          icon: [{ url: logoUrl }],
          shortcut: [{ url: logoUrl }],
          apple: [{ url: logoUrl }],
        }
      : undefined,
    openGraph: {
      title: titleDefault,
      description,
      siteName: cms.siteIdentity.institutionName,
      locale: "id_ID",
      type: "website",
      images: ogImage
        ? [
            {
              url: ogImage,
              alt: `Logo ${cms.siteIdentity.institutionName}`,
            },
          ]
        : undefined,
    },
    twitter: {
      card: "summary",
      title: titleDefault,
      description,
      images: ogImage ? [ogImage] : undefined,
    },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0F5132",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={plusJakartaSans.variable}>
      <body className="min-h-dvh bg-[#FAF9F6] text-[#18181B] antialiased">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}

