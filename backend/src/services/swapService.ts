import { PrismaClient } from '@prisma/client';

export class SwapValidationError extends Error {}

export interface SwapParams {
  currentItemId: string;
  newItemId: string;
  motivo?: string;
  dataTroca?: string;
}

export interface SwapResult {
  devolvido: any;
  entregue: any;
  colaborador: string;
  departamento: string;
  dataTroca: string;
}

export async function executarTrocaEquipamento(
  prisma: PrismaClient,
  params: SwapParams
): Promise<SwapResult> {
  const { currentItemId, newItemId, motivo, dataTroca } = params;

  if (!currentItemId || !newItemId) {
    throw new SwapValidationError('É necessário informar o item atual e o novo item do estoque.');
  }

  if (currentItemId === newItemId) {
    throw new SwapValidationError('O novo item não pode ser o mesmo item atual.');
  }

  const swapDate = dataTroca || new Date().toLocaleDateString('pt-BR');
  const swapNote = motivo?.trim() || null;

  return await prisma.$transaction(async (tx) => {
    // 1. Obter item atual
    const currentItem = await tx.item.findUnique({
      where: { id: String(currentItemId) }
    });

    if (!currentItem) {
      throw new SwapValidationError('Equipamento atual não encontrado.');
    }

    if (currentItem.status !== 'SAÍDA' || !currentItem.destinatario) {
      throw new SwapValidationError('O equipamento atual não está em uso por nenhum colaborador.');
    }

    // 2. Obter novo item do estoque
    const newItem = await tx.item.findUnique({
      where: { id: String(newItemId) }
    });

    if (!newItem) {
      throw new SwapValidationError('Novo equipamento não encontrado no estoque.');
    }

    if (newItem.status !== 'ESTOQUE') {
      throw new SwapValidationError('O novo equipamento selecionado não está mais disponível em estoque.');
    }

    const colaborador = currentItem.destinatario;
    const departamento = currentItem.departamento || 'Não informado';

    // 3. Devolver item atual ao estoque
    const updatedCurrentItem = await tx.item.update({
      where: { id: currentItem.id },
      data: {
        status: 'ESTOQUE',
        destinatario: null,
        departamento: null,
        dataSaida: null
      }
    });

    // Finalizar movimentação ativa do item atual
    const activeTransferCurrent = await tx.movimentacao.findFirst({
      where: { itemId: currentItem.id, status: 'ATIVO' },
      orderBy: { createdAt: 'desc' }
    });

    if (activeTransferCurrent) {
      await tx.movimentacao.update({
        where: { id: activeTransferCurrent.id },
        data: {
          status: 'FINALIZADO',
          dataRetorno: swapDate,
          notas: swapNote
            ? `Substituído por ${newItem.equipamento} (NS: ${newItem.ns || 'S/N'}). Motivo: ${swapNote}`
            : `Substituído por ${newItem.equipamento} (NS: ${newItem.ns || 'S/N'})`
        }
      });
    }

    // 4. Entregar novo item ao colaborador
    const updatedNewItem = await tx.item.update({
      where: { id: newItem.id },
      data: {
        status: 'SAÍDA',
        destinatario: colaborador,
        departamento: departamento,
        dataSaida: swapDate
      }
    });

    // Criar nova movimentação para o novo item
    await tx.movimentacao.create({
      data: {
        itemId: newItem.id,
        destino: departamento,
        responsavel: colaborador,
        dataSaida: swapDate,
        status: 'ATIVO',
        notas: swapNote
          ? `Substituição do ativo ${currentItem.equipamento} (NS: ${currentItem.ns || 'S/N'}). Motivo: ${swapNote}`
          : `Substituição do ativo ${currentItem.equipamento} (NS: ${currentItem.ns || 'S/N'})`
      }
    });

    return {
      devolvido: updatedCurrentItem,
      entregue: updatedNewItem,
      colaborador,
      departamento,
      dataTroca: swapDate
    };
  });
}
