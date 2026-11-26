import { Link } from 'react-router-dom';
import { ArrowRight, Heart, ShoppingBag, Trash2 } from 'lucide-react';
import { useWishlist } from '../context/WishlistContext';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { ProductCard } from '../components/ProductCard';
import type { Product } from '../types';

export function FavoritesPage() {
  const { settings } = useStore();
  const { favoriteProducts, favoriteCount, clearFavorites, getSavedColorName, removeFavorite } =
    useWishlist();
  const { addItem } = useCart();

  const pageTitle = settings.siteContent?.navFavoritesLabel || 'My Favorites';
  useDocumentTitle(pageTitle, 'View and collect your saved African art and cartoon prints.');

  const handleQuickAdd = (product: Product) => {
    const savedColor = getSavedColorName(product.id);
    const variant =
      product.colorVariants?.find((v) => v.name === savedColor) || product.colorVariants?.[0];
    const size = product.sizes?.[0];
    if (!size) return;
    const stock = variant ? variant.stock : product.stock;
    if (stock <= 0) return;

    const hasSale =
      typeof product.salePrice === 'number' &&
      product.salePrice > 0 &&
      product.salePrice < product.basePrice;
    const unitPrice =
      hasSale && size.price === product.basePrice ? (product.salePrice as number) : size.price;

    addItem({
      productId: product.id,
      name: product.name,
      category: product.category,
      sizeLabel: size.label,
      colorName: variant?.name || 'Standard Edition',
      colorHex: variant?.hex || '#1C1917',
      image: variant?.images?.[0] || product.images?.[0] || '',
      unitPrice,
      quantity: 1,
      maxStock: stock,
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      <div className="border-b border-[#E6DFD5] pb-8 mb-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.14em] text-[var(--aa-accent)] font-medium mb-1.5">
            Personal Curation
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl text-[var(--aa-text)]">{pageTitle}</h1>
          <p className="mt-2 text-sm text-[var(--aa-muted)]">
            {favoriteCount === 0
              ? 'Save artworks you love while browsing to compare colour editions or collect later.'
              : `${favoriteCount} saved artwork${favoriteCount === 1 ? '' : 's'} ready for your wall.`}
          </p>
        </div>

        {favoriteCount > 0 && (
          <button
            type="button"
            onClick={clearFavorites}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#D6CFC5] bg-[var(--aa-surface)] text-xs font-medium text-[var(--aa-muted)] hover:text-[#B43C2A] hover:border-[#B43C2A] transition-colors self-start whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear All Favorites
          </button>
        )}
      </div>

      {favoriteCount === 0 ? (
        <div className="bg-[var(--aa-surface)] border border-[#E6DFD5] rounded-2xl p-12 sm:p-16 text-center max-w-2xl mx-auto">
          <div className="w-14 h-14 rounded-full bg-[var(--aa-surface-alt)] flex items-center justify-center mx-auto mb-5">
            <Heart className="w-6 h-6 text-[var(--aa-accent)]" />
          </div>
          <h2 className="font-serif text-3xl text-[var(--aa-text)] mb-2">
            Your Favorites Gallery is Empty
          </h2>
          <p className="text-sm text-[var(--aa-muted)] max-w-md mx-auto leading-relaxed mb-8">
            Tap the heart icon on any African fine art or cartoon print to bookmark it here while you plan your space.
          </p>
          <Link
            to="/shop"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[var(--aa-accent)] text-white text-sm font-medium hover:bg-[var(--aa-accent-hover)] transition-colors"
          >
            <span>Explore Art Prints</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-10">
          {favoriteProducts.map((product) => {
            const firstStock = product.colorVariants?.[0]?.stock ?? product.stock;
            return (
              <div key={product.id} className="flex flex-col">
                <ProductCard product={product} />
                <div className="mt-3 pt-3 border-t border-[#E6DFD5] flex items-center gap-2">
                  <button
                    type="button"
                    disabled={firstStock <= 0}
                    onClick={() => handleQuickAdd(product)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[var(--aa-text)] text-white text-xs font-medium hover:bg-[var(--aa-accent)] transition-colors disabled:opacity-40 whitespace-nowrap"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    {firstStock > 0 ? 'Add to Bag' : 'Sold Out'}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeFavorite(product.id)}
                    className="p-2 rounded-lg border border-[#D6CFC5] text-[var(--aa-muted)] hover:text-[#B43C2A] hover:border-[#B43C2A] transition-colors"
                    aria-label={`Remove ${product.name} from favorites`}
                    title="Remove from favorites"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
