import React from 'react';
import {
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';

interface SuccessFailureChartProps {
  processed: number;
  failed: number;
  filtered: number;
  height?: number;
}

export const SuccessFailureChart: React.FC<SuccessFailureChartProps> = ({
  processed,
  failed,
  filtered,
  height = 240,
}) => {
  const data = [
    { name: 'Processed', value: processed, color: '#10b981' },
    { name: 'Filtered', value: filtered, color: '#f59e0b' },
    { name: 'Failed', value: failed, color: '#f43f5e' },
  ].filter((d) => d.value > 0);

  if (data.length === 0) {
    return (
      <div
        className="flex items-center justify-center text-xs text-muted-foreground"
        style={{ height }}
      >
        Waiting for processed events...
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Pie
          data={data}
          dataKey="value"
          nameKey="name"
          cx="50%"
          cy="48%"
          innerRadius={56}
          outerRadius={82}
          paddingAngle={3}
          isAnimationActive={false}
        >
          {data.map((entry, idx) => (
            <Cell key={idx} fill={entry.color} stroke="transparent" />
          ))}
        </Pie>
        <Tooltip
          contentStyle={{
            backgroundColor: 'hsl(var(--card))',
            borderColor: 'hsl(var(--border))',
            borderRadius: '10px',
            fontSize: '12px',
          }}
        />
        <Legend wrapperStyle={{ fontSize: '12px' }} />
      </PieChart>
    </ResponsiveContainer>
  );
};
