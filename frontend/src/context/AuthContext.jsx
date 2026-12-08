import { createContext, useContext, useState, useEffect } from 'react';
import api from '../api/client';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem('society_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('society_token'));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('society_token')));

  const saveSession = (nextToken, nextUser) => {
    localStorage.setItem('society_token', nextToken);
    localStorage.setItem('society_user', JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
  };

  const updateUserState = (nextUser) => {
    localStorage.setItem('society_user', JSON.stringify(nextUser));
    setUser(nextUser);
  };

  const refreshUser = async () => {
    try {
      const res = await api.get('/auth/me');
      if (res.success && res.user) {
        const normalized = {
          ...res.user,
          id: res.user._id || res.user.id,
          blockName: res.user.block?.name || res.user.blockName || null,
        };
        updateUserState(normalized);
        return normalized;
      }
    } catch {
      // Token may be invalid
    } finally {
      setLoading(false);
    }
    return null;
  };

  useEffect(() => {
    if (token) {
      refreshUser();
    } else {
      setLoading(false);
    }
  }, []);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    if (res.success) {
      saveSession(res.token, res.user);
    }
    return res;
  };

  const register = async (payload) => {
    const res = await api.post('/auth/register', payload);
    if (res.success) {
      saveSession(res.token, res.user);
    }
    return res;
  };

  const logout = () => {
    localStorage.removeItem('society_token');
    localStorage.removeItem('society_user');
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(token && user),
        login,
        register,
        logout,
        refreshUser,
        updateUserState,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
