import { Calendar, MapPin, Star, Ticket, Users } from 'lucide-react';
import { formatHalfStarRating } from '../utils/richArchive';
import type { ArchivalTicketStub } from '../utils/ticketStub';
import { ArchivalImage } from './ArchivalImage';

interface TicketStubCardProps {
  stub: ArchivalTicketStub;
  variant?: 'card' | 'preview';
  onClick?: () => void;
}

export function TicketStubCard({
  stub,
  variant = 'card',
  onClick,
}: TicketStubCardProps) {
  const isPreview = variant === 'preview';
  const totalBarUnits = stub.barcodePattern.reduce((sum, w) => sum + w + 1, 0);

  const innerContent = (
    <div
      className={`relative flex flex-col overflow-hidden rounded-[14px] border border-[#DDD4C3] bg-[#FFFDF7] text-left transition-all duration-200 dark:border-[#3A332A] dark:bg-[#1E1A16] sm:flex-row ${
        onClick
          ? 'hover:-translate-y-0.5 hover:border-[#C9A45C] hover:shadow-[0_14px_28px_-18px_rgba(26,24,22,0.28)] dark:hover:border-[#D4AF6A]/60 dark:hover:shadow-[0_14px_30px_-16px_rgba(0,0,0,0.72)]'
          : 'shadow-[0_18px_36px_-22px_rgba(26,24,22,0.34)] dark:shadow-[0_18px_36px_-18px_rgba(0,0,0,0.72)]'
      }`}
    >
      {/* Left Archival Dark Spine */}
      <div
        aria-hidden="true"
        className="hidden w-2 shrink-0 bg-[#1A1816] dark:bg-[#C9A45C]/80 sm:block"
      />

      {/* Main Ticket Body */}
      <div className={`flex min-w-0 flex-1 items-start gap-3.5 ${isPreview ? 'p-5 sm:gap-4 sm:p-6' : 'p-4'}`}>
        <div
          className={`shrink-0 overflow-hidden rounded-[9px] border border-[#E2D9C9] bg-[#EAE4D8] dark:border-[#342E27] dark:bg-[#24201B] ${
            isPreview ? 'h-32 w-[90px] sm:h-36 sm:w-[102px]' : 'h-24 w-[68px]'
          }`}
        >
          <ArchivalImage
            src={stub.item.coverUrl}
            alt={stub.item.title}
            title={stub.item.title}
            category={stub.item.category}
            compact={!isPreview}
            className="h-full w-full"
          />
        </div>

        <div className="flex min-w-0 flex-1 flex-col justify-between self-stretch">
          <div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[10px] tracking-[0.14em] text-[#8C857B] uppercase dark:text-[#9A9184]">
              <span>ADMIT ONE</span>
              <span aria-hidden="true">·</span>
              <span>{stub.item.accessionNo}</span>
              {stub.watchNumber > 1 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-[#B43B2B] dark:text-[#E27B6A]">
                    第 {stub.watchNumber} 刷
                  </span>
                </>
              )}
            </div>

            <h4
              className={`mt-1 line-clamp-1 font-editorial font-medium text-[#1A1816] dark:text-[#F3EFE6] ${
                isPreview ? 'text-xl sm:text-2xl' : 'text-base sm:text-lg'
              }`}
            >
              {stub.item.title}
            </h4>

            {stub.item.originalTitle && (
              <p className="mt-0.5 truncate text-[11px] text-[#8C857B] dark:text-[#9A9184]">
                {stub.item.originalTitle}
              </p>
            )}
          </div>

          {/* Ticket Meta Lines (Editorial · separators, zero pill clutter) */}
          <div className="mt-3 space-y-1 border-t border-dashed border-[#E7E0D2] pt-2.5 text-[11px] text-[#5B554D] dark:border-[#332D26] dark:text-[#C4BCB0]">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[#1A1816] dark:text-[#F3EFE6]">
                <Calendar className="h-3 w-3 text-[#B43B2B] dark:text-[#E27B6A]" />
                {stub.dateDisplay} {stub.weekdayLabel}
              </span>
              <span aria-hidden="true" className="text-[#C7BEB0] dark:text-[#4D453B]">
                ·
              </span>
              <span className="inline-flex items-center gap-1 font-medium">
                <Ticket className="h-3 w-3 text-[#8C857B] dark:text-[#9A9184]" />
                {stub.mediumLabel}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#736B60] dark:text-[#A9A094]">
              <span className="inline-flex min-w-0 items-center gap-1 truncate">
                <MapPin className="h-3 w-3 shrink-0 text-[#8C857B] dark:text-[#9A9184]" />
                <span className="truncate">{stub.venue}</span>
              </span>
              {stub.seat && (
                <span className="shrink-0 font-mono text-[#1A1816] dark:text-[#E8DFCE]">
                  {stub.seat}
                </span>
              )}
              {stub.companion && (
                <span className="inline-flex shrink-0 items-center gap-1">
                  <Users className="h-3 w-3 text-[#8C857B] dark:text-[#9A9184]" />
                  同行 {stub.companion}
                </span>
              )}
            </div>

            {stub.note && (
              <p className="line-clamp-1 pt-0.5 font-editorial text-[11px] italic text-[#625C54] dark:text-[#BDB4A7]">
                “{stub.note}”
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Perforated Tear Line + Semicircular Cutouts */}
      <div
        aria-hidden="true"
        className="relative flex items-center justify-between border-t border-dashed border-[#D3C9B7] dark:border-[#3A332A] sm:w-px sm:flex-col sm:border-t-0 sm:border-l"
      >
        <span className="h-3.5 w-3.5 -translate-x-1/2 rounded-full border border-[#DDD4C3] bg-[#F7F5F0] dark:border-[#3A332A] dark:bg-[#141210] sm:translate-x-0 sm:-translate-y-1/2" />
        <span className="h-3.5 w-3.5 translate-x-1/2 rounded-full border border-[#DDD4C3] bg-[#F7F5F0] dark:border-[#3A332A] dark:bg-[#141210] sm:translate-x-0 sm:translate-y-1/2" />
      </div>

      {/* Right Stub Section (Vermilion Stamp + Rating + Deterministic Barcode) */}
      <div
        className={`flex shrink-0 flex-row items-center justify-between gap-3 bg-[#FAF6EC]/85 px-4 py-3 dark:bg-[#171411]/90 sm:flex-col sm:justify-center sm:px-3.5 ${
          isPreview ? 'sm:w-44 sm:py-5' : 'sm:w-36 sm:py-3.5'
        }`}
      >
        {/* Vermilion Archival Stamp */}
        <div className="flex items-center gap-2.5 sm:flex-col sm:gap-1.5">
          <div className="-rotate-6 rounded-full border-[1.5px] border-[#B43B2B]/80 px-2.5 py-1 text-center dark:border-[#E27B6A]/80">
            <span className="block font-editorial text-[10px] leading-tight font-medium tracking-[0.12em] text-[#B43B2B] dark:text-[#E27B6A]">
              光影志检票
            </span>
            <span className="block font-mono text-[8px] tracking-widest text-[#B43B2B]/80 dark:text-[#E27B6A]/80">
              {stub.watchNumber === 1 ? 'ADMITTED' : `REWATCH #${stub.watchNumber}`}
            </span>
          </div>

          {stub.item.rating > 0 && (
            <div className="inline-flex items-center gap-1 font-mono text-xs font-semibold tabular-nums text-[#1A1816] dark:text-[#F3EFE6]">
              <Star className="h-3 w-3 fill-[#C9A45C] text-[#C9A45C]" />
              <span>{formatHalfStarRating(stub.item.rating)}</span>
            </div>
          )}
        </div>

        {/* Retro SVG Barcode + Serial */}
        <div className="flex flex-col items-end sm:w-full sm:items-center">
          <svg
            viewBox={`0 0 ${totalBarUnits} 28`}
            preserveAspectRatio="none"
            className="h-7 w-24 text-[#1A1816]/85 dark:text-[#E8DFCE]/80 sm:w-full"
            aria-hidden="true"
          >
            {(() => {
              let x = 0;
              return stub.barcodePattern.map((width, idx) => {
                const rect = (
                  <rect
                    key={idx}
                    x={x}
                    y={0}
                    width={width}
                    height={28}
                    fill="currentColor"
                  />
                );
                x += width + 1;
                return rect;
              });
            })()}
          </svg>
          <span className="mt-1 font-mono text-[9px] tracking-[0.1em] text-[#8C857B] tabular-nums dark:text-[#9A9184]">
            {stub.serialNo}
          </span>
        </div>
      </div>
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        data-testid={`ticket-stub-card-${stub.ticketId}`}
        className="block w-full text-left focus:outline-none"
      >
        {innerContent}
      </button>
    );
  }

  return <div data-testid="ticket-stub-preview">{innerContent}</div>;
}
