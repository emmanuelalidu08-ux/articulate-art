import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight, ZoomIn } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import { subscribeNewsletter } from '../services/firestoreService';
import { DEFAULT_PORTRAIT_EXAMPLES, DEFAULT_PROVERBS, DEFAULT_SITE_CONTENT } from '../data/seedData';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { ProductCard } from '../components/ProductCard';
import { SafeImage } from '../components/SafeImage';
import { ImageZoomModal } from '../components/ImageZoomModal';

export function HomePage() {
  useDocumentTitle(
    'African Art Prints, Cartoon Art & Custom Portraits',
    'Curated museum-grade printed African art, contemporary cartoon prints, and custom portraits framed in Nigeria.'
  );

  const { products, categories, settings } = useStore();
  const { showToast } = useToast();
  const carouselRef = useRef<HTMLDivElement>(null);

  const [email, setEmail] = useState('');
  const [submittingEmail, setSubmittingEmail] = useState(false);
  const [spotlightIdx, setSpotlightIdx] = useState(0);
  const [portraitZoomIdx, setPortraitZoomIdx] = useState<number | null>(null);

  const content = settings.siteContent || DEFAULT_SITE_CONTENT;
  const proverbs =
    Array.isArray(settings.proverbs) && settings.proverbs.length > 0
      ? settings.proverbs
      : DEFAULT_PROVERBS;
  const portraitExamples =
    Array.isArray(settings.portraitExamples) && settings.portraitExamples.length > 0
      ? settings.portraitExamples
      : DEFAULT_PORTRAIT_EXAMPLES;
  const activePortrait =
    portraitExamples[spotlightIdx % portraitExamples.length] || DEFAULT_PORTRAIT_EXAMPLES[0];

  const trendingProducts = products.filter((p) => p.trending).slice(0, 8);
  const newArrivals = products.slice(0, 8);

  const scrollCarousel = (dir: 'left' | 'right') => {
    if (!carouselRef.current) return;
    const offset = dir === 'left' ? -340 : 340;
    carouselRef.current.scrollBy({ left: offset, behavior: 'smooth' });
  };

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !email.includes('@')) {
      showToast('Please enter a valid email address.', 'error');
      return;
    }
    setSubmittingEmail(true);
    try {
      await subscribeNewsletter(email);
      showToast(`Welcome to the ${content.brandName || 'Articulate Art'} collector list.`);
      setEmail('');
    } catch {
      showToast('Could not save subscription right now. Please try again.', 'error');
    } finally {
      setSubmittingEmail(false);
    }
  };

  return (
    <div>
      {/* 1. Full-Width Editorial Hero Banner */}
      <section className="relative min-h-[540px] lg:min-h-[640px] flex items-end overflow-hidden bg-[#1C1917]">
        <SafeImage
          src={settings.heroImageUrl}
          alt="Sunlit luxury living room featuring framed contemporary African wall art"
          loading="eager"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-black/15" />

        <div className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
          <div className="max-w-2xl">
            <h1
              className="font-serif text-4xl sm:text-5xl lg:text-6xl font-semibold text-[#FAF8F5] leading-[1.08] tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              {settings.heroHeadline}
            </h1>
            {settings.heroSubheadline && (
              <p className="mt-4 text-base sm:text-lg text-[#E7E2DA] leading-relaxed max-w-xl">
                {settings.heroSubheadline}
              </p>
            )}
            <div className="mt-8">
              <Link
                to="/shop"
                className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-lg bg-[var(--aa-accent)] text-white text-sm font-medium hover:bg-[var(--aa-accent-hover)] transition-colors"
              >
                <span>{settings.heroCtaText}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Trending Now Carousel */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
        <div className="flex items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs uppercase tracking-[0.14em] text-[var(--aa-accent)] font-medium mb-1.5">
              {content.trendingKicker}
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl text-[var(--aa-text)]">
              {content.trendingTitle}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollCarousel('left')}
              className="p-2.5 rounded-full border border-[#D6CFC5] bg-[var(--aa-surface)] text-[var(--aa-text)] hover:border-[var(--aa-text)] transition-colors"
              aria-label="Previous trending prints"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollCarousel('right')}
              className="p-2.5 rounded-full border border-[#D6CFC5] bg-[var(--aa-surface)] text-[var(--aa-text)] hover:border-[var(--aa-text)] transition-colors"
              aria-label="Next trending prints"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div
          ref={carouselRef}
          className="flex gap-6 overflow-x-auto pb-4 snap-x snap-mandatory scroll-smooth"
          style={{ scrollbarWidth: 'none' }}
        >
          {trendingProducts.map((product) => (
            <div key={product.id} className="w-[260px] sm:w-[290px] shrink-0 snap-start">
              <ProductCard product={product} />
            </div>
          ))}
        </div>
      </section>

      {/* 3. Featured Collections */}
      <section className="bg-[var(--aa-surface-alt)] border-y border-[#E6DFD5] py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-xl mb-10">
            <p className="text-xs uppercase tracking-[0.14em] text-[var(--aa-accent)] font-medium mb-1.5">
              {content.collectionsKicker}
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl text-[var(--aa-text)]">
              {content.collectionsTitle}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {categories.map((cat) => {
              const targetUrl =
                cat.slug === 'custom-portraits'
                  ? '/custom-portrait'
                  : `/shop?category=${encodeURIComponent(cat.name)}`;
              return (
                <Link
                  key={cat.id}
                  to={targetUrl}
                  className="group bg-[var(--aa-bg)] rounded-2xl overflow-hidden border border-[#E6DFD5] flex flex-col transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <div className="aspect-[4/3] overflow-hidden bg-[#E6DFD5]">
                    <SafeImage
                      src={cat.image}
                      alt={cat.name}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                  </div>
                  <div className="p-6 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="font-serif text-2xl text-[var(--aa-text)] group-hover:text-[var(--aa-accent)] transition-colors">
                        {cat.name}
                      </h3>
                      <p className="mt-2 text-sm text-[var(--aa-muted)] leading-relaxed">
                        {cat.description}
                      </p>
                    </div>
                    <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--aa-text)] group-hover:text-[var(--aa-accent)]">
                      Explore {cat.name}
                      <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. New Arrivals Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
        <div className="flex items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs uppercase tracking-[0.14em] text-[var(--aa-accent)] font-medium mb-1.5">
              {content.newArrivalsKicker}
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl text-[var(--aa-text)]">
              {content.newArrivalsTitle}
            </h2>
          </div>
          <Link
            to="/shop"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--aa-text)] hover:text-[var(--aa-accent)] whitespace-nowrap"
          >
            {content.newArrivalsCtaText}
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-10">
          {newArrivals.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* 5. Custom Portrait Highlight Section */}
      <section className="bg-[var(--aa-portrait-bg)] text-[var(--aa-portrait-text)] py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5">
              <p className="text-xs uppercase tracking-[0.14em] text-[var(--aa-gold)] font-medium mb-2">
                {content.portraitSpotlightKicker}
              </p>
              <h2
                className="font-serif text-3xl sm:text-5xl text-[var(--aa-portrait-text)] leading-[1.1]"
                style={{ textWrap: 'balance' }}
              >
                {content.portraitSpotlightTitle}
              </h2>
              <p className="mt-4 text-sm sm:text-base opacity-80 leading-relaxed">
                {content.portraitSpotlightBody}
              </p>
              <div className="mt-8">
                <Link
                  to="/custom-portrait"
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-lg bg-[var(--aa-accent)] text-white text-sm font-medium hover:bg-[var(--aa-accent-hover)] transition-colors"
                >
                  <span>{content.portraitSpotlightCtaText}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-4">
              <div className="grid grid-cols-2 gap-4 sm:gap-6">
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => setPortraitZoomIdx(0)}
                    aria-label={`Zoom before portrait: ${activePortrait.beforeCaption || activePortrait.title}`}
                    className="group relative block w-full aspect-[3/4] rounded-2xl overflow-hidden bg-black/25 cursor-zoom-in text-left"
                  >
                    <SafeImage
                      src={activePortrait.beforeImageUrl}
                      alt={activePortrait.beforeCaption || 'Original photograph before portrait illustration'}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                    <span className="absolute bottom-3 right-3 w-10 h-10 rounded-full bg-black/60 backdrop-blur-sm border border-white/20 flex items-center justify-center text-white opacity-90 group-hover:opacity-100 transition-opacity">
                      <ZoomIn className="w-4 h-4" />
                    </span>
                  </button>
                  <p className="text-xs opacity-75">{activePortrait.beforeCaption}</p>
                </div>
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => setPortraitZoomIdx(1)}
                    aria-label={`Zoom after portrait: ${activePortrait.afterCaption || activePortrait.title}`}
                    className="group relative block w-full aspect-[3/4] rounded-2xl overflow-hidden bg-black/25 cursor-zoom-in text-left"
                  >
                    <SafeImage
                      src={activePortrait.afterImageUrl}
                      alt={activePortrait.afterCaption || 'Finished framed custom portrait'}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                    <span className="absolute bottom-3 right-3 w-10 h-10 rounded-full bg-black/60 backdrop-blur-sm border border-white/20 flex items-center justify-center text-white opacity-90 group-hover:opacity-100 transition-opacity">
                      <ZoomIn className="w-4 h-4" />
                    </span>
                  </button>
                  <p className="text-xs text-[var(--aa-gold)]">{activePortrait.afterCaption}</p>
                </div>
              </div>

              <ImageZoomModal
                isOpen={portraitZoomIdx !== null}
                images={[
                  {
                    src: activePortrait.beforeImageUrl,
                    alt: activePortrait.beforeCaption || `${activePortrait.title} — Before`,
                    caption: activePortrait.beforeCaption || 'Before',
                  },
                  {
                    src: activePortrait.afterImageUrl,
                    alt: activePortrait.afterCaption || `${activePortrait.title} — After`,
                    caption: activePortrait.afterCaption || 'After',
                  },
                ]}
                initialIndex={portraitZoomIdx ?? 0}
                title={activePortrait.title}
                subtitle={activePortrait.style}
                onClose={() => setPortraitZoomIdx(null)}
              />

              {portraitExamples.length > 1 && (
                <div className="flex items-center justify-between pt-2 border-t border-white/10">
                  <p className="text-xs opacity-75 truncate pr-4">
                    {activePortrait.title}
                    {activePortrait.style ? ` · ${activePortrait.style}` : ''}
                  </p>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-mono tabular-nums opacity-65">
                      {(spotlightIdx % portraitExamples.length) + 1}/{portraitExamples.length}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setSpotlightIdx((prev) => (prev - 1 + portraitExamples.length) % portraitExamples.length)
                      }
                      className="p-2 rounded-full border border-white/20 hover:border-white/50 transition-colors"
                      aria-label="Previous before and after portrait example"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSpotlightIdx((prev) => (prev + 1) % portraitExamples.length)}
                      className="p-2 rounded-full border border-white/20 hover:border-white/50 transition-colors"
                      aria-label="Next before and after portrait example"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 6. African Proverb + Newsletter */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
        <div className="max-w-xl mb-10">
          <p className="text-xs uppercase tracking-[0.14em] text-[var(--aa-accent)] font-medium mb-1.5">
            {content.proverbKicker}
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl text-[var(--aa-text)]">
            {content.proverbTitle}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pb-16 border-b border-[#E6DFD5]">
          {proverbs.map((item) => (
            <blockquote
              key={item.id}
              className="bg-[var(--aa-surface)] border border-[#E6DFD5] rounded-2xl p-6 sm:p-7 flex flex-col justify-between"
            >
              <p className="font-serif text-xl sm:text-2xl italic text-[var(--aa-text)] leading-snug">
                “{item.quote}”
              </p>
              <footer className="mt-6 pt-4 border-t border-[#F2EDE6]">
                <p className="text-sm font-semibold text-[var(--aa-accent)]">{item.origin}</p>
                {item.reflection && (
                  <p className="text-xs text-[var(--aa-muted)] mt-1 leading-relaxed">
                    {item.reflection}
                  </p>
                )}
              </footer>
            </blockquote>
          ))}
        </div>

        <div className="pt-16 max-w-2xl mx-auto text-center">
          <h2 className="font-serif text-3xl text-[var(--aa-text)]">{content.newsletterTitle}</h2>
          <p className="mt-2 text-sm text-[var(--aa-muted)]">{content.newsletterSubtitle}</p>
          <form onSubmit={handleNewsletter} className="mt-6 flex flex-col sm:flex-row gap-3 max-w-md mx-auto">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
              className="flex-1 bg-[var(--aa-surface)] border border-[#D6CFC5] rounded-lg px-4 py-3 text-sm text-[var(--aa-text)] focus:outline-none focus:border-[var(--aa-accent)]"
            />
            <button
              type="submit"
              disabled={submittingEmail}
              className="px-6 py-3 bg-[var(--aa-text)] text-white text-sm font-medium rounded-lg hover:bg-[var(--aa-accent)] transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              {submittingEmail ? 'Joining...' : content.newsletterButtonText}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
