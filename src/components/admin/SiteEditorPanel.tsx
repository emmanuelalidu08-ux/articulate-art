import React, { useEffect, useState } from 'react';
import { ImagePlus, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import {
  DEFAULT_PORTRAIT_EXAMPLES,
  DEFAULT_PROVERBS,
  DEFAULT_SITE_CONTENT,
  DEFAULT_THEME,
} from '../../data/seedData';
import { saveCategory, saveSettings } from '../../services/firestoreService';
import { uploadImageFile } from '../../services/storageService';
import { useToast } from '../../context/ToastContext';
import type {
  AfricanProverb,
  Category,
  CustomPortraitExample,
  SiteContentSettings,
  StoreSettings,
  ThemeSettings,
} from '../../types';
import { SafeImage } from '../SafeImage';

type EditorSection = 'header' | 'colors' | 'body' | 'footer';

interface SiteEditorPanelProps {
  draftSettings: StoreSettings;
  setDraftSettings: React.Dispatch<React.SetStateAction<StoreSettings>>;
  categories: Category[];
  onSaved: () => Promise<void>;
}

const COLOR_GROUPS: {
  title: string;
  items: { key: keyof ThemeSettings; label: string }[];
}[] = [
  {
    title: 'Canvas & Typography',
    items: [
      { key: 'primaryBgColor', label: 'Page Background' },
      { key: 'surfaceColor', label: 'Card Surface' },
      { key: 'secondaryBgColor', label: 'Collections Band Bg' },
      { key: 'textColor', label: 'Primary Text' },
      { key: 'mutedTextColor', label: 'Muted Secondary Text' },
    ],
  },
  {
    title: 'Brand Accents',
    items: [
      { key: 'accentColor', label: 'Primary Accent (Buttons & Highlights)' },
      { key: 'accentHoverColor', label: 'Accent Hover State' },
      { key: 'goldAccentColor', label: 'Gold Accent (Icons & Callouts)' },
    ],
  },
  {
    title: 'Header & Announcement Bar',
    items: [
      { key: 'announcementBgColor', label: 'Announcement Bar Bg' },
      { key: 'announcementTextColor', label: 'Announcement Bar Text' },
      { key: 'headerBgColor', label: 'Navbar Background' },
      { key: 'headerTextColor', label: 'Navbar Text & Brand' },
    ],
  },
  {
    title: 'Portrait Spotlight & Footer',
    items: [
      { key: 'portraitSectionBgColor', label: 'Portrait Section Bg' },
      { key: 'portraitSectionTextColor', label: 'Portrait Section Text' },
      { key: 'footerBgColor', label: 'Footer Background' },
      { key: 'footerTextColor', label: 'Footer Text' },
    ],
  },
];

export function SiteEditorPanel({
  draftSettings,
  setDraftSettings,
  categories,
  onSaved,
}: SiteEditorPanelProps) {
  const { showToast } = useToast();
  const [section, setSection] = useState<EditorSection>('header');
  const [draftCategories, setDraftCategories] = useState<Category[]>(categories);
  const [saving, setSaving] = useState(false);
  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);

  useEffect(() => {
    setDraftCategories(categories);
  }, [categories]);

  const siteContent: SiteContentSettings = {
    ...DEFAULT_SITE_CONTENT,
    ...(draftSettings.siteContent || {}),
  };

  const theme: ThemeSettings = {
    ...DEFAULT_THEME,
    ...(draftSettings.theme || {}),
  };

  const proverbs: AfricanProverb[] =
    Array.isArray(draftSettings.proverbs) && draftSettings.proverbs.length > 0
      ? draftSettings.proverbs
      : DEFAULT_PROVERBS;

  const portraitExamples: CustomPortraitExample[] =
    Array.isArray(draftSettings.portraitExamples) && draftSettings.portraitExamples.length > 0
      ? draftSettings.portraitExamples
      : DEFAULT_PORTRAIT_EXAMPLES;

  const updateContent = <K extends keyof SiteContentSettings>(
    key: K,
    value: SiteContentSettings[K]
  ) => {
    setDraftSettings((prev) => ({
      ...prev,
      siteContent: {
        ...DEFAULT_SITE_CONTENT,
        ...(prev.siteContent || {}),
        [key]: value,
      },
    }));
  };

  const updateTheme = <K extends keyof ThemeSettings>(key: K, value: ThemeSettings[K]) => {
    setDraftSettings((prev) => ({
      ...prev,
      theme: {
        ...DEFAULT_THEME,
        ...(prev.theme || {}),
        [key]: value,
      },
    }));
  };

  const handleUploadImage = async (
    file: File | undefined,
    slotKey: string,
    onUrl: (url: string) => void
  ) => {
    if (!file) return;
    setUploadingSlot(slotKey);
    try {
      const url = await uploadImageFile(file, 'site-assets');
      onUrl(url);
      showToast('Image uploaded. Click "Publish All Site Changes" to save live.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Image upload failed.', 'error');
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleProverbChange = (
    idx: number,
    field: keyof AfricanProverb,
    value: string
  ) => {
    const next = proverbs.map((p, i) => (i === idx ? { ...p, [field]: value } : p));
    setDraftSettings((prev) => ({ ...prev, proverbs: next }));
  };

  const handleAddProverb = () => {
    if (proverbs.length >= 8) {
      showToast('You can showcase up to 8 African proverbs.', 'info');
      return;
    }
    setDraftSettings((prev) => ({
      ...prev,
      proverbs: [
        ...proverbs,
        {
          id: `proverb-${Date.now()}`,
          quote: '',
          origin: 'African Proverb',
          reflection: '',
        },
      ],
    }));
  };

  const handleRemoveProverb = (idx: number) => {
    if (proverbs.length <= 1) {
      showToast('Keep at least 1 African proverb on the page.', 'info');
      return;
    }
    setDraftSettings((prev) => ({
      ...prev,
      proverbs: proverbs.filter((_, i) => i !== idx),
    }));
  };

  const handlePortraitExampleChange = (
    idx: number,
    field: keyof CustomPortraitExample,
    value: string
  ) => {
    const next = portraitExamples.map((ex, i) => (i === idx ? { ...ex, [field]: value } : ex));
    setDraftSettings((prev) => ({ ...prev, portraitExamples: next }));
  };

  const handleAddPortraitExample = () => {
    if (portraitExamples.length >= 24) {
      showToast('You can showcase up to 24 Before & After portrait pairs.', 'info');
      return;
    }
    setDraftSettings((prev) => ({
      ...prev,
      portraitExamples: [
        ...portraitExamples,
        {
          id: `ex-${Date.now()}`,
          title: `Custom Portrait #${portraitExamples.length + 1}`,
          style: 'African Art Style',
          beforeImageUrl: DEFAULT_PORTRAIT_EXAMPLES[0].beforeImageUrl,
          beforeCaption: 'Original Submitted Photo',
          afterImageUrl: DEFAULT_PORTRAIT_EXAMPLES[0].afterImageUrl,
          afterCaption: 'Finished Framed Artwork',
          description: '',
        },
      ],
    }));
  };

  const handleRemovePortraitExample = (idx: number) => {
    if (portraitExamples.length <= 1) {
      showToast('Keep at least 1 Before & After portrait example.', 'info');
      return;
    }
    setDraftSettings((prev) => ({
      ...prev,
      portraitExamples: portraitExamples.filter((_, i) => i !== idx),
    }));
  };

  const handleCategoryChange = (
    idx: number,
    field: keyof Category,
    value: string
  ) => {
    setDraftCategories((prev) =>
      prev.map((cat, i) => (i === idx ? { ...cat, [field]: value } : cat))
    );
  };

  const handleResetColors = () => {
    setDraftSettings((prev) => ({
      ...prev,
      theme: { ...DEFAULT_THEME },
    }));
    showToast('Theme colors reset to studio defaults. Save to publish.', 'info');
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveSettings(draftSettings);
      for (const cat of draftCategories) {
        await saveCategory(cat);
      }
      await onSaved();
      showToast('All site words, images, and colors published.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save site changes.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const sectionTabs: { id: EditorSection; label: string }[] = [
    { id: 'header', label: 'Header & Navigation' },
    { id: 'colors', label: 'Colors & Theme' },
    { id: 'body', label: 'Body, Images & Proverbs' },
    { id: 'footer', label: 'Footer & Contact' },
  ];

  return (
    <form onSubmit={handlePublish} className="space-y-8">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-[#E6DFD5] rounded-2xl p-4">
        <div className="flex flex-wrap gap-2">
          {sectionTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSection(t.id)}
              className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                section === t.id
                  ? 'bg-[#B4532A] text-white'
                  : 'bg-[#FAF8F5] text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1C1917] text-white text-xs font-medium hover:bg-[#B4532A] transition-colors disabled:opacity-60 whitespace-nowrap"
        >
          <Save className="w-3.5 h-3.5" />
          {saving ? 'Publishing...' : 'Publish All Site Changes'}
        </button>
      </div>

      {/* 1. HEADER & NAVIGATION */}
      {section === 'header' && (
        <div className="bg-white border border-[#E6DFD5] rounded-2xl p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="font-serif text-2xl text-[#1C1917]">Header, Brand & Navigation Labels</h2>
            <p className="text-xs text-[#78716C] mt-1">
              Edit every visible word in the announcement bar, top navigation, search bar, and bag button.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Announcement Bar Text
              </label>
              <input
                type="text"
                value={draftSettings.announcementText}
                onChange={(e) =>
                  setDraftSettings((prev) => ({ ...prev, announcementText: e.target.value }))
                }
                className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Brand Name (Header & Footer)
              </label>
              <input
                type="text"
                value={siteContent.brandName}
                onChange={(e) => updateContent('brandName', e.target.value)}
                className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Shop Link Label
              </label>
              <input
                type="text"
                value={siteContent.navShopLabel}
                onChange={(e) => updateContent('navShopLabel', e.target.value)}
                className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Collections Link Label
              </label>
              <input
                type="text"
                value={siteContent.navCollectionsLabel}
                onChange={(e) => updateContent('navCollectionsLabel', e.target.value)}
                className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Custom Portrait Link Label
              </label>
              <input
                type="text"
                value={siteContent.navPortraitLabel}
                onChange={(e) => updateContent('navPortraitLabel', e.target.value)}
                className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Favorites / Wishlist Link Label
              </label>
              <input
                type="text"
                value={siteContent.navFavoritesLabel}
                onChange={(e) => updateContent('navFavoritesLabel', e.target.value)}
                className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Bag Button Label
              </label>
              <input
                type="text"
                value={siteContent.headerBagLabel}
                onChange={(e) => updateContent('headerBagLabel', e.target.value)}
                className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Search Bar Placeholder
              </label>
              <input
                type="text"
                value={siteContent.searchPlaceholder}
                onChange={(e) => updateContent('searchPlaceholder', e.target.value)}
                className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>
        </div>
      )}

      {/* 2. COLORS & THEME */}
      {section === 'colors' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#E6DFD5] rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-serif text-2xl text-[#1C1917]">Sitewide Colors & Palette</h2>
              <p className="text-xs text-[#78716C] mt-1">
                Customize colours for the header, announcement bar, page backgrounds, buttons, cards, spotlight banner, and footer.
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetColors}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#D6CFC5] text-xs font-medium text-[#1C1917] hover:bg-[#FAF8F5] self-start whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Colors to Default
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {COLOR_GROUPS.map((group) => (
              <div
                key={group.title}
                className="bg-white border border-[#E6DFD5] rounded-2xl p-6 space-y-4"
              >
                <h3 className="font-serif text-xl text-[#1C1917] pb-2 border-b border-[#F2EDE6]">
                  {group.title}
                </h3>
                <div className="space-y-3">
                  {group.items.map((item) => {
                    const val = theme[item.key] || '#1C1917';
                    return (
                      <div key={item.key} className="flex items-center justify-between gap-3">
                        <label className="text-xs font-medium text-[#44403C]">{item.label}</label>
                        <div className="flex items-center gap-2 shrink-0">
                          <input
                            type="color"
                            value={/^#[0-9A-Fa-f]{6}$/.test(val) ? val : '#1C1917'}
                            onChange={(e) => updateTheme(item.key, e.target.value.toUpperCase())}
                            className="w-9 h-8 rounded border border-[#D6CFC5] bg-transparent cursor-pointer p-0.5"
                            aria-label={item.label}
                          />
                          <input
                            type="text"
                            value={val}
                            onChange={(e) => updateTheme(item.key, e.target.value)}
                            className="w-24 bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-2.5 py-1.5 text-xs font-mono uppercase"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. BODY SECTIONS, IMAGES & AFRICAN PROVERBS */}
      {section === 'body' && (
        <div className="space-y-6">
          {/* Hero Section */}
          <div className="bg-white border border-[#E6DFD5] rounded-2xl p-6 sm:p-8 space-y-5">
            <h2 className="font-serif text-2xl text-[#1C1917]">Hero Banner (Words & Image)</h2>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-8 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#44403C] mb-1">Hero Headline</label>
                  <input
                    type="text"
                    value={draftSettings.heroHeadline}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({ ...prev, heroHeadline: e.target.value }))
                    }
                    className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#44403C] mb-1">
                    Hero Subheadline
                  </label>
                  <textarea
                    rows={2}
                    value={draftSettings.heroSubheadline}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({ ...prev, heroSubheadline: e.target.value }))
                    }
                    className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#44403C] mb-1">
                      Hero Button Text
                    </label>
                    <input
                      type="text"
                      value={draftSettings.heroCtaText}
                      onChange={(e) =>
                        setDraftSettings((prev) => ({ ...prev, heroCtaText: e.target.value }))
                      }
                      className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#44403C] mb-1">
                      Hero Image URL
                    </label>
                    <input
                      type="text"
                      value={draftSettings.heroImageUrl}
                      onChange={(e) =>
                        setDraftSettings((prev) => ({ ...prev, heroImageUrl: e.target.value }))
                      }
                      className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-xs font-mono"
                    />
                  </div>
                </div>
              </div>

              <div className="lg:col-span-4 space-y-3">
                <div className="aspect-[16/10] rounded-xl overflow-hidden bg-[#F2EDE6] border border-[#E6DFD5]">
                  <SafeImage
                    src={draftSettings.heroImageUrl}
                    alt="Hero banner preview"
                    className="w-full h-full object-cover"
                  />
                </div>
                <label className="inline-flex w-full items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#D6CFC5] bg-[#FAF8F5] text-xs font-medium cursor-pointer hover:bg-[#F2EDE6]">
                  <ImagePlus className="w-4 h-4 text-[#B4532A]" />
                  {uploadingSlot === 'hero' ? 'Uploading...' : 'Upload New Hero Image'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) =>
                      handleUploadImage(e.target.files?.[0], 'hero', (url) =>
                        setDraftSettings((prev) => ({ ...prev, heroImageUrl: url }))
                      )
                    }
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Trending & New Arrivals Headings */}
          <div className="bg-white border border-[#E6DFD5] rounded-2xl p-6 sm:p-8 space-y-5">
            <h2 className="font-serif text-2xl text-[#1C1917]">
              Trending Now & New Arrivals Headings
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1">
                  Trending Kicker
                </label>
                <input
                  type="text"
                  value={siteContent.trendingKicker}
                  onChange={(e) => updateContent('trendingKicker', e.target.value)}
                  className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1">
                  Trending Section Heading
                </label>
                <input
                  type="text"
                  value={siteContent.trendingTitle}
                  onChange={(e) => updateContent('trendingTitle', e.target.value)}
                  className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1">
                  New Arrivals Kicker
                </label>
                <input
                  type="text"
                  value={siteContent.newArrivalsKicker}
                  onChange={(e) => updateContent('newArrivalsKicker', e.target.value)}
                  className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1">
                  New Arrivals Heading
                </label>
                <input
                  type="text"
                  value={siteContent.newArrivalsTitle}
                  onChange={(e) => updateContent('newArrivalsTitle', e.target.value)}
                  className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1">
                  View All Link Label
                </label>
                <input
                  type="text"
                  value={siteContent.newArrivalsCtaText}
                  onChange={(e) => updateContent('newArrivalsCtaText', e.target.value)}
                  className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>
          </div>

          {/* Featured Collections Cards */}
          <div className="bg-white border border-[#E6DFD5] rounded-2xl p-6 sm:p-8 space-y-6">
            <div>
              <h2 className="font-serif text-2xl text-[#1C1917]">Featured Collections Section</h2>
              <p className="text-xs text-[#78716C] mt-1">
                Edit the section titles and each collection card’s title, description, and cover image.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1">
                  Collections Kicker
                </label>
                <input
                  type="text"
                  value={siteContent.collectionsKicker}
                  onChange={(e) => updateContent('collectionsKicker', e.target.value)}
                  className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1">
                  Collections Heading
                </label>
                <input
                  type="text"
                  value={siteContent.collectionsTitle}
                  onChange={(e) => updateContent('collectionsTitle', e.target.value)}
                  className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {draftCategories.map((cat, idx) => (
                <div
                  key={cat.id}
                  className="bg-[#FAF8F5] border border-[#E6DFD5] rounded-xl p-4 space-y-3"
                >
                  <div className="aspect-[4/3] rounded-lg overflow-hidden bg-[#E6DFD5]">
                    <SafeImage
                      src={cat.image}
                      alt={cat.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <label className="inline-flex w-full items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-[#D6CFC5] bg-white text-xs font-medium cursor-pointer hover:bg-[#F2EDE6]">
                    <ImagePlus className="w-3.5 h-3.5 text-[#B4532A]" />
                    {uploadingSlot === `cat-${cat.id}` ? 'Uploading...' : 'Change Image'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) =>
                        handleUploadImage(e.target.files?.[0], `cat-${cat.id}`, (url) =>
                          handleCategoryChange(idx, 'image', url)
                        )
                      }
                      className="hidden"
                    />
                  </label>
                  <div>
                    <label className="block text-[11px] font-medium text-[#57534E] mb-1">
                      Collection Title
                    </label>
                    <input
                      type="text"
                      value={cat.name}
                      onChange={(e) => handleCategoryChange(idx, 'name', e.target.value)}
                      className="w-full bg-white border border-[#D6CFC5] rounded-lg px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#57534E] mb-1">
                      Description
                    </label>
                    <textarea
                      rows={3}
                      value={cat.description}
                      onChange={(e) => handleCategoryChange(idx, 'description', e.target.value)}
                      className="w-full bg-white border border-[#D6CFC5] rounded-lg px-3 py-2 text-xs"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Custom Portrait Spotlight & Unlimited Before/After Examples */}
          <div className="bg-white border border-[#E6DFD5] rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-2xl text-[#1C1917]">
                  Custom Portrait Spotlight & Before/After Gallery
                </h2>
                <p className="text-xs text-[#78716C] mt-1">
                  Add as many Before image & Caption and After image & Caption pairs as you want for the homepage spotlight and Custom Portrait Studio page.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddPortraitExample}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D6CFC5] bg-[#FAF8F5] text-xs font-medium text-[#1C1917] hover:bg-[#F2EDE6] self-start shrink-0"
              >
                <Plus className="w-3.5 h-3.5 text-[#B4532A]" />
                Add Before & After Pair
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1">
                  Spotlight Kicker
                </label>
                <input
                  type="text"
                  value={siteContent.portraitSpotlightKicker}
                  onChange={(e) => updateContent('portraitSpotlightKicker', e.target.value)}
                  className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1">
                  Spotlight Button Text
                </label>
                <input
                  type="text"
                  value={siteContent.portraitSpotlightCtaText}
                  onChange={(e) => updateContent('portraitSpotlightCtaText', e.target.value)}
                  className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#44403C] mb-1">
                  Spotlight Headline
                </label>
                <input
                  type="text"
                  value={siteContent.portraitSpotlightTitle}
                  onChange={(e) => updateContent('portraitSpotlightTitle', e.target.value)}
                  className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#44403C] mb-1">
                  Spotlight Paragraph
                </label>
                <textarea
                  rows={3}
                  value={siteContent.portraitSpotlightBody}
                  onChange={(e) => updateContent('portraitSpotlightBody', e.target.value)}
                  className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            <div className="space-y-6 pt-2">
              {portraitExamples.map((ex, idx) => (
                <div
                  key={ex.id}
                  className="bg-[#FAF8F5] border border-[#E6DFD5] rounded-2xl p-5 space-y-4"
                >
                  <div className="flex items-center justify-between border-b border-[#E6DFD5] pb-3">
                    <span className="text-xs font-semibold text-[#B4532A]">
                      Before & After Pair #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemovePortraitExample(idx)}
                      className="inline-flex items-center gap-1 text-xs text-[#78716C] hover:text-[#B43C2A]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove Pair
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-[#57534E] mb-1">
                        Pair Title
                      </label>
                      <input
                        type="text"
                        value={ex.title}
                        onChange={(e) => handlePortraitExampleChange(idx, 'title', e.target.value)}
                        placeholder="e.g. Heritage Ochre & Gold Commission"
                        className="w-full bg-white border border-[#D6CFC5] rounded-lg px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#57534E] mb-1">
                        Art Style Label
                      </label>
                      <input
                        type="text"
                        value={ex.style}
                        onChange={(e) => handlePortraitExampleChange(idx, 'style', e.target.value)}
                        placeholder="e.g. African Art Style or Cartoon Style"
                        className="w-full bg-white border border-[#D6CFC5] rounded-lg px-3 py-2 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-medium text-[#57534E] mb-1">
                        Short Description (optional)
                      </label>
                      <input
                        type="text"
                        value={ex.description || ''}
                        onChange={(e) =>
                          handlePortraitExampleChange(idx, 'description', e.target.value)
                        }
                        placeholder="Brief story behind this transformation..."
                        className="w-full bg-white border border-[#D6CFC5] rounded-lg px-3 py-2 text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    {/* Before Image & Caption */}
                    <div className="bg-white border border-[#E6DFD5] rounded-xl p-4 space-y-3">
                      <p className="text-xs font-semibold text-[#1C1917]">Before Image & Caption</p>
                      <div className="aspect-[3/4] max-h-52 rounded-lg overflow-hidden bg-[#E6DFD5]">
                        <SafeImage
                          src={ex.beforeImageUrl}
                          alt={`Before preview ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <label className="inline-flex w-full items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-[#D6CFC5] bg-[#FAF8F5] text-xs font-medium cursor-pointer hover:bg-[#F2EDE6]">
                        <ImagePlus className="w-3.5 h-3.5 text-[#B4532A]" />
                        {uploadingSlot === `portrait-before-${ex.id}`
                          ? 'Uploading...'
                          : 'Upload Before Photo'}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(e) =>
                            handleUploadImage(e.target.files?.[0], `portrait-before-${ex.id}`, (url) =>
                              handlePortraitExampleChange(idx, 'beforeImageUrl', url)
                            )
                          }
                          className="hidden"
                        />
                      </label>
                      <div>
                        <label className="block text-[11px] text-[#78716C] mb-1">Before Image URL</label>
                        <input
                          type="text"
                          value={ex.beforeImageUrl}
                          onChange={(e) =>
                            handlePortraitExampleChange(idx, 'beforeImageUrl', e.target.value)
                          }
                          placeholder="https://..."
                          className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3 py-1.5 text-[11px] font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-[#78716C] mb-1">Before Caption</label>
                        <input
                          type="text"
                          value={ex.beforeCaption}
                          onChange={(e) =>
                            handlePortraitExampleChange(idx, 'beforeCaption', e.target.value)
                          }
                          placeholder="e.g. 01. Your Submitted Photo"
                          className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3 py-2 text-xs"
                        />
                      </div>
                    </div>

                    {/* After Image & Caption */}
                    <div className="bg-white border border-[#E6DFD5] rounded-xl p-4 space-y-3">
                      <p className="text-xs font-semibold text-[#1C1917]">After Image & Caption</p>
                      <div className="aspect-[3/4] max-h-52 rounded-lg overflow-hidden bg-[#E6DFD5]">
                        <SafeImage
                          src={ex.afterImageUrl}
                          alt={`After preview ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <label className="inline-flex w-full items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-[#D6CFC5] bg-[#FAF8F5] text-xs font-medium cursor-pointer hover:bg-[#F2EDE6]">
                        <ImagePlus className="w-3.5 h-3.5 text-[#B4532A]" />
                        {uploadingSlot === `portrait-after-${ex.id}`
                          ? 'Uploading...'
                          : 'Upload After Artwork'}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(e) =>
                            handleUploadImage(e.target.files?.[0], `portrait-after-${ex.id}`, (url) =>
                              handlePortraitExampleChange(idx, 'afterImageUrl', url)
                            )
                          }
                          className="hidden"
                        />
                      </label>
                      <div>
                        <label className="block text-[11px] text-[#78716C] mb-1">After Image URL</label>
                        <input
                          type="text"
                          value={ex.afterImageUrl}
                          onChange={(e) =>
                            handlePortraitExampleChange(idx, 'afterImageUrl', e.target.value)
                          }
                          placeholder="https://..."
                          className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3 py-1.5 text-[11px] font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-[#78716C] mb-1">After Caption</label>
                        <input
                          type="text"
                          value={ex.afterCaption}
                          onChange={(e) =>
                            handlePortraitExampleChange(idx, 'afterCaption', e.target.value)
                          }
                          placeholder="e.g. 02. Framed African Art Result"
                          className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3 py-2 text-xs"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* African Proverb Quotes */}
          <div className="bg-white border border-[#E6DFD5] rounded-2xl p-6 sm:p-8 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-2xl text-[#1C1917]">
                  African Proverb Section & Inspirational Quotes
                </h2>
                <p className="text-xs text-[#78716C] mt-1">
                  Manage the African Proverb heading and inspirational quotes shown on the storefront.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddProverb}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D6CFC5] bg-[#FAF8F5] text-xs font-medium text-[#1C1917] hover:bg-[#F2EDE6] self-start"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Proverb
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1">
                  Section Kicker
                </label>
                <input
                  type="text"
                  value={siteContent.proverbKicker}
                  onChange={(e) => updateContent('proverbKicker', e.target.value)}
                  className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1">
                  Section Heading
                </label>
                <input
                  type="text"
                  value={siteContent.proverbTitle}
                  onChange={(e) => updateContent('proverbTitle', e.target.value)}
                  className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            <div className="space-y-4">
              {proverbs.map((prov, idx) => (
                <div
                  key={prov.id}
                  className="bg-[#FAF8F5] border border-[#E6DFD5] rounded-xl p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#B4532A]">
                      Proverb #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveProverb(idx)}
                      className="inline-flex items-center gap-1 text-xs text-[#78716C] hover:text-[#B43C2A]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={prov.quote}
                    onChange={(e) => handleProverbChange(idx, 'quote', e.target.value)}
                    placeholder="Inspirational African quote..."
                    className="w-full bg-white border border-[#D6CFC5] rounded-lg px-3 py-2 text-sm"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={prov.origin}
                      onChange={(e) => handleProverbChange(idx, 'origin', e.target.value)}
                      placeholder="Origin (e.g. Yoruba Proverb)"
                      className="w-full bg-white border border-[#D6CFC5] rounded-lg px-3 py-2 text-xs"
                    />
                    <input
                      type="text"
                      value={prov.reflection}
                      onChange={(e) => handleProverbChange(idx, 'reflection', e.target.value)}
                      placeholder="Short reflection or context"
                      className="w-full bg-white border border-[#D6CFC5] rounded-lg px-3 py-2 text-xs"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Newsletter Section */}
          <div className="bg-white border border-[#E6DFD5] rounded-2xl p-6 sm:p-8 space-y-4">
            <h2 className="font-serif text-2xl text-[#1C1917]">Newsletter Section Words</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1">
                  Newsletter Heading
                </label>
                <input
                  type="text"
                  value={siteContent.newsletterTitle}
                  onChange={(e) => updateContent('newsletterTitle', e.target.value)}
                  className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1">
                  Subscribe Button Text
                </label>
                <input
                  type="text"
                  value={siteContent.newsletterButtonText}
                  onChange={(e) => updateContent('newsletterButtonText', e.target.value)}
                  className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#44403C] mb-1">
                  Newsletter Subtitle
                </label>
                <input
                  type="text"
                  value={siteContent.newsletterSubtitle}
                  onChange={(e) => updateContent('newsletterSubtitle', e.target.value)}
                  className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. FOOTER & CONTACT */}
      {section === 'footer' && (
        <div className="bg-white border border-[#E6DFD5] rounded-2xl p-6 sm:p-8 space-y-5">
          <div>
            <h2 className="font-serif text-2xl text-[#1C1917]">Footer Copy & Studio Contact</h2>
            <p className="text-xs text-[#78716C] mt-1">
              Edit all footer headings, brand description, copyright notice, and studio contact details.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Footer Brand Tagline
              </label>
              <textarea
                rows={3}
                value={siteContent.footerTagline}
                onChange={(e) => updateContent('footerTagline', e.target.value)}
                className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Links Column Heading
              </label>
              <input
                type="text"
                value={siteContent.footerLinksHeading}
                onChange={(e) => updateContent('footerLinksHeading', e.target.value)}
                className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Contact Column Heading
              </label>
              <input
                type="text"
                value={siteContent.footerContactHeading}
                onChange={(e) => updateContent('footerContactHeading', e.target.value)}
                className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Copyright Text
              </label>
              <input
                type="text"
                value={siteContent.footerCopyrightText}
                onChange={(e) => updateContent('footerCopyrightText', e.target.value)}
                className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Footer Bottom Note
              </label>
              <input
                type="text"
                value={siteContent.footerNoteText}
                onChange={(e) => updateContent('footerNoteText', e.target.value)}
                className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">Contact Email</label>
              <input
                type="email"
                value={draftSettings.contactEmail}
                onChange={(e) =>
                  setDraftSettings((prev) => ({ ...prev, contactEmail: e.target.value }))
                }
                className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">Contact Phone</label>
              <input
                type="text"
                value={draftSettings.contactPhone}
                onChange={(e) =>
                  setDraftSettings((prev) => ({ ...prev, contactPhone: e.target.value }))
                }
                className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">Studio Address</label>
              <input
                type="text"
                value={draftSettings.studioAddress}
                onChange={(e) =>
                  setDraftSettings((prev) => ({ ...prev, studioAddress: e.target.value }))
                }
                className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Instagram Handle
              </label>
              <input
                type="text"
                value={draftSettings.instagramHandle}
                onChange={(e) =>
                  setDraftSettings((prev) => ({ ...prev, instagramHandle: e.target.value }))
                }
                className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">
                Footer Staff Login Button Label
              </label>
              <input
                type="text"
                value={siteContent.footerStaffLoginLabel || 'Staff Login'}
                onChange={(e) => updateContent('footerStaffLoginLabel', e.target.value)}
                className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-7 py-3.5 rounded-lg bg-[#B4532A] text-white text-sm font-medium hover:bg-[#96421F] disabled:opacity-60"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Publishing...' : 'Publish All Site Changes'}
        </button>
      </div>
    </form>
  );
}
