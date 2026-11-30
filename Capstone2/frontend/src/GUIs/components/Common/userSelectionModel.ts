/** Supports Vietnamese spelling and searches without accents. */
export const normalizeUserSearch = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().trim();
