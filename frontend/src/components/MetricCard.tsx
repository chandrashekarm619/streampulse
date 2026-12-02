import React from 'react';
import { motion } from 'framer-motion';
import { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface MetricCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  accent?: 'emerald' | 'blue' | 'purple' | 'rose' | 'amber';
  pulse?: boolean;
}

const ACCENT_CLASSES: Record<
  NonNullable<MetricCardProps['accent']>,
  { iconBg: string; iconText: string; glow: string; border: string }
> = {
  emerald: {
    iconBg: 'bg-emerald-500/15',
    iconText: 'text-emerald-400',
    glow: 'from-emerald-500/10 via-transparent to-transparent',
    border: 'hover:border-emerald-500/40',
  },
  blue: {
    iconBg: 'bg-blue-500/15',
    iconText: 'text-blue-400',
    glow: 'from-blue-500/10 via-transparent to-transparent',
    border: 'hover:border-blue-500/40',
  },
  purple: {
    iconBg: 'bg-violet-500/15',
    iconText: 'text-violet-400',
    glow: 'from-violet-500/10 via-transparent to-transparent',
    border: 'hover:border-violet-500/40',
  },
  rose: {
    iconBg: 'bg-rose-500/15',
    iconText: 'text-rose-400',
    glow: 'from-rose-500/10 via-transparent to-transparent',
    border: 'hover:border-rose-500/40',
  },
  amber: {
    iconBg: 'bg-amber-500/15',
    iconText: 'text-amber-400',
    glow: 'from-amber-500/10 via-transparent to-transparent',
    border: 'hover:border-amber-500/40',
  },
};

export const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
  accent = 'emerald',
  pulse = false,
}) => {
  const styles = ACCENT_CLASSES[accent];

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className={cn(
        'saas-card relative overflow-hidden p-5 transition-all',
        styles.border
      )}
    >
      <div
        className={cn(
          'pointer-events-none absolute inset-0 bg-gradient-to-br opacity-70',
          styles.glow
        )}
      />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            {title}
          </p>
          <motion.div
            key={String(value)}
            initial={{ opacity: 0.6, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.18 }}
            className="mt-2 flex items-center gap-2 text-2xl font-bold tracking-tight"
          >
            <span className="truncate">{value}</span>
            {pulse && (
              <span className="relative flex h-2.5 w-2.5 shrink-0">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
              </span>
            )}
          </motion.div>
          {subtitle && (
            <p className="mt-1.5 text-xs text-muted-foreground">{subtitle}</p>
          )}
        </div>
        <div
          className={cn(
            'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
            styles.iconBg,
            styles.iconText
          )}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </motion.div>
  );
};
