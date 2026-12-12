import axios from 'axios';

const api = axios.create({
  baseURL: 'https://society-management-2-0.onrender.com/api',
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('society_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const message = error.response?.data?.message || error.message || 'Request failed';
    if (error.response?.status === 401) {
      const path = window.location.pathname;
      if (path !== '/login' && path !== '/register' && path !== '/') {
        localStorage.removeItem('society_token');
        localStorage.removeItem('society_user');
        window.location.href = '/login';
      }
    }
    return Promise.reject(new Error(message));
  }
);

export const formatCurrency = (val) => {
  const num = Number(val || 0);
  return `₹${num.toLocaleString('en-IN')}`;
};

export const formatDate = (dateStr) => {
  if (!dateStr) return 'N/A';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

export default api;
