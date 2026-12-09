import { useEffect, useState } from "react";
import { AuthContext } from "./authContextInstance";
import { TOKEN_KEY, USER_KEY } from "../services/api";
import {
  fetchCurrentUser,
  loginUser,
  registerUser,
} from "../services/authService";

const readStoredUser = () => {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(() => readStoredUser());
  const [authLoading, setAuthLoading] = useState(() =>
    Boolean(localStorage.getItem(TOKEN_KEY)),
  );

  const clearSession = () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
  };

  const persistSession = (newToken, newUser) => {
    localStorage.setItem(TOKEN_KEY, newToken);
    localStorage.setItem(USER_KEY, JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
  };

  useEffect(() => {
    const handleUnauthorized = () => {
      clearSession();
    };
    window.addEventListener("wordwise:unauthorized", handleUnauthorized);
    return () =>
      window.removeEventListener("wordwise:unauthorized", handleUnauthorized);
  }, []);

  useEffect(() => {
    let active = true;

    const verifySession = async () => {
      const savedToken = localStorage.getItem(TOKEN_KEY);
      if (!savedToken) {
        if (active) setAuthLoading(false);
        return;
      }

      try {
        const res = await fetchCurrentUser();
        if (active && res.success && res.user) {
          localStorage.setItem(USER_KEY, JSON.stringify(res.user));
          setUser(res.user);
        } else if (active) {
          clearSession();
        }
      } catch {
        if (active) {
          clearSession();
        }
      } finally {
        if (active) {
          setAuthLoading(false);
        }
      }
    };

    verifySession();

    return () => {
      active = false;
    };
  }, []);

  const login = async (credentials) => {
    const res = await loginUser(credentials);
    if (res.success && res.token && res.user) {
      persistSession(res.token, res.user);
    }
    return res;
  };

  const register = async (userData) => {
    const res = await registerUser(userData);
    if (res.success && res.token && res.user) {
      persistSession(res.token, res.user);
    }
    return res;
  };

  const logout = () => {
    clearSession();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        authLoading,
        isAuthenticated: Boolean(user && token),
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
