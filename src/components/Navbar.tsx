import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Heart, Menu, Search, ShoppingBag, X } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { useWishlist } from '../context/WishlistContext';
import { DEFAULT_SITE_CONTENT } from '../data/seedData';

export function Navbar() {
  const { itemCount, openDrawer } = useCart();
  const { favoriteCount } = useWishlist();
  const { settings } = useStore();
  const [showAnnouncement, setShowAnnouncement] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const navigate = useNavigate();
  const location = useLocation();

  const content = settings.siteContent || DEFAULT_SITE_CONTENT;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    setSearchOpen(false);
    setMobileMenuOpen(false);
    navigate(q ? `/shop?q=${encodeURIComponent(q)}` : '/shop');
  };

  const navLinks = [
    { label: content.navShopLabel || 'Shop', to: '/shop' },
    { label: content.navCollectionsLabel || 'Collections', to: '/shop?view=collections' },
    { label: content.navPortraitLabel || 'Custom Portrait', to: '/custom-portrait' },
    {
      label:
        favoriteCount > 0
          ? `${content.navFavoritesLabel || 'My Favorites'} (${favoriteCount})`
          : content.navFavoritesLabel || 'My Favorites',
      to: '/favorites',
    },
  ];

  return (
    <header className="sticky top-0 z-40 no-print">
      {showAnnouncement && settings.announcementText && (
        <div className="bg-[var(--aa-announcement-bg)] text-[var(--aa-announcement-text)] text-xs py-2 px-4 flex items-center justify-center relative">
          <p className="tracking-wide text-center truncate pr-6">{settings.announcementText}</p>
          <button
            type="button"
            onClick={() => setShowAnnouncement(false)}
            className="absolute right-3 top-1/2 -translate-y-1/2 opacity-75 hover:opacity-100 p-1"
            aria-label="Dismiss announcement"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="bg-[var(--aa-header-bg)]/95 backdrop-blur-md border-b border-[#E6DFD5] text-[var(--aa-header-text)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden p-2 -ml-2 text-[var(--aa-header-text)] hover:text-[var(--aa-accent)]"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <Link
              to="/"
              className="font-serif text-2xl font-semibold tracking-tight text-[var(--aa-header-text)] whitespace-nowrap shrink-0"
            >
              {content.brandName || 'Articulate Art'}
            </Link>
          </div>

          {/* Zone 2: Primary Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[var(--aa-muted)]">
            {navLinks.map((link) => {
              const isActive =
                link.to === '/shop'
                  ? location.pathname === '/shop' && !location.search.includes('collections')
                  : location.pathname === link.to.split('?')[0];
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                    isActive
                      ? 'text-[var(--aa-header-text)] border-[var(--aa-accent)]'
                      : 'border-transparent hover:text-[var(--aa-header-text)] hover:border-[#D6CFC5]'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          {/* Zone 3: Search & Cart Bag */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <Link
              to="/favorites"
              className="md:hidden relative p-2 text-[var(--aa-header-text)] hover:text-[var(--aa-accent)] transition-colors rounded-lg"
              aria-label={content.navFavoritesLabel || 'My Favorites'}
            >
              <Heart className={`w-5 h-5 ${favoriteCount > 0 ? 'fill-[var(--aa-accent)] text-[var(--aa-accent)]' : ''}`} />
              {favoriteCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[var(--aa-accent)] text-white text-[10px] font-mono flex items-center justify-center">
                  {favoriteCount}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              className="p-2 text-[var(--aa-header-text)] hover:text-[var(--aa-accent)] transition-colors rounded-lg"
              aria-label="Search artworks"
            >
              <Search className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={openDrawer}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[var(--aa-text)] text-white hover:bg-[var(--aa-accent)] transition-colors text-sm font-medium whitespace-nowrap shrink-0"
              aria-label={`Open shopping bag with ${itemCount} items`}
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="hidden sm:inline">{content.headerBagLabel || 'Bag'}</span>
              <span className="tabular-nums font-mono text-xs bg-white/15 px-1.5 py-0.5 rounded">
                {itemCount}
              </span>
            </button>
          </div>
        </div>

        {/* Inline Expandable Search Bar */}
        {searchOpen && (
          <div className="border-t border-[#E6DFD5] bg-[var(--aa-header-bg)] px-4 sm:px-6 lg:px-8 py-3">
            <form onSubmit={handleSearchSubmit} className="max-w-2xl mx-auto flex items-center gap-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={content.searchPlaceholder || 'Search African art, cartoon prints, Benin, Lagos...'}
                autoFocus
                className="flex-1 bg-[var(--aa-surface)] border border-[#D6CFC5] rounded-lg px-4 py-2 text-sm text-[var(--aa-text)] placeholder:text-[#A8A29E] focus:outline-none focus:border-[var(--aa-accent)]"
              />
              <button
                type="submit"
                className="px-5 py-2 bg-[var(--aa-accent)] text-white text-sm font-medium rounded-lg hover:bg-[var(--aa-accent-hover)] transition-colors whitespace-nowrap shrink-0"
              >
                Search
              </button>
            </form>
          </div>
        )}

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <nav className="md:hidden border-t border-[#E6DFD5] bg-[var(--aa-header-bg)] px-4 py-4 space-y-2">
            {navLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                onClick={() => setMobileMenuOpen(false)}
                className="block py-2.5 px-3 rounded-lg text-sm font-medium text-[var(--aa-header-text)] hover:bg-[var(--aa-surface-alt)]"
              >
                {link.label}
              </Link>
            ))}
            <Link
              to="/cart"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2.5 px-3 rounded-lg text-sm font-medium text-[var(--aa-header-text)] hover:bg-[var(--aa-surface-alt)]"
            >
              View Full Cart ({itemCount})
            </Link>
          </nav>
        )}
      </div>
    </header>
  );
}
