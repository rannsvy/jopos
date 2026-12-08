import type { Metadata } from 'next';
import { Fraunces, JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import { AppProviders } from './providers';
import './globals.css';

const fraunces = Fraunces({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--font-fraunces',
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jakarta',
});

const jetbrains = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-jetbrains',
});

export const metadata: Metadata = {
  title: "JoPOS — RM Pempek Dapur'e Mamiku",
  description:
    "Sistem Informasi Pengadaan, Persediaan, Pemesanan, dan Penjualan RM Pempek Dapur'e Mamiku Berbasis Web",
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="id"
      className={`${fraunces.variable} ${jakarta.variable} ${jetbrains.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#FAF7F2] text-[#1C1917] selection:bg-[#9A3412]/15 selection:text-[#9A3412]">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
