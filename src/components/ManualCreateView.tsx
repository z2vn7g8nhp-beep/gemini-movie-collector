import { useEffect, useMemo, useState } from 'react';
import { Check, Circle, Link2, Sparkles, Star } from 'lucide-react';
import type {
  ArchiveCategory,
  ArchiveDraftInput,
  ArchiveItem,
  CollectionStatus,
  ValidationErrors,
} from '../types/archive';
import {
  CATEGORY_LABELS,
  getStatusLabel,
  hasValidationErrors,
  parseTagsInput,
  validateArchiveInput,
} from '../utils/archive';
import { computeItemCompleteness } from '../utils/collector';
import { findDraftLinkRecommendations } from '../utils/smartLink';
import { ArchivalImage } from './ArchivalImage';
import {
  RoyalFiligreeCorners,
  RoyalSparkleCluster,
} from './RoyalCourtOrnaments';

interface ManualCreateViewProps {
  existingItems: ArchiveItem[];
  initialTitle?: string;
  initialCategory?: ArchiveCategory;
  initialRelatedIds?: string[];
  initialRelatedWorkTitle?: string;
  onConsumePrefill?: () => void;
  onCreateItem: (draft: ArchiveDraftInput) => Promise<void>;
}

const STATUS_LIST: CollectionStatus[] = [
  'favorite',
  'watched',
  'watching',
  'watchlist',
];

