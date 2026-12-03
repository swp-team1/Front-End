export interface FieldErrorDetail {
  field: string;
  message: string;
}

export interface ApiResponse<T> {
  code: number;
  message: string;
  data: T;
  errors?: FieldErrorDetail[];
}

// Khớp record PagedResponse<T> của BE: page bắt đầu từ 0 (Spring Pageable)
export interface PaginatedData<T> {
  items: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

export class ApiClientError extends Error {
  readonly code: number;
  readonly errors?: FieldErrorDetail[];

  constructor(code: number, message: string, errors?: FieldErrorDetail[]) {
    super(message);
    this.name = 'ApiClientError';
    this.code = code;
    this.errors = errors;
  }
}
