import { createContext, useContext, useState } from "react";
import { api, getToken } from "./api";

const AuthContext = createContext(null);

function loadUser() {
  if (!getToken()) return null;
  try {
    return JSON.parse(localStorage.getItem("portafuse_user"));
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(loadUser);

  async function login(email, password) {
    const data = await api.login(email, password);
    localStorage.setItem("portafuse_user", JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  }

  function logout() {
    api.logout();
    localStorage.removeItem("portafuse_user");
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