export function ManualCreateView({
  existingItems,
  initialTitle = '',
  initialCategory = 'film',
  initialRelatedIds = [],
  initialRelatedWorkTitle = '',
  onConsumePrefill,
  onCreateItem,
}: ManualCreateViewProps) {
  const [category, setCategory] = useState<ArchiveCategory>(initialCategory);
  const [title, setTitle] = useState(initialTitle);
  const [originalTitle, setOriginalTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [year, setYear] = useState('');
  const [region, setRegion] = useState('');
  const [relatedWorkTitle, setRelatedWorkTitle] = useState(initialRelatedWorkTitle);
  const [portrayedBy, setPortrayedBy] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [quote, setQuote] = useState('');
  const [summary, setSummary] = useState('');
  const [notes, setNotes] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [rating, setRating] = useState(5);
  const [status, setStatus] = useState<CollectionStatus>('favorite');
  const [selectedRelatedIds, setSelectedRelatedIds] =
    useState<string[]>(initialRelatedIds);
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [submitting, setSubmitting] = useState(false);

  const prefillRelatedKey = initialRelatedIds.join(',');

  useEffect(() => {
    setCategory(initialCategory);
    let consumed = false;
    if (initialTitle) {
      setTitle(initialTitle);
      consumed = true;
    }
    if (initialRelatedWorkTitle) {
      setRelatedWorkTitle(initialRelatedWorkTitle);
      consumed = true;
    }
    if (initialRelatedIds.length > 0) {
      setSelectedRelatedIds(initialRelatedIds);
      consumed = true;
    }
    if (consumed) {
      onConsumePrefill?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTitle, initialCategory, initialRelatedWorkTitle, prefillRelatedKey]);

  const toggleRelated = (id: string) => {
    setSelectedRelatedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const liveRecommendations = useMemo(
    () =>
      findDraftLinkRecommendations(
        {
          title,
          originalTitle,
          subtitle,
          category,
          relatedWorkTitle,
          portrayedBy,
          relatedIds: selectedRelatedIds,
        },
        existingItems,
        5
      ),
    [
      title,
      originalTitle,
      subtitle,
      category,
      relatedWorkTitle,
      portrayedBy,
      selectedRelatedIds,
      existingItems,
    ]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const draft: ArchiveDraftInput = {
      category,
      title,
      originalTitle,
      subtitle,
      year,
      region,
      relatedWorkTitle,
      portrayedBy,
      coverUrl,
      quote,
      summary,
      notes,
      rating,
      status,
      tags: parseTagsInput(tagsText),
      relatedIds: selectedRelatedIds,
      sourceName: '手动建档',
    };

    const nextErrors = validateArchiveInput(draft);
    setErrors(nextErrors);
    if (hasValidationErrors(nextErrors)) {
      return;
    }

    setSubmitting(true);
    try {
      await onCreateItem(draft);
      setTitle('');
      setOriginalTitle('');
      setSubtitle('');
      setYear('');
      setRegion('');
      setRelatedWorkTitle('');
      setPortrayedBy('');
      setCoverUrl('');
      setQuote('');
      setSummary('');
      setNotes('');
      setTagsText('');
      setRating(5);
      setStatus('favorite');
      setSelectedRelatedIds([]);
      setErrors({});
    } finally {
      setSubmitting(false);
    }
  };

  const previewTags = useMemo(() => parseTagsInput(tagsText), [tagsText]);
  const previewCompleteness = useMemo(() => {
    const mockItem: ArchiveItem = {
      id: 'preview',
      accessionNo: 'PREVIEW',
      category,
      title: title.trim() || '未命名藏品',
      originalTitle: originalTitle.trim() || undefined,
      subtitle: subtitle.trim() || undefined,
      year: year.trim() || undefined,
      region: region.trim() || undefined,
      coverUrl: coverUrl.trim() || undefined,
      summary: summary.trim(),
      quote: quote.trim() || undefined,
      notes: notes.trim(),
      rating,
      status,
      tags: previewTags,
      relatedIds: selectedRelatedIds,
      relatedWorkTitle: relatedWorkTitle.trim() || undefined,
      portrayedBy: portrayedBy.trim() || undefined,
      createdAt: '',
      updatedAt: '',
    };
    return computeItemCompleteness(mockItem);
  }, [
    category,
    title,
    originalTitle,
    subtitle,
    year,
    region,
    coverUrl,
    summary,
    quote,
    notes,
    rating,
    status,
    previewTags,
    selectedRelatedIds,
    relatedWorkTitle,
    portrayedBy,
  ]);

  const previewChecklist = [
    { key: 'cover', label: '封面剧照链接', done: previewCompleteness.criteria.cover },
    { key: 'rating', label: '星级评分', done: previewCompleteness.criteria.rating },
    { key: 'story', label: '台词或手记', done: previewCompleteness.criteria.story },
    { key: 'tags', label: '至少 2 个标签', done: previewCompleteness.criteria.tags },
    { key: 'depth', label: '关联馆内藏品', done: previewCompleteness.criteria.depth },
  ];

  const isMasterpiecePreview = previewCompleteness.tier === 'masterpiece';

  return (
    <section className="mx-auto max-w-[1120px] px-4 pt-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] min-[420px]:px-5 md:px-8 md:pt-7 md:pb-16">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="royal-court-card relative space-y-5 overflow-hidden rounded-2xl p-4 min-[420px]:p-5 sm:p-6 lg:col-span-7"
        >
        <RoyalFiligreeCorners size={24} variant="gold" />
        <div className="relative z-10 space-y-5">
        <div>
          <span className="flex items-center gap-1.5 text-[13px] font-medium text-[#7D5F84] md:text-xs dark:text-[#BBA7CE]">
            <RoyalSparkleCluster size={13} className="shrink-0" />
            <span>建档分类</span>
          </span>
          <div
            role="group"
            aria-label="手动建档分类"
            className="mt-2 grid grid-cols-3 gap-1 rounded-xl border border-[#EFE0EE] bg-[#F7EDF7]/85 p-1 dark:border-[#43355F] dark:bg-[#1E1730]"
          >
            {(['film', 'person', 'character'] as ArchiveCategory[]).map((cat) => (
              <button
                key={cat}
                type="button"
                aria-pressed={category === cat}
                onClick={() => setCategory(cat)}
                className={`min-h-[44px] rounded-lg text-[15px] font-medium cursor-pointer transition-colors md:min-h-[42px] md:text-sm ${
                  category === cat
                    ? 'bg-[#FFFBFD] text-[#BD4E82] shadow-xs dark:bg-[#342650] dark:text-[#F6D88C]'
                    : 'text-[#7D5F84] hover:text-[#3B2640] dark:text-[#BBA7CE] dark:hover:text-[#FAF4FC]'
                }`}
              >
                {CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>
        </div>

        {/* Name */}
        <div>
          <label
            htmlFor="create-title"
            className="block text-[13px] font-medium text-[#5A3E63] md:text-xs dark:text-[#DFCCF0]"
          >
            名称 / 片名 <span className="text-[#BD4E82] dark:text-[#F6B4D6]">*</span>
          </label>
          <input
            id="create-title"
            type="text"
            required
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (errors.title) setErrors((p) => ({ ...p, title: undefined }));
            }}
            placeholder={
              category === 'film'
                ? '例如：花样年华'
                : category === 'person'
                  ? '例如：梁朝伟'
                  : '例如：周慕云'
            }
            className={`mt-1.5 h-12 w-full rounded-xl border bg-[#FFFBFD] px-3.5 text-[16px] text-[#3B2640] placeholder:text-[#9A7A9D] focus:bg-white focus:outline-none md:text-[15px] dark:bg-[#1E1730] dark:text-[#FAF4FC] dark:placeholder:text-[#9884AC] dark:focus:bg-[#1E1730] ${
              errors.title
                ? 'border-[#C84A82] dark:border-[#F495BE]'
                : 'border-[#E8D2E8] focus:border-[#C25686] dark:border-[#493A68] dark:focus:border-[#ECC87E]'
            }`}
          />
          {errors.title && (
            <p role="alert" className="mt-1.5 text-[13px] text-[#BD4E82] md:text-xs dark:text-[#F6B4D6]">
              {errors.title}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="create-original-title"
              className="block text-[13px] font-medium text-[#5A3E63] md:text-xs dark:text-[#DFCCF0]"
            >
              原名 / 外文名（选填）
            </label>
            <input
              id="create-original-title"
              type="text"
              value={originalTitle}
              onChange={(e) => setOriginalTitle(e.target.value)}
              placeholder="选填"
              className="mt-1.5 h-12 w-full rounded-xl border border-[#E8D2E8] bg-[#FFFBFD] px-3.5 text-[16px] text-[#3B2640] placeholder:text-[#9A7A9D] focus:border-[#C25686] focus:bg-white focus:outline-none md:text-sm dark:border-[#493A68] dark:bg-[#1E1730] dark:text-[#FAF4FC] dark:placeholder:text-[#9884AC] dark:focus:border-[#ECC87E] dark:focus:bg-[#1E1730]"
            />
          </div>

          <div>
            <label
              htmlFor="create-subtitle"
              className="block text-[13px] font-medium text-[#5A3E63] md:text-xs dark:text-[#DFCCF0]"
            >
              {category === 'film'
                ? '导演 / 类型'
                : category === 'person'
                  ? '职业身份'
                  : '角色定位'}
            </label>
            <input
              id="create-subtitle"
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="选填"
              className="mt-1.5 h-12 w-full rounded-xl border border-[#E8D2E8] bg-[#FFFBFD] px-3.5 text-[16px] text-[#3B2640] placeholder:text-[#9A7A9D] focus:border-[#C25686] focus:bg-white focus:outline-none md:text-sm dark:border-[#493A68] dark:bg-[#1E1730] dark:text-[#FAF4FC] dark:placeholder:text-[#9884AC] dark:focus:border-[#ECC87E] dark:focus:bg-[#1E1730]"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3.5">
          <div>
            <label
              htmlFor="create-year"
              className="block text-[13px] font-medium text-[#5A3E63] md:text-xs dark:text-[#DFCCF0]"
            >
              年份（4位）
            </label>
            <input
              id="create-year"
              type="text"
              inputMode="numeric"
              value={year}
              onChange={(e) => {
                setYear(e.target.value);
                if (errors.year) setErrors((p) => ({ ...p, year: undefined }));
              }}
              placeholder="如 2000"
              className={`mt-1.5 h-12 w-full rounded-xl border bg-[#FFFBFD] px-3.5 font-mono text-[16px] text-[#3B2640] placeholder:text-[#9A7A9D] focus:bg-white focus:outline-none md:text-sm dark:bg-[#1E1730] dark:text-[#FAF4FC] dark:placeholder:text-[#9884AC] dark:focus:bg-[#1E1730] ${
                errors.year
                  ? 'border-[#C84A82] dark:border-[#F495BE]'
                  : 'border-[#E8D2E8] focus:border-[#C25686] dark:border-[#493A68] dark:focus:border-[#ECC87E]'
              }`}
            />
            {errors.year && (
              <p role="alert" className="mt-1 text-[13px] text-[#BD4E82] md:text-xs dark:text-[#F6B4D6]">
                {errors.year}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="create-region"
              className="block text-[13px] font-medium text-[#5A3E63] md:text-xs dark:text-[#DFCCF0]"
            >
              地区
            </label>
            <input
              id="create-region"
              type="text"
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              placeholder="如 中国 / 日本"
              className="mt-1.5 h-12 w-full rounded-xl border border-[#E8D2E8] bg-[#FFFBFD] px-3.5 text-[16px] text-[#3B2640] placeholder:text-[#9A7A9D] focus:border-[#C25686] focus:bg-white focus:outline-none md:text-sm dark:border-[#493A68] dark:bg-[#1E1730] dark:text-[#FAF4FC] dark:placeholder:text-[#9884AC] dark:focus:border-[#ECC87E] dark:focus:bg-[#1E1730]"
            />
          </div>
        </div>

        {/* Work / Actor */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="create-work"
              className="block text-[13px] font-medium text-[#5A3E63] md:text-xs dark:text-[#DFCCF0]"
            >
              {category === 'character'
                ? '出处影视作品'
                : category === 'person'
                  ? '代表作品'
                  : '主演 / 主创'}
            </label>
            <input
              id="create-work"
              type="text"
              value={relatedWorkTitle}
              onChange={(e) => setRelatedWorkTitle(e.target.value)}
              placeholder="选填"
              className="mt-1.5 h-12 w-full rounded-xl border border-[#E8D2E8] bg-[#FFFBFD] px-3.5 text-[16px] text-[#3B2640] placeholder:text-[#9A7A9D] focus:border-[#C25686] focus:bg-white focus:outline-none md:text-sm dark:border-[#493A68] dark:bg-[#1E1730] dark:text-[#FAF4FC] dark:placeholder:text-[#9884AC] dark:focus:border-[#ECC87E] dark:focus:bg-[#1E1730]"
            />
          </div>

          {category === 'character' && (
            <div>
              <label
                htmlFor="create-actor"
                className="block text-[13px] font-medium text-[#5A3E63] md:text-xs dark:text-[#DFCCF0]"
              >
                饰演演员 / 声优
              </label>
              <input
                id="create-actor"
                type="text"
                value={portrayedBy}
                onChange={(e) => setPortrayedBy(e.target.value)}
                placeholder="选填"
                className="mt-1.5 h-12 w-full rounded-xl border border-[#E8D2E8] bg-[#FFFBFD] px-3.5 text-[16px] text-[#3B2640] placeholder:text-[#9A7A9D] focus:border-[#C25686] focus:bg-white focus:outline-none md:text-sm dark:border-[#493A68] dark:bg-[#1E1730] dark:text-[#FAF4FC] dark:placeholder:text-[#9884AC] dark:focus:border-[#ECC87E] dark:focus:bg-[#1E1730]"
              />
            </div>
          )}
        </div>

        {/* Status */}
        <div>
          <span className="block text-[13px] font-medium text-[#5A3E63] md:text-xs dark:text-[#DFCCF0]">
            收藏状态
          </span>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {STATUS_LIST.map((st) => {
              const active = status === st;
              return (
                <button
                  key={st}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStatus(st)}
                  className={`min-h-[44px] rounded-xl text-[13px] font-medium whitespace-nowrap cursor-pointer transition-colors md:min-h-[42px] md:text-xs ${
                    active
                      ? 'hero-dream-cta'
                      : 'border border-[#ECD6EA] bg-[#FFFBFD] text-[#5A3E63] hover:border-[#DDA86B] dark:border-[#493A68] dark:bg-[#241B38] dark:text-[#DFCCF0] dark:hover:border-[#ECC87E]'
                  }`}
                >
                  {getStatusLabel(st, category)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Rating Stars (44px touch targets) */}
        <div>
          <span className="block text-[13px] font-medium text-[#5A3E63] md:text-xs dark:text-[#DFCCF0]">
            个人评分
          </span>
          <div className="mt-2 flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((starVal) => (
              <button
                key={starVal}
                type="button"
                aria-label={`评为 ${starVal} 星`}
                aria-pressed={rating >= starVal}
                onClick={() => setRating(rating === starVal ? 0 : starVal)}
                className="flex h-11 w-11 items-center justify-center rounded-xl hover:bg-[#FDF2F8] cursor-pointer dark:hover:bg-[#31234A]"
              >
                <Star
                  className={`h-6 w-6 ${
                    starVal <= rating
                      ? 'fill-[#E0A745] text-[#D49838] dark:fill-[#F6D88C] dark:text-[#F6D88C]'
                      : 'text-[#E1CDE2] dark:text-[#4D3D6B]'
                  }`}
                />
              </button>
            ))}
            <span className="ml-2 font-mono text-[13px] tabular-nums text-[#7D5F84] md:text-xs dark:text-[#BBA7CE]">
              {rating > 0 ? `${rating}.0` : '未评'}
            </span>
          </div>
        </div>

        {/* Cover URL */}
        <div>
          <label
            htmlFor="create-cover"
            className="block text-[13px] font-medium text-[#5A3E63] md:text-xs dark:text-[#DFCCF0]"
          >
            封面 / 剧照链接（选填，自动服务端直连代理）
          </label>
          <input
            id="create-cover"
            type="url"
            value={coverUrl}
            onChange={(e) => {
              setCoverUrl(e.target.value);
              if (errors.coverUrl) {
                setErrors((p) => ({ ...p, coverUrl: undefined }));
              }
            }}
            placeholder="https://..."
            className={`mt-1.5 h-12 w-full rounded-xl border bg-[#FFFBFD] px-3.5 font-mono text-[16px] text-[#3B2640] placeholder:text-[#9A7A9D] focus:bg-white focus:outline-none md:text-xs dark:bg-[#1E1730] dark:text-[#FAF4FC] dark:placeholder:text-[#9884AC] dark:focus:bg-[#1E1730] ${
              errors.coverUrl
                ? 'border-[#C84A82] dark:border-[#F495BE]'
                : 'border-[#E8D2E8] focus:border-[#C25686] dark:border-[#493A68] dark:focus:border-[#ECC87E]'
            }`}
          />
          {errors.coverUrl && (
            <p role="alert" className="mt-1 text-[13px] text-[#BD4E82] md:text-xs dark:text-[#F6B4D6]">
              {errors.coverUrl}
            </p>
          )}
        </div>

        {/* Quote & Notes */}
        <div>
          <label
            htmlFor="create-quote"
            className="block text-[13px] font-medium text-[#5A3E63] md:text-xs dark:text-[#DFCCF0]"
          >
            经典台词 / 语录（选填）
          </label>
          <input
            id="create-quote"
            type="text"
            value={quote}
            onChange={(e) => setQuote(e.target.value)}
            placeholder="摘录一句最打动你的台词…"
            className="mt-1.5 h-12 w-full rounded-xl border border-[#E8D2E8] bg-[#FFFBFD] px-3.5 text-[16px] text-[#3B2640] placeholder:text-[#9A7A9D] focus:border-[#C25686] focus:bg-white focus:outline-none md:text-sm dark:border-[#493A68] dark:bg-[#1E1730] dark:text-[#FAF4FC] dark:placeholder:text-[#9884AC] dark:focus:border-[#ECC87E] dark:focus:bg-[#1E1730]"
          />
        </div>

        <div>
          <label
            htmlFor="create-notes"
            className="block text-[13px] font-medium text-[#5A3E63] md:text-xs dark:text-[#DFCCF0]"
          >
            观影手记 / 简介（选填）
          </label>
          <textarea
            id="create-notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="记录你的想法、剧情备忘或喜欢这个角色的原因…"
            className="mt-1.5 w-full rounded-xl border border-[#E8D2E8] bg-[#FFFBFD] px-3.5 py-3 text-[16px] leading-relaxed text-[#3B2640] placeholder:text-[#9A7A9D] focus:border-[#C25686] focus:bg-white focus:outline-none md:text-sm dark:border-[#493A68] dark:bg-[#1E1730] dark:text-[#FAF4FC] dark:placeholder:text-[#9884AC] dark:focus:border-[#ECC87E] dark:focus:bg-[#1E1730]"
          />
        </div>

        <div>
          <label
            htmlFor="create-tags"
            className="block text-[13px] font-medium text-[#5A3E63] md:text-xs dark:text-[#DFCCF0]"
          >
            标签（顿号或逗号分隔）
          </label>
          <input
            id="create-tags"
            type="text"
            value={tagsText}
            onChange={(e) => setTagsText(e.target.value)}
            placeholder="例如：年度挚爱、反复重刷"
            className="mt-1.5 h-12 w-full rounded-xl border border-[#E8D2E8] bg-[#FFFBFD] px-3.5 text-[16px] text-[#3B2640] placeholder:text-[#9A7A9D] focus:border-[#C25686] focus:bg-white focus:outline-none md:text-sm dark:border-[#493A68] dark:bg-[#1E1730] dark:text-[#FAF4FC] dark:placeholder:text-[#9884AC] dark:focus:border-[#ECC87E] dark:focus:bg-[#1E1730]"
          />
        </div>

        {existingItems.length > 0 && (
          <div className="space-y-3">
            {liveRecommendations.length > 0 && (
              <div
                data-testid="create-live-recommendations"
                className="rounded-xl border border-[#E8CFA0] bg-[#FFFBF2] p-3.5 dark:border-[#6A5238] dark:bg-[#2B2040]"
              >
                <p className="flex items-center gap-1.5 text-[13px] font-medium text-[#9B6B22] md:text-xs dark:text-[#F6D88C]">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    根据作品 / 演员名称为你推荐 {liveRecommendations.length} 项未关联藏品
                  </span>
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {liveRecommendations.map(({ item: rec, reason }) => (
                    <button
                      key={`draft-rec-${rec.id}`}
                      type="button"
                      onClick={() => toggleRelated(rec.id)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#ECC3DB] bg-[#FFF2F8] px-2.5 py-1.5 text-left text-[13px] font-medium text-[#BD4E82] cursor-pointer transition-colors hover:bg-[#FDE4F2] md:min-h-[38px] md:text-xs dark:border-[#6B3E6E] dark:bg-[#3A2249] dark:text-[#F6B4D6] dark:hover:bg-[#492A5B]"
                    >
                      <Link2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {rec.title}
                        <span className="ml-1 font-normal text-[#8E6F94] dark:text-[#CBB6DA]">
                          （{reason}）
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <span className="block text-[13px] font-medium text-[#5A3E63] md:text-xs dark:text-[#DFCCF0]">
                关联馆内已有藏品（选填）
              </span>
              <div className="mt-2 flex max-h-40 flex-wrap gap-2 overflow-y-auto rounded-xl border border-[#ECD6EA] bg-[#FCF6FC] p-3 dark:border-[#43355F] dark:bg-[#1E1730]">
                {existingItems.map((ex) => {
                  const checked = selectedRelatedIds.includes(ex.id);
                  return (
                    <button
                      key={ex.id}
                      type="button"
                      aria-pressed={checked}
                      onClick={() => toggleRelated(ex.id)}
                      className={`min-h-[40px] rounded-lg px-3 py-1.5 text-[13px] font-medium cursor-pointer transition-colors md:min-h-[38px] md:text-xs ${
                        checked
                          ? 'hero-dream-cta'
                          : 'border border-[#ECD6EA] bg-[#FFFBFD] text-[#4C3254] hover:border-[#DDA86B] dark:border-[#493A68] dark:bg-[#261D3D] dark:text-[#E8D8F6] dark:hover:border-[#ECC87E]'
                      }`}
                    >
                      {CATEGORY_LABELS[ex.category]} · {ex.title}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="hero-dream-cta h-12 w-full rounded-xl text-[16px] font-medium cursor-pointer active:scale-[0.98] transition-all disabled:opacity-60 md:text-sm"
        >
          {submitting ? '建档中…' : '确认收录到藏馆'}
        </button>
        </div>
      </form>

      {/* Desktop Sticky Live Archival Card Preview */}
      <aside
        aria-label="实时藏卡预览"
        className="hidden lg:sticky lg:top-20 lg:col-span-5 lg:block"
      >
        <div
          className={`royal-court-card archive-sidebar-card relative overflow-hidden rounded-2xl p-5 ${
            isMasterpiecePreview
              ? 'ring-1 ring-[#DDA86B]/70 dark:ring-[#F6D88C]/60'
              : ''
          }`}
        >
          <RoyalFiligreeCorners size={22} variant="gold" />
          <div className="relative z-10">
          <div className="flex items-center justify-between gap-2 border-b border-[#EFE0EE] pb-3 dark:border-[#3D3158]">
            <div>
              <p className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[#9B6B22] dark:text-[#F6D88C]">
                <RoyalSparkleCluster size={12} className="shrink-0" />
                <span>实时展签预览</span>
              </p>
              <p className="mt-0.5 text-xs text-[#7D5F84] dark:text-[#BBA7CE]">
                填写字段即刻生成你的宫廷画廊藏卡
              </p>
            </div>
            <span
              className={`font-mono text-xs font-medium tabular-nums ${
                isMasterpiecePreview
                  ? 'text-[#9B6B22] dark:text-[#F6D88C]'
                  : 'text-[#7D5F84] dark:text-[#BBA7CE]'
              }`}
            >
              {previewCompleteness.tierLabel} · {previewCompleteness.score}/5
            </span>
          </div>

          <div className="mt-4 flex gap-4">
            <div className="gallery-cover-frame w-[112px] shrink-0 bg-[#FAF2FA] dark:bg-[#1E1730]">
              <ArchivalImage
                src={coverUrl.trim() || undefined}
                alt={title.trim() || '封面预览'}
                title={title.trim() || '光影藏品'}
                category={category}
                compact
                className="aspect-[3/4] w-full rounded-[14px]"
              />
            </div>

            <div className="min-w-0 flex-1">
              <p className="font-mono text-[11px] text-[#8E6F94] tabular-nums dark:text-[#BBA7CE]">
                {[CATEGORY_LABELS[category], year.trim(), region.trim()]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              <h3 className="mt-1 line-clamp-2 font-editorial text-xl font-medium leading-snug text-[#3B2640] dark:text-[#FAF4FC]">
                {title.trim() || '等待输入片名 / 名称…'}
              </h3>
              {(originalTitle.trim() || subtitle.trim()) && (
                <p className="mt-1 truncate text-xs text-[#7D5F84] dark:text-[#BBA7CE]">
                  {originalTitle.trim() || subtitle.trim()}
                </p>
              )}

              <div className="mt-2.5 flex items-center gap-2 text-xs text-[#7D5F84] tabular-nums dark:text-[#BBA7CE]">
                <span>{getStatusLabel(status, category)}</span>
                {rating > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-0.5 font-mono font-medium text-[#BD4E82] dark:text-[#F6D88C]">
                      <Star className="h-3 w-3 fill-[#E0A745] text-[#D49838] dark:fill-[#F6D88C] dark:text-[#F6D88C]" aria-hidden="true" />
                      {rating}.0
                    </span>
                  </>
                )}
              </div>

              {(quote.trim() || notes.trim()) && (
                <p
                  className={`mt-2.5 line-clamp-2 text-xs leading-relaxed ${
                    quote.trim()
                      ? 'font-editorial italic text-[#52395B] dark:text-[#EBDCF6]'
                      : 'text-[#7D5F84] dark:text-[#BBA7CE]'
                  }`}
                >
                  {quote.trim() ? `“${quote.trim()}”` : notes.trim()}
                </p>
              )}

              {previewTags.length > 0 && (
                <p className="mt-2 truncate text-[11px] text-[#8E6F94] dark:text-[#BBA7CE]">
                  {previewTags.slice(0, 4).join(' · ')}
                </p>
              )}
            </div>
          </div>

          {/* 5-Tick Live Completeness Meter */}
          <div className="mt-4 border-t border-[#EFE0EE] pt-3.5 dark:border-[#3D3158]">
            <div className="grid grid-cols-5 gap-1">
              {[0, 1, 2, 3, 4].map((idx) => (
                <span
                  key={idx}
                  className={`h-1.5 rounded-full transition-colors ${
                    idx < previewCompleteness.score
                      ? isMasterpiecePreview
                        ? 'bg-gradient-to-r from-[#E5B869] to-[#F2D590]'
                        : 'bg-gradient-to-r from-[#E075A6] to-[#9B78DE]'
                      : 'bg-[#F0E2F0] dark:bg-[#31254A]'
                  }`}
                />
              ))}
            </div>
            <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
              {previewChecklist.map((entry) => (
                <li
                  key={entry.key}
                  className={`flex items-center gap-1.5 ${
                    entry.done
                      ? 'text-[#3B2640] dark:text-[#FAF4FC]'
                      : 'text-[#9A7A9D] dark:text-[#9884AC]'
                  }`}
                >
                  {entry.done ? (
                    <Check className="h-3.5 w-3.5 shrink-0 text-[#BD4E82] dark:text-[#F6D88C]" aria-hidden="true" />
                  ) : (
                    <Circle className="h-3.5 w-3.5 shrink-0 text-[#DFCBE0] dark:text-[#4F3F6E]" aria-hidden="true" />
                  )}
                  <span className="truncate">{entry.label}</span>
                </li>
              ))}
            </ul>
          </div>
          </div>
        </div>
      </aside>
      </div>
    </section>
  );
}
