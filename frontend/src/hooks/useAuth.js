import { useState, useEffect } from "react";
import { apiFetch } from "../utils/apiFetch";

const API_URL = "/api";

export function useAuth() {
  const [users, setUsers] = useState([]);
  const [currentUser, setCurrentUser] = useState(() => {
    const local = localStorage.getItem("stockos_current_user");
    return local ? JSON.parse(local) : null;
  });

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem("stockos_current_user", JSON.stringify(currentUser));
    } else {
      localStorage.removeItem("stockos_current_user");
    }
  }, [currentUser]);

  useEffect(() => {
    if (currentUser) {
      fetchUsers();
    }
  }, [currentUser]);

  const fetchUsers = async () => {
    try {
      const res = await apiFetch(`${API_URL}/users`);
      if (res.ok) {
        const data = await res.json();
        setUsers(data);
      }
    } catch (e) {
      console.error("Erro ao buscar usuários", e);
    }
  };

  const login = async (username, password) => {
    try {
      const res = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password })
      });
      const data = await res.json();
      
      if (data.success) {
        setCurrentUser({ ...data.user, token: data.token });
        return { success: true };
      }
      return { success: false, message: data.message };
    } catch (e) {
      return { success: false, message: "Erro de conexão com o servidor." };
    }
  };

  const logout = () => {
    setCurrentUser(null);
  };

  const addUser = async (userData) => {
    try {
      const res = await apiFetch(`${API_URL}/users`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(userData)
      });
      const data = await res.json();
      if (data.success) {
        fetchUsers();
        return { success: true };
      }
      return { success: false, message: data.message };
    } catch (e) {
      return { success: false, message: "Erro de conexão." };
    }
  };

  const removeUser = async (id) => {
    if (id === currentUser?.id) {
      return { success: false, message: "Você não pode excluir o seu próprio usuário logado." };
    }
    try {
      const res = await apiFetch(`${API_URL}/users/${id}`, { method: "DELETE" });
      if (res.ok) {
        fetchUsers();
        return { success: true };
      }
      return { success: false, message: "Erro ao deletar." };
    } catch (e) {
      return { success: false, message: "Erro de conexão." };
    }
  };

  const resetPassword = async (id, newPassword) => {
    try {
      const res = await apiFetch(`${API_URL}/users/${id}/reset`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword })
      });
      if (res.ok) {
        return { success: true };
      }
      return { success: false, message: "Erro ao resetar senha." };
    } catch (e) {
      return { success: false, message: "Erro de conexão." };
    }
  };

  return {
    users,
    currentUser,
    login,
    logout,
    addUser,
    removeUser,
    resetPassword
  };
}
