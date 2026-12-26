import { apiFetch } from "../../utils/apiFetch";
import { KeyRound, Eye, EyeOff, Save, Users, UserPlus, Trash2, KeySquare, X, Check, Upload, Receipt, RefreshCw, Sparkles } from "lucide-react";
import { useState } from "react";
import { CAT_COLORS } from "../../hooks/useInventory";

export function SettingsView({ apiKey, aiModel, saveSettings, showToast, auth, inventory }) {
  const [keyInput, setKeyInput] = useState(apiKey);
  const [modelInput, setModelInput] = useState(aiModel || "nvidia/nemotron-4-340b-instruct");
  const [showKey, setShowKey] = useState(false);
  const [showUserModal, setShowUserModal] = useState(false);
  const [showNfeModal, setShowNfeModal] = useState(false);
  const [nfeJsonText, setNfeJsonText] = useState("");
  const [isImportingNfe, setIsImportingNfe] = useState(false);
  const [nfeResult, setNfeResult] = useState(null);
  const [isFixingPrices, setIsFixingPrices] = useState(false);
  
  const [newUser, setNewUser] = useState({ 
    nome: "", 
    username: "", 
    password: "", 
    role: "user",
    permissions: { visualizar: true, registrar: true, gerenciar: true } 
  });

  const [resetId, setResetId] = useState(null);
  const [newPassword, setNewPassword] = useState("");

  const handleSaveSettings = (e) => {
    e.preventDefault();
    saveSettings(keyInput, modelInput);
    showToast("Configurações salvas com sucesso!");
  };

  const handleAddUser = async (e) => {
    e.preventDefault();
    if (!newUser.nome || !newUser.username || !newUser.password) {
      showToast("Preencha todos os campos do usuário.", "error");
      return;
    }
    const res = await auth.addUser(newUser);
    if (res.success) {
      showToast(`Usuário ${newUser.username} criado com sucesso!`);
      setNewUser({ 
        nome: "", username: "", password: "", role: "user",
        permissions: { visualizar: true, registrar: true, gerenciar: true }
      });
      setShowUserModal(false);
    } else {
      showToast(res.message, "error");
    }
  };

  const handleDeleteUser = async (id) => {
    if(confirm("Tem certeza que deseja remover este usuário? O acesso dele será revogado imediatamente.")) {
      const res = await auth.removeUser(id);
      if (res.success) {
        showToast("Usuário removido.");
      } else {
        showToast(res.message, "error");
      }
    }
  };

  const handleResetPassword = async () => {
    if (!newPassword) return;
    const res = await auth.resetPassword(resetId, newPassword);
    if (res.success) {
      showToast("Senha redefinida com sucesso!");
      setResetId(null);
      setNewPassword("");
    }
  };

  const handleCSVImport = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    try {
      showToast("Lendo arquivo...");
      let data = [];
      
      // Checar tipo de arquivo
      if (file.name.endsWith(".xlsx") || file.name.endsWith(".xls")) {
        const { read, utils } = await import("xlsx");
        const arrayBuffer = await file.arrayBuffer();
        const workbook = read(arrayBuffer, { type: "array" });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        data = utils.sheet_to_json(worksheet, { header: 1 });
      } else {
        const Papa = (await import("papaparse")).default;
        data = await new Promise((resolve, reject) => {
          Papa.parse(file, {
            skipEmptyLines: true,
            complete: (results) => resolve(results.data),
            error: (err) => reject(err)
          });
        });
      }

      if (data.length <= 1) throw new Error("Sem dados.");
      const headers = data[0].map(h => String(h).trim().toLowerCase());
      
      const getIdx = (names) => headers.findIndex(h => names.some(n => h === n));
      const equipIdx = getIdx(["equipamento", "item", "equip", "name", "assetname"]);
      const catIdx = getIdx(["categoria", "cat", "category"]);
      const modelIdx = getIdx(["modelo", "model"]);
      const nsIdx = getIdx(["ns", "n/s", "serial", "serialnumber", "assettag", "patrimonio"]);
      const statusIdx = getIdx(["status"]);
      const destIdx = getIdx(["destinatario", "colaborador", "colab", "assigneduser"]);
      
      const legacyIdIdx = getIdx(["id"]);
      const imeiIdx = getIdx(["imei"]);
      const obsIdx = getIdx(["observacoes", "observations", "observacao"]);
      const deptIdx = getIdx(["departamento", "department", "setor"]);
      const priceIdx = getIdx(["valorcompra", "purchaseprice", "preco", "valor"]);
      const warrantyIdx = getIdx(["garantia", "warrantyexpiration", "warranty"]);
      const nfeIdx = getIdx(["nfe", "invoice_number", "nota", "invoice"]);
      const dateBuyIdx = getIdx(["datacompra", "purchasedate"]);
      
      if (equipIdx === -1 || nsIdx === -1) {
        throw new Error("Colunas obrigatórias ausentes (Equipamento, NS).");
      }
      
      const res = await apiFetch("/api/inventory");
      const items = await res.json();
      
      const newItems = [];
      const duplicateNS = [];
      
      for (let i = 1; i < data.length; i++) {
        const cols = data[i];
        if (!cols || cols.length === 0 || !cols[nsIdx]) continue;
        
        const ns = String(cols[nsIdx]).trim().toUpperCase();
        if (!ns) continue;
        
        if (items.some(item => item.ns === ns) || newItems.some(item => item.ns === ns)) {
          duplicateNS.push(ns);
          continue;
        }
        
        newItems.push({
          legacyId: legacyIdIdx !== -1 && cols[legacyIdIdx] ? Number(cols[legacyIdIdx]) : undefined,
          equipamento: String(cols[equipIdx] || ""),
          categoria: catIdx !== -1 && CAT_COLORS[cols[catIdx]] ? String(cols[catIdx]) : "Periféricos",
          modelo: modelIdx !== -1 && cols[modelIdx] ? String(cols[modelIdx]) : "",
          ns: ns,
          status: statusIdx !== -1 && String(cols[statusIdx]).toUpperCase() === "SAÍDA" ? "SAÍDA" : "ESTOQUE",
          destinatario: destIdx !== -1 && cols[destIdx] ? String(cols[destIdx]) : null,
          dataCadastro: new Date().toISOString(),
          imei: imeiIdx !== -1 && cols[imeiIdx] ? String(cols[imeiIdx]) : null,
          observacoes: obsIdx !== -1 && cols[obsIdx] ? String(cols[obsIdx]) : null,
          departamento: deptIdx !== -1 && cols[deptIdx] ? String(cols[deptIdx]) : null,
          valorCompra: priceIdx !== -1 && cols[priceIdx] ? parseFloat(cols[priceIdx]) : null,
          garantia: warrantyIdx !== -1 && cols[warrantyIdx] ? String(cols[warrantyIdx]) : null,
          nfe: nfeIdx !== -1 && cols[nfeIdx] ? String(cols[nfeIdx]) : null,
          dataCompra: dateBuyIdx !== -1 && cols[dateBuyIdx] ? String(cols[dateBuyIdx]) : null
        });
      }
      
      if (newItems.length === 0) {
        showToast("Nenhum item importado. Verifique duplicados.", "error");
      } else {
        showToast("Salvando itens no banco de dados...");
        const response = await apiFetch("/api/inventory/bulk", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items: newItems })
        });
        
        if (!response.ok) throw new Error("Erro ao salvar no servidor.");
        showToast(`${newItems.length} ativos importados para o banco de dados!`);
        if (duplicateNS.length > 0) {
          showToast(`${duplicateNS.length} números de série duplicados ignorados.`, "error");
        }
      }
    } catch (err) {
      showToast(`Erro na leitura do arquivo: ${err.message}`, "error");
    }
    e.target.value = "";
  };

  const handleTransfersImport = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    try {
      showToast("Lendo arquivo de movimentações...");
      let data = [];
      
      if (file.name.endsWith(".xlsx") || file.name.endsWith(".xls")) {
        const { read, utils } = await import("xlsx");
        const arrayBuffer = await file.arrayBuffer();
        const workbook = read(arrayBuffer, { type: "array" });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        data = utils.sheet_to_json(worksheet, { header: 1 });
      } else {
        const Papa = (await import("papaparse")).default;
        data = await new Promise((resolve, reject) => {
          Papa.parse(file, {
            skipEmptyLines: true,
            complete: (results) => resolve(results.data),
            error: (err) => reject(err)
          });
        });
      }

      if (data.length <= 1) throw new Error("Sem dados.");
      const headers = data[0].map(h => String(h).trim().toLowerCase());
      
      const getIdx = (names) => headers.findIndex(h => names.some(n => h === n));
      const legacyIdIdx = getIdx(["id"]);
      const assetIdIdx = getIdx(["assetid", "patrimonio_id"]);
      const depDateIdx = getIdx(["departuredate", "data_saida", "datasaida"]);
      const retDateIdx = getIdx(["returndate", "data_retorno", "dataretorno"]);
      const destIdx = getIdx(["destination", "destino", "departamento"]);
      const respIdx = getIdx(["responsible", "responsavel", "usuario"]);
      const statusIdx = getIdx(["status"]);
      const notesIdx = getIdx(["notes", "notas", "observacao"]);
      
      if (assetIdIdx === -1) {
        throw new Error("Coluna obrigatória ausente (assetid).");
      }
      
      const newTransfers = [];
      
      for (let i = 1; i < data.length; i++) {
        const cols = data[i];
        if (!cols || cols.length === 0 || !cols[assetIdIdx]) continue;
        
        newTransfers.push({
          legacyId: legacyIdIdx !== -1 && cols[legacyIdIdx] ? Number(cols[legacyIdIdx]) : undefined,
          itemLegacyId: Number(cols[assetIdIdx]),
          dataSaida: depDateIdx !== -1 && cols[depDateIdx] ? String(cols[depDateIdx]) : "",
          dataRetorno: retDateIdx !== -1 && cols[retDateIdx] ? String(cols[retDateIdx]) : null,
          destino: destIdx !== -1 && cols[destIdx] ? String(cols[destIdx]) : "",
          responsavel: respIdx !== -1 && cols[respIdx] ? String(cols[respIdx]) : "",
          status: statusIdx !== -1 && cols[statusIdx] ? String(cols[statusIdx]) : "ATIVO",
          notas: notesIdx !== -1 && cols[notesIdx] ? String(cols[notesIdx]) : null
        });
      }
      
      if (newTransfers.length === 0) {
        showToast("Nenhuma movimentação para importar.", "error");
      } else {
        showToast("Processando movimentações no banco de dados...");
        const response = await apiFetch("/api/transfers/bulk", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ transfers: newTransfers })
        });
        
        if (!response.ok) throw new Error("Erro ao salvar no servidor.");
        const resData = await response.json();
        showToast(`${resData.count} movimentações importadas com sucesso!`);
      }
    } catch (err) {
      showToast(`Erro na leitura do arquivo: ${err.message}`, "error");
    }
    e.target.value = "";
  };

  const handleImportNfe = async () => {
    try {
      setIsImportingNfe(true);
      setNfeResult(null);
      let payload;
      if (nfeJsonText.trim()) {
        payload = JSON.parse(nfeJsonText);
      } else {
        showToast("Cole o JSON das notas fiscais no campo de texto.", "error");
        setIsImportingNfe(false);
        return;
      }
      
      const res = await apiFetch("/api/inventory/import-nfe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      
      const data = await res.json();
      if (data.success && data.resultado) {
        setNfeResult(data.resultado);
        showToast(`Importação concluída! ${data.resultado.itensAtualizados} atualizados, ${data.resultado.itensCriados} novos criados.`);
        if (inventory?.fetchItems) inventory.fetchItems();
      } else {
        showToast(data.message || "Erro ao processar notas fiscais.", "error");
      }
    } catch (err) {
      showToast("JSON inválido: " + (err.message || "verifique a formatação"), "error");
    } finally {
      setIsImportingNfe(false);
    }
  };

  const handleFixBatchPrices = async () => {
    if (!confirm("Deseja verificar e corrigir automaticamente ativos com valores de lotes inteiros (ex: Dell Pro de R$ 18.360 para R$ 6.120 unitário, combos sem preço para R$ 120,71)? Isso recalcula e corrige os totais de kits de todos os colaboradores.")) {
      return;
    }
    try {
      setIsFixingPrices(true);
      const res = await apiFetch("/api/inventory/fix-batch-prices", {
        method: "POST"
      });
      const data = await res.json();
      if (data.success && data.resultado) {
        showToast(`Sucesso! ${data.resultado.totalCorrigidos} ativos ajustados para valores unitários reais.`);
        if (inventory?.fetchItems) inventory.fetchItems();
      } else {
        showToast(data.message || "Erro ao corrigir valores de lote.", "error");
      }
    } catch (err) {
      showToast("Erro ao conectar com o servidor: " + err.message, "error");
    } finally {
      setIsFixingPrices(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-4xl pb-20">
      <header className="pb-4 border-b border-borderLight">
        <h1 className="text-3xl font-bold tracking-tight text-textMain">Configurações</h1>
        <p className="text-textMuted mt-1">Gerencie preferências do sistema e usuários.</p>
      </header>

      {/* API Key Settings */}
      <div className="glass-card p-6">
        <div className="flex items-center gap-3 mb-6 pb-4 border-b border-borderLight">
          <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center text-primary">
            <KeyRound size={20} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-textMain">Integração com NVIDIA AI</h2>
            <p className="text-sm text-textMuted">Necessário para análise preditiva e chat assistente.</p>
          </div>
        </div>

        <form onSubmit={handleSaveSettings} className="space-y-4 max-w-2xl">
          <div>
            <label className="block text-sm font-medium text-textMuted mb-2">Chave de API (NVIDIA API Key)</label>
            <div className="relative">
              <input 
                type={showKey ? "text" : "password"} 
                className="input-modern w-full pr-12 font-mono text-sm"
                value={keyInput}
                onChange={e => setKeyInput(e.target.value)}
                placeholder="nvapi-..."
              />
              <button 
                type="button"
                onClick={() => setShowKey(!showKey)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-textMuted hover:text-textMain transition-colors"
              >
                {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-textMuted mb-2">Modelo NVIDIA a Utilizar</label>
            <select
              className="input-modern w-full text-sm"
              value={modelInput}
              onChange={e => setModelInput(e.target.value)}
            >
              <option value="nvidia/nemotron-4-340b-instruct">Nemotron 4 340B (Padrão/Geral)</option>
              <option value="meta/llama-3.1-405b-instruct">Llama 3.1 405B (Raciocínio Avançado)</option>
              <option value="meta/llama-3.1-70b-instruct">Llama 3.1 70B (Rápido)</option>
              <option value="google/gemma-2-9b-it">Gemma 2 9B (Leve/Rápido)</option>
            </select>
          </div>
          
          <div className="pt-4 flex justify-end">
            <button type="submit" className="btn-primary flex items-center gap-2">
              <Save size={16} /> Salvar Configurações
            </button>
          </div>
        </form>
      </div>

      {/* User Management Panel (Admin Only) */}
      {auth.currentUser?.role === "admin" && (
        <div className="glass-card p-6 border-l-4 border-primary">
          <div className="flex items-center justify-between mb-6 pb-4 border-b border-borderLight">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center text-primary">
                <Users size={20} />
              </div>
              <div>
                <h2 className="text-lg font-bold text-textMain">Gerenciamento de Usuários (Administrador)</h2>
                <p className="text-sm text-textMuted">Apenas administradores têm acesso a este painel.</p>
              </div>
            </div>
            <button 
              onClick={() => setShowUserModal(true)}
              className="btn-primary flex items-center gap-2"
            >
              <UserPlus size={16} /> Novo Usuário
            </button>
          </div>

          <div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {auth.users.map(u => (
                <div key={u.id} className="flex flex-col p-4 border border-borderLight rounded-xl bg-surfaceHover/50">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-lg ${u.role === 'admin' ? 'bg-primary/20 text-primary' : 'bg-surface text-textMain border border-borderLight'}`}>
                        {u.nome.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div className="font-semibold text-textMain text-sm">{u.nome}</div>
                        <div className="text-xs text-textMuted flex gap-2 mt-0.5">
                          <span>@{u.username}</span>
                          <span>•</span>
                          <span className={`uppercase text-[10px] px-1.5 rounded font-bold ${u.role === 'admin' ? 'bg-primary/10 text-primary' : 'bg-borderLight text-textMain'}`}>{u.role}</span>
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-1">
                      <button 
                        onClick={() => setResetId(resetId === u.id ? null : u.id)}
                        className="p-2 text-textMuted hover:bg-surface hover:text-primary rounded-lg transition-colors tooltip"
                        title="Resetar Senha"
                      >
                        <KeySquare size={16} />
                      </button>
                      {u.id !== auth.currentUser?.id && (
                        <button 
                          onClick={() => handleDeleteUser(u.id)}
                          className="p-2 text-rose-400 hover:bg-rose-500/10 hover:text-rose-500 rounded-lg transition-colors tooltip"
                          title="Remover Acesso"
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  </div>
                  
                  {/* Inline Reset Password Form */}
                  {resetId === u.id && (
                    <div className="mt-4 p-3 bg-surface rounded-lg border border-borderLight flex gap-2 animate-in fade-in zoom-in-95">
                      <input 
                        type="password"
                        autoFocus
                        placeholder="Nova senha para @..." 
                        className="input-modern flex-1 text-sm py-1.5"
                        value={newPassword}
                        onChange={e => setNewPassword(e.target.value)}
                      />
                      <button 
                        onClick={handleResetPassword}
                        className="px-3 bg-primary hover:bg-primaryHover text-white rounded-md text-xs font-bold transition-colors flex items-center gap-1"
                      >
                        <Check size={14} />
                      </button>
                      <button 
                        onClick={() => { setResetId(null); setNewPassword(""); }}
                        className="px-2 bg-surfaceHover text-textMuted hover:text-textMain rounded-md transition-colors"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Importação em Lote */}
      <div className="glass-card p-6 border-l-4 border-l-primary mt-6">
        <div className="flex items-center justify-between mb-6 pb-4 border-b border-borderLight">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center text-primary">
              <Upload size={20} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-textMain">Carga em Lote (Importar)</h2>
              <p className="text-sm text-textMuted">Importe planilhas (CSV, XLSX) contendo ativos e histórico.</p>
            </div>
          </div>
        </div>
        <div className="space-y-4 max-w-2xl">
          <p className="text-sm text-textMuted">
            O validador tentará encaixar todas as colunas dinamicamente (Patrimônio, NFe, Serial, etc.).
            Registros com "Número de Série" idêntico ao banco de dados serão ignorados para evitar duplicatas.
          </p>
          <div>
            <label htmlFor="csv-upload" className="btn-primary" style={{display:"inline-flex", cursor:"pointer", gap:"8px", alignItems:"center"}}>
              <Upload size={16} /> Importar Planilha
            </label>
            <input 
              id="csv-upload" 
              type="file" 
              accept=".csv, .xlsx, .xls" 
              style={{display:"none"}} 
              onChange={handleCSVImport}
            />
          </div>
          <div style={{marginTop: 20}}>
            <label htmlFor="csv-upload-transfers" className="btn-primary" style={{display:"inline-flex", cursor:"pointer", gap:"8px", alignItems:"center", background:"#3b82f6"}}>
              <Upload size={16} /> Importar Movimentações
            </label>
            <input 
              id="csv-upload-transfers" 
              type="file" 
              accept=".csv, .xlsx, .xls" 
              style={{display:"none"}} 
              onChange={handleTransfersImport}
            />
          </div>
          <div style={{marginTop: 20, display: "flex", flexWrap: "wrap", gap: "12px"}}>
            <button 
              type="button" 
              onClick={() => { setShowNfeModal(true); setNfeResult(null); }}
              className="btn-primary" 
              style={{display:"inline-flex", cursor:"pointer", gap:"8px", alignItems:"center", background:"#10b981"}}
            >
              <Receipt size={16} /> Importar Notas Fiscais (JSON)
            </button>
            <button 
              type="button" 
              onClick={handleFixBatchPrices}
              disabled={isFixingPrices}
              className="btn-primary" 
              style={{display:"inline-flex", cursor:"pointer", gap:"8px", alignItems:"center", background:"#f59e0b"}}
              title="Ajusta ativos cadastrados com o valor total da nota para o valor unitário e atribui valor a combos sem preço, corrigindo a soma dos kits dos colaboradores."
            >
              <Sparkles size={16} /> {isFixingPrices ? "Corrigindo valores..." : "Corrigir Valores de Lote para Unitário (Ajustar Kits)"}
            </button>
          </div>
        </div>
      </div>

      {/* Modal Criar Usuário */}
      {showUserModal && (
        <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-surface w-full max-w-md rounded-2xl shadow-2xl border border-borderLight flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-borderLight flex items-center justify-between bg-surfaceHover/30 rounded-t-2xl">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-primary">
                  <UserPlus size={16} />
                </div>
                <h3 className="font-bold text-lg text-textMain">Criar Novo Usuário</h3>
              </div>
              <button 
                onClick={() => setShowUserModal(false)} 
                className="p-2 text-textMuted hover:text-textMain rounded-full bg-surfaceHover hover:bg-white/10 transition-colors"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-6 overflow-y-auto">
              <div className="flex gap-4 mb-6 p-1 bg-surfaceHover/50 rounded-lg">
                <button 
                  type="button"
                  onClick={() => setNewUser({...newUser, role: 'admin', permissions: { visualizar: true, registrar: true, gerenciar: true }})}
                  className={`flex-1 py-2 rounded-md text-sm font-bold transition-all ${newUser.role === 'admin' ? 'bg-primary text-white shadow-md' : 'text-textMuted hover:text-textMain'}`}
                >
                  Administrador
                </button>
                <button 
                  type="button"
                  onClick={() => setNewUser({...newUser, role: 'user'})}
                  className={`flex-1 py-2 rounded-md text-sm font-bold transition-all ${newUser.role === 'user' ? 'bg-white dark:bg-surface text-textMain shadow-md border border-borderLight' : 'text-textMuted hover:text-textMain'}`}
                >
                  Usuário Comum
                </button>
              </div>

              <form onSubmit={handleAddUser} className="space-y-5">
                <div>
                  <label className="block text-sm font-medium text-textMuted mb-1.5">Nome Completo</label>
                  <input 
                    required className="input-modern w-full" 
                    value={newUser.nome} onChange={e => setNewUser({...newUser, nome: e.target.value})}
                    placeholder="Ex: Maria Souza"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-textMuted mb-1.5">Usuário de Login</label>
                    <input 
                      required className="input-modern w-full" 
                      value={newUser.username} onChange={e => setNewUser({...newUser, username: e.target.value})}
                      placeholder="maria.souza"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-textMuted mb-1.5">Senha Inicial</label>
                    <input 
                      required type="password" className="input-modern w-full" 
                      value={newUser.password} onChange={e => setNewUser({...newUser, password: e.target.value})}
                      placeholder="••••••••"
                    />
                  </div>
                </div>

                {newUser.role === 'user' && (
                  <div className="space-y-3 mt-2 p-4 bg-surfaceHover/30 rounded-xl border border-borderLight">
                    <label className="block text-sm font-bold text-textMain mb-1">Permissões do Sistema</label>
                    <div className="flex flex-col gap-3">
                      <label className="flex items-center gap-3 cursor-pointer group">
                        <input 
                          type="checkbox" 
                          checked={newUser.permissions?.visualizar ?? true} 
                          onChange={e => setNewUser({
                            ...newUser, 
                            permissions: {...(newUser.permissions || {}), visualizar: e.target.checked}
                          })}
                          className="w-4 h-4 rounded cursor-pointer text-primary" 
                        />
                        <span className="text-sm text-textMuted group-hover:text-textMain transition-colors">Visualizar Inventário</span>
                      </label>
                      <label className="flex items-center gap-3 cursor-pointer group">
                        <input 
                          type="checkbox" 
                          checked={newUser.permissions?.registrar ?? true} 
                          onChange={e => setNewUser({
                            ...newUser, 
                            permissions: {...(newUser.permissions || {}), registrar: e.target.checked}
                          })}
                          className="w-4 h-4 rounded cursor-pointer text-primary" 
                        />
                        <span className="text-sm text-textMuted group-hover:text-textMain transition-colors">Registrar Saídas / Montar Kits</span>
                      </label>
                      <label className="flex items-center gap-3 cursor-pointer group">
                        <input 
                          type="checkbox" 
                          checked={newUser.permissions?.gerenciar ?? true} 
                          onChange={e => setNewUser({
                            ...newUser, 
                            permissions: {...(newUser.permissions || {}), gerenciar: e.target.checked}
                          })}
                          className="w-4 h-4 rounded cursor-pointer text-primary" 
                        />
                        <span className="text-sm text-textMuted group-hover:text-textMain transition-colors">Gerenciar Ativos (Criar, Editar, Excluir)</span>
                      </label>
                    </div>
                  </div>
                )}

                <div className="pt-4 mt-6 border-t border-borderLight">
                  <button type="submit" className="btn-primary w-full flex items-center justify-center gap-2 py-3 shadow-lg shadow-primary/20 hover:shadow-primary/30">
                    <UserPlus size={18} /> Adicionar Usuário
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Modal Importar Notas Fiscais (JSON) */}
      {showNfeModal && (
        <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-surface w-full max-w-2xl rounded-2xl shadow-2xl border border-borderLight flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-borderLight flex items-center justify-between bg-surfaceHover/30 rounded-t-2xl">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-500">
                  <Receipt size={16} />
                </div>
                <div>
                  <h3 className="font-bold text-lg text-textMain">Importar Notas Fiscais (Valores Reais)</h3>
                  <p className="text-xs text-textMuted">Atualiza números de série existentes e cadastra novos itens com NF-e e valor real.</p>
                </div>
              </div>
              <button onClick={() => setShowNfeModal(false)} className="text-textMuted hover:text-textMain p-1 rounded-lg hover:bg-surfaceHover">
                <X size={18} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              {nfeResult ? (
                <div className="space-y-4">
                  <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl space-y-3">
                    <div className="flex items-center gap-2 text-emerald-600 font-bold text-base">
                      <Check size={20} /> Importação Concluída com Sucesso!
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 text-xs">
                      <div className="bg-surface p-2.5 rounded-lg border border-borderLight">
                        <div className="text-textMuted uppercase font-semibold">Notas Fiscais</div>
                        <div className="text-base font-bold text-textMain mt-0.5">{nfeResult.totalNotas}</div>
                      </div>
                      <div className="bg-surface p-2.5 rounded-lg border border-borderLight">
                        <div className="text-textMuted uppercase font-semibold">Atualizados (N/S)</div>
                        <div className="text-base font-bold text-blue-600 mt-0.5">{nfeResult.itensAtualizados}</div>
                      </div>
                      <div className="bg-surface p-2.5 rounded-lg border border-borderLight">
                        <div className="text-textMuted uppercase font-semibold">Novos Criados</div>
                        <div className="text-base font-bold text-emerald-600 mt-0.5">{nfeResult.itensCriados}</div>
                      </div>
                      <div className="bg-surface p-2.5 rounded-lg border border-borderLight">
                        <div className="text-textMuted uppercase font-semibold">Total em R$</div>
                        <div className="text-base font-bold text-brand mt-0.5">
                          {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(nfeResult.valorTotalImportado)}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button 
                      onClick={() => { setNfeResult(null); setNfeJsonText(""); setShowNfeModal(false); }}
                      className="btn-primary"
                    >
                      Concluir
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="block text-sm font-medium text-textMain">
                        Cole o JSON de Notas Fiscais:
                      </label>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const res = await fetch("/notas_fiscais.json");
                            if (res.ok) {
                              const txt = await res.text();
                              setNfeJsonText(txt);
                              showToast("JSON de notas fiscais de demonstração carregado!");
                            } else {
                              showToast("Não foi possível carregar o arquivo de exemplo.", "error");
                            }
                          } catch (e) {
                            showToast("Erro ao carregar notas de exemplo.", "error");
                          }
                        }}
                        className="text-xs text-primary hover:underline font-semibold"
                      >
                        Carregar JSON de Exemplo (Demo)
                      </button>
                    </div>
                    <textarea 
                      className="input-modern w-full font-mono text-xs h-64 p-3 leading-relaxed"
                      placeholder='{ "notas_fiscais": [ ... ] }'
                      value={nfeJsonText}
                      onChange={e => setNfeJsonText(e.target.value)}
                    />
                  </div>
                  <div className="flex justify-end gap-3 pt-2">
                    <button 
                      type="button" 
                      onClick={() => setShowNfeModal(false)} 
                      className="btn-secondary"
                      disabled={isImportingNfe}
                    >
                      Cancelar
                    </button>
                    <button 
                      type="button" 
                      onClick={handleImportNfe} 
                      className="btn-primary flex items-center gap-2"
                      disabled={isImportingNfe}
                    >
                      {isImportingNfe ? "Processando..." : "Processar e Atualizar Valores"}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
