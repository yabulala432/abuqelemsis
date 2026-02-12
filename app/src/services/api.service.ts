import type { Book, Category, Subject, User, BookWithRelations, DashboardStats } from '../types/entities';
import type { Database } from '../types/database';
import { authService } from './auth.service';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

const getAuthHeaders = () => {
  const token = authService.getToken();
  if (!token) {
    throw new Error('Not authenticated');
  }
  return {
    Authorization: `Bearer ${token}`,
  };
};

const request = async <T>(path: string, options: RequestInit = {}): Promise<T> => {
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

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

export const apiService = {
  async getDashboardStats(): Promise<DashboardStats> {
    const headers = getAuthHeaders();
    return request<DashboardStats>('/dashboard/stats', {
      method: 'GET',
      headers,
    });
  },

  async getBooks(): Promise<BookWithRelations[]> {
    const headers = getAuthHeaders();
    return request<BookWithRelations[]>('/books', {
      method: 'GET',
      headers,
    });
  },

  async createBook(book: Database['public']['Tables']['books']['Insert']): Promise<Book> {
    const headers = getAuthHeaders();
    return request<Book>('/books', {
      method: 'POST',
      headers,
      body: JSON.stringify(book),
    });
  },

  async updateBook(id: string, book: Database['public']['Tables']['books']['Update']): Promise<Book> {
    const headers = getAuthHeaders();
    return request<Book>(`/books/${id}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(book),
    });
  },

  async deleteBook(id: string): Promise<void> {
    const headers = getAuthHeaders();
    await request<void>(`/books/${id}`, {
      method: 'DELETE',
      headers,
    });
  },

  async getCategories(): Promise<Category[]> {
    const headers = getAuthHeaders();
    return request<Category[]>('/categories', {
      method: 'GET',
      headers,
    });
  },

  async createCategory(category: Database['public']['Tables']['categories']['Insert']): Promise<Category> {
    const headers = getAuthHeaders();
    return request<Category>('/categories', {
      method: 'POST',
      headers,
      body: JSON.stringify(category),
    });
  },

  async updateCategory(id: string, category: Database['public']['Tables']['categories']['Update']): Promise<Category> {
    const headers = getAuthHeaders();
    return request<Category>(`/categories/${id}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(category),
    });
  },

  async deleteCategory(id: string): Promise<void> {
    const headers = getAuthHeaders();
    await request<void>(`/categories/${id}`, {
      method: 'DELETE',
      headers,
    });
  },

  async getSubjects(): Promise<Subject[]> {
    const headers = getAuthHeaders();
    return request<Subject[]>('/subjects', {
      method: 'GET',
      headers,
    });
  },

  async createSubject(subject: Database['public']['Tables']['subjects']['Insert']): Promise<Subject> {
    const headers = getAuthHeaders();
    return request<Subject>('/subjects', {
      method: 'POST',
      headers,
      body: JSON.stringify(subject),
    });
  },

  async updateSubject(id: string, subject: Database['public']['Tables']['subjects']['Update']): Promise<Subject> {
    const headers = getAuthHeaders();
    return request<Subject>(`/subjects/${id}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(subject),
    });
  },

  async deleteSubject(id: string): Promise<void> {
    const headers = getAuthHeaders();
    await request<void>(`/subjects/${id}`, {
      method: 'DELETE',
      headers,
    });
  },

  async getUsers(): Promise<Omit<User, 'password'>[]> {
    const headers = getAuthHeaders();
    return request<Omit<User, 'password'>[]>('/users', {
      method: 'GET',
      headers,
    });
  },

  async createUser(user: { full_name: string; email: string; password: string; role: string }): Promise<User> {
    const headers = getAuthHeaders();
    return request<User>('/users', {
      method: 'POST',
      headers,
      body: JSON.stringify(user),
    });
  },

  async updateUserStatus(id: string, isActive: boolean): Promise<User> {
    const headers = getAuthHeaders();
    return request<User>(`/users/${id}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ is_active: isActive }),
    });
  },
};
