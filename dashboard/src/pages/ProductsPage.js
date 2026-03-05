import React, { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import api from '../api/client';

export default function ProductsPage() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadProducts();
  }, []);

  async function loadProducts() {
    try {
      const data = await api.getProducts();
      setProducts(data.products || []);
    } catch (err) {
      console.error('Failed to load products:', err);
    } finally {
      setLoading(false);
    }
  }

  if (loading) return <div style={{ padding: '40px', color: '#888' }}>Loading...</div>;

  return (
    <div>
      <h2 style={{ fontSize: '20px', fontWeight: '600', marginBottom: '24px' }}>Products</h2>

      {products.length > 0 && (
        <div style={cardStyle}>
          <h3 style={{ fontSize: '14px', fontWeight: '600', marginBottom: '16px' }}>Revenue by Product</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={products}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
              <XAxis dataKey="product_id" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="total_revenue" fill="#4361ee" radius={[4, 4, 0, 0]} name="Revenue ($)" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      <div style={{ ...cardStyle, marginTop: '16px' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ backgroundColor: '#fafafa' }}>
              {['Product ID', 'Users', 'Subscriptions', 'Trials', 'Conversions', 'Conv. Rate', 'Revenue'].map(h => (
                <th key={h} style={thStyle}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {products.length === 0 ? (
              <tr><td colSpan={7} style={{ padding: '40px', textAlign: 'center', color: '#888' }}>No products yet</td></tr>
            ) : products.map(product => {
              const convRate = product.total_trials > 0
                ? ((product.total_conversions / product.total_trials) * 100).toFixed(1)
                : '0.0';
              return (
                <tr key={product.product_id} style={{ borderBottom: '1px solid #f0f0f0' }}>
                  <td style={{ ...tdStyle, fontFamily: 'monospace', fontWeight: '500' }}>{product.product_id}</td>
                  <td style={tdStyle}>{product.total_users}</td>
                  <td style={tdStyle}>{product.total_starts}</td>
                  <td style={tdStyle}>{product.total_trials}</td>
                  <td style={tdStyle}>{product.total_conversions}</td>
                  <td style={tdStyle}>
                    <span style={{ color: parseFloat(convRate) > 20 ? '#22c55e' : '#f59e0b' }}>
                      {convRate}%
                    </span>
                  </td>
                  <td style={{ ...tdStyle, fontWeight: '600' }}>${(product.total_revenue || 0).toFixed(2)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const cardStyle = {
  backgroundColor: '#fff', padding: '20px', borderRadius: '8px',
  boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
};
const thStyle = { padding: '10px 14px', textAlign: 'left', fontSize: '12px', color: '#888', fontWeight: '500' };
const tdStyle = { padding: '10px 14px', fontSize: '13px' };
