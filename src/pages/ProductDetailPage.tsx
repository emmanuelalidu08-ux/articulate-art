import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Heart, Minus, Plus, ShieldCheck, Truck, ZoomIn } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { fetchProductById } from '../services/firestoreService';
import { formatNaira } from '../lib/utils';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import type { Product } from '../types';
import { SafeImage } from '../components/SafeImage';
import { ProductCard } from '../components/ProductCard';
import { ImageZoomModal } from '../components/ImageZoomModal';

export function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { products } = useStore();
  const { addItem } = useCart();
  const { isFavorite, toggleFavorite } = useWishlist();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const [selectedSizeIdx, setSelectedSizeIdx] = useState(0);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [isHoverZooming, setIsHoverZooming] = useState(false);
  const [hoverOrigin, setHoverOrigin] = useState({ x: 50, y: 50 });
  const [zoomModalOpen, setZoomModalOpen] = useState(false);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setSelectedColorIdx(0);
    setSelectedSizeIdx(0);
    setActiveImageIdx(0);
    setQuantity(1);
    setIsHoverZooming(false);
    setZoomModalOpen(false);

    const fromContext = products.find((p) => p.id === id || p.slug === id);
    if (fromContext) {
      setProduct(fromContext);
      setLoading(false);
    }

    if (id) {
      fetchProductById(id)
        .then((fetched) => {
          if (mounted && fetched) {
            setProduct(fetched);
          }
        })
        .finally(() => {
          if (mounted) setLoading(false);
        });
    }

    return () => {
      mounted = false;
    };
  }, [id, products]);

  useDocumentTitle(
    product?.name || 'Artwork Details',
    product?.description || 'Framed fine art print from Articulate Art.'
  );

  const selectedVariant = product?.colorVariants?.[selectedColorIdx];
  const selectedSize = product?.sizes?.[selectedSizeIdx] || product?.sizes?.[0];

  // Gallery images switch immediately to the selected colour variant's images
  const galleryImages = useMemo(() => {
    if (!product) return [];
    if (selectedVariant?.images && selectedVariant.images.length > 0) {
      return selectedVariant.images;
    }
    return product.images || [];
  }, [product, selectedVariant]);

  const mainImage = galleryImages[activeImageIdx] || galleryImages[0] || product?.images?.[0] || '';

  const availableStock = selectedVariant ? selectedVariant.stock : product?.stock ?? 0;

  const hasSale =
    typeof product?.salePrice === 'number' &&
    product.salePrice > 0 &&
    product.salePrice < product.basePrice;

  const unitPrice = useMemo(() => {
    if (!product || !selectedSize) return 0;
    if (hasSale && selectedSize.price === product.basePrice) {
      return product.salePrice as number;
    }
    return selectedSize.price;
  }, [product, selectedSize, hasSale]);

  const relatedProducts = useMemo(() => {
    if (!product) return [];
    return products
      .filter((p) => p.id !== product.id && p.category === product.category)
      .slice(0, 4);
  }, [products, product]);

  const handleSelectColor = (idx: number) => {
    setSelectedColorIdx(idx);
    setActiveImageIdx(0);
    const variantStock = product?.colorVariants?.[idx]?.stock ?? product?.stock ?? 1;
    setQuantity((q) => Math.max(1, Math.min(q, Math.max(1, variantStock))));
  };

  const handleAddToCart = () => {
    if (!product || !selectedSize || availableStock <= 0) return;
    addItem({
      productId: product.id,
      name: product.name,
      category: product.category,
      sizeLabel: selectedSize.label,
      colorName: selectedVariant?.name || 'Standard Edition',
      colorHex: selectedVariant?.hex || '#1C1917',
      image: mainImage,
      unitPrice,
      quantity,
      maxStock: availableStock,
    });
  };

  if (loading && !product) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 animate-pulse">
          <div className="lg:col-span-7 aspect-[3/4] bg-[#E6DFD5] rounded-2xl" />
          <div className="lg:col-span-5 space-y-4">
            <div className="h-8 bg-[#E6DFD5] rounded w-2/3" />
            <div className="h-6 bg-[#E6DFD5] rounded w-1/3" />
            <div className="h-24 bg-[#E6DFD5] rounded" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-24 text-center">
        <h1 className="font-serif text-3xl text-[#1C1917] mb-3">Artwork Not Found</h1>
        <p className="text-sm text-[#57534E] mb-6">This print may have been retired from the collection.</p>
        <Link
          to="/shop"
          className="inline-flex items-center gap-2 px-6 py-3 bg-[#1C1917] text-white text-sm font-medium rounded-lg"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Gallery
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <Link
        to="/shop"
        className="inline-flex items-center gap-2 text-xs font-medium text-[#78716C] hover:text-[#1C1917] mb-8 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Shop
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        {/* Left: Sticky Gallery */}
        <div className="lg:col-span-7 lg:sticky lg:top-24 space-y-4">
          <div
            className="relative group aspect-[3/4] rounded-2xl overflow-hidden bg-[#F2EDE6] border border-[#E6DFD5] cursor-zoom-in"
            onMouseEnter={() => {
              if (typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches) {
                setIsHoverZooming(true);
              }
            }}
            onMouseMove={(e) => {
              if (!isHoverZooming) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
              const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
              setHoverOrigin({ x, y });
            }}
            onMouseLeave={() => setIsHoverZooming(false)}
            onClick={() => setZoomModalOpen(true)}
          >
            <div
              className="w-full h-full transition-transform duration-150 ease-out will-change-transform"
              style={{
                transform: isHoverZooming ? 'scale(2)' : 'scale(1)',
                transformOrigin: `${hoverOrigin.x}% ${hoverOrigin.y}%`,
              }}
            >
              <SafeImage
                src={mainImage}
                alt={`${product.name}${selectedVariant ? ` — ${selectedVariant.name}` : ''}`}
                loading="eager"
                className="w-full h-full object-cover transition-opacity duration-200"
              />
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setZoomModalOpen(true);
              }}
              aria-label={`Zoom ${product.name}`}
              title="Inspect full-resolution artwork"
              className="absolute bottom-3.5 right-3.5 z-10 w-10 h-10 rounded-full bg-white/90 backdrop-blur-sm border border-black/10 shadow-sm flex items-center justify-center text-[#1C1917] hover:bg-white hover:scale-105 transition-all"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
          </div>

          {galleryImages.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {galleryImages.map((imgUrl, idx) => (
                <button
                  key={`${imgUrl}-${idx}`}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  className={`w-20 h-24 rounded-lg overflow-hidden border-2 transition-all shrink-0 ${
                    idx === activeImageIdx
                      ? 'border-[#B4532A]'
                      : 'border-transparent opacity-75 hover:opacity-100'
                  }`}
                >
                  <SafeImage
                    src={imgUrl}
                    alt={`${product.name} view ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Contiguous Purchase Module */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 bg-white border border-[#E6DFD5] rounded-2xl p-6 sm:p-8">
          <div className="flex items-center justify-between gap-2 text-xs text-[#78716C] mb-2">
            <span className="uppercase tracking-[0.12em] font-medium text-[#B4532A]">
              {product.category}
            </span>
            <span className={availableStock > 0 ? 'text-[#2D6A4F] font-medium' : 'text-[#B43C2A] font-medium'}>
              {availableStock > 0 ? `In Stock (${availableStock} available)` : 'Out of Stock'}
            </span>
          </div>

          <h1 className="font-serif text-3xl sm:text-4xl text-[#1C1917] leading-tight">
            {product.name}
          </h1>

          <div className="mt-3 flex items-baseline gap-3 font-mono tabular-nums">
            <span className="text-2xl font-semibold text-[#1C1917]">{formatNaira(unitPrice)}</span>
            {hasSale && selectedSize?.price === product.basePrice && (
              <span className="text-base text-[#A8A29E] line-through">
                {formatNaira(product.basePrice)}
              </span>
            )}
          </div>

          <p className="mt-5 text-sm text-[#57534E] leading-relaxed">{product.description}</p>

          {/* Colour Variant Swatches */}
          {product.colorVariants && product.colorVariants.length > 0 && (
            <div className="mt-7 pt-6 border-t border-[#F2EDE6]">
              <div className="flex items-center justify-between text-sm mb-3">
                <span className="font-medium text-[#1C1917]">Colour Edition</span>
                <span className="text-[#57534E]">{selectedVariant?.name}</span>
              </div>
              <div className="flex flex-wrap gap-3">
                {product.colorVariants.map((variant, idx) => {
                  const isSelected = idx === selectedColorIdx;
                  return (
                    <button
                      key={variant.name}
                      type="button"
                      onClick={() => handleSelectColor(idx)}
                      className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-medium transition-all ${
                        isSelected
                          ? 'border-[#1C1917] bg-[#FAF8F5] text-[#1C1917] ring-1 ring-[#1C1917]'
                          : 'border-[#D6CFC5] bg-white text-[#57534E] hover:border-[#78716C]'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full border border-black/15 flex items-center justify-center shrink-0"
                        style={{ backgroundColor: variant.hex }}
                      >
                        {isSelected && <Check className="w-2.5 h-2.5 text-white drop-shadow" />}
                      </span>
                      <span>{variant.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Size / Format Options */}
          {product.sizes && product.sizes.length > 0 && (
            <div className="mt-6 pt-6 border-t border-[#F2EDE6]">
              <span className="block text-sm font-medium text-[#1C1917] mb-3">
                Size & Framing Format
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {product.sizes.map((s, idx) => {
                  const isSelected = idx === selectedSizeIdx;
                  const sPrice =
                    hasSale && s.price === product.basePrice ? (product.salePrice as number) : s.price;
                  return (
                    <button
                      key={s.label}
                      type="button"
                      onClick={() => setSelectedSizeIdx(idx)}
                      className={`text-left px-3.5 py-2.5 rounded-lg border transition-colors ${
                        isSelected
                          ? 'border-[#1C1917] bg-[#FAF8F5] text-[#1C1917] ring-1 ring-[#1C1917]'
                          : 'border-[#D6CFC5] bg-white text-[#57534E] hover:border-[#78716C]'
                      }`}
                    >
                      <div className="text-xs font-medium text-[#1C1917]">{s.label}</div>
                      <div className="text-xs font-mono tabular-nums text-[#78716C] mt-0.5">
                        {formatNaira(sPrice)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quantity, Add to Cart & Save to Favorites */}
          <div className="mt-7 pt-6 border-t border-[#F2EDE6] flex items-center gap-3">
            <div className="inline-flex items-center border border-[#D6CFC5] rounded-lg bg-[var(--aa-bg)]">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                disabled={quantity <= 1 || availableStock <= 0}
                className="p-3 text-[var(--aa-muted)] hover:text-[var(--aa-text)] disabled:opacity-40"
                aria-label="Decrease quantity"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="px-3 text-sm font-mono tabular-nums text-[var(--aa-text)]">{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(availableStock, q + 1))}
                disabled={quantity >= availableStock || availableStock <= 0}
                className="p-3 text-[var(--aa-muted)] hover:text-[var(--aa-text)] disabled:opacity-40"
                aria-label="Increase quantity"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleAddToCart}
              disabled={availableStock <= 0}
              className="flex-1 py-3.5 px-6 rounded-lg bg-[var(--aa-accent)] text-white text-sm font-medium hover:bg-[var(--aa-accent-hover)] transition-colors disabled:bg-[#D6CFC5] disabled:text-[#78716C] disabled:cursor-not-allowed whitespace-nowrap"
            >
              {availableStock > 0 ? 'Add to Bag' : 'Out of Stock'}
            </button>

            <button
              type="button"
              onClick={() => toggleFavorite(product, selectedVariant?.name)}
              aria-label={isFavorite(product.id) ? 'Remove from My Favorites' : 'Save to My Favorites'}
              title={isFavorite(product.id) ? 'Saved in My Favorites' : 'Save to My Favorites'}
              className={`p-3.5 rounded-lg border transition-colors shrink-0 ${
                isFavorite(product.id)
                  ? 'border-[var(--aa-accent)] bg-[var(--aa-bg)] text-[var(--aa-accent)]'
                  : 'border-[#D6CFC5] bg-white text-[var(--aa-muted)] hover:border-[var(--aa-text)] hover:text-[var(--aa-text)]'
              }`}
            >
              <Heart className={`w-5 h-5 ${isFavorite(product.id) ? 'fill-[var(--aa-accent)]' : ''}`} />
            </button>
          </div>

          {/* Craft & Delivery Assurances */}
          <div className="mt-6 pt-5 border-t border-[#F2EDE6] space-y-2.5 text-xs text-[var(--aa-muted)]">
            <div className="flex items-center gap-2.5">
              <Truck className="w-4 h-4 text-[var(--aa-accent)] shrink-0" />
              <span>Dispatched from Lagos in protective archival crating nationwide.</span>
            </div>
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[var(--aa-accent)] shrink-0" />
              <span>310gsm archival cotton rag paper with fade-resistant pigment inks.</span>
            </div>
          </div>
        </div>
      </div>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="mt-20 pt-14 border-t border-[#E6DFD5]">
          <h2 className="font-serif text-3xl text-[#1C1917] mb-8">You May Also Collect</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {relatedProducts.map((rel) => (
              <ProductCard key={rel.id} product={rel} />
            ))}
          </div>
        </section>
      )}

      <ImageZoomModal
        isOpen={zoomModalOpen}
        images={galleryImages.map((src, idx) => ({
          src,
          alt: `${product.name}${selectedVariant ? ` — ${selectedVariant.name}` : ''} view ${idx + 1}`,
          caption: selectedVariant?.name,
        }))}
        initialIndex={activeImageIdx}
        title={product.name}
        subtitle={product.category}
        onClose={() => setZoomModalOpen(false)}
      />
    </div>
  );
}
