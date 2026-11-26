import React, { useState } from 'react';
import { ImagePlus, Plus, Trash2, X } from 'lucide-react';
import { uploadImageFile } from '../../services/storageService';
import { slugify } from '../../lib/utils';
import { useToast } from '../../context/ToastContext';
import type { ColorVariant, Product, ProductCategory, ProductSize } from '../../types';
import { SafeImage } from '../SafeImage';

interface ProductFormModalProps {
  initialProduct?: Product | null;
  onClose: () => void;
  onSave: (product: Product, isNew: boolean) => Promise<void>;
}

export function ProductFormModal({ initialProduct, onClose, onSave }: ProductFormModalProps) {
  const { showToast } = useToast();
  const isNew = !initialProduct;

  const [name, setName] = useState(initialProduct?.name || '');
  const [category, setCategory] = useState<ProductCategory>(initialProduct?.category || 'African Art');
  const [description, setDescription] = useState(initialProduct?.description || '');
  const [basePrice, setBasePrice] = useState<number>(initialProduct?.basePrice ?? 32000);
  const [salePrice, setSalePrice] = useState<string>(
    initialProduct?.salePrice ? String(initialProduct.salePrice) : ''
  );
  const [stock, setStock] = useState<number>(initialProduct?.stock ?? 10);
  const [featured, setFeatured] = useState<boolean>(initialProduct?.featured ?? false);
  const [trending, setTrending] = useState<boolean>(initialProduct?.trending ?? false);
  const [active, setActive] = useState<boolean>(initialProduct?.active ?? true);

  const [sizes, setSizes] = useState<ProductSize[]>(
    initialProduct?.sizes?.length
      ? initialProduct.sizes
      : [
          { label: 'A4 Unframed Print', price: 20000 },
          { label: 'A3 Framed Gallery', price: 32000 },
          { label: 'A2 Statement Frame', price: 48000 },
        ]
  );

  const [colorVariants, setColorVariants] = useState<ColorVariant[]>(
    initialProduct?.colorVariants || []
  );

  const [images, setImages] = useState<string[]>(initialProduct?.images || []);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleMainImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingField('main');
    try {
      const url = await uploadImageFile(file, 'products');
      setImages((prev) => [...prev, url]);
      showToast('Product image uploaded.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploadingField(null);
      e.target.value = '';
    }
  };

  const handleVariantImageUpload = async (
    variantIdx: number,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingField(`variant-${variantIdx}`);
    try {
      const url = await uploadImageFile(file, 'products');
      setColorVariants((prev) =>
        prev.map((v, i) => (i === variantIdx ? { ...v, images: [url, ...v.images] } : v))
      );
      showToast('Colour variant image uploaded.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploadingField(null);
      e.target.value = '';
    }
  };

  const addSizeRow = () => {
    setSizes((prev) => [...prev, { label: '', price: basePrice }]);
  };

  const addColorVariant = () => {
    setColorVariants((prev) => [
      ...prev,
      { name: '', hex: '#B4532A', images: images[0] ? [images[0]] : [], stock: 5 },
    ]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      showToast('Product name must be at least 2 characters.', 'error');
      return;
    }
    const cleanSizes = sizes.filter((s) => s.label.trim() && s.price >= 0);
    if (cleanSizes.length === 0) {
      showToast('Add at least one size option.', 'error');
      return;
    }

    const cleanVariants = colorVariants
      .filter((v) => v.name.trim())
      .map((v) => ({
        ...v,
        name: v.name.trim(),
        images: v.images.filter(Boolean),
        stock: Math.max(0, Math.floor(Number(v.stock) || 0)),
      }));

    const fallbackVariantImg = cleanVariants[0]?.images?.[0];
    const cleanImages = images.filter(Boolean);
    if (cleanImages.length === 0 && fallbackVariantImg) {
      cleanImages.push(fallbackVariantImg);
    }
    if (cleanImages.length === 0) {
      showToast('Please upload at least one product image.', 'error');
      return;
    }

    const computedTotalStock =
      cleanVariants.length > 0
        ? cleanVariants.reduce((sum, v) => sum + v.stock, 0)
        : Math.max(0, Math.floor(Number(stock) || 0));

    const slug = initialProduct?.slug || slugify(name);
    const id = initialProduct?.id || `${slug}-${Date.now().toString(36)}`;

    const payload: Product = {
      id,
      name: name.trim(),
      slug,
      description: description.trim(),
      category,
      basePrice: Number(basePrice) || 0,
      salePrice: salePrice.trim() ? Number(salePrice) : null,
      stock: computedTotalStock,
      sizes: cleanSizes,
      colorVariants: cleanVariants,
      images: cleanImages,
      featured,
      trending,
      active,
    };

    setSaving(true);
    try {
      await onSave(payload, isNew);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[#FAF8F5] border border-[#E6DFD5] rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl">
        <div className="px-6 py-4 border-b border-[#E6DFD5] flex items-center justify-between bg-white rounded-t-2xl">
          <h2 className="font-serif text-2xl text-[#1C1917]">
            {isNew ? 'Add New Artwork' : `Edit ${initialProduct?.name}`}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-[#57534E] hover:text-[#1C1917]"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#44403C] mb-1">Artwork Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-white border border-[#D6CFC5] rounded-lg px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ProductCategory)}
                className="w-full bg-white border border-[#D6CFC5] rounded-lg px-3.5 py-2 text-sm"
              >
                <option value="African Art">African Art</option>
                <option value="Cartoon Art">Cartoon Art</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Base Stock (if no colour variants)
              </label>
              <input
                type="number"
                min={0}
                value={stock}
                onChange={(e) => setStock(Number(e.target.value))}
                className="w-full bg-white border border-[#D6CFC5] rounded-lg px-3.5 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">Base Price (₦)</label>
              <input
                type="number"
                min={0}
                required
                value={basePrice}
                onChange={(e) => setBasePrice(Number(e.target.value))}
                className="w-full bg-white border border-[#D6CFC5] rounded-lg px-3.5 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Sale Price (₦, Optional)
              </label>
              <input
                type="number"
                min={0}
                value={salePrice}
                onChange={(e) => setSalePrice(e.target.value)}
                placeholder="Leave blank for regular price"
                className="w-full bg-white border border-[#D6CFC5] rounded-lg px-3.5 py-2 text-sm font-mono"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#44403C] mb-1">Description</label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full bg-white border border-[#D6CFC5] rounded-lg px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          {/* Toggles */}
          <div className="flex flex-wrap gap-6 bg-white border border-[#E6DFD5] rounded-xl p-4">
            <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="accent-[#B4532A]"
              />
              Active (Visible in Storefront)
            </label>
            <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="accent-[#B4532A]"
              />
              Featured
            </label>
            <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={trending}
                onChange={(e) => setTrending(e.target.checked)}
                className="accent-[#B4532A]"
              />
              Trending Now
            </label>
          </div>

          {/* Main Images */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-[#44403C]">Main Gallery Images</label>
              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B4532A] cursor-pointer hover:underline">
                <ImagePlus className="w-3.5 h-3.5" />
                {uploadingField === 'main' ? 'Uploading...' : 'Upload Image'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleMainImageUpload}
                  className="hidden"
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-3">
              {images.map((url, idx) => (
                <div key={`${url}-${idx}`} className="relative w-20 h-24 rounded-lg overflow-hidden border border-[#E6DFD5]">
                  <SafeImage src={url} alt={`Product ${idx + 1}`} className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                    className="absolute top-1 right-1 p-1 rounded-full bg-black/70 text-white"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Sizes */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-[#44403C]">Sizes & Prices (₦)</label>
              <button
                type="button"
                onClick={addSizeRow}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#B4532A] hover:underline"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Size
              </button>
            </div>
            <div className="space-y-2">
              {sizes.map((sz, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Size label (e.g. A3 Framed Oak)"
                    value={sz.label}
                    onChange={(e) =>
                      setSizes((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item))
                      )
                    }
                    className="flex-1 bg-white border border-[#D6CFC5] rounded-lg px-3 py-2 text-sm"
                  />
                  <input
                    type="number"
                    min={0}
                    placeholder="Price"
                    value={sz.price}
                    onChange={(e) =>
                      setSizes((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, price: Number(e.target.value) } : item
                        )
                      )
                    }
                    className="w-32 bg-white border border-[#D6CFC5] rounded-lg px-3 py-2 text-sm font-mono"
                  />
                  {sizes.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setSizes((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-2 text-[#78716C] hover:text-[#B43C2A]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Colour Variants */}
          <div className="space-y-3 pt-2 border-t border-[#E6DFD5]">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-[#44403C]">
                Colour Variants (Swatch, Image & Variant Stock)
              </label>
              <button
                type="button"
                onClick={addColorVariant}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#B4532A] hover:underline"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Colour Variant
              </button>
            </div>

            {colorVariants.length === 0 ? (
              <p className="text-xs text-[#78716C]">No colour variants added. Product will use main images and base stock.</p>
            ) : (
              <div className="space-y-3">
                {colorVariants.map((variant, idx) => (
                  <div
                    key={idx}
                    className="bg-white border border-[#E6DFD5] rounded-xl p-4 space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                      <div className="sm:col-span-5">
                        <input
                          type="text"
                          placeholder="Colour Name (e.g. Obsidian Gold)"
                          value={variant.name}
                          onChange={(e) =>
                            setColorVariants((prev) =>
                              prev.map((v, i) => (i === idx ? { ...v, name: e.target.value } : v))
                            )
                          }
                          className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3 py-2 text-sm"
                        />
                      </div>
                      <div className="sm:col-span-3 flex items-center gap-2">
                        <input
                          type="color"
                          value={variant.hex}
                          onChange={(e) =>
                            setColorVariants((prev) =>
                              prev.map((v, i) => (i === idx ? { ...v, hex: e.target.value } : v))
                            )
                          }
                          className="w-9 h-9 rounded border border-[#D6CFC5] cursor-pointer"
                        />
                        <input
                          type="text"
                          value={variant.hex}
                          onChange={(e) =>
                            setColorVariants((prev) =>
                              prev.map((v, i) => (i === idx ? { ...v, hex: e.target.value } : v))
                            )
                          }
                          className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-2 py-2 text-xs font-mono"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <input
                          type="number"
                          min={0}
                          placeholder="Stock"
                          value={variant.stock}
                          onChange={(e) =>
                            setColorVariants((prev) =>
                              prev.map((v, i) =>
                                i === idx ? { ...v, stock: Number(e.target.value) } : v
                              )
                            )
                          }
                          className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3 py-2 text-sm font-mono"
                        />
                      </div>
                      <div className="sm:col-span-1 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setColorVariants((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-2 text-[#78716C] hover:text-[#B43C2A]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      {variant.images[0] && (
                        <div className="w-12 h-14 rounded overflow-hidden border border-[#E6DFD5] shrink-0">
                          <SafeImage
                            src={variant.images[0]}
                            alt={variant.name || 'Variant'}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D6CFC5] text-xs font-medium text-[#1C1917] cursor-pointer hover:bg-[#FAF8F5]">
                        <ImagePlus className="w-3.5 h-3.5 text-[#B4532A]" />
                        {uploadingField === `variant-${idx}` ? 'Uploading...' : 'Upload Colour Image'}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(e) => handleVariantImageUpload(idx, e)}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-[#E6DFD5] flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-lg border border-[#D6CFC5] text-sm font-medium text-[#1C1917] hover:bg-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploadingField !== null}
              className="px-6 py-2.5 rounded-lg bg-[#B4532A] text-white text-sm font-medium hover:bg-[#96421F] disabled:opacity-60"
            >
              {saving ? 'Saving...' : isNew ? 'Create Artwork' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
