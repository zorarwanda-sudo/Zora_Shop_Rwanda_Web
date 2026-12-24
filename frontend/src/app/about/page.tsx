'use client';

import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { useStoreSettings } from '@/hooks/useStoreSettings';

const metrics = [
  { value: '40-90m', label: 'Kigali Express Dispatch' },
  { value: '100%', label: 'Physical In-Stock' },
  { value: '7 Days', label: 'Zero-Hassle Swap' },
  { value: '30', label: 'Districts in Rwanda' },
];

const highlights = [
  'Real physical warehouse in Kigali - no drop-shipping phantom items.',
  'Inspect before you pay with Cash on Delivery or Mobile Money.',
];

const standards = [
  {
    title: 'Manual Physical Quality Check',
    description: 'Every zipper, seam, fabric quality, and shoe sole is physically verified by our team before sealing the delivery bag.',
  },
  {
    title: 'Fast, Respectful Moto Couriers',
    description: 'Our riders know Kigali sectors inside and out. They call before arriving and wait patiently while you check your package.',
  },
  {
    title: '7-Day Easy Sizing Exchanges',
    description: 'Wrong shoe size or dress fit? Just drop a WhatsApp note and our rider brings the replacement directly to your door.',
  },
];

const pillars = [
  {
    index: '01 - Inventory',
    title: 'Physical Local Stock',
    description: "We do not sell products that aren't in our Kigali warehouse. If it is live on the site, it is ready to be delivered right now.",
  },
  {
    index: '02 - Checkout',
    title: 'Transparent Payments',
    description: 'Pay with MTN MoMo prompt, Airtel Money, card, or pay cash to the rider once you have physically inspected your items.',
  },
  {
    index: '03 - Logistics',
    title: 'Fast Rwanda Coverage',
    description: '40 to 90 minutes within Kigali. 24 hours to all provincial hubs via secure, registered bus lines (Volcano, Ritco, Horizon).',
  },
  {
    index: '04 - Support',
    title: 'Human WhatsApp Help',
    description: 'No automated robotic chatbots giving canned answers. Chat directly with real people in Kigali for sizing advice and photos.',
  },
];

