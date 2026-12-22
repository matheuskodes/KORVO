import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'K.O.R.V.O. · Kosmos Rocketry',
  description:
    'K.O.R.V.O. — Kosmos Optimization, RocketPy, Variance & Observations. Plataforma móvel e offline da Kosmos Rocketry.',
  manifest: '/manifest.webmanifest',
  applicationName: 'K.O.R.V.O.',
  icons: {
    icon: '/favicon.png',
    apple: '/icons/korvo-512.png',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'K.O.R.V.O.',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
