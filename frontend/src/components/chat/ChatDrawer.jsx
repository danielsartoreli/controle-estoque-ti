import { useState, useRef, useEffect } from "react";
import { X, Send, Bot, User, KeyRound, Trash2 } from "lucide-react";
import { askClaude } from "../../services/aiService";

export function ChatDrawer({ isOpen, onClose, chatMsgs, setChatMsgs, apiKey, aiModel, inventarioResume, rawItems }) {
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [chatMsgs, loading]);

  const handleSend = async () => {
    if (!input.trim() || loading) return;
    const userMsg = input.trim();
    setInput("");

    if (!apiKey) {
      setChatMsgs(prev => [
        ...prev,
        { role: "user", content: userMsg },
        { role: "assistant", content: "⚠️ Configuração pendente: Insira sua chave de API nas Configurações para ativar a análise." }
      ]);
      return;
    }

    const simplifiedItems = rawItems ? rawItems.map(item => ({
      eq: item.equipamento,
      cat: item.categoria,
      mod: item.modelo,
      st: item.status,
      dest: item.destinatario || "",
      dep: item.departamento || ""
    })) : [];
    const inventoryDataJSON = JSON.stringify(simplifiedItems);
    const systemContext = `Contexto geral: ${inventarioResume}\n\nDados (JSON simplificado - eq=equipamento, cat=categoria, mod=modelo, st=status, dest=destinatario, dep=departamento):\n${inventoryDataJSON}`;
    const history = chatMsgs
      .filter(m => m.role !== "assistant" || chatMsgs.indexOf(m) > 0)
      .map(m => ({ role: m.role, content: m.content }));
      
    const newHistory = [...history, { role: "user", content: `${systemContext}\n\nPergunta: ${userMsg}` }];
    
    setChatMsgs(prev => [...prev, { role: "user", content: userMsg }]);
    setLoading(true);

    try {
      const reply = await askClaude(newHistory, apiKey, aiModel);
      setChatMsgs(prev => [...prev, { role: "assistant", content: reply }]);
    } catch (e) {
      setChatMsgs(prev => [...prev, { role: "assistant", content: `Erro: ${e.message}` }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Backdrop */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-background/60 backdrop-blur-sm z-40 transition-opacity"
          onClick={onClose}
        />
      )}

      {/* Drawer */}
      <div 
        className={`fixed top-0 right-0 h-full w-[440px] bg-surface/95 backdrop-blur-xl border-l border-borderLight z-50 flex flex-col shadow-2xl transition-transform duration-300 ease-in-out ${
          isOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {/* Header */}
        <div className="p-6 border-b border-borderLight flex items-center justify-between bg-background/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center text-primary border border-primary/30">
              <Bot size={20} />
            </div>
            <div>
              <h2 className="font-bold text-textMain text-lg">Assistente IA</h2>
              <p className="text-xs text-emerald-400 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> Online
              </p>
            </div>
          </div>
          <div className="flex gap-1">
            <button 
              onClick={() => setChatMsgs([{role:"assistant",content:"Olá! Sou o Assistente IA do sistema. Posso ajudar na análise de reposição ou detalhar ativos. O que você precisa?"}])}
              className="p-2 text-textMuted hover:text-rose-400 hover:bg-rose-500/10 rounded-full transition-colors"
              title="Limpar conversa"
            >
              <Trash2 size={20} />
            </button>
            <button 
              onClick={onClose}
              className="p-2 text-textMuted hover:text-textMain hover:bg-white/10 rounded-full transition-colors"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* API Key Warning */}
        {!apiKey && (
          <div className="bg-rose-500/10 border-b border-rose-500/20 p-3 px-6 flex items-center gap-3 text-rose-400 text-sm">
            <KeyRound size={16} />
            <span>Adicione a chave da API em Configurações para conversar.</span>
          </div>
        )}

        {/* Chat Area */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6" ref={scrollRef}>
          {chatMsgs.map((msg, i) => {
            const isAI = msg.role === "assistant";
            return (
              <div key={i} className={`flex gap-4 ${isAI ? "" : "flex-row-reverse"}`}>
                <div className={`w-8 h-8 shrink-0 rounded-full flex items-center justify-center ${
                  isAI ? "bg-primary/20 text-primary" : "bg-surfaceHover text-textMuted"
                }`}>
                  {isAI ? <Bot size={16} /> : <User size={16} />}
                </div>
                <div className={`px-4 py-3 rounded-2xl max-w-[80%] text-sm leading-relaxed ${
                  isAI 
                    ? "bg-surfaceHover/80 text-textMain border border-borderLight rounded-tl-none" 
                    : "bg-primary text-white shadow-lg shadow-primary/20 rounded-tr-none"
                }`}>
                  {msg.content}
                </div>
              </div>
            );
          })}
          
          {loading && (
            <div className="flex gap-4">
              <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-primary">
                <Bot size={16} />
              </div>
              <div className="px-4 py-4 rounded-2xl bg-surfaceHover border border-borderLight rounded-tl-none flex gap-1.5 items-center">
                <span className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: '150ms' }} />
                <span className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          )}
        </div>

        {/* Input Area */}
        <div className="p-4 bg-background/80 border-t border-borderLight">
          <form 
            onSubmit={e => { e.preventDefault(); handleSend(); }}
            className="flex items-end gap-2"
          >
            <textarea
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder="Pergunte sobre o estoque..."
              className="input-modern flex-1 resize-none py-3 min-h-[50px] max-h-[120px]"
              rows={1}
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
            />
            <button 
              type="submit"
              disabled={loading || !input.trim()}
              className="h-[50px] w-[50px] flex items-center justify-center rounded-xl bg-primary text-white hover:bg-primaryHover disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-lg shadow-primary/20 shrink-0"
            >
              <Send size={20} className={input.trim() ? "translate-x-0.5 -translate-y-0.5" : ""} />
            </button>
          </form>
        </div>
      </div>
    </>
  );
}
