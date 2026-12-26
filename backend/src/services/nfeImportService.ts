import { PrismaClient } from '@prisma/client';

export interface NfeItem {
  codigo_produto?: string;
  descricao: string;
  categoria?: string;
  quantidade: number;
  valor_unitario?: number | null;
  custo_unitario_efetivo?: number | null;
  valor_total_item?: number | null;
  numeros_serie?: string[];
}

export interface NotaFiscal {
  numero_nf: string;
  serie?: string;
  chave_acesso?: string;
  data_emissao?: string | null;
  fornecedor?: {
    nome?: string;
    cnpj?: string;
    municipio?: string;
  };
  destinatario?: {
    nome?: string;
    documento?: string;
  };
  valor_total_nf?: number | null;
  status_cadastro?: string;
  itens: NfeItem[];
}

export interface NfePayload {
  notas_fiscais: NotaFiscal[];
}

export interface FixBatchResult {
  totalCorrigidos: number;
  itensModificados: {
    id: string;
    equipamento: string;
    ns: string;
    valorAnterior: number | null;
    novoValor: number;
    motivo: string;
    destinatario: string | null;
  }[];
}

export interface ImportResult {
  totalNotas: number;
  itensAtualizados: number;
  itensCriados: number;
  valorTotalImportado: number;
  detalhes: {
    nf: string;
    descricao: string;
    ns?: string;
    acao: 'ATUALIZADO' | 'CRIADO' | 'IGNORADO';
    valor: number | null;
  }[];
}

export function normalizeCategory(cat?: string): string {
  const c = String(cat || '').toLowerCase().trim();
  if (c.includes('notebook')) return 'Notebooks';
  if (c.includes('monitor')) return 'Monitores';
  if (c.includes('smartphone') || c.includes('celular')) return 'Celulares';
  if (c.includes('telefonia') || c.includes('voip') || c.includes('dect')) return 'VOIP';
  if (c.includes('impressora')) return 'Impressoras';
  if (c.includes('coletor')) return 'Coletor';
  return 'Periféricos';
}

function extractModel(descricao: string, codigo?: string): string {
  if (codigo && codigo.length > 3 && !codigo.startsWith('MLB')) {
    return `${codigo} - ${descricao.split(' ').slice(0, 4).join(' ')}`.trim();
  }
  return descricao.split(' ').slice(0, 5).join(' ').trim();
}

