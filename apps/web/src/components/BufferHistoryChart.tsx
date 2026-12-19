import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatIstTime, type RiskEvaluation } from '@fog-mode/shared';

interface BufferHistoryChartProps {
  evaluations: RiskEvaluation[];
  safetyMargin: number;
}

/**
 * P1 Risk history chart showing conservative & best-case buffers over time
 * with 0m (missed) and +safetyMargin threshold lines.
 */
export function BufferHistoryChart({ evaluations, safetyMargin }: BufferHistoryChartProps) {
  const data = evaluations.slice(-24).map((e, idx) => ({
    time: formatIstTime(e.evaluatedAtUtc),
    idx,
    conservative: e.conservativeBufferMinutes,
    nominal: e.nominalBufferMinutes,
    best: e.bestBufferMinutes,
    confidence: e.confidence,
  }));

  if (data.length < 2) {
    return (
      <div className="flex h-40 items-center justify-center rounded-xl border border-dashed border-borderline text-xs text-steel">
        Collecting evaluations for buffer trend chart…
      </div>
    );
  }

  return (
    <div className="h-52 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(91,107,124,0.2)" />
          <XAxis
            dataKey="time"
            tick={{ fontSize: 10, fill: '#5B6B7C' }}
            minTickGap={24}
          />
          <YAxis tick={{ fontSize: 10, fill: '#5B6B7C' }} unit="m" />
          <Tooltip
            contentStyle={{
              backgroundColor: 'rgba(14,27,44,0.94)',
              border: 'none',
              borderRadius: 10,
              fontSize: 11,
              color: '#F5F7FA',
            }}
          />
          <ReferenceLine y={0} stroke="#D64045" strokeDasharray="4 3" label={{ value: '0m miss', fill: '#D64045', fontSize: 10, position: 'insideTopRight' }} />
          <ReferenceLine y={safetyMargin} stroke="#1F9D63" strokeDasharray="4 3" label={{ value: `+${safetyMargin}m safe`, fill: '#1F9D63', fontSize: 10, position: 'insideTopRight' }} />
          <Line
            type="monotone"
            dataKey="best"
            name="Best buffer (m)"
            stroke="#1F9D63"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="nominal"
            name="Nominal (m)"
            stroke="#2F6FDE"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="conservative"
            name="Conservative (m)"
            stroke="#D64045"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