export default function AboutPage() {
  const settings = useStoreSettings();

  return (
    <>
      <Header />

      <main className="about-page-wrap">
        <section
          className="page-hero-index-bg"
          style={{
            backgroundImage:
              "linear-gradient(90deg, rgba(8, 12, 22, 0.93) 0%, rgba(15, 23, 42, 0.72) 55%, rgba(15, 23, 42, 0.35) 100%), url('/uploads/hero_background_image.png')",
          }}
        >
          <div className="container px-2 px-md-3 position-relative about-hero-content">
            <div className="row align-items-center">
              <div className="col-lg-9">
                <span className="hero-eyebrow">About Zora Shop Rwanda</span>
                <h1 className="hero-main-title">
                  {settings.page_about_hero_title || (
                    <>Built in Kigali. <span className="brand-highlight">Made for Real Shoppers.</span></>
                  )}
                </h1>
                <p className="hero-main-desc" style={{ whiteSpace: 'pre-line' }}>
                  {settings.page_about_hero_desc || 'No 3-week overseas shipping. No phantom inventory. Just quality fashion, shoes, and lifestyle essentials held right here in Kigali and delivered to your doorstep with total peace of mind.'}
                </p>
                <div className="d-flex gap-2 flex-wrap">
                  <a href="/shop" className="btn btn-sm btn-primary px-3 py-2 fw-bold about-primary-link">
                    <i className="fas fa-shopping-bag me-1" aria-hidden="true"></i>
                    Explore Collection
                  </a>
                  <a href="/contact" className="btn btn-sm btn-outline-light px-3 py-2 fw-semibold about-outline-link">
                    Talk to Our Team
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="py-2 mb-3">
          <div className="container px-2 px-md-3">
            <div className="row g-3">
              {metrics.map(metric => (
                <div className="col-6 col-lg-3" key={metric.label}>
                  <div className="stat-metric-card">
                    <div className="stat-metric-number">{metric.value}</div>
                    <div className="stat-metric-label">{metric.label}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="py-3 py-md-4">
          <div className="container px-2 px-md-3">
            <div className="row g-3 g-lg-4 align-items-center">
              <div className="col-lg-6">
                <span className="text-uppercase fw-bold text-muted-custom d-block mb-1 about-section-eyebrow">
                  The Honest Story
                </span>
                <h2 className="about-story-title">Why We Started Zora Shop in Kigali</h2>
                {settings.page_about_vision ? (
                  <p className="about-story-copy about-story-copy-last" style={{ whiteSpace: 'pre-line' }}>
                    {settings.page_about_vision}
                  </p>
                ) : (
                  <>
                    <p className="about-story-copy">
                      Like many people living in Kigali, I was tired of how painful online shopping was. You either ordered from overseas and waited four weeks for a cargo box - only to discover the shoes did not fit with zero way to return them - or you bought from informal social media pages with no real stock, confusing prices, and unpredictable couriers.
                    </p>
                    <p className="about-story-copy about-story-copy-last">
                      We built Zora Shop to solve this directly. Every single item listed on our site is physically stored right here in our Kigali hub. When you click order, an actual person inspects your item, packs it securely, and gives it to a rider who heads to your location. You inspect your package before paying, and if the size is not right, we swap it without drama.
                    </p>
                  </>
                )}
                <div className="d-flex flex-column gap-2 mb-3">
                  {highlights.map(highlight => (
                    <div className="story-highlight-row" key={highlight}>{highlight}</div>
                  ))}
                  <div className="story-highlight-row">
                    Real human <i className="fab fa-whatsapp text-success me-1" aria-hidden="true"></i>
                    WhatsApp support in Kinyarwanda, English, and French.
                  </div>
                </div>
              </div>

              <div className="col-lg-6">
                <div className="founder-story-card">
                  <div className="d-flex align-items-center justify-content-between mb-3 pb-2 border-bottom">
                    <h3 className="about-promise-title">Our Operational Promise</h3>
                    <span className="text-muted-custom fw-semibold about-hub-label">Central Kigali Hub</span>
                  </div>
                  {standards.map((standard, index) => (
                    <div className={`real-perk-item${index === standards.length - 1 ? ' mb-0' : ''}`} key={standard.title}>
                      <h4>{standard.title}</h4>
                      <p>{standard.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {settings.page_about_content && (
          <section className="py-3">
            <div className="container px-2 px-md-3">
              <div
                className="admin-card p-3 p-md-4"
                style={{ borderRadius: 14, lineHeight: 1.7, fontSize: '0.9rem', color: 'var(--text)' }}
                dangerouslySetInnerHTML={{ __html: settings.page_about_content }}
              />
            </div>
          </section>
        )}

        <section className="about-pillars-section py-4">
          <div className="container px-2 px-md-3 py-1">
            <div className="text-center mb-4">
              <span className="text-uppercase fw-bold text-muted-custom about-section-eyebrow">Built for Rwanda</span>
              <h2 className="about-pillars-title">How We Keep Online Shopping Honest</h2>
            </div>
            <div className="row g-3">
              {pillars.map(pillar => (
                <div className="col-md-6 col-lg-3" key={pillar.index}>
                  <div className="about-value-card">
                    <span className="about-pillar-index">{pillar.index}</span>
                    <h3>{pillar.title}</h3>
                    <p>{pillar.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="py-4 text-center">
          <div className="container px-2 px-md-3 py-1">
            <h2 className="about-cta-title">Experience What Local Shopping Should Feel Like</h2>
            <p className="about-cta-copy">
              Browse our in-stock items today. Order in under two minutes and have your parcel at your doorstep within the hour.
            </p>
            <div className="d-flex gap-2 justify-content-center flex-wrap">
              <a href="/shop" className="btn btn-sm btn-primary px-4 py-2 fw-bold about-primary-link">
                <i className="fas fa-shopping-bag me-1" aria-hidden="true"></i>
                Browse Current Stock
              </a>
              <a href="/contact" className="btn btn-sm btn-outline-secondary px-4 py-2 fw-bold about-secondary-link">
                <i className="fas fa-envelope me-1" aria-hidden="true"></i>
                Contact Us
              </a>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}
