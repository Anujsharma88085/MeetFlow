import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [workspace, setWorkspace] = useState(null);
  const [workspaces, setWorkspaces] = useState([]);
  const [loading, setLoading] = useState(true);

  const applyAuthData = useCallback((data) => {
    setUser(data?.user || null);
    setWorkspace(data?.workspace || null);
    setWorkspaces(data?.workspaces || []);
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await api.get('/auth/me');
      applyAuthData(res.data.data);
      return res.data.data;
    } catch {
      applyAuthData(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, [applyAuthData]);

  useEffect(() => {
    refreshAuth();
  }, [refreshAuth]);

  const register = async (payload) => {
    const res = await api.post('/auth/register', payload);
    applyAuthData(res.data.data);
    return res.data.data;
  };

  const login = async (payload) => {
    const res = await api.post('/auth/login', payload);
    applyAuthData(res.data.data);
    return res.data.data;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      applyAuthData(null);
    }
  };

  const switchWorkspace = async (workspaceId) => {
    const res = await api.post('/workspaces/switch', { workspaceId });
    const updated = res.data.data.workspace;
    setWorkspace({
      id: updated.id,
      name: updated.name,
      owner: updated.owner?._id || updated.owner,
      role: updated.role,
      memberCount: updated.members?.length || 1,
    });
    return updated;
  };

  const updateWorkspaceNameLocal = (name) => {
    setWorkspace((prev) => (prev ? { ...prev, name } : prev));
    setWorkspaces((prev) =>
      prev.map((ws) => (ws.id === workspace?.id ? { ...ws, name } : ws))
    );
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        workspace,
        workspaces,
        loading,
        isAuthenticated: Boolean(user),
        isOwner: workspace?.role === 'OWNER',
        register,
        login,
        logout,
        refreshAuth,
        switchWorkspace,
        updateWorkspaceNameLocal,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
