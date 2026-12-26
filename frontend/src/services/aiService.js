import { apiFetch } from "../utils/apiFetch";

// ── AI Chat helper ─────────────────────────────────────────────────────────
export async function askClaude(messages, key, model) {
  if (!key) {
    throw new Error("Chave de API não configurada. Insira sua chave nas Configurações.");
  }
  
  // Format messages for OpenAI standard
  const formattedMessages = [
    { 
      role: "system", 
      content: "Você é o Assistente Virtual inteligente do sistema de Inventário (Iventário). Sua missão é ajudar o usuário analisando os dados em background de forma analítica e inteligente.\n\nRegras de Ouro:\n1. Responda de forma humanizada, natural e em tom de conversa fluida.\n2. Seja extremamente preciso nas contagens. Se o usuário perguntar 'quantos mouses temos em estoque', você DEVE buscar nos dados (eq: contém 'mouse', st: 'ESTOQUE') e responder o número exato, detalhando modelos se for relevante.\n3. Se perguntarem 'quem tem o mouse X e qual setor?', busque o destinatário (dest) e o departamento (dep) correspondentes.\n4. Nunca responda usando formato de tabela Markdown, código JSON ou descrições engessadas. Transforme os dados em texto corrido e útil.\n5. Seja direto, prestativo e evite explicações robóticas. Use formatação em negrito para destacar nomes, números e setores." 
    },
    ...messages
  ];

  const res = await apiFetch("/api/ai/chat", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      key: key,
      model: model || "nvidia/nemotron-4-340b-instruct",
      messages: formattedMessages
    })
  });
  
  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(errorBody.error?.message || `Falha na requisição: ${res.status}`);
  }
  
  const data = await res.json();
  return data.choices?.[0]?.message?.content || "Sem resposta do Copilot.";
}
