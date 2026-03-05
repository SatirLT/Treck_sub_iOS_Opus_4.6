import React, { useState, useEffect } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';
import api from '../api/client';

export default function OverviewPage() {
  const [summary, setSummary] = useState(null);
  const [revenueChart, setRevenueChart] = useState([]);
  const [subsChart, setSubsChart] = useState([]);
  const [period, setPeriod] = useState('30');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, [period]);

  async function loadData() {
    setLoading(true);
    try {
      const from = new Date(Date.now() - parseInt(period) * 86400000).toISOString().substring(0, 10);
      const to = new Date().toISOString().substring(0, 10);

      const [summaryData, revenueData, trialsData] = await Promise.all([
        api.getSummary(),
        api.getChart({ from, to, metric: 'revenue_usd' }),
        api.getChart({ from, to, metric: 'new_trials' }),
      ]);

      setSummary(summaryData);
      setRevenueChart(revenueData.data || []);
      setSubsChart(trialsData.data || []);
    } catch (err) {
      console.error('Failed to load overview:', err);
    } finally {
      setLoading(false);
    }
  }

  if (loading) return <div style={{ padding: '40px', color: '#888' }}>Loading...</div>;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <h2 style={{ fontSize: '20px', fontWeight: '600' }}>Overview</h2>
        <select value={period} onChange={(e) => setPeriod(e.target.value)} style={selectStyle}>
          <option value="7">Last 7 days</option>
          <option value="30">Last 30 days</option>
          <option value="90">Last 90 days</option>
        </select>
      </div>

      {/* Metric Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', marginBottom: '24px' }}>
        <MetricCard title="MRR" value={`$${(summary?.mrr || 0).toFixed(2)}`} />
        <MetricCard
          title="Revenue (30d)"
          value={`$${(summary?.total_revenue_30d || 0).toFixed(2)}`}
          change={summary?.revenue_change_pct}
        />
        <MetricCard title="Active Subscriptions" value={summary?.active_subscriptions || 0} />
        <MetricCard title="Events Today" value={summary?.today_events || 0} />
      </div>

      {/* Charts */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
        <div style={cardStyle}>
          <h3 style={chartTitle}>Revenue</h3>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={revenueChart}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
              <XAxis dataKey="date" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip />
              <Line type="monotone" dataKey="value" stroke="#4361ee" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div style={cardStyle}>
          <h3 style={chartTitle}>New Trials</h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={subsChart}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
              <XAxis dataKey="date" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="value" fill="#22c55e" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

function MetricCard({ title, value, change }) {
  return (
    <div style={cardStyle}>
      <p style={{ fontSize: '13px', color: '#888', marginBottom: '8px' }}>{title}</p>
      <p style={{ fontSize: '28px', fontWeight: '700' }}>{value}</p>
      {change !== undefined && (
        <p style={{ fontSize: '13px', color: change >= 0 ? '#22c55e' : '#ef4444', marginTop: '4px' }}>
          {change >= 0 ? '+' : ''}{change}%
        </p>
      )}
    </div>
  );
}

const cardStyle = {
  backgroundColor: '#fff', padding: '20px', borderRadius: '8px',
  boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
};

const chartTitle = { fontSize: '14px', fontWeight: '600', marginBottom: '16px' };

const selectStyle = {
  padding: '8px 12px', borderRadius: '6px', border: '1px solid #ddd',
  fontSize: '13px', outline: 'none', cursor: 'pointer',
};
