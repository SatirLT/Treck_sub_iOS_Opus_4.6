import React, { useState } from 'react';
import api from '../api/client';

export default function LoginPage({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.login(email, password);
      onLogin();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      display: 'flex', justifyContent: 'center', alignItems: 'center',
      minHeight: '100vh', backgroundColor: '#1a1a2e',
    }}>
      <form onSubmit={handleSubmit} style={{
        backgroundColor: '#fff', padding: '40px', borderRadius: '8px',
        width: '360px', boxShadow: '0 4px 20px rgba(0,0,0,0.3)',
      }}>
        <h2 style={{ marginBottom: '8px', fontSize: '24px' }}>Treck</h2>
        <p style={{ color: '#666', marginBottom: '24px', fontSize: '14px' }}>Subscription Analytics Dashboard</p>

        {error && <div style={{
          background: '#fee', color: '#c00', padding: '10px', borderRadius: '4px',
          marginBottom: '16px', fontSize: '13px',
        }}>{error}</div>}

        <div style={{ marginBottom: '16px' }}>
          <label style={{ display: 'block', fontSize: '13px', color: '#555', marginBottom: '4px' }}>Email</label>
          <input
            type="email" value={email} onChange={(e) => setEmail(e.target.value)}
            required style={inputStyle}
          />
        </div>

        <div style={{ marginBottom: '24px' }}>
          <label style={{ display: 'block', fontSize: '13px', color: '#555', marginBottom: '4px' }}>Password</label>
          <input
            type="password" value={password} onChange={(e) => setPassword(e.target.value)}
            required style={inputStyle}
          />
        </div>

        <button type="submit" disabled={loading} style={{
          width: '100%', padding: '12px', backgroundColor: '#4361ee', color: '#fff',
          border: 'none', borderRadius: '6px', fontSize: '14px', fontWeight: '600',
          cursor: loading ? 'not-allowed' : 'pointer', opacity: loading ? 0.7 : 1,
        }}>
          {loading ? 'Logging in...' : 'Login'}
        </button>
      </form>
    </div>
  );
}

const inputStyle = {
  width: '100%', padding: '10px 12px', border: '1px solid #ddd',
  borderRadius: '6px', fontSize: '14px', outline: 'none',
};
