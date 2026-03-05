import React, { useState, useEffect } from 'react';
import api from '../api/client';

export default function UsersPage() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState(null);
  const [userDetail, setUserDetail] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadUsers();
  }, [search]);

  async function loadUsers() {
    setLoading(true);
    try {
      const params = { limit: '50' };
      if (search) params.search = search;
      const data = await api.getUsers(params);
      setUsers(data.users || []);
    } catch (err) {
      console.error('Failed to load users:', err);
    } finally {
      setLoading(false);
    }
  }

  async function loadUserDetail(userId) {
    try {
      const data = await api.getUser(userId);
      setUserDetail(data);
      setSelectedUser(userId);
    } catch (err) {
      console.error('Failed to load user:', err);
    }
  }

  return (
    <div>
      <h2 style={{ fontSize: '20px', fontWeight: '600', marginBottom: '16px' }}>Users</h2>

      <input
        type="text"
        placeholder="Search by user ID..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        style={{
          width: '300px', padding: '8px 12px', border: '1px solid #ddd',
          borderRadius: '6px', fontSize: '13px', marginBottom: '16px',
        }}
      />

      <div style={{ display: 'flex', gap: '16px' }}>
        <div style={{ flex: 1 }}>
          <div style={cardStyle}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ backgroundColor: '#fafafa' }}>
                  {['User ID', 'Country', 'Active Subs', 'Revenue', 'Last Seen'].map(h => (
                    <th key={h} style={thStyle}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={5} style={{ padding: '40px', textAlign: 'center', color: '#888' }}>Loading...</td></tr>
                ) : users.map(user => (
                  <tr
                    key={user.id}
                    onClick={() => loadUserDetail(user.id)}
                    style={{
                      borderBottom: '1px solid #f0f0f0', cursor: 'pointer',
                      backgroundColor: selectedUser === user.id ? '#f0f4ff' : 'transparent',
                    }}
                  >
                    <td style={{ ...tdStyle, fontFamily: 'monospace', fontSize: '11px' }}>
                      {user.id.substring(0, 16)}...
                    </td>
                    <td style={tdStyle}>{user.country_code || '-'}</td>
                    <td style={tdStyle}>{user.active_subs}</td>
                    <td style={tdStyle}>${(user.total_revenue_usd || 0).toFixed(2)}</td>
                    <td style={{ ...tdStyle, fontSize: '12px', color: '#888' }}>
                      {user.last_seen_at ? new Date(user.last_seen_at).toLocaleDateString() : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {userDetail && (
          <div style={{ width: '400px' }}>
            <div style={cardStyle}>
              <h3 style={{ fontSize: '14px', fontWeight: '600', marginBottom: '12px' }}>User Details</h3>
              <DetailRow label="ID" value={userDetail.user?.id} />
              <DetailRow label="Country" value={userDetail.user?.country_code} />
              <DetailRow label="Device" value={userDetail.user?.device_model} />
              <DetailRow label="App Version" value={userDetail.user?.app_version} />
              <DetailRow label="Total Revenue" value={`$${(userDetail.user?.total_revenue_usd || 0).toFixed(2)}`} />
              <DetailRow label="First Seen" value={userDetail.user?.first_seen_at} />

              <h4 style={{ fontSize: '13px', fontWeight: '600', margin: '16px 0 8px' }}>Subscriptions</h4>
              {(userDetail.subscriptions || []).map(sub => (
                <div key={sub.id} style={{ padding: '8px', backgroundColor: '#f5f7fa', borderRadius: '4px', marginBottom: '8px', fontSize: '12px' }}>
                  <div><strong>{sub.product_id}</strong></div>
                  <div style={{ color: sub.status === 'active' ? '#22c55e' : '#888' }}>{sub.status}</div>
                  <div style={{ color: '#888' }}>Revenue: ${(sub.total_revenue_usd || 0).toFixed(2)}</div>
                </div>
              ))}

              <h4 style={{ fontSize: '13px', fontWeight: '600', margin: '16px 0 8px' }}>Recent Events</h4>
              {(userDetail.events || []).slice(0, 10).map(event => (
                <div key={event.id} style={{ padding: '6px 0', borderBottom: '1px solid #f0f0f0', fontSize: '12px' }}>
                  <span style={{
                    padding: '2px 6px', borderRadius: '3px', fontSize: '10px',
                    backgroundColor: '#4361ee', color: '#fff', marginRight: '8px',
                  }}>{event.event_type}</span>
                  <span style={{ color: '#888' }}>
                    {new Date(event.timestamp).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function DetailRow({ label, value }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', fontSize: '12px' }}>
      <span style={{ color: '#888' }}>{label}</span>
      <span style={{ fontFamily: 'monospace' }}>{value || '-'}</span>
    </div>
  );
}

const cardStyle = {
  backgroundColor: '#fff', padding: '16px', borderRadius: '8px',
  boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
};
const thStyle = { padding: '10px 14px', textAlign: 'left', fontSize: '12px', color: '#888', fontWeight: '500' };
const tdStyle = { padding: '10px 14px', fontSize: '13px' };
