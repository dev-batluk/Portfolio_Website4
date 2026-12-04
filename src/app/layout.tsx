import type { Metadata, Viewport } from 'next';
import { Forum, JetBrains_Mono, Manrope, Unbounded } from 'next/font/google';
import './globals.css';

const unbounded = Unbounded({
  subsets: ['cyrillic', 'latin'],
  weight: ['500', '600', '700'],
  variable: '--font-unbounded',
  display: 'swap',
});

const forum = Forum({
  subsets: ['cyrillic', 'latin'],
  weight: ['400'],
  variable: '--font-forum',
  display: 'swap',
});

const manrope = Manrope({
  subsets: ['cyrillic', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-manrope',
  display: 'swap',
});

const jetbrains = JetBrains_Mono({
  subsets: ['cyrillic', 'latin'],
  weight: ['400', '500'],
  variable: '--font-jetbrains',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'СМОЛА — Приватная баня на дровах в Новосибирске',
  description:
    'Закрытая банная усадьба на берёзовых дровах с сибирским чаном и онлайн-бронированием.',
};

export const viewport: Viewport = {
  themeColor: '#120D0A',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ru"
      className={`${unbounded.variable} ${forum.variable} ${manrope.variable} ${jetbrains.variable}`}
    >
      <body className="min-h-dvh bg-obsidian text-ink antialiased selection:bg-amber/30 selection:text-ink">
        {children}
      </body>
    </html>
  );
}
