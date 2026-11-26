import { useMemo, useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { ProductCard } from '../components/ProductCard';

const PAGE_SIZE = 8;

export function ShopPage() {
  useDocumentTitle('Shop All Prints', 'Browse African art and contemporary cartoon wall prints in multiple sizes and colours.');

  const { products, loadingStore } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialCategory = searchParams.get('category') || 'All';
  const initialQuery = searchParams.get('q') || '';

  const [category, setCategory] = useState<string>(initialCategory);
  const [priceRange, setPriceRange] = useState<string>('all');
  const [sizeFilter, setSizeFilter] = useState<string>('all');
  const [colorFilter, setColorFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<string>('newest');
  const [searchTerm, setSearchTerm] = useState<string>(initialQuery);
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);

  useEffect(() => {
    const catParam = searchParams.get('category');
    const qParam = searchParams.get('q');
    if (catParam) setCategory(catParam);
    if (qParam !== null) setSearchTerm(qParam);
  }, [searchParams]);

  const availableColors = useMemo(() => {
    const map = new Map<string, string>();
    products.forEach((p) => {
      p.colorVariants?.forEach((c) => {
        if (!map.has(c.name)) map.set(c.name, c.hex);
      });
    });
    return Array.from(map.entries()).map(([name, hex]) => ({ name, hex }));
  }, [products]);

  const filteredProducts = useMemo(() => {
    let list = [...products];

    if (category !== 'All') {
      list = list.filter((p) => p.category === category);
    }

    if (searchTerm.trim()) {
      const q = searchTerm.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
      );
    }

    if (priceRange !== 'all') {
      list = list.filter((p) => {
        const effective = p.salePrice && p.salePrice < p.basePrice ? p.salePrice : p.basePrice;
        if (priceRange === 'under-25k') return effective < 25000;
        if (priceRange === '25k-35k') return effective >= 25000 && effective <= 35000;
        if (priceRange === 'over-35k') return effective > 35000;
        return true;
      });
    }

    if (sizeFilter !== 'all') {
      list = list.filter((p) => p.sizes.some((s) => s.label.includes(sizeFilter)));
    }

    if (colorFilter !== 'all') {
      list = list.filter((p) => p.colorVariants?.some((c) => c.name === colorFilter));
    }

    if (sortBy === 'price-asc') {
      list.sort((a, b) => (a.salePrice || a.basePrice) - (b.salePrice || b.basePrice));
    } else if (sortBy === 'price-desc') {
      list.sort((a, b) => (b.salePrice || b.basePrice) - (a.salePrice || a.basePrice));
    }

    return list;
  }, [products, category, searchTerm, priceRange, sizeFilter, colorFilter, sortBy]);

  const displayedProducts = filteredProducts.slice(0, visibleCount);

  const clearAllFilters = () => {
    setCategory('All');
    setPriceRange('all');
    setSizeFilter('all');
    setColorFilter('all');
    setSearchTerm('');
    setSortBy('newest');
    setSearchParams({});
  };

  const hasActiveFilters =
    category !== 'All' ||
    priceRange !== 'all' ||
    sizeFilter !== 'all' ||
    colorFilter !== 'all' ||
    searchTerm.trim() !== '';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      <div className="border-b border-[#E6DFD5] pb-8 mb-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <p className="text-xs uppercase tracking-[0.14em] text-[var(--aa-accent)] font-medium mb-1.5">
            Gallery Catalog
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl text-[var(--aa-text)]">
            {category === 'All' ? 'All Art Prints' : category}
          </h1>
          <p className="mt-2 text-sm text-[var(--aa-muted)]">
            Showing <span className="font-mono tabular-nums">{filteredProducts.length}</span> curated edition
            {filteredProducts.length === 1 ? '' : 's'}
          </p>
        </div>

        {/* Category Segmented Tabs */}
        <div className="inline-flex items-center gap-1 p-1 bg-[var(--aa-surface-alt)] rounded-lg border border-[#E6DFD5] self-start">
          {['All', 'African Art', 'Cartoon Art'].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setCategory(cat);
                setVisibleCount(PAGE_SIZE);
              }}
              className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                category === cat
                  ? 'bg-white text-[var(--aa-text)] shadow-sm'
                  : 'text-[var(--aa-muted)] hover:text-[var(--aa-text)]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Filter & Sort Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 mb-10">
        <div className="relative">
          <Search className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search prints..."
            className="w-full bg-white border border-[#D6CFC5] rounded-lg pl-10 pr-3 py-2.5 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none focus:border-[#B4532A]"
          />
        </div>

        <select
          value={priceRange}
          onChange={(e) => setPriceRange(e.target.value)}
          aria-label="Filter by price range"
          className="bg-white border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm text-[#1C1917] focus:outline-none focus:border-[#B4532A]"
        >
          <option value="all">All Prices</option>
          <option value="under-25k">Under ₦25,000</option>
          <option value="25k-35k">₦25,000 – ₦35,000</option>
          <option value="over-35k">Above ₦35,000</option>
        </select>

        <select
          value={sizeFilter}
          onChange={(e) => setSizeFilter(e.target.value)}
          aria-label="Filter by size"
          className="bg-white border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm text-[#1C1917] focus:outline-none focus:border-[#B4532A]"
        >
          <option value="all">All Sizes</option>
          <option value="A4">A4 Unframed</option>
          <option value="A3">A3 Framed</option>
          <option value="A2">A2 Gallery</option>
          <option value="A1">A1 Statement</option>
        </select>

        <select
          value={colorFilter}
          onChange={(e) => setColorFilter(e.target.value)}
          aria-label="Filter by colour palette"
          className="bg-white border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm text-[#1C1917] focus:outline-none focus:border-[#B4532A]"
        >
          <option value="all">All Colours</option>
          {availableColors.map((c) => (
            <option key={c.name} value={c.name}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          aria-label="Sort products"
          className="bg-white border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm text-[#1C1917] focus:outline-none focus:border-[#B4532A]"
        >
          <option value="newest">Sort: Newest</option>
          <option value="price-asc">Price: Low to High</option>
          <option value="price-desc">Price: High to Low</option>
        </select>
      </div>

      {hasActiveFilters && (
        <div className="mb-8 flex items-center justify-between bg-[#F2EDE6] px-4 py-2.5 rounded-lg text-xs text-[#44403C]">
          <span className="flex items-center gap-2">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#B4532A]" />
            Filters active
          </span>
          <button
            type="button"
            onClick={clearAllFilters}
            className="inline-flex items-center gap-1 font-medium text-[#B4532A] hover:underline"
          >
            <X className="w-3.5 h-3.5" />
            Reset Filters
          </button>
        </div>
      )}

      {loadingStore && products.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className="animate-pulse">
              <div className="aspect-[3/4] rounded-2xl bg-[#E6DFD5] mb-3" />
              <div className="h-4 bg-[#E6DFD5] rounded w-2/3 mb-2" />
              <div className="h-4 bg-[#E6DFD5] rounded w-1/3" />
            </div>
          ))}
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="text-center py-20 bg-white border border-[#E6DFD5] rounded-2xl">
          <p className="font-serif text-2xl text-[#1C1917] mb-2">No prints match those filters</p>
          <p className="text-sm text-[#78716C] mb-6">Try widening your price, size, or colour selection.</p>
          <button
            type="button"
            onClick={clearAllFilters}
            className="px-6 py-2.5 bg-[#1C1917] text-white text-sm font-medium rounded-lg hover:bg-[#B4532A] transition-colors"
          >
            Show All Prints
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-10">
            {displayedProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>

          {visibleCount < filteredProducts.length && (
            <div className="mt-14 text-center">
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                className="px-8 py-3 rounded-lg border border-[#1C1917] text-sm font-medium text-[#1C1917] hover:bg-[#1C1917] hover:text-[#FAF8F5] transition-colors"
              >
                Load More Prints ({filteredProducts.length - visibleCount} remaining)
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
