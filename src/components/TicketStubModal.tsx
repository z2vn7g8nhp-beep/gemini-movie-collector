import { useEffect, useState } from 'react';
import { Check, Download, ExternalLink, Ticket, X } from 'lucide-react';
import {
  exportTicketStubPng,
  type ArchivalTicketStub,
} from '../utils/ticketStub';
import { TicketStubCard } from './TicketStubCard';

interface TicketStubModalProps {
  stub: ArchivalTicketStub | null;
  onClose: () => void;
  onOpenArchive?: (itemId: string) => void;
}

export function TicketStubModal({
  stub,
  onClose,
  onOpenArchive,
}: TicketStubModalProps) {
  const [exporting, setExporting] = useState(false);
  const [exported, setExported] = useState(false);

  useEffect(() => {
    if (!stub) return;
    setExported(false);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stub, onClose]);

  if (!stub) return null;

  const handleDownload = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const ok = await exportTicketStubPng(stub);
      if (ok) {
        setExported(true);
        window.setTimeout(() => setExported(false), 2600);
      }
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-end justify-center bg-[#141210]/72 backdrop-blur-[3px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`${stub.item.title} 纪念票根`}
      data-testid="ticket-stub-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-t-3xl border border-[#DDD4C3] bg-[#F7F5F0] pb-[env(safe-area-inset-bottom)] shadow-[0_-18px_48px_-14px_rgba(0,0,0,0.5)] sm:rounded-[20px] sm:pb-0 sm:shadow-[0_28px_64px_-24px_rgba(0,0,0,0.55)] dark:border-[#3A332A] dark:bg-[#161310]">
        {/* Mobile Grab Handle */}
        <div className="flex justify-center pt-2.5 pb-1 sm:hidden" aria-hidden="true">
          <div className="h-1.5 w-10 rounded-full bg-[#D3CCC0] dark:bg-[#423B33]" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E5DEC9] px-4 py-3 sm:px-5 sm:py-3.5 dark:border-[#2C2721]">
          <div className="flex min-w-0 items-center gap-2">
            <Ticket className="h-4 w-4 shrink-0 text-[#B43B2B] dark:text-[#E27B6A]" />
            <span className="truncate font-editorial text-base font-medium text-[#1A1816] dark:text-[#F3EFE6]">
              复古纪念电影票根
            </span>
            <span className="hidden font-mono text-[11px] text-[#8C857B] sm:inline dark:text-[#9A9184]">
              {stub.serialNo}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭票根预览"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#625C54] transition-colors hover:bg-[#EAE4D8] hover:text-[#1A1816] dark:text-[#A9A094] dark:hover:bg-[#26221D] dark:hover:text-[#F3EFE6]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Ticket Canvas Preview */}
        <div className="max-h-[62dvh] overflow-y-auto p-4 sm:max-h-none sm:p-6">
          <TicketStubCard stub={stub} variant="preview" />
        </div>

        {/* Footer Actions */}
        <div className="flex flex-col gap-2.5 border-t border-[#E5DEC9] bg-[#FBF9F4] px-4 py-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-5 dark:border-[#2C2721] dark:bg-[#1B1815]">
          <p className="hidden text-xs text-[#7C756B] sm:block dark:text-[#9A9184]">
            高分辨率 PNG 票根 · 包含检票印章、放映场次与专属条码
          </p>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
            {onOpenArchive && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenArchive(stub.item.id);
                }}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#DCD5C8] bg-[#FFFDF9] px-3 text-xs font-medium text-[#4D4740] transition-colors hover:border-[#1A1816] hover:text-[#1A1816] sm:min-h-0 sm:rounded-lg sm:py-1.5 dark:border-[#3A332A] dark:bg-[#221E1A] dark:text-[#D5CEC2] dark:hover:border-[#D4AF6A]/60 dark:hover:text-[#F3EFE6]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                查看藏品档案
              </button>
            )}
            <button
              type="button"
              onClick={handleDownload}
              disabled={exporting}
              data-testid="ticket-stub-export-btn"
              className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#1A1816] px-3.5 text-xs font-medium text-[#F7F5F0] transition-colors hover:bg-[#B43B2B] disabled:opacity-60 sm:min-h-0 sm:rounded-lg sm:py-1.5 dark:bg-[#C9A45C] dark:text-[#161310] dark:hover:bg-[#DFBD78] ${
                onOpenArchive ? '' : 'col-span-2'
              }`}
            >
              {exported ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  已导出 PNG
                </>
              ) : (
                <>
                  <Download className="h-3.5 w-3.5" />
                  {exporting ? '正在印制…' : '导出纪念票根'}
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
