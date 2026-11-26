import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, ZoomIn } from 'lucide-react';
import type { Product } from '../types';
import { formatNaira } from '../lib/utils';
import { useWishlist } from '../context/WishlistContext';
import { SafeImage } from './SafeImage';
import { ImageZoomModal } from './ImageZoomModal';

export function ProductCard({ product }: { product: Product }) {
  const [selectedColorIndex, setSelectedColorIndex] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const { isFavorite, toggleFavorite } = useWishlist();

  const activeVariant = product.colorVariants?.[selectedColorIndex];
  const variantImages =
    activeVariant?.images && activeVariant.images.length > 0
      ? activeVariant.images
      : product.images || [];
  const displayImage = variantImages[0] || '';
  const hasSale =
    typeof product.salePrice === 'number' &&
    product.salePrice > 0 &&
    product.salePrice < product.basePrice;
  const displayPrice = hasSale ? (product.salePrice as number) : product.basePrice;
  const saved = isFavorite(product.id);

  return (
    <article className="group flex flex-col">
      <div className="relative aspect-[3/4] rounded-2xl overflow-hidden bg-[var(--aa-surface-alt)] mb-3.5 transition-transform duration-200 group-hover:-translate-y-0.5">
        <Link to={`/product/${product.id}`} className="block w-full h-full">
          <SafeImage
            src={displayImage}
            alt={`${product.name}${activeVariant ? ` in ${activeVariant.name}` : ''}`}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
          {product.stock === 0 && (
            <div className="absolute inset-0 bg-black/35 flex items-center justify-center">
              <span className="bg-[var(--aa-bg)] text-[var(--aa-text)] text-xs font-medium px-3 py-1.5 rounded-md">
                Sold Out
              </span>
            </div>
          )}
        </Link>

        <div className="absolute top-3 right-3 z-10 flex flex-col gap-2">
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              toggleFavorite(product, activeVariant?.name);
            }}
            aria-label={saved ? `Remove ${product.name} from My Favorites` : `Save ${product.name} to My Favorites`}
            title={saved ? 'Saved in My Favorites' : 'Save to My Favorites'}
            className="w-10 h-10 rounded-full bg-white/90 backdrop-blur-sm border border-black/10 shadow-sm flex items-center justify-center text-[#1C1917] hover:scale-105 transition-transform"
          >
            <Heart
              className={`w-4 h-4 transition-colors ${
                saved
                  ? 'text-[var(--aa-accent)] fill-[var(--aa-accent)]'
                  : 'text-[#1C1917]'
              }`}
            />
          </button>

          {displayImage && (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setZoomOpen(true);
              }}
              aria-label={`Zoom ${product.name}`}
              title="Quick zoom"
              className="w-10 h-10 rounded-full bg-white/90 backdrop-blur-sm border border-black/10 shadow-sm flex items-center justify-center text-[#1C1917] hover:scale-105 transition-transform"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 text-xs text-[var(--aa-muted)] mb-1">
        <span>{product.category}</span>
        {hasSale ? (
          <span className="text-[var(--aa-accent)] font-medium">Sale</span>
        ) : product.stock > 0 && product.stock <= 3 ? (
          <span className="text-[var(--aa-accent)] font-medium">Only {product.stock} left</span>
        ) : null}
      </div>

      <Link
        to={`/product/${product.id}`}
        className="text-base font-semibold text-[var(--aa-text)] group-hover:text-[var(--aa-accent)] transition-colors line-clamp-1"
      >
        {product.name}
      </Link>

      <div className="mt-1.5 flex items-center justify-between gap-2">
        <div className="flex items-baseline gap-2 font-mono tabular-nums">
          <span className="text-sm font-medium text-[var(--aa-text)]">{formatNaira(displayPrice)}</span>
          {hasSale && (
            <span className="text-xs text-[#A8A29E] line-through">
              {formatNaira(product.basePrice)}
            </span>
          )}
        </div>

        {product.colorVariants && product.colorVariants.length > 1 && (
          <div className="flex items-center gap-1.5" aria-label="Available colour options">
            {product.colorVariants.map((variant, idx) => (
              <button
                key={variant.name}
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  setSelectedColorIndex(idx);
                }}
                title={variant.name}
                aria-label={`Preview ${variant.name}`}
                className={`w-3.5 h-3.5 rounded-full transition-transform ${
                  idx === selectedColorIndex
                    ? 'ring-2 ring-offset-2 ring-[var(--aa-text)] scale-110'
                    : 'border border-black/20 hover:scale-110'
                }`}
                style={{ backgroundColor: variant.hex }}
              />
            ))}
          </div>
        )}
      </div>

      <ImageZoomModal
        isOpen={zoomOpen}
        images={variantImages.map((src, idx) => ({
          src,
          alt: `${product.name}${activeVariant ? ` in ${activeVariant.name}` : ''} view ${idx + 1}`,
          caption: activeVariant?.name,
        }))}
        title={product.name}
        subtitle={product.category}
        onClose={() => setZoomOpen(false)}
      />
    </article>
  );
}
