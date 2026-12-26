export const isPeripheralCategory = (category = '') =>
  String(category)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase() === 'perifericos';

export const getSerialNumberForCategory = (category, serialNumber = '') =>
  isPeripheralCategory(category) ? '' : serialNumber;