export async function processarNotasFiscais(
  prisma: PrismaClient,
  payload: NfePayload
): Promise<ImportResult> {
  const notas = payload.notas_fiscais || [];
  let itensAtualizados = 0;
  let itensCriados = 0;
  let valorTotalImportado = 0;
  const detalhes: ImportResult['detalhes'] = [];

  for (const nf of notas) {
    const numeroNf = String(nf.numero_nf || '').trim();
    const dataCompra = nf.data_emissao ? String(nf.data_emissao).trim() : null;
    const fornecedorInfo = [
      nf.fornecedor?.nome,
      nf.fornecedor?.municipio,
      nf.fornecedor?.cnpj ? `CNPJ ${nf.fornecedor.cnpj}` : null
    ].filter(Boolean).join(' - ');

    for (const item of nf.itens || []) {
      const categoria = normalizeCategory(item.categoria);
      const valorUnitario = item.valor_unitario ?? item.custo_unitario_efetivo ?? null;
      const modelo = extractModel(item.descricao, item.codigo_produto);
      const serials = Array.isArray(item.numeros_serie)
        ? item.numeros_serie.map(s => String(s).trim().toUpperCase()).filter(Boolean)
        : [];

      // Cenário 1: Itens que possuem Número de Série (ex: Notebooks)
      if (serials.length > 0) {
        for (const ns of serials) {
          const itemExistente = await prisma.item.findFirst({
            where: { ns: { equals: ns } }
          });

          const obsParts = [
            `NF: ${numeroNf}`,
            fornecedorInfo ? `Fornecedor: ${fornecedorInfo}` : null,
            item.codigo_produto ? `Cód: ${item.codigo_produto}` : null,
            item.custo_unitario_efetivo ? `Custo Efetivo: R$ ${item.custo_unitario_efetivo.toFixed(2)}` : null
          ].filter(Boolean);

          if (itemExistente) {
            await prisma.item.update({
              where: { id: itemExistente.id },
              data: {
                valorCompra: valorUnitario,
                nfe: numeroNf,
                dataCompra: dataCompra || itemExistente.dataCompra,
                garantia: itemExistente.garantia || '12 meses',
                observacoes: itemExistente.observacoes
                  ? `${itemExistente.observacoes} | ${obsParts.join(' | ')}`
                  : obsParts.join(' | ')
              }
            });
            itensAtualizados++;
            if (valorUnitario) valorTotalImportado += valorUnitario;
            detalhes.push({
              nf: numeroNf,
              descricao: item.descricao,
              ns,
              acao: 'ATUALIZADO',
              valor: valorUnitario
            });
          } else {
            await prisma.item.create({
              data: {
                equipamento: item.descricao,
                categoria,
                modelo,
                ns,
                status: 'ESTOQUE',
                destinatario: null,
                dataSaida: null,
                dataCadastro: new Date().toLocaleDateString('pt-BR'),
                valorCompra: valorUnitario,
                nfe: numeroNf,
                dataCompra: dataCompra,
                garantia: '12 meses',
                observacoes: obsParts.join(' | ')
              }
            });
            itensCriados++;
            if (valorUnitario) valorTotalImportado += valorUnitario;
            detalhes.push({
              nf: numeroNf,
              descricao: item.descricao,
              ns,
              acao: 'CRIADO',
              valor: valorUnitario
            });
          }
        }
      } else {
        // Cenário 2: Itens sem número de série individual (ex: Periféricos, Telefones, Monitores sem NS na NF)
        const quantidade = Math.max(1, Number(item.quantidade) || 1);

        // Verificar quantos itens já foram cadastrados exatamente para esta NF e descrição
        const itensComEstaNf = await prisma.item.findMany({
          where: {
            nfe: numeroNf,
            equipamento: item.descricao
          }
        });

        if (itensComEstaNf.length >= quantidade) {
          // Já foram cadastrados/atualizados anteriormente
          detalhes.push({
            nf: numeroNf,
            descricao: `${item.descricao} (${itensComEstaNf.length} unidades já cadastradas)`,
            acao: 'IGNORADO',
            valor: valorUnitario
          });
          continue;
        }

        // Tenta encontrar itens existentes na mesma categoria e com nome similar sem preço
        const itensSemPreco = await prisma.item.findMany({
          where: {
            categoria,
            OR: [
              { valorCompra: null },
              { valorCompra: 0 }
            ],
            equipamento: { contains: item.descricao.split(' ')[0] }
          },
          take: quantidade - itensComEstaNf.length
        });

        const obsParts = [
          `NF: ${numeroNf}`,
          fornecedorInfo ? `Fornecedor: ${fornecedorInfo}` : null,
          item.codigo_produto ? `Cód: ${item.codigo_produto}` : null,
          item.custo_unitario_efetivo ? `Custo Efetivo: R$ ${item.custo_unitario_efetivo.toFixed(2)}` : null
        ].filter(Boolean);

        for (const itemExistente of itensSemPreco) {
          await prisma.item.update({
            where: { id: itemExistente.id },
            data: {
              valorCompra: valorUnitario,
              nfe: numeroNf,
              dataCompra: dataCompra || itemExistente.dataCompra,
              garantia: itemExistente.garantia || '12 meses',
              observacoes: itemExistente.observacoes
                ? `${itemExistente.observacoes} | ${obsParts.join(' | ')}`
                : obsParts.join(' | ')
            }
          });
          itensAtualizados++;
          if (valorUnitario) valorTotalImportado += valorUnitario;
          detalhes.push({
            nf: numeroNf,
            descricao: item.descricao,
            acao: 'ATUALIZADO',
            valor: valorUnitario
          });
        }

        const qtdRestante = quantidade - itensComEstaNf.length - itensSemPreco.length;

        for (let i = 0; i < qtdRestante; i++) {
          await prisma.item.create({
            data: {
              equipamento: item.descricao,
              categoria,
              modelo,
              ns: '', // periféricos / sem serial
              status: 'ESTOQUE',
              destinatario: null,
              dataSaida: null,
              dataCadastro: new Date().toLocaleDateString('pt-BR'),
              valorCompra: valorUnitario,
              nfe: numeroNf,
              dataCompra: dataCompra,
              garantia: '12 meses',
              observacoes: obsParts.join(' | ')
            }
          });
          itensCriados++;
          if (valorUnitario) valorTotalImportado += valorUnitario;
          detalhes.push({
            nf: numeroNf,
            descricao: item.descricao,
            acao: 'CRIADO',
            valor: valorUnitario
          });
        }
      }
    }
  }

  // Executa saneamento de valores de lote para unitários em ativos existentes
  await corrigirValoresLote(prisma);

  return {
    totalNotas: notas.length,
    itensAtualizados,
    itensCriados,
    valorTotalImportado,
    detalhes
  };
}

