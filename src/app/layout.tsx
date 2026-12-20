import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { ToastProvider } from "@/components/ui/ToastProvider";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "PPDB Online Pondok Pesantren Jamanis",
    template: "%s | PPDB PP Jamanis",
  },
  description:
    "Sistem Pendaftaran Santri Baru Online, Cek Status Pendaftaran, dan Portal Santri Pondok Pesantren Jamanis.",
};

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

