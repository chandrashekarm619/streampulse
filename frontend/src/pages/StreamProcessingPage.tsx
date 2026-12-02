import React, { useEffect, useState } from 'react';
import {
  Check,
  RotateCcw,
  Save,
  Sliders,
  Workflow,
} from 'lucide-react';
import {
  EVENT_CATEGORIES,
  EVENT_SOURCES,
  EventCategory,
  LiveStatsSnapshot,
  ProcessingRules,
} from '@/types';
import { PipelineDiagram } from '@/components/PipelineDiagram';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';

interface StreamProcessingPageProps {
  stats: LiveStatsSnapshot | null;
  rules: ProcessingRules | null;
  actionLoading: boolean;
  onUpdateRules: (partial: Partial<ProcessingRules>) => Promise<ProcessingRules>;
}

export const StreamProcessingPage: React.FC<StreamProcessingPageProps> = ({
  stats,
  rules,
  actionLoading,
  onUpdateRules,
}) => {
  const [draft, setDraft] = useState<ProcessingRules | null>(rules);

  useEffect(() => {
    if (rules) {
      setDraft(rules);
    }
  }, [rules]);

  const toggleCategory = (cat: EventCategory) => {
    if (!draft) return;
    const exists = draft.allowedEventTypes.includes(cat);
    const next = exists
      ? draft.allowedEventTypes.filter((c) => c !== cat)
      : [...draft.allowedEventTypes, cat];
    setDraft({ ...draft, allowedEventTypes: next });
  };

  const toggleSource = (src: string) => {
    if (!draft) return;
    const exists = draft.allowedSources.includes(src);
    const next = exists
      ? draft.allowedSources.filter((s) => s !== src)
      : [...draft.allowedSources, src];
    setDraft({ ...draft, allowedSources: next });
  };

  const handleSave = async () => {
    if (!draft) return;
    await onUpdateRules(draft);
  };

  const handleResetDefaults = async () => {
    await onUpdateRules({
      allowedEventTypes: [...EVENT_CATEGORIES],
      allowedSources: [...EVENT_SOURCES],
      minValue: 0,
      maxValue: 10000,
      dropInvalidEvents: true,
      anonymizeUserId: false,
      enrichMetadata: true,
      simulateFailureRate: 0.05,
    });
  };

  return (
    <div className="space-y-6">
      {/* Visual Pipeline */}
      <Card>
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Workflow className="h-4 w-4 text-emerald-400" />
              <CardTitle className="text-base">
                Node.js Stream Processing Pipeline (6 Stages)
              </CardTitle>
            </div>
            <CardDescription className="mt-1">
              Object-mode Transform &amp; Writable stream architecture with live per-stage throughput and latency
            </CardDescription>
          </div>
          <Badge variant="blue">Live Telemetry</Badge>
        </CardHeader>
        <CardContent>
          <PipelineDiagram stages={stats?.pipelineStages ?? []} />
        </CardContent>
      </Card>

      {/* Configurable Rules */}
      {draft && (
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Sliders className="h-4 w-4 text-violet-400" />
                <CardTitle className="text-base">Configurable Processing Rules</CardTitle>
              </div>
              <CardDescription className="mt-1">
                Changes take effect immediately across the active Node.js stream pipeline
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={handleResetDefaults}
                disabled={actionLoading}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Defaults
              </Button>
              <Button size="sm" onClick={handleSave} disabled={actionLoading}>
                <Save className="h-3.5 w-3.5" />
                Apply Rules
              </Button>
            </div>
          </CardHeader>

          <CardContent className="space-y-6">
            {/* Allowed Categories */}
            <div>
              <h4 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Allowed Event Categories (Filtering Stage)
              </h4>
              <div className="flex flex-wrap gap-2">
                {EVENT_CATEGORIES.map((cat) => {
                  const active = draft.allowedEventTypes.includes(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => toggleCategory(cat)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-all ${
                        active
                          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400'
                          : 'border-border bg-secondary/40 text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {active && <Check className="h-3.5 w-3.5" />}
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Allowed Sources */}
            <div>
              <h4 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Allowed Event Sources
              </h4>
              <div className="flex flex-wrap gap-2">
                {EVENT_SOURCES.map((src) => {
                  const active = draft.allowedSources.includes(src);
                  return (
                    <button
                      key={src}
                      type="button"
                      onClick={() => toggleSource(src)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-xs transition-all ${
                        active
                          ? 'border-blue-500/40 bg-blue-500/15 text-blue-400'
                          : 'border-border bg-secondary/40 text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {active && <Check className="h-3.5 w-3.5" />}
                      {src}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Value Bounds & Failure Simulation */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                  Minimum Value Threshold ($)
                </label>
                <Input
                  type="number"
                  min={0}
                  value={draft.minValue}
                  onChange={(e) =>
                    setDraft({ ...draft, minValue: Number(e.target.value) || 0 })
                  }
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                  Maximum Value Threshold ($)
                </label>
                <Input
                  type="number"
                  min={1}
                  value={draft.maxValue}
                  onChange={(e) =>
                    setDraft({ ...draft, maxValue: Number(e.target.value) || 10000 })
                  }
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                  Simulated Error Rate ({Math.round(draft.simulateFailureRate * 100)}%)
                </label>
                <input
                  type="range"
                  min={0}
                  max={0.25}
                  step={0.01}
                  value={draft.simulateFailureRate}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      simulateFailureRate: Number(e.target.value),
                    })
                  }
                  className="mt-2 w-full accent-violet-500"
                />
              </div>
            </div>

            {/* Toggles */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="flex items-center justify-between rounded-xl border bg-secondary/30 p-4">
                <div className="pr-3">
                  <p className="text-sm font-medium">Drop Invalid Events</p>
                  <p className="text-xs text-muted-foreground">
                    Halt malformed events before transformation
                  </p>
                </div>
                <Switch
                  checked={draft.dropInvalidEvents}
                  onCheckedChange={(checked) =>
                    setDraft({ ...draft, dropInvalidEvents: checked })
                  }
                />
              </div>

              <div className="flex items-center justify-between rounded-xl border bg-secondary/30 p-4">
                <div className="pr-3">
                  <p className="text-sm font-medium">Anonymize User IDs</p>
                  <p className="text-xs text-muted-foreground">
                    SHA-256 hash user identifiers in transformation
                  </p>
                </div>
                <Switch
                  checked={draft.anonymizeUserId}
                  onCheckedChange={(checked) =>
                    setDraft({ ...draft, anonymizeUserId: checked })
                  }
                />
              </div>

              <div className="flex items-center justify-between rounded-xl border bg-secondary/30 p-4">
                <div className="pr-3">
                  <p className="text-sm font-medium">Enrich Event Payload</p>
                  <p className="text-xs text-muted-foreground">
                    Compute value tiers and scoring metadata
                  </p>
                </div>
                <Switch
                  checked={draft.enrichMetadata}
                  onCheckedChange={(checked) =>
                    setDraft({ ...draft, enrichMetadata: checked })
                  }
                />
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
