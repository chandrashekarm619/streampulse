import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CategoryDistributionItem } from '@/types';

const COLORS = ['#10b981', '#3b82f6', '#8b5cf6', '#06b6d4', '#6366f1', '#ec4899'];

interface CategoryDistributionChartProps {
  data: CategoryDistributionItem[];
  height?: number;
}

export const CategoryDistributionChart: React.FC<CategoryDistributionChartProps> = ({
  data,
  height = 240,
}) => {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart
        data={data}
        layout="vertical"
        margin={{ top: 4, right: 16, left: 20, bottom: 4 }}
      >
        <CartesianGrid
          strokeDasharray="3 3"
          horizontal={false}
          stroke="rgba(148,163,184,0.14)"
        />
        <XAxis
          type="number"
          tick={{ fontSize: 11, fill: '#94a3b8' }}
          tickLine={false}
          axisLine={false}
          allowDecimals={false}
        />
        <YAxis
          dataKey="category"
          type="category"
          width={102}
          tick={{ fontSize: 11, fill: '#94a3b8' }}
          tickLine={false}
          axisLine={false}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: 'hsl(var(--card))',
            borderColor: 'hsl(var(--border))',
            borderRadius: '10px',
            fontSize: '12px',
          }}
        />
        <Bar dataKey="count" name="Events" radius={[0, 6, 6, 0]} isAnimationActive={false}>
          {data.map((_, idx) => (
            <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
};
