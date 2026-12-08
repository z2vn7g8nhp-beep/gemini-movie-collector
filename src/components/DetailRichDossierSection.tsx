import { useMemo, useRef, useState } from 'react';
import {
  Check,
  Disc3,
  Film,
  ImagePlus,
  Loader2,
  PencilLine,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  ArchiveItem,
  DimensionKey,
  DimensionRatings,
  SoundtrackMeta,
  StillFrameItem,
} from '../types/archive';
import {
  DIMENSION_DESCRIPTORS,
  compressImageFileToDataUrl,
  computeDimensionAverage,
  computeDimensionRadarGeometry,
  formatHalfStarRating,
  normalizeHalfStarRating,
  sanitizeDimensionRatings,
  sanitizeSoundtrack,
  sanitizeStillGallery,
} from '../utils/richArchive';
import { formatCoverUrlForMode } from '../utils/runtimeEnv';
import { getRuntimeModeSync } from '../services/archiveApi';

interface DetailRichDossierSectionProps {
  item: ArchiveItem;
  onUpdateItem: (id: string, patch: Partial<ArchiveItem>) => Promise<void>;
}

export function DetailRichDossierSection({
  item,
  onUpdateItem,
}: DetailRichDossierSectionProps) {
  const [editingDimensions, setEditingDimensions] = useState(false);
  const [editingSoundtrack, setEditingSoundtrack] = useState(false);
  const [trackTitle, setTrackTitle] = useState(item.soundtrack?.title ?? '');
  const [trackArtist, setTrackArtist] = useState(item.soundtrack?.artist ?? '');
  const [trackNote, setTrackNote] = useState(item.soundtrack?.note ?? '');

  const [addingStill, setAddingStill] = useState(false);
  const [stillUrlInput, setStillUrlInput] = useState('');
  const [stillCaptionInput, setStillCaptionInput] = useState('');
  const [uploadingStill, setUploadingStill] = useState(false);
  const [stillError, setStillError] = useState('');
  const [lightboxFrame, setLightboxFrame] = useState<StillFrameItem | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const dims = item.dimensionRatings;
  const dimAverage = useMemo(() => computeDimensionAverage(dims), [dims]);
  const radar = useMemo(
    () => computeDimensionRadarGeometry(dims, 110, 102, 60),
    [dims]
  );
  const hasDimensions = dimAverage !== null;
  const stills = item.stillGallery ?? [];
  const soundtrack = item.soundtrack;

  const handleDimensionChange = async (key: DimensionKey, value: number) => {
    const nextRaw: DimensionRatings = {
      ...(item.dimensionRatings ?? {}),
      [key]: normalizeHalfStarRating(value),
    };
    const cleaned = sanitizeDimensionRatings(nextRaw);
    await onUpdateItem(item.id, { dimensionRatings: cleaned });
  };

  const handleSyncRatingFromDimensions = async () => {
    if (dimAverage === null) return;
    await onUpdateItem(item.id, {
      rating: normalizeHalfStarRating(dimAverage),
    });
  };

  const handleSaveSoundtrack = async () => {
    const cleaned = sanitizeSoundtrack({
      title: trackTitle,
      artist: trackArtist,
      note: trackNote,
    });
    await onUpdateItem(item.id, { soundtrack: cleaned });
    setEditingSoundtrack(false);
  };

  const handleClearSoundtrack = async () => {
    setTrackTitle('');
    setTrackArtist('');
    setTrackNote('');
    await onUpdateItem(item.id, { soundtrack: undefined });
    setEditingSoundtrack(false);
  };

  const handleAddStillUrl = async () => {
    const trimmed = stillUrlInput.trim();
    if (!trimmed) {
      setStillError('请粘贴剧照图片链接或直接上传本地图片');
      return;
    }
    if (!/^https?:\/\/.+/i.test(trimmed) && !trimmed.startsWith('data:image/') && !trimmed.startsWith('/')) {
      setStillError('链接需以 http:// 或 https:// 开头');
      return;
    }
    setStillError('');
    const formattedUrl = formatCoverUrlForMode(trimmed, getRuntimeModeSync()) || trimmed;
    const nextFrame: StillFrameItem = {
      id: `still-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      url: formattedUrl,
      caption: stillCaptionInput.trim() || undefined,
    };
    const nextGallery = sanitizeStillGallery([...stills, nextFrame]);
    await onUpdateItem(item.id, { stillGallery: nextGallery });
    setStillUrlInput('');
    setStillCaptionInput('');
    setAddingStill(false);
  };

  const handleUploadStillFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setStillError('请选择图片文件（JPG / PNG / WebP）');
      return;
    }
    setUploadingStill(true);
    setStillError('');
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      const nextFrame: StillFrameItem = {
        id: `still-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        url: dataUrl,
        caption: stillCaptionInput.trim() || undefined,
      };
      const nextGallery = sanitizeStillGallery([...stills, nextFrame]);
      await onUpdateItem(item.id, { stillGallery: nextGallery });
      setStillCaptionInput('');
      setAddingStill(false);
    } catch {
      setStillError('图片处理失败，请换一张图片重试');
    } finally {
      setUploadingStill(false);
    }
  };

  const handleRemoveStill = async (frameId: string) => {
    const nextGallery = sanitizeStillGallery(
      stills.filter((s) => s.id !== frameId)
    );
    await onUpdateItem(item.id, { stillGallery: nextGallery });
    if (lightboxFrame?.id === frameId) setLightboxFrame(null);
  };

  return (
    <section
      aria-label="光影附册：多维印象、原声与名场面画廊"
      data-testid="detail-rich-dossier"
      className="mt-6 space-y-5 border-t border-[#EFE0EE] pt-6 dark:border-[#3D3158]"
    >
      {/* 1. 5-Axis Impression Radar & Multi-Dimensional Scoring */}
      <div className="rounded-2xl border border-[#ECD6EA] bg-[#FFFBFD] p-4 dark:border-[#463765] dark:bg-[#221A34]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-mono text-[10px] tracking-[0.14em] text-[#9B6B22] uppercase dark:text-[#F6D88C]">
              IMPRESSION RADAR
            </p>
            <h3 className="mt-0.5 font-editorial text-[15px] font-medium text-[#3B2640] dark:text-[#FAF4FC]">
              五维光影印象
              {dimAverage !== null && (
                <span className="ml-2 font-mono text-xs font-semibold tabular-nums text-[#BD4E82] dark:text-[#F6D88C]">
                  均分 {formatHalfStarRating(dimAverage)}
                </span>
              )}
            </h3>
          </div>
          <div className="flex items-center gap-1.5">
            {dimAverage !== null && (
              <button
                type="button"
                onClick={() => void handleSyncRatingFromDimensions()}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E8D2E8] bg-[#FAF2FA] px-2.5 text-[11px] font-medium text-[#7B4067] cursor-pointer transition-colors hover:border-[#DDA86B] dark:border-[#493A68] dark:bg-[#2A2040] dark:text-[#F6D88C]"
              >
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                <span>同步总评</span>
              </button>
            )}
            <button
              type="button"
              data-testid="toggle-dimensions-editor"
              onClick={() => setEditingDimensions((prev) => !prev)}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E8D2E8] bg-[#FFFBFD] px-2.5 text-[11px] font-medium text-[#5D4363] cursor-pointer transition-colors hover:border-[#C25686] hover:text-[#BD4E82] dark:border-[#493A68] dark:bg-[#281E3E] dark:text-[#E2D3EE] dark:hover:border-[#F6D88C]"
            >
              <PencilLine className="h-3 w-3" aria-hidden="true" />
              <span>{editingDimensions ? '完成' : hasDimensions ? '调整维度' : '点亮五维'}</span>
            </button>
          </div>
        </div>

        {(hasDimensions || editingDimensions) && (
          <div className="mt-3 grid grid-cols-1 items-center gap-4 sm:grid-cols-12">
            {/* Pure SVG 5-Axis Radar Chart */}
            <div className="flex justify-center sm:col-span-5">
              <svg
                viewBox="0 0 220 206"
                role="img"
                aria-label="五维光影评分雷达图"
                data-testid="dimension-radar-svg"
                className="h-[178px] w-[190px] select-none"
              >
                {radar.rings.map((points, idx) => (
                  <polygon
                    key={idx}
                    points={points}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={idx === 4 ? 1.1 : 0.7}
                    className="text-[#E6CEE4] dark:text-[#443563]"
                  />
                ))}
                {radar.vertices.map((v) => (
                  <line
                    key={`axis-${v.key}`}
                    x1={110}
                    y1={102}
                    x2={v.axisX}
                    y2={v.axisY}
                    stroke="currentColor"
                    strokeWidth="0.75"
                    className="text-[#E6CEE4] dark:text-[#443563]"
                  />
                ))}
                <polygon
                  points={radar.polygonPoints}
                  fill="rgba(194, 86, 134, 0.24)"
                  stroke="#C25686"
                  strokeWidth="2"
                  strokeLinejoin="round"
                  className="dark:fill-[#F6D88C]/22 dark:stroke-[#F6D88C]"
                />
                {radar.vertices.map((v) => (
                  <g key={`pt-${v.key}`}>
                    {v.value > 0 && (
                      <circle
                        cx={v.x}
                        cy={v.y}
                        r="3.2"
                        className="fill-[#BD4E82] dark:fill-[#F6D88C]"
                      />
                    )}
                    <text
                      x={v.labelX}
                      y={v.labelY + 3}
                      textAnchor="middle"
                      className="fill-[#6D5174] text-[10.5px] font-medium dark:fill-[#D4C3E3]"
                    >
                      {v.label}
                    </text>
                  </g>
                ))}
              </svg>
            </div>

            {/* Sliders / Value Bars */}
            <div className="space-y-2.5 sm:col-span-7">
              {DIMENSION_DESCRIPTORS.map((desc) => {
                const val = dims?.[desc.key] ?? 0;
                return (
                  <div key={desc.key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#593E60] dark:text-[#E5D7F1]">
                        {desc.label}
                      </span>
                      <span className="font-mono text-[11px] font-semibold tabular-nums text-[#9B6B22] dark:text-[#F6D88C]">
                        {val > 0 ? formatHalfStarRating(val) : '—'}
                      </span>
                    </div>
                    {editingDimensions ? (
                      <input
                        type="range"
                        min={0}
                        max={5}
                        step={0.5}
                        value={val}
                        aria-label={`${desc.label}评分`}
                        data-testid={`dimension-slider-${desc.key}`}
                        onChange={(e) =>
                          void handleDimensionChange(
                            desc.key,
                            Number.parseFloat(e.target.value)
                          )
                        }
                        className="h-1.5 w-full accent-[#C25686] cursor-pointer dark:accent-[#F6D88C]"
                      />
                    ) : (
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F1E2F0] dark:bg-[#32264A]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#D45E94] to-[#DDA86B] transition-all duration-200 dark:from-[#F0A0C8] dark:to-[#F6D88C]"
                          style={{ width: `${(val / 5) * 100}%` }}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* 2. Impression Soundtrack / Vinyl Card */}
      <div className="rounded-2xl border border-[#ECD6EA] bg-[#FFFBFD] p-4 dark:border-[#463765] dark:bg-[#221A34]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Disc3
              className={`h-4 w-4 text-[#C25686] dark:text-[#F6D88C] ${
                soundtrack?.title ? 'animate-[spin_9s_linear_infinite]' : ''
              }`}
              aria-hidden="true"
            />
            <h3 className="font-editorial text-[15px] font-medium text-[#3B2640] dark:text-[#FAF4FC]">
              印象原声曲目
            </h3>
          </div>
          <button
            type="button"
            data-testid="toggle-soundtrack-editor"
            onClick={() => {
              if (!editingSoundtrack) {
                setTrackTitle(soundtrack?.title ?? '');
                setTrackArtist(soundtrack?.artist ?? '');
                setTrackNote(soundtrack?.note ?? '');
              }
              setEditingSoundtrack((prev) => !prev);
            }}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E8D2E8] bg-[#FFFBFD] px-2.5 text-[11px] font-medium text-[#5D4363] cursor-pointer transition-colors hover:border-[#C25686] hover:text-[#BD4E82] dark:border-[#493A68] dark:bg-[#281E3E] dark:text-[#E2D3EE]"
          >
            <PencilLine className="h-3 w-3" aria-hidden="true" />
            <span>{editingSoundtrack ? '收起' : soundtrack?.title ? '编辑' : '记一首'}</span>
          </button>
        </div>

        {editingSoundtrack ? (
          <div className="mt-3 space-y-2.5">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                type="text"
                value={trackTitle}
                onChange={(e) => setTrackTitle(e.target.value)}
                placeholder="原声曲名（如 Yumeji's Theme）"
                data-testid="soundtrack-title-input"
                className="h-10 rounded-xl border border-[#E8D2E8] bg-[#FAF4FA] px-3 text-sm text-[#3B2640] focus:border-[#C25686] focus:outline-none dark:border-[#493A68] dark:bg-[#1C142D] dark:text-[#FAF4FC]"
              />
              <input
                type="text"
                value={trackArtist}
                onChange={(e) => setTrackArtist(e.target.value)}
                placeholder="作曲 / 演唱（如 梅林茂）"
                data-testid="soundtrack-artist-input"
                className="h-10 rounded-xl border border-[#E8D2E8] bg-[#FAF4FA] px-3 text-sm text-[#3B2640] focus:border-[#C25686] focus:outline-none dark:border-[#493A68] dark:bg-[#1C142D] dark:text-[#FAF4FC]"
              />
            </div>
            <input
              type="text"
              value={trackNote}
              onChange={(e) => setTrackNote(e.target.value)}
              placeholder="一句听歌记忆（可选）"
              className="h-10 w-full rounded-xl border border-[#E8D2E8] bg-[#FAF4FA] px-3 text-sm text-[#3B2640] focus:border-[#C25686] focus:outline-none dark:border-[#493A68] dark:bg-[#1C142D] dark:text-[#FAF4FC]"
            />
            <div className="flex items-center justify-end gap-2">
              {soundtrack?.title && (
                <button
                  type="button"
                  onClick={() => void handleClearSoundtrack()}
                  className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#E8D2E8] px-3 text-xs text-[#8E6F94] cursor-pointer hover:text-[#BD4E82] dark:border-[#493A68] dark:text-[#B4A0C6]"
                >
                  清除
                </button>
              )}
              <button
                type="button"
                data-testid="save-soundtrack-btn"
                onClick={() => void handleSaveSoundtrack()}
                className="hero-dream-cta inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-medium cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>保存原声</span>
              </button>
            </div>
          </div>
        ) : soundtrack?.title ? (
          <div className="mt-3 flex items-center gap-3 rounded-xl border border-[#EFE0EE] bg-[#FAF3FA]/80 px-3.5 py-2.5 dark:border-[#3D3158] dark:bg-[#1B142C]">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#2B1D42] via-[#53306B] to-[#1D132E] shadow-sm ring-2 ring-[#E5BE78]/60">
              <span className="h-3 w-3 rounded-full bg-[#F5D68E]" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-editorial text-sm font-medium text-[#3B2640] dark:text-[#FAF4FC]">
                {soundtrack.title}
              </p>
              {soundtrack.artist && (
                <p className="truncate text-xs text-[#7D5F84] dark:text-[#BBA7CE]">
                  {soundtrack.artist}
                </p>
              )}
              {soundtrack.note && (
                <p className="mt-0.5 line-clamp-1 text-[11px] italic text-[#8E6F94] dark:text-[#A995BC]">
                  “{soundtrack.note}”
                </p>
              )}
            </div>
          </div>
        ) : (
          <p className="mt-2 text-xs text-[#8E6F94] dark:text-[#A995BC]">
            记下一首响起时便会想起它的配乐或主题曲，它也会一并印在典藏卡背面与暗房展映里。
          </p>
        )}
      </div>

      {/* 3. 名场面剧照画廊 (Still Frames Filmstrip Gallery) */}
      <div className="rounded-2xl border border-[#ECD6EA] bg-[#FFFBFD] p-4 dark:border-[#463765] dark:bg-[#221A34]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Film className="h-4 w-4 text-[#9B6B22] dark:text-[#F6D88C]" aria-hidden="true" />
            <h3 className="font-editorial text-[15px] font-medium text-[#3B2640] dark:text-[#FAF4FC]">
              名场面画廊
              {stills.length > 0 && (
                <span className="ml-1.5 font-mono text-xs tabular-nums text-[#8E6F94] dark:text-[#BBA7CE]">
                  {stills.length}/8
                </span>
              )}
            </h3>
          </div>
          {stills.length < 8 && (
            <button
              type="button"
              data-testid="toggle-add-still-btn"
              onClick={() => {
                setStillError('');
                setAddingStill((prev) => !prev);
              }}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E8D2E8] bg-[#FFFBFD] px-2.5 text-[11px] font-medium text-[#5D4363] cursor-pointer transition-colors hover:border-[#C25686] hover:text-[#BD4E82] dark:border-[#493A68] dark:bg-[#281E3E] dark:text-[#E2D3EE]"
            >
              <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{addingStill ? '取消' : '添加剧照'}</span>
            </button>
          )}
        </div>

        {addingStill && (
          <div className="mt-3 space-y-2.5 rounded-xl border border-[#EFE0EE] bg-[#FAF4FA]/80 p-3 dark:border-[#3D3158] dark:bg-[#1B142C]">
            <input
              type="url"
              value={stillUrlInput}
              onChange={(e) => setStillUrlInput(e.target.value)}
              placeholder="粘贴剧照 / 角色立绘图片链接（https://...）"
              data-testid="still-url-input"
              className="h-10 w-full rounded-xl border border-[#E8D2E8] bg-[#FFFBFD] px-3 text-sm text-[#3B2640] focus:border-[#C25686] focus:outline-none dark:border-[#493A68] dark:bg-[#221A34] dark:text-[#FAF4FC]"
            />
            <input
              type="text"
              value={stillCaptionInput}
              onChange={(e) => setStillCaptionInput(e.target.value)}
              placeholder="画面注解（可选，如：雨夜走廊回眸）"
              data-testid="still-caption-input"
              className="h-10 w-full rounded-xl border border-[#E8D2E8] bg-[#FFFBFD] px-3 text-sm text-[#3B2640] focus:border-[#C25686] focus:outline-none dark:border-[#493A68] dark:bg-[#221A34] dark:text-[#FAF4FC]"
            />
            {stillError && (
              <p className="text-xs text-[#C24570] dark:text-[#F698B8]">
                {stillError}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleUploadStillFile(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadingStill}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E8D2E8] bg-[#FFFBFD] px-3 text-xs font-medium text-[#5D4363] cursor-pointer hover:border-[#DDA86B] dark:border-[#493A68] dark:bg-[#261D3A] dark:text-[#E5D7F1]"
                >
                  {uploadingStill ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>上传本地截图</span>
                </button>
              </div>
              <button
                type="button"
                data-testid="save-still-url-btn"
                onClick={() => void handleAddStillUrl()}
                className="hero-dream-cta inline-flex h-9 items-center gap-1 rounded-xl px-4 text-xs font-medium cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>收入画廊</span>
              </button>
            </div>
          </div>
        )}

        {stills.length > 0 ? (
          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {stills.map((frame) => (
              <div
                key={frame.id}
                className="group relative overflow-hidden rounded-xl border border-[#E8D2E8] bg-[#1E1430] dark:border-[#463765]"
              >
                <button
                  type="button"
                  onClick={() => setLightboxFrame(frame)}
                  aria-label={`放大查看剧照${frame.caption ? `：${frame.caption}` : ''}`}
                  className="block aspect-[16/10] w-full overflow-hidden cursor-pointer"
                >
                  <img
                    src={frame.url}
                    alt={frame.caption || `${item.title}名场面剧照`}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </button>
                {frame.caption && (
                  <p className="truncate bg-[#1B122C]/90 px-2 py-1 text-[11px] text-[#EFE3F8]">
                    {frame.caption}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => void handleRemoveStill(frame.id)}
                  aria-label="删除这张剧照"
                  className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-lg bg-[#1A102B]/80 text-[#FAF4FC] opacity-0 backdrop-blur-xs transition-opacity group-hover:opacity-100 focus-visible:opacity-100 cursor-pointer hover:text-[#F698B8]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          !addingStill && (
            <p className="mt-2 text-xs text-[#8E6F94] dark:text-[#A995BC]">
              收藏令人难忘的空镜、剧照或角色立绘，支持本地截图上传或粘贴链接。
            </p>
          )
        )}
      </div>

      {/* Lightbox Preview Modal */}
      {lightboxFrame && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="剧照大图预览"
          onClick={() => setLightboxFrame(null)}
          className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-[#120B20]/90 p-4 backdrop-blur-md"
        >
          <button
            type="button"
            onClick={() => setLightboxFrame(null)}
            aria-label="关闭剧照预览"
            className="mb-3 self-end flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white cursor-pointer hover:bg-white/20"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={lightboxFrame.url}
            alt={lightboxFrame.caption || `${item.title}剧照`}
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[78dvh] max-w-full rounded-2xl object-contain shadow-2xl"
          />
          {lightboxFrame.caption && (
            <p className="mt-3 font-editorial text-sm text-[#F5E8FA]">
              {lightboxFrame.caption}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
