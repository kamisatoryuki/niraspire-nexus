import React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

export function Button({
  variant = 'secondary',
  size = 'md',
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'navy' | 'ghost' | 'danger';
  size?: 'sm' | 'md';
}) {
  const variants = {
    primary: 'bg-[#2563EB] text-white hover:bg-[#1D4ED8] border border-transparent shadow-xs',
    navy: 'bg-[#0F172A] text-white hover:bg-[#1E293B] border border-transparent',
    secondary: 'bg-white text-[#0F172A] hover:bg-[#F8FAFC] border border-[#CBD5E1]',
    ghost: 'bg-transparent text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9] border border-transparent',
    danger: 'bg-white text-[#DC2626] hover:bg-[#FEF2F2] border border-[#FECACA]',
  };
  const sizes = {
    sm: 'px-3 py-1.5 text-xs gap-1.5',
    md: 'px-4 py-2 text-sm gap-2',
  };
  return (
    <button
      {...props}
      className={cn(
        'inline-flex items-center justify-center font-medium rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed',
        variants[variant],
        sizes[size],
        className
      )}
    />
  );
}

export function Input({
  label,
  error,
  className,
  id,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label?: string; error?: string }) {
  const inputId = id || (label ? `in-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` : undefined);
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-xs font-medium text-[#334155]">
          {label}
        </label>
      )}
      <input
        id={inputId}
        {...props}
        className={cn(
          'w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#2563EB] transition-colors',
          error && 'border-[#DC2626]',
          className
        )}
      />
      {error && <p className="text-xs text-[#DC2626]">{error}</p>}
    </div>
  );
}

export function Select({
  label,
  className,
  id,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & { label?: string }) {
  const selectId = id || (label ? `sel-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` : undefined);
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={selectId} className="block text-xs font-medium text-[#334155]">
          {label}
        </label>
      )}
      <select
        id={selectId}
        {...props}
        className={cn(
          'w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] transition-colors',
          className
        )}
      >
        {children}
      </select>
    </div>
  );
}

export function Textarea({
  label,
  className,
  id,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string }) {
  const areaId = id || (label ? `ta-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` : undefined);
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={areaId} className="block text-xs font-medium text-[#334155]">
          {label}
        </label>
      )}
      <textarea
        id={areaId}
        {...props}
        className={cn(
          'w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#2563EB] transition-colors',
          className
        )}
      />
    </div>
  );
}

export function StatusText({
  tone = 'neutral',
  children,
}: {
  tone?: 'positive' | 'warning' | 'danger' | 'info' | 'neutral';
  children: React.ReactNode;
}) {
  const tones = {
    positive: 'text-[#15803D]',
    warning: 'text-[#B45309]',
    danger: 'text-[#B91C1C]',
    info: 'text-[#1D4ED8]',
    neutral: 'text-[#475569]',
  };
  return <span className={cn('text-xs font-medium whitespace-nowrap', tones[tone])}>{children}</span>;
}

export function MetricTile({
  label,
  value,
  sublabel,
  tone = 'default',
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  tone?: 'default' | 'positive' | 'danger';
}) {
  const valueTone =
    tone === 'positive'
      ? 'text-[#15803D]'
      : tone === 'danger'
      ? 'text-[#B91C1C]'
      : 'text-[#0F172A]';
  return (
    <div className="bg-white border border-[#E2E8F0] rounded-lg px-5 py-4 flex flex-col gap-1 min-w-0">
      <span className="text-xs font-medium text-[#64748B] truncate">{label}</span>
      <span className={cn('text-2xl font-display font-semibold tracking-tight tabular-nums truncate', valueTone)}>
        {value}
      </span>
      {sublabel && <span className="text-xs text-[#94A3B8] truncate">{sublabel}</span>}
    </div>
  );
}

export function Surface({
  title,
  subtitle,
  action,
  className,
  children,
}: {
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn('bg-white border border-[#E2E8F0] rounded-lg min-w-0', className)}>
      {(title || action) && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[#E2E8F0]">
          <div className="min-w-0">
            {title && <h2 className="text-sm font-display font-semibold text-[#0F172A]">{title}</h2>}
            {subtitle && <p className="text-xs text-[#64748B] mt-0.5">{subtitle}</p>}
          </div>
          {action && <div className="flex items-center gap-2 shrink-0">{action}</div>}
        </div>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[#E2E8F0] mb-6">
      <div className="min-w-0">
        <h1 className="text-xl font-display font-semibold tracking-tight text-[#0F172A]">{title}</h1>
        {description && <p className="text-sm text-[#64748B] mt-1 max-w-2xl">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2.5 flex-wrap">{actions}</div>}
    </div>
  );
}

export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
  maxWidth = 'max-w-lg',
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-[#0F172A]/40 backdrop-blur-[1px]" />
        <Dialog.Content
          className={cn(
            'fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2 w-[calc(100vw-2rem)] bg-white rounded-lg border border-[#E2E8F0] shadow-xl max-h-[88vh] overflow-y-auto focus:outline-none',
            maxWidth
          )}
        >
          <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-[#E2E8F0]">
            <div>
              <Dialog.Title className="text-base font-display font-semibold text-[#0F172A]">{title}</Dialog.Title>
              {description && (
                <Dialog.Description className="text-xs text-[#64748B] mt-0.5">{description}</Dialog.Description>
              )}
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close dialog"
                className="p-1.5 rounded-md text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </Dialog.Close>
          </div>
          <div className="p-5">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function TabBar<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: Array<{ id: T; label: string; count?: number }>;
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div role="tablist" className="flex items-center gap-1 border-b border-[#E2E8F0] mb-5 overflow-x-auto">
      {tabs.map((tab) => {
        const active = value === tab.id;
        return (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={cn(
              'px-3.5 py-2.5 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors',
              active
                ? 'border-[#2563EB] text-[#0F172A]'
                : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
            )}
          >
            {tab.label}
            {typeof tab.count === 'number' && (
              <span className="ml-1.5 text-xs text-[#94A3B8] tabular-nums">{tab.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="py-10 px-4 text-center border border-dashed border-[#CBD5E1] rounded-lg bg-[#F8FAFC]">
      <p className="text-sm font-medium text-[#0F172A]">{title}</p>
      {description && <p className="text-xs text-[#64748B] mt-1 max-w-md mx-auto">{description}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}
