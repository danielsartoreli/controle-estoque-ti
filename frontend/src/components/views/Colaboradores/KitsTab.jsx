import React, { useMemo, useState } from "react";
import { Users, Building2, Search, ChevronRight, Layers } from "lucide-react";

export function KitsTab({ items, inventory, onSelectColab }) {
  const [search, setSearch] = useState("");

  // Group by destinatario
  const colaboradores = useMemo(() => {
    const groups = {};
    const saidas = items.filter(i => i.status === "SAÍDA" && i.destinatario);
    
    saidas.forEach(item => {
      const nome = item.destinatario.trim();
      if (!groups[nome]) {
        groups[nome] = {
          nome,
          departamento: item.departamento || "Sem departamento",
          itens: []
        };
      }
      if (item.departamento && groups[nome].departamento === "Sem departamento") {
        groups[nome].departamento = item.departamento;
      }
      groups[nome].itens.push(item);
    });

    return Object.values(groups)
      .filter(c => c.nome.toLowerCase().includes(search.toLowerCase()) || c.departamento.toLowerCase().includes(search.toLowerCase()))
      .sort((a, b) => a.nome.localeCompare(b.nome));
  }, [items, search]);

  return (
    <div className="space-y-6">
      <div className="glass-card p-4">
        <div className="relative max-w-md">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-textMuted" />
          <input 
            type="text" 
            placeholder="Buscar por colaborador ou setor..." 
            value={search} 
            onChange={(e) => setSearch(e.target.value)}
            className="input-modern w-full pl-10"
          />
        </div>
      </div>

      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead>
              <tr className="border-b border-borderLight bg-black/[0.02]">
                <th className="px-6 py-4 font-semibold text-textMuted uppercase tracking-wider text-xs">Colaborador</th>
                <th className="px-6 py-4 font-semibold text-textMuted uppercase tracking-wider text-xs">Setor</th>
                <th className="px-6 py-4 font-semibold text-textMuted uppercase tracking-wider text-xs">Tamanho do Kit</th>
                <th className="px-6 py-4 font-semibold text-textMuted uppercase tracking-wider text-xs text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borderLight/50">
              {colaboradores.length === 0 ? (
                <tr>
                  <td colSpan="4" className="px-6 py-12 text-center text-textMuted">
                    Nenhum colaborador encontrado.
                  </td>
                </tr>
              ) : (
                colaboradores.map(colab => (
                  <tr 
                    key={colab.nome}
                    onClick={() => onSelectColab(colab)}
                    className="hover:bg-black/[0.03] transition-colors cursor-pointer group"
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-brand/10 text-brand flex items-center justify-center shrink-0">
                          <Users size={14} />
                        </div>
                        <div className="font-semibold text-textMain">{colab.nome}</div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-1.5 text-textMuted">
                        <Building2 size={14} /> {colab.departamento}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      {(() => {
                        const valorTotal = colab.itens.reduce((acc, it) => acc + (Number(it.valorCompra) || 0), 0);
                        return (
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="flex items-center gap-1.5 text-primary font-medium bg-primary/10 px-2.5 py-1 rounded-full text-xs">
                              <Layers size={14} />
                              {colab.itens.length} {colab.itens.length === 1 ? 'ativo' : 'ativos'}
                            </span>
                            {valorTotal > 0 && (
                              <span className="text-emerald-600 font-semibold bg-emerald-500/10 px-2.5 py-1 rounded-full text-xs">
                                {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valorTotal)}
                              </span>
                            )}
                          </div>
                        );
                      })()}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end text-textMuted group-hover:text-brand transition-colors">
                        <span className="text-xs mr-2 opacity-0 group-hover:opacity-100 transition-opacity">Ver Perfil</span>
                        <ChevronRight size={18} />
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
