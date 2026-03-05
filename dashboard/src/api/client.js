const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:3000/api/v1';

class ApiClient {
  constructor() {
    this.token = localStorage.getItem('treck_token');
  }

  setToken(token) {
    this.token = token;
    localStorage.setItem('treck_token', token);
  }

  clearToken() {
    this.token = null;
    localStorage.removeItem('treck_token');
  }

  async request(path, options = {}) {
    const url = `${API_BASE}${path}`;
    const headers = {
      'Content-Type': 'application/json',
      ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
      ...options.headers,
    };

    const response = await fetch(url, { ...options, headers });

    if (response.status === 401) {
      this.clearToken();
      window.location.href = '/login';
      throw new Error('Unauthorized');
    }

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Request failed' }));
      throw new Error(error.error || 'Request failed');
    }

    return response.json();
  }

  // Auth
  async login(email, password) {
    const data = await this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    this.setToken(data.token);
    return data;
  }

  // Dashboard
  async getSummary() {
    return this.request('/dashboard/summary');
  }

  async getUsers(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this.request(`/dashboard/users?${qs}`);
  }

  async getUser(id) {
    return this.request(`/dashboard/user/${id}`);
  }

  async getTrackerConfigs() {
    return this.request('/dashboard/tracker-configs');
  }

  async saveTrackerConfig(config) {
    return this.request('/dashboard/tracker-configs', {
      method: 'POST',
      body: JSON.stringify(config),
    });
  }

  // Analytics
  async getOverview(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this.request(`/analytics/overview?${qs}`);
  }

  async getChart(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this.request(`/analytics/chart?${qs}`);
  }

  async getEvents(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this.request(`/analytics/events?${qs}`);
  }

  async getProducts() {
    return this.request('/analytics/products');
  }
}

const api = new ApiClient();
export default api;
