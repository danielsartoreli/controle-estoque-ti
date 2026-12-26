import { useState, useEffect } from "react";
import { apiFetch } from "../utils/apiFetch";
import { getSerialNumberForCategory } from "../utils/categoryUtils";
export const today = () => {
  const d = new Date();
  return d.toLocaleDateString("pt-BR") + " " + d.toLocaleTimeString("pt-BR", { hour: '2-digit', minute: '2-digit' });
};

export const CAT_COLORS = {
  "Impressoras": "#1e81f0", "Periféricos": "#00859d", "Notebooks": "#4a984c", "Celulares": "#009986",
  "VOIP": "#7b80fa", "Monitores": "#9f3cb5", "Coletor": "#848484", "Coletores": "#848484"
};

export const fmtDate = (d) => d ? new Date(d).toLocaleDateString("pt-BR") : "—";

export const API_URL = "/api";

export function useInventory(currentUser) {
  const [items, setItems] = useState([]);
  const [apiKey, setApiKey] = useState("");
  const [aiModel, setAiModel] = useState("");
  const [toasts, setToasts] = useState([]);
  const [custoManutencao, setCustoManutencao] = useState(0);

  useEffect(() => {
    if (currentUser) {
      fetchItems();
      fetchSettings();
      fetchManutencoesStats();
    }
  }, [currentUser]);

  const fetchItems = async () => {
    try {
      const res = await apiFetch(`${API_URL}/inventory`);
      if (res.ok) {
        const data = await res.json();
        setItems(data);
      }
    } catch (e) {
      console.error("Erro ao buscar inventário", e);
    }
  };

  const fetchSettings = async () => {
    try {
      const res = await apiFetch(`${API_URL}/settings`);
      if (res.ok) {
        const data = await res.json();
        setApiKey(data.apiKeyMasked || "");
        setAiModel(data.aiModel || "nvidia/nemotron-4-340b-instruct");
      }
    } catch (e) {
      console.error("Erro ao buscar configurações", e);
    }
  };

  const fetchManutencoesStats = async () => {
    try {
      const res = await apiFetch(`${API_URL}/inventory/manutencoes/stats`);
      if (res.ok) {
        const data = await res.json();
        setCustoManutencao(data.totalCusto || 0);
      }
    } catch (e) {
      console.error("Erro ao buscar estatísticas de manutenção", e);
    }
  };

  const saveSettings = async (key, model) => {
    try {
      const res = await apiFetch(`${API_URL}/settings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey: key, aiModel: model })
      });
      if (res.ok) {
        const data = await res.json();
        setApiKey(data.apiKeyMasked || "");
        setAiModel(data.aiModel || model);
      }
    } catch (e) {
      console.error("Erro ao salvar configurações", e);
    }
  };

  const showToast = (message, type = "success") => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3000);
  };

  const adicionarItem = async (form, setModal, setForm) => {
    const qty = parseInt(form.quantidade) || 1;
    const itemsToCreate = [];

    for (let i = 0; i < qty; i++) {
      itemsToCreate.push({
        equipamento: form.equipamento,
        categoria: form.categoria,
        modelo: form.modelo,
        ns: getSerialNumberForCategory(form.categoria, form.ns),
        status: "ESTOQUE",
        destinatario: null,
        dataSaida: null,
        dataCadastro: today(),
        valorCompra: form.valorCompra ? parseFloat(form.valorCompra) : null,
        nfe: form.nfe || null,
        dataCompra: form.dataCompra || null,
        garantia: form.garantia || null
      });
    }

    try {
      let res;
      if (qty === 1) {
        res = await apiFetch(`${API_URL}/inventory`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(itemsToCreate[0])
        });
      } else {
        res = await apiFetch(`${API_URL}/inventory/bulk`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items: itemsToCreate })
        });
      }

      if (res.ok) {
        fetchItems();
        setModal(false);
        setForm({ equipamento: "", categoria: "Periféricos", modelo: "", ns: "", quantidade: 1 });
        showToast(qty > 1 ? `${qty} itens adicionados com sucesso!` : "Item adicionado com sucesso!");
      } else {
        showToast("Erro ao adicionar", "error");
      }
    } catch (e) {
      showToast("Erro de conexão ao adicionar", "error");
    }
  };

  const salvarEdicao = async (modal, form, setModal) => {
    try {
      const payload = {
        equipamento: form.equipamento,
        categoria: form.categoria,
        modelo: form.modelo,
        ns: getSerialNumberForCategory(form.categoria, form.ns),
        valorCompra: form.valorCompra ? parseFloat(form.valorCompra) : null,
        nfe: form.nfe || null,
        dataCompra: form.dataCompra || null,
        garantia: form.garantia || null
      };
      if (form.ip !== undefined) payload.ip = form.ip;
      if (form.filial !== undefined) payload.filial = form.filial;
      if (form.departamento !== undefined) payload.departamento = form.departamento;

      const res = await apiFetch(`${API_URL}/inventory/${modal.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        fetchItems();
        setModal(null);
        showToast("Item atualizado!");
      } else {
        showToast("Erro ao atualizar", "error");
      }
    } catch (e) {
      showToast("Erro de conexão", "error");
    }
  };

  const deletarItem = async (id) => {
    try {
      const res = await apiFetch(`${API_URL}/inventory/${id}`, { method: "DELETE" });
      if (res.ok) {
        fetchItems();
        showToast("Item removido do sistema.");
      } else {
        showToast("Erro ao excluir", "error");
      }
    } catch (e) {
      showToast("Erro de conexão", "error");
    }
  };

  const registrarSaida = async (modal, form, setModal, setForm) => {
    if (!form.destinatario) return;
    try {
      const res = await apiFetch(`${API_URL}/inventory/${modal.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "SAÍDA",
          destinatario: form.destinatario,
          departamento: form.departamento,
          observacao: form.observacao,
          dataSaida: today()
        })
      });
      if (res.ok) {
        fetchItems();
        setModal(null);
        setForm({ destinatario: "", departamento: "", observacao: "" });
        showToast("Saída registrada!");
      } else {
        showToast("Erro ao registrar saída", "error");
      }
    } catch (e) {
      showToast("Erro de conexão", "error");
    }
  };

  const registrarSaidaLote = async (selectedIds, form, onSuccess) => {
    if (!form.destinatario || selectedIds.length === 0) return;
    try {
      const res = await apiFetch(`${API_URL}/inventory/checkout/bulk`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemIds: selectedIds,
          destinatario: form.destinatario,
          departamento: form.departamento,
          observacao: form.observacao,
          dataSaida: today()
        })
      });
      const data = await res.json().catch(() => null);

      if (!res.ok) {
        throw new Error(data?.message || "Não foi possível registrar a saída em lote.");
      }

      fetchItems();
      onSuccess();
      showToast(`Saída de ${data?.count ?? selectedIds.length} itens registrada!`);
    } catch (e) {
      showToast(e.message || "Erro de conexão", "error");
    }
  };

  const registrarSaidaGlobal = async (form, setModal, setForm) => {
    if (!form.itemId || !form.destinatario) return;
    try {
      const res = await apiFetch(`${API_URL}/inventory/${form.itemId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "SAÍDA",
          destinatario: form.destinatario,
          departamento: form.departamento,
          observacao: form.observacao,
          dataSaida: today()
        })
      });
      if (res.ok) {
        fetchItems();
        setModal(false);
        setForm({ itemId: "", destinatario: "", departamento: "", observacao: "", dataSaida: "" });
        showToast("Saída registrada com sucesso!");
      } else {
        showToast("Erro ao registrar saída", "error");
      }
    } catch (e) {
      showToast("Erro de conexão", "error");
    }
  };

  const devolverItem = async (id, onSuccess = () => {}) => {
    try {
      const res = await apiFetch(`${API_URL}/inventory/${id}/return`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dataRetorno: new Date().toLocaleDateString("pt-BR")
        })
      });
      if (res.ok) {
        fetchItems();
        onSuccess();
        showToast("Item devolvido ao estoque com sucesso!");
      }
    } catch (e) {
      showToast("Erro de conexão", "error");
    }
  };

  const trocarItem = async ({ currentItemId, newItemId, motivo, dataTroca }, onSuccess = () => {}) => {
    try {
      const res = await apiFetch(`${API_URL}/inventory/swap`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentItemId, newItemId, motivo, dataTroca })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        await fetchItems();
        onSuccess(data.result);
        showToast("Equipamento substituído com sucesso!");
        return { success: true, result: data.result };
      } else {
        showToast(data.message || "Erro ao trocar equipamento", "error");
        return { success: false, message: data.message };
      }
    } catch (e) {
      showToast("Erro de conexão ao trocar equipamento", "error");
      return { success: false, message: e.message };
    }
  };

  const enviarParaManutencao = async (modal, form, setModal, setForm) => {
    if (!form.fornecedor || !form.defeito || !form.dataEnvio) {
      showToast("Preencha todos os campos obrigatórios", "error");
      return;
    }
    try {
      const res = await apiFetch(`${API_URL}/inventory/${modal.id}/manutencao`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form)
      });
      
      const data = await res.json();
      if (res.ok) {
        fetchItems();
        setModal(null);
        setForm({ fornecedor: "", defeito: "", dataEnvio: "", previsaoRetorno: "" });
        showToast("Equipamento enviado para manutenção!");
      } else {
        showToast(data.message || "Erro ao registrar manutenção", "error");
      }
    } catch (e) {
      showToast("Erro de conexão", "error");
    }
  };

  const retornarManutencao = async (modal, form, setModal, setForm) => {
    if (!form.dataRetorno) {
      showToast("A data de retorno é obrigatória", "error");
      return;
    }
    try {
      const res = await apiFetch(`${API_URL}/inventory/${modal.id}/manutencao/return`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form)
      });
      
      const data = await res.json();
      if (res.ok) {
        fetchItems();
        fetchManutencoesStats();
        setModal(null);
        setForm({ dataRetorno: "", custo: "", resolvido: true });
        showToast("Retorno de manutenção registrado!");
      } else {
        showToast(data.message || "Erro ao retornar de manutenção", "error");
      }
    } catch (e) {
      showToast("Erro de conexão", "error");
    }
  };

  const editarTransferencia = async (id, data, onSuccess) => {
    try {
      const res = await apiFetch(`${API_URL}/transfers/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data)
      });
      if (res.ok) {
        fetchItems();
        if (onSuccess) onSuccess();
        showToast("Movimentação atualizada com sucesso!");
      }
    } catch (e) {
      showToast("Erro de conexão", "error");
    }
  };

  const deletarTransferencia = async (id, onSuccess) => {
    try {
      const res = await apiFetch(`${API_URL}/transfers/${id}`, {
        method: "DELETE"
      });
      if (res.ok) {
        fetchItems();
        if (onSuccess) onSuccess();
        showToast("Registro excluído com sucesso!");
      }
    } catch (e) {
      showToast("Erro de conexão", "error");
    }
  };

  const editarColaborador = async (data, onSuccess) => {
    try {
      const res = await apiFetch(`${API_URL}/colaboradores/update`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data)
      });
      if (res.ok) {
        fetchItems();
        if (onSuccess) onSuccess();
        showToast("Dados do colaborador atualizados!");
      }
    } catch (e) {
      showToast("Erro de conexão", "error");
    }
  };

  const getFilteredItems = (cat, status, search) => {
    return items.filter(item => {
      const matchCat = cat === "Todos" || item.categoria === cat;
      const matchStatus = status === "Todos" || item.status === status;
      const matchSearch = item.equipamento.toLowerCase().includes(search.toLowerCase()) || 
                          item.ns.toLowerCase().includes(search.toLowerCase());
      return matchCat && matchStatus && matchSearch;
    });
  };

  // Metricas Quantitativas
  const total = items.length;
  const emEstoque = items.filter(i => i.status === "ESTOQUE").length;
  const saidas = items.filter(i => i.status === "SAÍDA").length;
  const emManutencao = items.filter(i => i.status === "MANUTENÇÃO").length;
  const byCat = Object.entries(items.reduce((acc, curr) => {
    acc[curr.categoria] = (acc[curr.categoria] || 0) + 1;
    return acc;
  }, {})).map(([name, value]) => ({ name, value }));

  const equipDistribution = Object.entries(items.reduce((acc, curr) => {
    if (curr.status === "ESTOQUE") {
      acc[curr.equipamento] = (acc[curr.equipamento] || 0) + 1;
    }
    return acc;
  }, {}))
    .map(([name, qty]) => ({ name, qty }))
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 8);

  // Metricas Financeiras e Patrimoniais
  const valorTotalInventario = items.reduce((acc, i) => acc + (Number(i.valorCompra) || 0), 0);
  const valorEmEstoque = items.filter(i => i.status === "ESTOQUE").reduce((acc, i) => acc + (Number(i.valorCompra) || 0), 0);
  const valorEmSaida = items.filter(i => i.status === "SAÍDA").reduce((acc, i) => acc + (Number(i.valorCompra) || 0), 0);
  const valorEmManutencao = items.filter(i => i.status === "MANUTENÇÃO").reduce((acc, i) => acc + (Number(i.valorCompra) || 0), 0);

  const byCatFinanceiro = Object.entries(items.reduce((acc, curr) => {
    acc[curr.categoria] = (acc[curr.categoria] || 0) + (Number(curr.valorCompra) || 0);
    return acc;
  }, {}))
    .map(([name, value]) => ({ name, value: Number(value.toFixed(2)) }))
    .sort((a, b) => b.value - a.value);

  const byDeptFinanceiro = Object.entries(items.reduce((acc, curr) => {
    if (curr.status === "SAÍDA" && curr.departamento) {
      const dept = curr.departamento.trim();
      acc[dept] = (acc[dept] || 0) + (Number(curr.valorCompra) || 0);
    }
    return acc;
  }, {}))
    .map(([name, value]) => ({ name, value: Number(value.toFixed(2)) }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 8);

  const colaboradoresAtivos = [...new Set(items.filter(i => i.status === "SAÍDA" && i.destinatario).map(i => i.destinatario.trim()))];
  const mediaPorColaborador = colaboradoresAtivos.length > 0
    ? valorEmSaida / colaboradoresAtivos.length
    : 0;

  return {
    items,
    apiKey,
    aiModel,
    saveSettings,
    toasts,
    showToast,
    getFilteredItems,
    adicionarItem,
    salvarEdicao,
    deletarItem,
    registrarSaida,
    registrarSaidaLote,
    registrarSaidaGlobal,
    devolverItem,
    trocarItem,
    editarTransferencia,
    deletarTransferencia,
    editarColaborador,
    total,
    emEstoque,
    saidas,
    emManutencao,
    custoManutencao,
    valorTotalInventario,
    valorEmEstoque,
    valorEmSaida,
    valorEmManutencao,
    byCatFinanceiro,
    byDeptFinanceiro,
    colaboradoresAtivosCount: colaboradoresAtivos.length,
    mediaPorColaborador,
    enviarParaManutencao,
    retornarManutencao,
    byCat,
    equipDistribution
  };
}
