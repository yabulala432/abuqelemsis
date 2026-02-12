import type { Book, Category, Subject, User, BookWithRelations, DashboardStats } from '../types/entities';
import type { Database } from '../types/database';
import { authService } from './auth.service';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

type Pagination = {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

type PaginatedResponse<T> = {
  data: T[];
  pagination: Pagination;
};

const request = async <T>(path: string, options: RequestInit = {}): Promise<T> => {
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (!('Authorization' in headers)) {
    const token = authService.getToken();
    if (token) {
      (headers as Record<string, string>).Authorization = `Bearer ${token}`;
    }
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let message = 'Request failed';
    try {
      const data = await response.json();
      message = data?.message || data?.error || message;
    } catch {
      // ignore
    }
    throw new Error(message);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
};

const buildQuery = (params: Record<string, string | number | undefined | null>) => {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    query.set(key, String(value));
  });
  const qs = query.toString();
  return qs ? `?${qs}` : '';
};

export const apiService = {
  async getDashboardStats(): Promise<DashboardStats> {
    return request<DashboardStats>('/dashboard/stats', {
      method: 'GET',
    });
  },

  async getBooksPaged(
    page = 1,
    limit = 10,
    params: { search?: string; category_id?: string } = {},
  ): Promise<PaginatedResponse<BookWithRelations>> {
    const query = buildQuery({ page, limit, search: params.search, category_id: params.category_id });
    return request<PaginatedResponse<BookWithRelations>>(`/books/paged${query}`, {
      method: 'GET',
    });
  },

  async getBooks(): Promise<BookWithRelations[]> {
    return request<BookWithRelations[]>('/books', {
      method: 'GET',
    });
  },

  async createBook(book: Database['public']['Tables']['books']['Insert']): Promise<Book> {
    return request<Book>('/books', {
      method: 'POST',
      body: JSON.stringify(book),
    });
  },

  async updateBook(id: string, book: Database['public']['Tables']['books']['Update']): Promise<Book> {
    return request<Book>(`/books/${id}`, {
      method: 'PUT',
      body: JSON.stringify(book),
    });
  },

  async deleteBook(id: string): Promise<void> {
    await request<void>(`/books/${id}`, {
      method: 'DELETE',
    });
  },

  async getCategoriesPaged(page = 1, limit = 10): Promise<PaginatedResponse<Category>> {
    const query = buildQuery({ page, limit });
    return request<PaginatedResponse<Category>>(`/categories/paged${query}`, {
      method: 'GET',
    });
  },

  async getCategories(): Promise<Category[]> {
    return request<Category[]>('/categories', {
      method: 'GET',
    });
  },

  async createCategory(category: Database['public']['Tables']['categories']['Insert']): Promise<Category> {
    return request<Category>('/categories', {
      method: 'POST',
      body: JSON.stringify(category),
    });
  },

  async updateCategory(id: string, category: Database['public']['Tables']['categories']['Update']): Promise<Category> {
    return request<Category>(`/categories/${id}`, {
      method: 'PUT',
      body: JSON.stringify(category),
    });
  },

  async deleteCategory(id: string): Promise<void> {
    await request<void>(`/categories/${id}`, {
      method: 'DELETE',
    });
  },

  async getSubjectsPaged(page = 1, limit = 10): Promise<PaginatedResponse<Subject>> {
    const query = buildQuery({ page, limit });
    return request<PaginatedResponse<Subject>>(`/subjects/paged${query}`, {
      method: 'GET',
    });
  },

  async getSubjects(): Promise<Subject[]> {
    return request<Subject[]>('/subjects', {
      method: 'GET',
    });
  },

  async createSubject(subject: Database['public']['Tables']['subjects']['Insert']): Promise<Subject> {
    return request<Subject>('/subjects', {
      method: 'POST',
      body: JSON.stringify(subject),
    });
  },

  async updateSubject(id: string, subject: Database['public']['Tables']['subjects']['Update']): Promise<Subject> {
    return request<Subject>(`/subjects/${id}`, {
      method: 'PUT',
      body: JSON.stringify(subject),
    });
  },

  async deleteSubject(id: string): Promise<void> {
    await request<void>(`/subjects/${id}`, {
      method: 'DELETE',
    });
  },

  async getUsersPaged(page = 1, limit = 10): Promise<PaginatedResponse<Omit<User, 'password'>>> {
    const query = buildQuery({ page, limit });
    return request<PaginatedResponse<Omit<User, 'password'>>>(`/users/paged${query}`, {
      method: 'GET',
    });
  },

  async getUsers(): Promise<Omit<User, 'password'>[]> {
    return request<Omit<User, 'password'>[]>('/users', {
      method: 'GET',
    });
  },

  async createUser(user: { full_name: string; email: string; password: string; role: string }): Promise<User> {
    return request<User>('/users', {
      method: 'POST',
      body: JSON.stringify(user),
    });
  },

  async updateUserStatus(id: string, isActive: boolean): Promise<User> {
    return request<User>(`/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ is_active: isActive }),
    });
  },
};
