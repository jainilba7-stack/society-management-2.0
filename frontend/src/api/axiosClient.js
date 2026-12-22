import axios from 'axios';

const isLocalhost =
  typeof window !== 'undefined' && ['localhost', '127.0.0.1'].includes(window.location.hostname);

const axiosClient = axios.create({
  baseURL:
    import.meta.env.VITE_API_URL ||
    (isLocalhost ? 'http://localhost:5000/api' : 'https://society-management-2-0.onrender.com/api'),
});

axiosClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('society_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

axiosClient.interceptors.response.use(
  (res) => res.data,
  (err) => {
    const msg = err.response?.data?.message || err.message || 'Request failed';
    if (err.response?.status === 401 && window.location.pathname !== '/login') {
      localStorage.removeItem('society_token');
      localStorage.removeItem('society_user');
      window.location.href = '/login';
    }
    return Promise.reject(new Error(msg));
  }
);

export default axiosClient;
