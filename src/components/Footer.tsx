import { Link } from 'react-router-dom';
import { Lock, Mail, MapPin, Phone } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { DEFAULT_SITE_CONTENT } from '../data/seedData';

export function Footer() {
  const { settings } = useStore();
  const content = settings.siteContent || DEFAULT_SITE_CONTENT;

  return (
    <footer className="bg-[var(--aa-footer-bg)] text-[var(--aa-footer-text)] border-t border-white/10 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
          <div className="md:col-span-2">
            <Link to="/" className="font-serif text-3xl font-semibold text-[var(--aa-footer-text)]">
              {content.brandName || 'Articulate Art'}
            </Link>
            <p className="mt-4 text-sm opacity-75 max-w-md leading-relaxed">
              {content.footerTagline}
            </p>
          </div>

          <div>
            <h3 className="font-serif text-lg text-[var(--aa-footer-text)] mb-4">
              {content.footerLinksHeading || 'Gallery'}
            </h3>
            <ul className="space-y-2.5 text-sm opacity-75">
              <li>
                <Link to="/shop" className="hover:opacity-100 transition-opacity">
                  All Art Prints
                </Link>
              </li>
              <li>
                <Link to="/shop?category=African+Art" className="hover:opacity-100 transition-opacity">
                  African Art Collection
                </Link>
              </li>
              <li>
                <Link to="/shop?category=Cartoon+Art" className="hover:opacity-100 transition-opacity">
                  Cartoon Art Collection
                </Link>
              </li>
              <li>
                <Link to="/custom-portrait" className="hover:opacity-100 transition-opacity">
                  {content.navPortraitLabel || 'Custom Portrait Studio'}
                </Link>
              </li>
              <li>
                <Link to="/favorites" className="hover:opacity-100 transition-opacity">
                  {content.navFavoritesLabel || 'My Favorites'}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-serif text-lg text-[var(--aa-footer-text)] mb-4">
              {content.footerContactHeading || 'Studio & Contact'}
            </h3>
            <ul className="space-y-3 text-sm opacity-80">
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 mt-0.5 shrink-0 text-[var(--aa-gold)]" />
                <span>{settings.studioAddress}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 shrink-0 text-[var(--aa-gold)]" />
                <span>{settings.contactPhone}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 shrink-0 text-[var(--aa-gold)]" />
                <span>{settings.contactEmail}</span>
              </li>
              <li className="pt-1 text-xs opacity-90">
                Instagram: {settings.instagramHandle}
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div className="flex flex-col sm:flex-row items-center gap-2 sm:gap-5 opacity-70 text-center sm:text-left">
            <p>
              © {new Date().getFullYear()} {content.footerCopyrightText}
            </p>
            <p>{content.footerNoteText}</p>
          </div>

          <Link
            to="/admin"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/25 text-xs font-medium text-[var(--aa-footer-text)] hover:bg-white/10 hover:border-white/50 transition-colors whitespace-nowrap shrink-0"
          >
            <Lock className="w-3.5 h-3.5 text-[var(--aa-gold)]" />
            <span>{content.footerStaffLoginLabel || 'Staff Login'}</span>
          </Link>
        </div>
      </div>
    </footer>
  );
}
