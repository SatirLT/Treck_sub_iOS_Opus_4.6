import React, { useState, useEffect } from 'react';
import api from '../api/client';

const EVENT_TYPES = [
  'all', 'trial_started', 'trial_converted', 'trial_cancelled',
  'subscription_started', 'subscription_renewed', 'subscription_cancelled',
  'subscription_expired', 'subscription_refunded',
  'paywall_shown', 'paywall_closed', 'billing_issue',
];

export default function EventsPage() {
  const [events, setEvents] = useState([]);
  const [total, setTotal] = useState(0);
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadEvents();
  }, [filter, page]);

  async function loadEvents() {
    setLoading(true);
    try {
      const params = { limit: '50', offset: String(page * 50) };
      if (filter !== 'all') params.event_type = filter;

      const data = await api.getEvents(params);
      setEvents(data.events || []);
      setTotal(data.total || 0);
    } catch (err) {
      console.error('Failed to load events:', err);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <h2 style={{ fontSize: '20px', fontWeight: '600', marginBottom: '16px' }}>Events</h2>

      <div style={{ marginBottom: '16px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        {EVENT_TYPES.map(type => (
          <button
            key={type}
            onClick={() => { setFilter(type); setPage(0); }}
            style={{
              padding: '6px 12px', borderRadius: '16px', fontSize: '12px',
              border: filter === type ? '1px solid #4361ee' : '1px solid #ddd',
              backgroundColor: filter === type ? '#4361ee' : '#fff',
              color: filter === type ? '#fff' : '#555',
              cursor: 'pointer',
            }}
          >
            {type.replace(/_/g, ' ')}
          </button>
        ))}
      </div>

      <div style={{
        backgroundColor: '#fff', borderRadius: '8px',
        boxShadow: '0 1px 3px rgba(0,0,0,0.08)', overflow: 'hidden',
      }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ backgroundColor: '#fafafa' }}>
              {['Event', 'User ID', 'Product', 'Revenue', 'Country', 'Env', 'Time'].map(h => (
                <th key={h} style={thStyle}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} style={{ padding: '40px', textAlign: 'center', color: '#888' }}>Loading...</td></tr>
            ) : events.length === 0 ? (
              <tr><td colSpan={7} style={{ padding: '40px', textAlign: 'center', color: '#888' }}>No events found</td></tr>
            ) : events.map(event => (
              <tr key={event.id} style={{ borderBottom: '1px solid #f0f0f0' }}>
                <td style={tdStyle}>
                  <span style={{
                    padding: '3px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: '500',
                    backgroundColor: getEventColor(event.event_type), color: '#fff',
                  }}>
                    {event.event_type}
                  </span>
                </td>
                <td style={{ ...tdStyle, fontFamily: 'monospace', fontSize: '11px' }}>
                  {event.user_id?.substring(0, 12)}...
                </td>
                <td style={tdStyle}>{event.product_id || '-'}</td>
                <td style={tdStyle}>
                  {event.price_usd ? `$${event.price_usd.toFixed(2)}` : '-'}
                </td>
                <td style={tdStyle}>{event.country_code || '-'}</td>
                <td style={tdStyle}>
                  <span style={{
                    fontSize: '11px',
                    color: event.environment === 'sandbox' ? '#f59e0b' : '#22c55e',
                  }}>
                    {event.environment}
                  </span>
                </td>
                <td style={{ ...tdStyle, fontSize: '12px', color: '#888' }}>
                  {new Date(event.timestamp).toLocaleString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {total > 50 && (
          <div style={{ padding: '12px 16px', display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #f0f0f0' }}>
            <button onClick={() => setPage(Math.max(0, page - 1))} disabled={page === 0} style={paginationBtn}>
              Previous
            </button>
            <span style={{ fontSize: '13px', color: '#888' }}>
              Page {page + 1} of {Math.ceil(total / 50)}
            </span>
            <button onClick={() => setPage(page + 1)} disabled={(page + 1) * 50 >= total} style={paginationBtn}>
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function getEventColor(type) {
  if (type.includes('started')) return '#22c55e';
  if (type.includes('converted')) return '#4361ee';
  if (type.includes('renewed')) return '#06b6d4';
  if (type.includes('cancelled') || type.includes('expired')) return '#f59e0b';
  if (type.includes('refunded')) return '#ef4444';
  if (type.includes('billing')) return '#ef4444';
  if (type.includes('paywall')) return '#8b5cf6';
  return '#888';
}

const thStyle = { padding: '10px 14px', textAlign: 'left', fontSize: '12px', color: '#888', fontWeight: '500' };
const tdStyle = { padding: '10px 14px', fontSize: '13px' };
const paginationBtn = {
  padding: '6px 16px', border: '1px solid #ddd', borderRadius: '4px',
  backgroundColor: '#fff', cursor: 'pointer', fontSize: '13px',
};
