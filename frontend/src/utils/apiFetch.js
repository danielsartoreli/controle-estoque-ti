export async function apiFetch(url, options = {}) {
  const local = localStorage.getItem("stockos_current_user");
  let token = null;
  if (local) {
    try {
      const user = JSON.parse(local);
      if (user && user.token) {
        token = user.token;
      }
    } catch (e) {
      console.error("Erro ao ler user do localStorage", e);
    }
  }

  const headers = {
    "Content-Type": "application/json",
    ...options.headers,
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });

  if (res.status === 401 || res.status === 403) {
    if (!url.includes('/auth/login')) {
       localStorage.removeItem("stockos_current_user");
       if (token) {
           window.location.reload();
       }
    }
  }

  return res;
}
