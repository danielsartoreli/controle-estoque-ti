import React, { useState } from "react";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid } from "recharts";
import { CAT_COLORS } from "../../hooks/useInventory";
import { 
  TrendingUp, 
  Package, 
  ExternalLink, 
  Wrench, 
  CircleDollarSign, 
  Users, 
  Boxes, 
  Building2, 
  DollarSign
} from "lucide-react";

export function MetricsDashboard({ 
  total = 0, 
  emEstoque = 0, 
  saidas = 0, 
  emManutencao = 0, 
  custoManutencao = 0,
  valorTotalInventario = 0,
  valorEmEstoque = 0,
  valorEmSaida = 0,
  valorEmManutencao = 0,
  byCat = [],
  byCatFinanceiro = [],
  byDeptFinanceiro = [],
  colaboradoresAtivosCount = 0,
  mediaPorColaborador = 0,
  equipDistribution = [], 
  setFilterCat, 
  setView, 
  showToast 
}) {
  const [categoryViewMode, setCategoryViewMode] = useState("valor"); // "valor" ou "qtd"

  const formatBRL = (val) => {
    return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(val || 0);
  };

  const kpis = [
    { 
      label: "Patrimônio Total da TI", 
      val: formatBRL(valorTotalInventario), 
      subLabel: `${total} ativos totais inventariados`,
      color: "text-emerald-500", 
      bg: "bg-emerald-500/10", 
      icon: <CircleDollarSign size={22} /> 
    },
    { 
      label: "Capital Alocado em Campo", 
      val: formatBRL(valorEmSaida), 
      subLabel: `${saidas} ativos com ${colaboradoresAtivosCount} colaboradores`,
      color: "text-blue-500", 
      bg: "bg-blue-500/10", 
      icon: <Users size={22} /> 
    },
    { 
      label: "Capital no Almoxarifado", 
      val: formatBRL(valorEmEstoque), 
      subLabel: `${emEstoque} ativos disponíveis para entrega`,
      color: "text-amber-500", 
      bg: "bg-amber-500/10", 
      icon: <Boxes size={22} /> 
    },
    { 
      label: "Custo com Manutenções", 
      val: formatBRL(custoManutencao || 0), 
      subLabel: `${emManutencao} ativo(s) em assistência`,
      color: "text-rose-500", 
      bg: "bg-rose-500/10", 
      icon: <Wrench size={22} /> 
    },
  ];

  const activeCatData = categoryViewMode === "valor" ? byCatFinanceiro : byCat;
  const totalCatVal = byCatFinanceiro.reduce((acc, c) => acc + (c.value || 0), 0) || 1;
  const totalCatQtd = byCat.reduce((acc, c) => acc + (c.value || 0), 0) || 1;

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-borderLight">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
              Gestão Patrimonial & Financeira
            </span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-textMain mt-1">Dashboard Executivo</h1>
          <p className="text-textMuted mt-0.5">Visão consolidada de patrimônio, capital alocado e inventário de TI.</p>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={() => setView("colaboradores")}
            className="btn-secondary flex items-center gap-2 text-sm"
          >
            <Users size={16} /> Ver Colaboradores
          </button>
          <button 
            onClick={() => setView("inventario")}
            className="btn-primary flex items-center gap-2 text-sm"
          >
            <Package size={16} /> Ver Inventário
          </button>
        </div>
      </header>

      {/* KPI Financeiro Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {kpis.map((kpi, idx) => (
          <div key={idx} className="glass-card p-6 flex flex-col relative overflow-hidden group hover:-translate-y-1 hover:shadow-xl hover:shadow-primary/10 hover:border-primary transition-all duration-300 cursor-default">
            <div className={`absolute top-0 right-0 w-24 h-24 ${kpi.bg} rounded-full blur-2xl -mr-8 -mt-8 opacity-50 group-hover:opacity-100 transition-opacity`} />
            <div className="flex justify-between items-start mb-4 relative z-10">
              <span className="text-xs font-semibold text-textMuted uppercase tracking-wider">{kpi.label}</span>
              <div className={`p-2 rounded-xl ${kpi.bg} ${kpi.color}`}>
                {kpi.icon}
              </div>
            </div>
            <span className={`text-3xl font-extrabold tracking-tight ${kpi.color} relative z-10 truncate`} title={kpi.val}>
              {kpi.val}
            </span>
            {kpi.subLabel && (
              <span className={`text-xs font-medium mt-2 text-textMuted relative z-10`}>{kpi.subLabel}</span>
            )}
          </div>
        ))}
      </div>

      {/* Faixa de Métricas Operacionais e Médias por Colaborador */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 p-5 rounded-2xl bg-surface/80 border border-borderLight shadow-sm">
        <div className="flex flex-col">
          <span className="text-xs text-textMuted uppercase font-semibold">Média por Kit Ativo</span>
          <span className="text-xl font-bold text-textMain mt-1">
            {formatBRL(mediaPorColaborador)}
          </span>
          <span className="text-[11px] text-textMuted">{colaboradoresAtivosCount} colaboradores com ativos</span>
        </div>
        <div className="flex flex-col">
          <span className="text-xs text-textMuted uppercase font-semibold">Taxa em Campo (Uso)</span>
          <span className="text-xl font-bold text-blue-500 mt-1">
            {total > 0 ? ((saidas / total) * 100).toFixed(0) : 0}% dos ativos
          </span>
          <span className="text-[11px] text-textMuted">{saidas} de {total} unidades em uso</span>
        </div>
        <div className="flex flex-col">
          <span className="text-xs text-textMuted uppercase font-semibold">Taxa em Almoxarifado</span>
          <span className="text-xl font-bold text-amber-500 mt-1">
            {total > 0 ? ((emEstoque / total) * 100).toFixed(0) : 0}% disponível
          </span>
          <span className="text-[11px] text-textMuted">{emEstoque} de {total} unidades livres</span>
        </div>
        <div className="flex flex-col">
          <span className="text-xs text-textMuted uppercase font-semibold">Capital em Manutenção</span>
          <span className="text-xl font-bold text-rose-500 mt-1">
            {formatBRL(valorEmManutencao)}
          </span>
          <span className="text-[11px] text-textMuted">{emManutencao} equipamento(s) em assistência</span>
        </div>
      </div>

      {/* Seção de Gráficos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Gráfico 1: Distribuição por Categoria com Alternância R$ vs Qtd */}
        <div className="glass-card p-6 flex flex-col hover:shadow-lg transition-all duration-300">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
            <div>
              <h2 className="text-lg font-bold text-textMain">Distribuição por Categoria</h2>
              <p className="text-xs text-textMuted mt-0.5">
                {categoryViewMode === "valor" ? "Participação no valor total do patrimônio" : "Contagem de unidades por categoria"}
              </p>
            </div>
            
            {/* Toggle Valor vs Qtd */}
            <div className="flex bg-surfaceHover p-1 rounded-xl w-fit border border-borderLight self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setCategoryViewMode("valor")}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                  categoryViewMode === "valor"
                    ? "bg-primary text-white shadow-sm"
                    : "text-textMuted hover:text-textMain"
                }`}
              >
                Valor (R$)
              </button>
              <button
                type="button"
                onClick={() => setCategoryViewMode("qtd")}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                  categoryViewMode === "qtd"
                    ? "bg-primary text-white shadow-sm"
                    : "text-textMuted hover:text-textMain"
                }`}
              >
                Quantidade
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie 
                  data={activeCatData} 
                  dataKey="value" 
                  nameKey="name" 
                  cx="50%" 
                  cy="50%" 
                  outerRadius={100} 
                  innerRadius={60} 
                  paddingAngle={4}
                  stroke="none"
                  className="cursor-pointer focus:outline-none"
                  onClick={(data) => {
                    if (data && data.name) {
                      setFilterCat(data.name);
                      setView("inventario");
                      showToast(`Filtrando por ${data.name}`);
                    }
                  }}
                >
                  {activeCatData.map(e => (
                    <Cell key={e.name} fill={CAT_COLORS[e.name] || "#64748b"} className="hover:opacity-80 transition-opacity" />
                  ))}
                </Pie>
                <Tooltip 
                  formatter={(value, name) => {
                    if (categoryViewMode === "valor") {
                      const pct = ((Number(value) / totalCatVal) * 100).toFixed(1);
                      return [`${formatBRL(value)} (${pct}%)`, name];
                    }
                    const pct = ((Number(value) / totalCatQtd) * 100).toFixed(0);
                    return [`${value} unidades (${pct}%)`, name];
                  }}
                  contentStyle={{ background: "#0B0F19", border: "1px solid #1e293b", borderRadius: "8px", color: "#f8fafc", boxShadow: "0 10px 15px -3px rgba(0,0,0,0.5)" }}
                  itemStyle={{ color: "#e2e8f0" }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          {/* Legenda de Categorias com Valores */}
          <div className="flex flex-wrap gap-2 mt-4 pt-3 border-t border-borderLight/50">
            {activeCatData.map(e => {
              const pct = categoryViewMode === "valor"
                ? ((e.value / totalCatVal) * 100).toFixed(1)
                : ((e.value / totalCatQtd) * 100).toFixed(0);
              return (
                <button 
                  key={e.name}
                  onClick={() => { setFilterCat(e.name); setView("inventario"); }}
                  className="flex items-center gap-2 text-xs font-medium text-textMuted hover:text-textMain transition-colors bg-surfaceHover px-3 py-1.5 rounded-xl border border-borderLight hover:border-textMuted"
                >
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: CAT_COLORS[e.name] || "#64748b" }} />
                  <span>{e.name}:</span>
                  <span className="font-bold text-textMain">
                    {categoryViewMode === "valor" ? formatBRL(e.value) : `${e.value} un`}
                  </span>
                  <span className="text-[10px] text-textMuted/80">({pct}%)</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Gráfico 2: Alocação de Capital por Departamento */}
        <div className="glass-card p-6 flex flex-col hover:shadow-lg transition-all duration-300">
          <div className="flex justify-between items-end mb-6">
            <div>
              <h2 className="text-lg font-bold text-textMain flex items-center gap-2">
                <Building2 size={18} className="text-blue-500" />
                Capital Alocado por Departamento
              </h2>
              <p className="text-xs text-textMuted mt-0.5">Setores com maior valor em equipamentos sob custódia</p>
            </div>
            <span className="text-xs text-textMuted bg-surfaceHover px-2 py-1 rounded">Em Campo</span>
          </div>

          {byDeptFinanceiro.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-sm text-textMuted py-12">
              <Building2 size={32} className="text-textMuted/40 mb-2" />
              Nenhum departamento com ativos em saída no momento.
            </div>
          ) : (
            <div className="flex-1 min-h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byDeptFinanceiro} layout="vertical" barSize={16} margin={{ left: 10, right: 30, bottom: 5, top: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b55" horizontal={false} />
                  <XAxis 
                    type="number" 
                    tick={{ fill: "#64748b", fontSize: 11 }} 
                    axisLine={false} 
                    tickLine={false}
                    tickFormatter={(val) => `R$ ${(val / 1000).toFixed(0)}k`}
                  />
                  <YAxis 
                    type="category" 
                    dataKey="name" 
                    tick={{ fill: "#94a3b8", fontSize: 11 }} 
                    width={130} 
                    axisLine={false} 
                    tickLine={false}
                    tickFormatter={(value) => value.length > 18 ? value.substring(0, 16) + '...' : value}
                  />
                  <Tooltip 
                    cursor={{ fill: "rgba(255,255,255,0.03)" }}
                    formatter={(val) => [formatBRL(val), "Capital Alocado"]}
                    contentStyle={{ background: "#0B0F19", border: "1px solid #1e293b", borderRadius: "8px", color: "#f8fafc" }} 
                  />
                  <Bar 
                    dataKey="value" 
                    name="Valor Total" 
                    radius={[0, 4, 4, 0]} 
                    className="cursor-pointer hover:opacity-80 transition-opacity"
                  >
                    {byDeptFinanceiro.map((v, i) => <Cell key={i} fill={`hsl(215, 85%, ${60 - i * 4}%)`} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Gráfico 3: Top Ativos Disponíveis no Almoxarifado */}
      <div className="glass-card p-6 flex flex-col hover:shadow-lg transition-all duration-300">
        <div className="flex justify-between items-end mb-6">
          <div>
            <h2 className="text-lg font-bold text-textMain flex items-center gap-2">
              <Boxes size={18} className="text-amber-500" />
              Top Ativos em Almoxarifado (Estoque Disponível)
            </h2>
            <p className="text-xs text-textMuted mt-0.5">Modelos com maior volume livre para entrega imediata</p>
          </div>
          <span className="text-xs text-textMuted bg-surfaceHover px-2 py-1 rounded">Disponíveis</span>
        </div>
        
        {equipDistribution.length === 0 ? (
          <div className="text-center py-8 text-sm text-textMuted">
            Nenhum ativo no almoxarifado no momento.
          </div>
        ) : (
          <div className="min-h-[220px]">
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={equipDistribution} layout="vertical" barSize={16} margin={{ left: 10, right: 20, bottom: 5, top: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b55" horizontal={false} />
                <XAxis type="number" tick={{ fill: "#64748b", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis 
                  type="category" 
                  dataKey="name" 
                  tick={{ fill: "#94a3b8", fontSize: 11 }} 
                  width={150} 
                  axisLine={false} 
                  tickLine={false}
                  tickFormatter={(value) => value.length > 22 ? value.substring(0, 20) + '...' : value}
                />
                <Tooltip 
                  cursor={{ fill: "rgba(255,255,255,0.03)" }}
                  formatter={(val) => [`${val} unidades`, "Estoque"]}
                  contentStyle={{ background: "#0B0F19", border: "1px solid #1e293b", borderRadius: "8px", color: "#f8fafc" }} 
                />
                <Bar 
                  dataKey="qty" 
                  name="Quantidade" 
                  radius={[0, 4, 4, 0]} 
                  className="cursor-pointer hover:opacity-80 transition-opacity"
                >
                  {equipDistribution.map((v, i) => <Cell key={i} fill={`hsl(38, 92%, ${55 - i * 3}%)`} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
