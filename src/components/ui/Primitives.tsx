'use client';

import React, { useEffect } from 'react';
import { AlertCircle, ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { Branch } from '@/types/domain';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'subtle';
  size?: 'sm' | 'md' | 'lg';
}

const BTN_VARIANTS: Record<NonNullable<ButtonProps['variant']>, string> = {
  primary:
    'bg-[#9A3412] text-white hover:bg-[#7C2D12] shadow-xs border border-transparent disabled:bg-stone-300 disabled:text-stone-500',
  secondary:
    'bg-white text-[#1C1917] border border-[#DDD4C6] hover:bg-[#F5EFE6] shadow-2xs disabled:opacity-50',
  subtle:
    'bg-[#F3EDE3] text-[#451A03] border border-transparent hover:bg-[#E7DEC9] disabled:opacity-50',
  ghost:
    'bg-transparent text-[#57534E] border border-transparent hover:bg-[#F3EDE3] hover:text-[#1C1917] disabled:opacity-50',
  danger:
    'bg-red-600 text-white hover:bg-red-700 border border-transparent shadow-xs disabled:opacity-50',
};

const BTN_SIZES: Record<NonNullable<ButtonProps['size']>, string> = {
  sm: 'h-8 px-3 text-xs rounded-lg gap-1.5',
  md: 'h-10 px-4 text-sm rounded-xl gap-2',
  lg: 'h-11 px-5 text-sm rounded-xl gap-2',
};

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`pressable inline-flex cursor-pointer items-center justify-center font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A3412] disabled:cursor-not-allowed ${BTN_VARIANTS[variant]} ${BTN_SIZES[size]} ${className}`}
      {...props}
    />
  );
}

export type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'cuko';

const BADGE_TONES: Record<BadgeTone, string> = {
  neutral: 'bg-stone-100 text-stone-700 border-stone-200',
  success: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  warning: 'bg-amber-50 text-amber-800 border-amber-200',
  danger: 'bg-red-50 text-red-800 border-red-200',
  info: 'bg-sky-50 text-sky-800 border-sky-200',
  cuko: 'bg-[#FEF2EC] text-[#9A3412] border-[#F6D5C6]',
};

export function Badge({
  children,
  tone = 'neutral',
  className = '',
}: {
  children: React.ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${BADGE_TONES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function Card({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-2xl border border-[#E7E0D6] bg-white shadow-[0_1px_2px_rgba(28,25,23,0.04)] ${className}`}
    >
      {children}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#1C1917] sm:text-[1.75rem]">
          {title}
        </h1>
        {subtitle && <p className="mt-1 text-sm text-[#57534E]">{subtitle}</p>}
      </div>
      {actions && <div className="no-print flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Field({
  label,
  htmlFor,
  error,
  hint,
  required,
  children,
}: {
  label: string;
  htmlFor?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-xs font-semibold tracking-wide text-[#44403C]">
        {label}
        {required && <span className="ml-0.5 text-red-600">*</span>}
      </label>
      {children}
      {error && (
        <p role="alert" className="text-xs font-medium text-red-600">
          {error}
        </p>
      )}
      {!error && hint && <p className="text-xs text-[#78716C]">{hint}</p>}
    </div>
  );
}

const INPUT_BASE =
  'w-full rounded-xl border border-[#DDD4C6] bg-white px-3 py-2 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#9A3412] focus:outline-none focus:ring-2 focus:ring-[#9A3412]/15 disabled:bg-stone-100 disabled:text-stone-500';

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(function Input({ className = '', ...props }, ref) {
  return <input ref={ref} className={`${INPUT_BASE} h-10 ${className}`} {...props} />;
});

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(function Select({ className = '', ...props }, ref) {
  return <select ref={ref} className={`${INPUT_BASE} h-10 ${className}`} {...props} />;
});

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea({ className = '', ...props }, ref) {
  return <textarea ref={ref} className={`${INPUT_BASE} min-h-20 ${className}`} {...props} />;
});

export function AlertBanner({
  tone = 'error',
  title,
  message,
}: {
  tone?: 'error' | 'warning' | 'info' | 'success';
  title?: string;
  message: string;
}) {
  const styles = {
    error: 'border-red-200 bg-red-50 text-red-900',
    warning: 'border-amber-200 bg-amber-50 text-amber-900',
    info: 'border-sky-200 bg-sky-50 text-sky-900',
    success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  }[tone];

  return (
    <div role="alert" className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm ${styles}`}>
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <div>
        {title && <p className="font-semibold">{title}</p>}
        <p className={title ? 'mt-0.5 text-xs opacity-90' : 'font-medium'}>{message}</p>
      </div>
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`relative max-h-[90vh] w-full ${maxWidth} overflow-y-auto rounded-2xl border border-[#E7E0D6] bg-white shadow-2xl`}
      >
        <div className="sticky top-0 z-10 flex items-start justify-between border-b border-[#EFE8DE] bg-white/95 px-6 py-4 backdrop-blur-sm">
          <div>
            <h2 className="font-display text-lg font-bold text-[#1C1917]">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-[#57534E]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#DDD4C6] bg-[#FAF7F2]/60 px-6 py-12 text-center">
      <p className="text-sm font-semibold text-[#1C1917]">{title}</p>
      <p className="mt-1 max-w-md text-xs text-[#57534E]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function PaginationBar({
  page,
  pageSize,
  total,
  onPageChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (nextPage: number) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) return null;

  return (
    <div className="no-print flex items-center justify-between border-t border-[#EFE8DE] px-4 py-3 text-xs text-[#57534E]">
      <span className="tabular-nums">
        Halaman {page} dari {totalPages} ({total} data)
      </span>
      <div className="flex items-center gap-1.5">
        <Button
          size="sm"
          variant="secondary"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Sebelumnya
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Berikutnya
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

export function ReportFilterBar({
  startDate,
  endDate,
  branchId,
  branches,
  lockBranch,
  onStartDateChange,
  onEndDateChange,
  onBranchChange,
  hideDateRange = false,
}: {
  startDate: string;
  endDate: string;
  branchId: string;
  branches: Branch[];
  lockBranch: boolean;
  onStartDateChange: (val: string) => void;
  onEndDateChange: (val: string) => void;
  onBranchChange: (val: string) => void;
  hideDateRange?: boolean;
}) {
  return (
    <Card className="no-print mb-5 p-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {!hideDateRange && (
          <>
            <Field label="Tanggal Mulai" htmlFor="filter-start-date">
              <Input
                id="filter-start-date"
                type="date"
                value={startDate}
                onChange={(e) => onStartDateChange(e.target.value)}
              />
            </Field>
            <Field label="Tanggal Akhir" htmlFor="filter-end-date">
              <Input
                id="filter-end-date"
                type="date"
                value={endDate}
                onChange={(e) => onEndDateChange(e.target.value)}
              />
            </Field>
          </>
        )}
        <Field label="Cabang" htmlFor="filter-branch">
          <Select
            id="filter-branch"
            value={branchId}
            disabled={lockBranch}
            onChange={(e) => onBranchChange(e.target.value)}
          >
            {!lockBranch && <option value="">Semua Cabang</option>}
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.code} — {b.name}
              </option>
            ))}
          </Select>
        </Field>
      </div>
    </Card>
  );
}
