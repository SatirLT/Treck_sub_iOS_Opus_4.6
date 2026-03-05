import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Link, useLocation } from 'react-router-dom';
import api from './api/client';
import OverviewPage from './pages/OverviewPage';
import EventsPage from './pages/EventsPage';
import UsersPage from './pages/UsersPage';
import ProductsPage from './pages/ProductsPage';
import TrackersPage from './pages/TrackersPage';
import LoginPage from './pages/LoginPage';

function App() {
  const [isAuth, setIsAuth] = useState(!!localStorage.getItem('treck_token'));

  const handleLogin = () => setIsAuth(true);
  const handleLogout = () => {
    api.clearToken();
    setIsAuth(false);
  };

  if (!isAuth) {
    return <LoginPage onLogin={handleLogin} />;
  }

  return (
    <BrowserRouter>
      <div style={{ display: 'flex', minHeight: '100vh' }}>
        <Sidebar onLogout={handleLogout} />
        <main style={{ flex: 1, padding: '24px', backgroundColor: '#f5f7fa' }}>
          <Routes>
            <Route path="/" element={<OverviewPage />} />
            <Route path="/events" element={<EventsPage />} />
            <Route path="/users" element={<UsersPage />} />
            <Route path="/products" element={<ProductsPage />} />
            <Route path="/trackers" element={<TrackersPage />} />
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}

function Sidebar({ onLogout }) {
  const location = useLocation();

  const links = [
    { path: '/', label: 'Overview', icon: '\u2302' },
    { path: '/events', label: 'Events', icon: '\u26A1' },
    { path: '/users', label: 'Users', icon: '\u263A' },
    { path: '/products', label: 'Products', icon: '\u2606' },
    { path: '/trackers', label: 'Trackers', icon: '\u2699' },
  ];

  return (
    <nav style={{
      width: '220px',
      backgroundColor: '#1a1a2e',
      color: '#fff',
      padding: '20px 0',
      display: 'flex',
      flexDirection: 'column',
    }}>
      <div style={{ padding: '0 20px', marginBottom: '32px' }}>
        <h1 style={{ fontSize: '20px', fontWeight: '700' }}>Treck</h1>
        <p style={{ fontSize: '12px', color: '#888', marginTop: '4px' }}>Subscription Analytics</p>
      </div>

      {links.map(link => (
        <Link
          key={link.path}
          to={link.path}
          style={{
            padding: '12px 20px',
            color: location.pathname === link.path ? '#fff' : '#888',
            textDecoration: 'none',
            backgroundColor: location.pathname === link.path ? '#16213e' : 'transparent',
            borderLeft: location.pathname === link.path ? '3px solid #4361ee' : '3px solid transparent',
            fontSize: '14px',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
          }}
        >
          <span>{link.icon}</span> {link.label}
        </Link>
      ))}

      <div style={{ marginTop: 'auto', padding: '20px' }}>
        <button
          onClick={onLogout}
          style={{
            background: 'none',
            border: '1px solid #333',
            color: '#888',
            padding: '8px 16px',
            borderRadius: '4px',
            cursor: 'pointer',
            width: '100%',
            fontSize: '13px',
          }}
        >
          Logout
        </button>
      </div>
    </nav>
  );
}

export default App;