export async function corrigirValoresLote(prisma: PrismaClient): Promise<FixBatchResult> {
  const itens = await prisma.item.findMany();
  let totalCorrigidos = 0;
  const itensModificados: FixBatchResult['itensModificados'] = [];

  for (const item of itens) {
    const equip = (item.equipamento || '').toUpperCase();
    const mod = (item.modelo || '').toUpperCase();
    const cat = (item.categoria || '').toUpperCase();
    const val = item.valorCompra;
    let novoValor: number | null = null;
    let novaNfe: string | null = null;
    let novaDataCompra: string | null = null;
    let motivo: string = '';

    // 1. Dell Pro Core 5-120U (Lote de 3 = R$ 18.360,00 -> Unitário R$ 6.120,00)
    if (equip.includes('DELL') || mod.includes('DELL')) {
      if (val !== null && (val >= 10000 || Math.abs(val - 18360) < 1)) {
        novoValor = 6120.00;
        novaNfe = item.nfe || 'NF-DEMO-1001';
        novaDataCompra = item.dataCompra || '2026-03-10';
        motivo = 'Notebook Dell Pro: lote corrigido para unitário R$ 6.120,00';
      } else if (val === null || val === 0) {
        novoValor = 6120.00;
        novaNfe = item.nfe || 'NF-DEMO-1001';
        novaDataCompra = item.dataCompra || '2026-03-10';
        motivo = 'Notebook Dell Pro: atribuído unitário R$ 6.120,00';
      }
    }
    // 2. Lenovo V15 G4 (Lote 15 = R$ 66.013,50 -> Unitário R$ 4.400,90 | Lote 3 = R$ 13.380,00 -> Unitário R$ 4.460,00)
    else if (
      (equip.includes('LENOVO') || mod.includes('LENOVO') || equip.includes('V15') || mod.includes('V15')) &&
      !equip.includes('THINKVISION') && !equip.includes('FONE') && !equip.includes('TECLADO') && !equip.includes('MOUSE')
    ) {
      if (val !== null && val >= 25000) {
        novoValor = 4400.90;
        novaNfe = item.nfe || 'NF-DEMO-1002';
        novaDataCompra = item.dataCompra || '2026-03-19';
        motivo = 'Notebook Lenovo V15: lote de 15 corrigido para unitário R$ 4.400,90';
      } else if (val !== null && val >= 9000) {
        novoValor = 4460.00;
        novaNfe = item.nfe || 'NF-DEMO-1001';
        novaDataCompra = item.dataCompra || '2026-03-10';
        motivo = 'Notebook Lenovo V15: lote de 3 corrigido para unitário R$ 4.460,00';
      } else if (val === null || val === 0) {
        novoValor = 4400.90;
        novaNfe = item.nfe || 'NF-DEMO-1002';
        novaDataCompra = item.dataCompra || '2026-03-19';
        motivo = 'Notebook Lenovo V15: atribuído unitário R$ 4.400,90';
      }
    }
    // 3. Samsung Galaxy A36 (Lote 4 = R$ 7.167,48 -> Unitário R$ 1.791,87 | Lote 3 = R$ 5.670,00 -> Unitário R$ 1.890,00)
    else if (
      equip.includes('GALAXY') || equip.includes('A36') || mod.includes('A36') ||
      (cat.includes('CELULAR') && equip.includes('SAMSUNG'))
    ) {
      if (val !== null && val >= 6000) {
        novoValor = 1791.87;
        novaNfe = item.nfe || 'NF-DEMO-1003';
        novaDataCompra = item.dataCompra || '2026-04-12';
        motivo = 'Galaxy A36: lote de 4 corrigido para unitário R$ 1.791,87';
      } else if (val !== null && val >= 3000) {
        novoValor = 1890.00;
        novaNfe = item.nfe || 'NF-DEMO-1004';
        novaDataCompra = item.dataCompra || '2026-04-01';
        motivo = 'Galaxy A36: lote de 3 corrigido para unitário R$ 1.890,00';
      } else if (val === null || val === 0) {
        novoValor = 1791.87;
        novaNfe = item.nfe || 'NF-DEMO-1003';
        novaDataCompra = item.dataCompra || '2026-04-12';
        motivo = 'Galaxy A36: atribuído unitário R$ 1.791,87';
      }
    }
    // 4. Telefonia VOIP DP722 e DP752
    else if (equip.includes('DP722')) {
      if (val !== null && val >= 1000) {
        novoValor = 312.95;
        novaNfe = item.nfe || 'NF-DEMO-1005';
        novaDataCompra = item.dataCompra || '2026-03-13';
        motivo = 'Telefone IP DP722: lote corrigido para unitário R$ 312,95';
      } else if (val === null || val === 0) {
        novoValor = 312.95;
        novaNfe = item.nfe || 'NF-DEMO-1005';
        novaDataCompra = item.dataCompra || '2026-03-13';
        motivo = 'Telefone IP DP722: atribuído unitário R$ 312,95';
      }
    } else if (equip.includes('DP752')) {
      if (val !== null && val >= 1000) {
        novoValor = 257.15;
        novaNfe = item.nfe || 'NF-DEMO-1005';
        novaDataCompra = item.dataCompra || '2026-03-13';
        motivo = 'Base DECT DP752: lote corrigido para unitário R$ 257,15';
      } else if (val === null || val === 0) {
        novoValor = 257.15;
        novaNfe = item.nfe || 'NF-DEMO-1005';
        novaDataCompra = item.dataCompra || '2026-03-13';
        motivo = 'Base DECT DP752: atribuído unitário R$ 257,15';
      }
    }
    // 5. Monitores Lenovo ThinkVision (ou lotes > 2000)
    else if (
      cat.includes('MONITOR') || equip.includes('MONITOR') ||
      equip.includes('THINKVISION') || mod.includes('THINKVISION')
    ) {
      if (val !== null && val >= 2000) {
        if (val >= 5400) {
          novoValor = 521.07;
          novaNfe = item.nfe || 'NF-DEMO-1006';
        } else {
          novoValor = 509.75;
          novaNfe = item.nfe || 'NF-DEMO-1007';
        }
        motivo = 'Monitor: lote corrigido para unitário';
      } else if ((val === null || val === 0) && (!item.nfe || item.nfe.trim() === '')) {
        novoValor = 509.75;
        novaNfe = 'NF-DEMO-1007';
        novaDataCompra = item.dataCompra || '2026-04-18';
        motivo = 'Monitor: atribuído unitário R$ 509,75';
      }
    }
    // 6. Kit Teclado + Mouse / Teclado / Mouse / Combos
    else if (
      equip.includes('TECLADO') || equip.includes('MOUSE') ||
      equip.includes('COMBO') || mod.includes('COMBO') || mod.includes('TECLADO')
    ) {
      if (val !== null && val >= 1000) {
        novoValor = 120.71;
        novaNfe = item.nfe || 'NF-DEMO-1008';
        novaDataCompra = item.dataCompra || '2026-03-27';
        motivo = 'Combo Teclado+Mouse: lote corrigido para unitário R$ 120,71';
      } else if (val === null || val === 0) {
        novoValor = 120.71;
        novaNfe = item.nfe || 'NF-DEMO-1008';
        novaDataCompra = item.dataCompra || '2026-03-27';
        motivo = 'Combo Teclado+Mouse: atribuído unitário R$ 120,71';
      }
    }
    // 7. Headsets / Fones de ouvido
    else if (
      equip.includes('FONE') || equip.includes('HEADSET') || mod.includes('HEADSET')
    ) {
      if (val !== null && val >= 1000) {
        novoValor = 120.71;
        novaNfe = item.nfe || 'NF-DEMO-1008';
        novaDataCompra = item.dataCompra || '2026-03-27';
        motivo = 'Headset/Fone: lote corrigido para unitário R$ 120,71';
      } else if (val === null || val === 0) {
        novoValor = 120.71;
        novaNfe = item.nfe || 'NF-DEMO-1008';
        novaDataCompra = item.dataCompra || '2026-03-27';
        motivo = 'Headset/Fone: atribuído unitário R$ 120,71';
      }
    }
    // 8. Webcam Logitech BCC950
    else if (
      equip.includes('BCC950') || (equip.includes('WEBCAM') && equip.includes('LOGITECH'))
    ) {
      if (val === null || val === 0) {
        novoValor = 1599.90;
        novaNfe = item.nfe || 'NF-DEMO-1009';
        novaDataCompra = item.dataCompra || '2026-04-22';
        motivo = 'Webcam Logitech BCC950: atribuído unitário R$ 1.599,90';
      }
    }
    // 9. Suporte para Notebook
    else if (
      (equip.includes('SUPORTE') && (equip.includes('NOTEBOOK') || equip.includes('AVILA') || mod.includes('AVILA'))) ||
      equip.includes('AVILA TECH')
    ) {
      if (val !== null && val >= 100) {
        novoValor = 38.00;
        novaNfe = item.nfe || 'NF-DEMO-1010';
        novaDataCompra = item.dataCompra || '2026-04-29';
        motivo = 'Suporte Notebook: lote corrigido para unitário R$ 38,00';
      } else if (val === null || val === 0) {
        novoValor = 38.00;
        novaNfe = item.nfe || 'NF-DEMO-1010';
        novaDataCompra = item.dataCompra || '2026-04-29';
        motivo = 'Suporte Notebook: atribuído unitário R$ 38,00';
      }
    }
    // 10. Nobreak
    else if (equip.includes('NOBREAK')) {
      if (val !== null && val >= 1000) {
        novoValor = 519.90;
        novaNfe = item.nfe || 'NF-DEMO-1011';
        novaDataCompra = item.dataCompra || '2026-04-29';
        motivo = 'Nobreak: lote corrigido para unitário R$ 519,90';
      } else if (val === null || val === 0) {
        novoValor = 519.90;
        novaNfe = item.nfe || 'NF-DEMO-1011';
        novaDataCompra = item.dataCompra || '2026-04-29';
        motivo = 'Nobreak: atribuído unitário R$ 519,90';
      }
    }
    // 11. Memória RAM
    else if (equip.includes('MEMORIA') || equip.includes('MEMÓRIA') || equip.includes('KINGSTON')) {
      if (val !== null && val >= 500) {
        novoValor = 265.99;
        novaNfe = item.nfe || 'NF-DEMO-1012';
        motivo = 'Memória RAM: lote corrigido para unitário R$ 265,99';
      } else if (val === null || val === 0) {
        novoValor = 265.99;
        novaNfe = item.nfe || 'NF-DEMO-1012';
        motivo = 'Memória RAM: atribuído unitário R$ 265,99';
      }
    }
    // 12. Mini PC Beelink
    else if (equip.includes('BEELINK') || equip.includes('MINI PC')) {
      if (val === null || val === 0) {
        novoValor = 1340.10;
        novaNfe = item.nfe || 'NF-DEMO-1013';
        motivo = 'Mini PC Beelink: atribuído unitário R$ 1.340,10';
      }
    }
    // 13. Smart TV LG
    else if (equip.includes('TV LG') || equip.includes('SMART TV')) {
      if (val === null || val === 0) {
        novoValor = 2499.00;
        novaNfe = item.nfe || 'NF-DEMO-1014';
        motivo = 'Smart TV LG: atribuído unitário R$ 2.499,00';
      }
    }
    // 14. Projetor Epson
    else if (equip.includes('PROJETOR') || equip.includes('EPSON')) {
      if (val === null || val === 0) {
        novoValor = 3864.88;
        novaNfe = item.nfe || 'NF-DEMO-1015';
        motivo = 'Projetor Epson: atribuído unitário R$ 3.864,88';
      }
    }

    // Verificar se houve alteração de valor ou atribuição de NF
    const valorMudou = novoValor !== null && (val === null || Math.abs((val || 0) - novoValor) > 0.01);
    const nfeMudou = novaNfe !== null && (!item.nfe || item.nfe.trim() === '');

    if (novoValor !== null && (valorMudou || nfeMudou)) {
      await prisma.item.update({
        where: { id: item.id },
        data: {
          valorCompra: novoValor,
          nfe: novaNfe || item.nfe,
          dataCompra: novaDataCompra || item.dataCompra
        }
      });

      totalCorrigidos++;
      itensModificados.push({
        id: item.id,
        equipamento: item.equipamento,
        ns: item.ns,
        valorAnterior: val,
        novoValor,
        motivo,
        destinatario: item.destinatario
      });
    }
  }

  return {
    totalCorrigidos,
    itensModificados
  };
}
