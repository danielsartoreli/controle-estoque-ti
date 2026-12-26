import { useState } from "react";
import { Lock, User } from "lucide-react";

export function LoginView({ auth }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    const res = await auth.login(username, password);
    if (!res.success) {
      setError(res.message);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4 font-sans text-textMain selection:bg-primary/30">
      <div className="w-full max-w-md">
        <div className="flex justify-center mb-10">
          <img src="/stockos-logo-light.svg" alt="StockOS" width={220} height={56} className="h-14 w-auto object-contain logo-light" />
          <img src="/stockos-logo-dark.svg" alt="StockOS" width={220} height={56} className="h-14 w-auto object-contain logo-dark" />
        </div>
        
        <div className="glass-card p-8 animate-in fade-in zoom-in-95 duration-500 shadow-2xl">
          <div className="text-center mb-8">
            <h1 className="text-2xl font-bold text-textMain tracking-tight">Acesso ao Sistema</h1>
            <p className="text-sm text-textMuted mt-2">Faça login para gerenciar o inventário.</p>
          </div>

          {error && (
            <div className="mb-6 p-3 bg-rose-500/10 border border-rose-500/20 rounded-lg text-sm text-rose-500 font-medium text-center animate-in shake">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-textMuted mb-1.5">Usuário</label>
              <div className="relative">
                <User size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-textMuted" />
                <input 
                  type="text" 
                  autoFocus
                  required
                  value={username}
                  onChange={e => setUsername(e.target.value)}
                  className="input-modern w-full pl-10 py-2.5 bg-surface/50"
                  placeholder="Seu usuário"
                />
              </div>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-textMuted mb-1.5">Senha</label>
              <div className="relative">
                <Lock size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-textMuted" />
                <input 
                  type="password" 
                  required
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="input-modern w-full pl-10 py-2.5 bg-surface/50"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <button 
              type="submit"
              className="w-full btn-primary py-3 flex justify-center mt-2 shadow-lg hover:shadow-primary/25"
            >
              Entrar
            </button>
          </form>
        </div>
        
        <footer className="mt-8 flex flex-col items-center gap-4">
          <p className="text-center text-xs text-textMuted">
            © {new Date().getFullYear()} StockOS. Todos os direitos reservados.
          </p>
          <img
            src="/assinatura-daniel-araya-transparente.png"
            alt="Developed by Daniel Araya"
            width={280}
            height={48}
            className="h-12 w-[280px] max-w-full object-cover object-center"
          />
        </footer>
      </div>
    </div>
  );
}
