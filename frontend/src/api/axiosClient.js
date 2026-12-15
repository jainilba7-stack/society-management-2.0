import axios from 'axios';

const axiosClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'https://society-management-2-0.onrender.com/api',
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
