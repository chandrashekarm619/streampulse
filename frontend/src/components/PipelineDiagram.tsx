import React from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Database,
  Filter,
  GitBranch,
  Layers,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { PipelineStageStats } from '@/types';
import { Badge } from '@/components/ui/badge';
import { cn, formatNumber } from '@/lib/utils';

const STAGE_ICONS: Record<PipelineStageStats['id'], React.ElementType> = {
  ingestion: Database,
  validation: ShieldCheck,
  filtering: Filter,
  transformation: Sparkles,
  aggregation: Layers,
  output: GitBranch,
};

interface PipelineDiagramProps {
  stages: PipelineStageStats[];
}

export const PipelineDiagram: React.FC<PipelineDiagramProps> = ({ stages }) => {
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
      {stages.map((stage, idx) => {
        const Icon = STAGE_ICONS[stage.id];
        const isActive = stage.status === 'active';
        const isWarning = stage.status === 'warning';
        const isPaused = stage.status === 'paused';

        return (
          <motion.div
            key={stage.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.04 }}
            className={cn(
              'saas-card relative flex flex-col justify-between p-4 transition-all',
              isActive && 'border-emerald-500/35',
              isWarning && 'border-amber-500/40',
              isPaused && 'border-amber-500/25'
            )}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div
                    className={cn(
                      'flex h-9 w-9 items-center justify-center rounded-lg',
                      isActive
                        ? 'bg-emerald-500/15 text-emerald-400'
                        : isWarning
                        ? 'bg-amber-500/15 text-amber-400'
                        : 'bg-secondary text-muted-foreground'
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[10px] text-muted-foreground">
                        STAGE 0{idx + 1}
                      </span>
                      {idx < stages.length - 1 && (
                        <ArrowRight className="h-3 w-3 text-muted-foreground/60 hidden xl:inline" />
                      )}
                    </div>
                    <h4 className="text-sm font-semibold">{stage.name}</h4>
                  </div>
                </div>

                <Badge
                  variant={
                    isActive
                      ? 'default'
                      : isWarning || isPaused
                      ? 'warning'
                      : 'secondary'
                  }
                >
                  {isActive && (
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  )}
                  <span className="capitalize">{stage.status}</span>
                </Badge>
              </div>

              <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">
                {stage.description}
              </p>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 border-t pt-3 text-center">
              <div>
                <p className="text-[10px] uppercase text-muted-foreground">Passed</p>
                <p className="mt-0.5 font-mono text-xs font-semibold text-emerald-400">
                  {formatNumber(stage.processedCount)}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-muted-foreground">
                  {stage.id === 'validation' ? 'Failed' : 'Dropped'}
                </p>
                <p className="mt-0.5 font-mono text-xs font-semibold text-amber-400">
                  {formatNumber(
                    stage.id === 'validation'
                      ? stage.failedCount
                      : stage.droppedCount + stage.failedCount
                  )}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-muted-foreground">Avg Time</p>
                <p className="mt-0.5 font-mono text-xs font-semibold text-blue-400">
                  {stage.avgLatencyMs}ms
                </p>
              </div>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
};
