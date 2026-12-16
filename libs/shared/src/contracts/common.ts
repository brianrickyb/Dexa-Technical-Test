export interface IdPayload {
  id: string;
}

export interface IdsPayload {
  ids: string[];
}

export interface EmployeeIdPayload {
  employeeId: string;
}

export interface EmployeeIdsPayload {
  employeeIds: string[];
}

export interface PageQuery {
  /** 1-based */
  page?: number;
  limit?: number;
}

export interface PageMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
}

export interface Paginated<T> {
  items: T[];
  meta: PageMeta;
}

export const DEFAULT_PAGE_SIZE = 10;
export const MAX_PAGE_SIZE = 100;

export function buildPageMeta(page: number, limit: number, totalItems: number): PageMeta {
  return { page, limit, totalItems, totalPages: Math.max(1, Math.ceil(totalItems / limit)) };
}
