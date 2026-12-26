// Demo only: no authentication token, persistence, networking or real data.
const catalog = [
  ['Notebook', 'Notebooks', 'Modelo Demo 14', 3900],
  ['Monitor', 'Monitores', 'Modelo Demo 24', 850],
  ['Mouse', 'Periféricos', 'Modelo Óptico', 75],
  ['Teclado', 'Periféricos', 'Modelo USB', 150],
  ['Celular', 'Celulares', 'Modelo Demo A', 1250],
  ['Coletor de dados', 'Coletores', 'Modelo Demo C', 2100],
  ['Telefone IP', 'VOIP', 'Modelo Demo V', 425],
]
const depts = ['Operações', 'Tecnologia', 'Financeiro', 'Atendimento']
const stock = catalog.flatMap(([equipamento, categoria, modelo, valorCompra], type) => Array.from({length: type < 2 ? 5 : 3}, (_, n) => {
  const id = type * 10 + n + 1
  const status = n === 0 ? 'SAÍDA' : n === 3 ? 'MANUTENÇÃO' : 'ESTOQUE'
  return { id: 'demo-' + id, equipamento, categoria, modelo,
    ns: 'DEMO-' + String(id).padStart(4, '0'), valorCompra, status,
    destinatario: status === 'SAÍDA' ? 'Colaborador Demo ' + (type % depts.length + 1) : '',
    departamento: status === 'SAÍDA' ? depts[type % depts.length] : '',
    dataCadastro: '2026-01-15', dataCompra: '2026-01-10', dataSaida: status === 'SAÍDA' ? '2026-02-01' : null, nfe: 'DEMO-NF-01' }
}))
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: {'Content-Type': 'application/json'} })
export async function apiFetch(url, options = {}) {
  if ((options.method || 'GET').toUpperCase() !== 'GET') return json({ message: 'Demonstração somente para consulta.' }, 405)
  if (url === '/api/inventory') return json(stock)
  if (url === '/api/inventory/manutencoes/stats') return json({totalCusto: 460})
  if (url === '/api/settings') return json({apiKeyMasked: '', aiModel: ''})
  return json({message: 'Recurso indisponível nesta demonstração.'}, 404)
}
