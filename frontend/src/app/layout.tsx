import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Providers } from '@/context/Providers';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export const metadata: Metadata = {
  title: 'Zora Online Shopping | Latest Fashion & Electronics in Rwanda',
  description:
    'Discover the latest fashion trends and top-quality tech at Zora Online Shopping. Shop clothes, shoes, and accessories with fast delivery in Kigali and across Rwanda.',
  keywords: 'Online shopping Rwanda, Zora shop Rwanda, buy clothes online Kigali, women fashion Rwanda, Kigali electronics',
  icons: {
    icon: [
      { url: '/favicon.ico', type: 'image/x-icon' },
      { url: '/uploads/favicon-48.png', sizes: '48x48', type: 'image/png' },
      { url: '/uploads/favicon-96.png', sizes: '96x96', type: 'image/png' },
      { url: '/uploads/icon.png', type: 'image/png' },
    ],
    shortcut: '/favicon.ico',
    apple: '/uploads/apple-touch-icon.png',
  }
};

export default function RootLayout({
  children
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,600;0,700;0,900;1,700;1,900&family=DM+Sans:wght@300;400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
        <link
          href="https://cdnjs.cloudflare.com/ajax/libs/bootstrap/5.3.2/css/bootstrap.min.css"
          rel="stylesheet"
        />
        <link
          href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css"
          rel="stylesheet"
        />
        <link
          href="https://cdn.jsdelivr.net/gh/lipis/flag-icons@7.0.0/css/flag-icons.min.css"
          rel="stylesheet"
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@graph': [
                {
                  '@type': 'WebSite',
                  name: 'Zora Shop Rwanda',
                  url: 'https://zorashoprw.com/',
                  potentialAction: {
                    '@type': 'SearchAction',
                    target: 'https://zorashoprw.com/shop?search={search_term_string}',
                    'query-input': 'required name=search_term_string'
                  }
                },
                {
                  '@type': 'LocalBusiness',
                  name: 'Zora Shop Rwanda',
                  image: 'https://zorashoprw.com/uploads/logo.png',
                  address: {
                    '@type': 'PostalAddress',
                    streetAddress: 'Kigali City',
                    addressLocality: 'Kigali',
                    addressCountry: 'RW'
                  },
                  telephone: '+250791746046',
                  url: 'https://zorashoprw.com/'
                }
              ]
            })
          }}
        />
      </head>
      {/* Browser extensions such as Grammarly may inject attributes before React hydrates. */}
      <body className="page-fade-up" suppressHydrationWarning>
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}
