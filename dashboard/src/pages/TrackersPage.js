import React, { useState, useEffect } from 'react';
import api from '../api/client';

const TRACKER_TYPES = ['adjust', 'appsflyer', 'facebook', 'tiktok', 'webhook'];

const EVENT_TYPES = [
  'trial_started', 'trial_converted', 'trial_cancelled', 'trial_expired',
  'subscription_started', 'subscription_renewed', 'subscription_cancelled',
  'subscription_expired', 'subscription_refunded',
  'intro_started', 'intro_converted', 'intro_expired',
  'promo_started', 'promo_converted',
  'non_renewing_purchase', 'billing_issue', 'autorenew_enabled', 'autorenew_disabled',
];

export default function TrackersPage() {
  const [configs, setConfigs] = useState([]);
  const [editing, setEditing] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadConfigs();
  }, []);

  async function loadConfigs() {
    try {
      const data = await api.getTrackerConfigs();
      setConfigs(data.configs || []);
    } catch (err) {
      console.error('Failed to load tracker configs:', err);
    } finally {
      setLoading(false);
    }
  }

  function startNew() {
    setEditing({
      tracker_name: 'webhook',
      enabled: true,
      config: {},
      event_mappings: {},
      filters: {},
    });
  }

  async function save() {
    if (!editing) return;
    try {
      await api.saveTrackerConfig(editing);
      setEditing(null);
      loadConfigs();
    } catch (err) {
      console.error('Failed to save:', err);
    }
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <h2 style={{ fontSize: '20px', fontWeight: '600' }}>Tracker Integrations</h2>
        <button onClick={startNew} style={primaryBtn}>Add Tracker</button>
      </div>

      <p style={{ color: '#888', fontSize: '13px', marginBottom: '20px' }}>
        Configure where subscription events are forwarded. Similar to Apphud Connection Builder.
      </p>

      {/* Existing configs */}
      <div style={{ display: 'grid', gap: '12px', marginBottom: '24px' }}>
        {configs.map(config => (
          <div key={config.id} style={cardStyle}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <span style={{
                  padding: '3px 10px', borderRadius: '4px', fontSize: '12px', fontWeight: '600',
                  backgroundColor: config.enabled ? '#dcfce7' : '#f3f4f6',
                  color: config.enabled ? '#16a34a' : '#888',
                }}>{config.tracker_name}</span>
                <span style={{ fontSize: '12px', color: '#888', marginLeft: '12px' }}>
                  {config.enabled ? 'Active' : 'Disabled'}
                </span>
              </div>
              <button
                onClick={() => {
                  setEditing({
                    ...config,
                    config: JSON.parse(config.config || '{}'),
                    event_mappings: JSON.parse(config.event_mappings || '{}'),
                    filters: JSON.parse(config.filters || '{}'),
                  });
                }}
                style={{ ...primaryBtn, padding: '6px 14px', fontSize: '12px' }}
              >
                Edit
              </button>
            </div>
          </div>
        ))}

        {configs.length === 0 && !loading && (
          <div style={{ ...cardStyle, textAlign: 'center', color: '#888', padding: '40px' }}>
            No trackers configured yet. Click "Add Tracker" to get started.
          </div>
        )}
      </div>

      {/* Editor */}
      {editing && (
        <div style={{ ...cardStyle, borderLeft: '3px solid #4361ee' }}>
          <h3 style={{ fontSize: '15px', fontWeight: '600', marginBottom: '16px' }}>
            {editing.id ? 'Edit Tracker' : 'New Tracker'}
          </h3>

          <div style={{ marginBottom: '12px' }}>
            <label style={labelStyle}>Tracker Type</label>
            <select
              value={editing.tracker_name}
              onChange={(e) => setEditing({ ...editing, tracker_name: e.target.value })}
              style={inputStyle}
            >
              {TRACKER_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>

          <div style={{ marginBottom: '12px' }}>
            <label style={labelStyle}>Enabled</label>
            <input
              type="checkbox"
              checked={editing.enabled}
              onChange={(e) => setEditing({ ...editing, enabled: e.target.checked })}
            />
          </div>

          {/* Tracker-specific config */}
          <div style={{ marginBottom: '12px' }}>
            <label style={labelStyle}>Configuration (JSON)</label>
            <textarea
              value={JSON.stringify(editing.config, null, 2)}
              onChange={(e) => {
                try {
                  setEditing({ ...editing, config: JSON.parse(e.target.value) });
                } catch {}
              }}
              style={{ ...inputStyle, height: '100px', fontFamily: 'monospace', fontSize: '12px' }}
            />
            <p style={{ fontSize: '11px', color: '#888', marginTop: '4px' }}>
              {editing.tracker_name === 'adjust' && 'Keys: app_token, event_tokens (object)'}
              {editing.tracker_name === 'appsflyer' && 'Keys: dev_key, app_id'}
              {editing.tracker_name === 'facebook' && 'Keys: pixel_id, access_token'}
              {editing.tracker_name === 'tiktok' && 'Keys: pixel_id, access_token'}
              {editing.tracker_name === 'webhook' && 'Keys: url, headers (object), payload_template (object)'}
            </p>
          </div>

          {/* Event mappings */}
          <div style={{ marginBottom: '12px' }}>
            <label style={labelStyle}>Event Mappings</label>
            <p style={{ fontSize: '11px', color: '#888', marginBottom: '8px' }}>
              Map internal events to tracker event names. Only mapped events will be forwarded.
            </p>
            <div style={{ maxHeight: '200px', overflowY: 'auto' }}>
              {EVENT_TYPES.map(eventType => (
                <div key={eventType} style={{ display: 'flex', gap: '8px', marginBottom: '4px', alignItems: 'center' }}>
                  <span style={{ fontSize: '12px', width: '200px', color: '#555' }}>{eventType}</span>
                  <input
                    type="text"
                    placeholder="Mapped name (leave empty to skip)"
                    value={editing.event_mappings[eventType] || ''}
                    onChange={(e) => {
                      const mappings = { ...editing.event_mappings };
                      if (e.target.value) {
                        mappings[eventType] = e.target.value;
                      } else {
                        delete mappings[eventType];
                      }
                      setEditing({ ...editing, event_mappings: mappings });
                    }}
                    style={{ ...inputStyle, flex: 1, padding: '4px 8px', fontSize: '12px' }}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Filters */}
          <div style={{ marginBottom: '16px' }}>
            <label style={labelStyle}>Filters (JSON)</label>
            <textarea
              value={JSON.stringify(editing.filters, null, 2)}
              onChange={(e) => {
                try {
                  setEditing({ ...editing, filters: JSON.parse(e.target.value) });
                } catch {}
              }}
              style={{ ...inputStyle, height: '80px', fontFamily: 'monospace', fontSize: '12px' }}
            />
            <p style={{ fontSize: '11px', color: '#888', marginTop: '4px' }}>
              Available: skip_sandbox, environment, product_ids (array), countries (array), require_idfa, min_revenue_usd, durations (array)
            </p>
          </div>

          <div style={{ display: 'flex', gap: '8px' }}>
            <button onClick={save} style={primaryBtn}>Save</button>
            <button onClick={() => setEditing(null)} style={{ ...primaryBtn, backgroundColor: '#888' }}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}

const cardStyle = {
  backgroundColor: '#fff', padding: '16px', borderRadius: '8px',
  boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
};
const primaryBtn = {
  padding: '8px 20px', backgroundColor: '#4361ee', color: '#fff',
  border: 'none', borderRadius: '6px', fontSize: '13px', fontWeight: '500', cursor: 'pointer',
};
const labelStyle = { display: 'block', fontSize: '13px', color: '#555', marginBottom: '4px', fontWeight: '500' };
const inputStyle = {
  width: '100%', padding: '8px 10px', border: '1px solid #ddd',
  borderRadius: '4px', fontSize: '13px',
};
