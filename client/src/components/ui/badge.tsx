import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-primary/10 text-primary',
        secondary: 'border-transparent bg-secondary text-secondary-foreground',
        success: 'border-transparent bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
        warning: 'border-transparent bg-amber-500/15 text-amber-700 dark:text-amber-400',
        destructive: 'border-transparent bg-red-500/15 text-red-700 dark:text-red-400',
        outline: 'text-foreground border-border',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export function statusVariant(status?: string): BadgeProps['variant'] {
  if (!status) return 'secondary';
  const s = status.toLowerCase();
  if (['won', 'paid', 'completed', 'active', 'approved', 'accepted', 'present', 'resolved', 'connected'].includes(s)) {
    return 'success';
  }
  if (['lost', 'rejected', 'overdue', 'cancelled', 'urgent', 'high', 'absent', 'blocked', 'disconnected', 'inactive'].includes(s)) {
    return 'destructive';
  }
  if (['pending', 'in progress', 'partially paid', 'waiting for client', 'on hold', 'negotiation', 'proposal', 'proposal sent', 'testing', 'half day'].includes(s)) {
    return 'warning';
  }
  if (['not on whatsapp', 'not interested', 'closed'].includes(s)) {
    return 'secondary';
  }
  return 'default';
}
