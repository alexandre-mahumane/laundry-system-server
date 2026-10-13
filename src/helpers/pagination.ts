export interface Paginated<T> {
  data: T[];
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
}

export function paginate<T>(data: T[], totalItems: number, page: number, limit: number): Paginated<T> {
  return {
    data,
    page,
    limit,
    totalItems,
    totalPages: Math.max(1, Math.ceil(totalItems / limit)),
  };
}
