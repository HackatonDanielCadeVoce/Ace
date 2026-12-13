import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./dashboard.css";
import "./municipal-theme.css";
import { ServiceWorkerRegistration } from "@/components/service-worker-registration";
import { VlibrasWidgetScript } from "@/components/vlibras-widget-script";

export const metadata: Metadata = {
  applicationName: "Minuano",
  title: "Minuano | Defesa Civil de Pelotas",
  description:
    "Informação e serviços digitais da Defesa Civil de Pelotas.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Minuano",
  },
  icons: {
    icon: [
      { url: "/minuano-mark.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#0A2E5C",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html data-scroll-behavior="smooth" lang="pt-BR">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible+Next:wght@400;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <ServiceWorkerRegistration />
        {children}
        <VlibrasWidgetScript />
      </body>
    </html>
  );
}
