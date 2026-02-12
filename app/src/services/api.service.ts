import { supabase } from '../lib/supabase';
import type { Book, Category, Subject, User, BookWithRelations, DashboardStats } from '../types/entities';
import type { Database } from '../types/database';
import { authService } from './auth.service';

const setupAuthInterceptor = () => {
  const token = authService.getToken();
  if (token) {
    const user = authService.decodeToken(token);
    if (user && user.id) {
      return user.id;
    }
  }
  throw new Error('Not authenticated');
};

export const apiService = {
  async getDashboardStats(): Promise<DashboardStats> {
    setupAuthInterceptor();

    const [booksCount, categoriesCount, subjectsCount, usersCount] = await Promise.all([
      supabase.from('books').select('*', { count: 'exact', head: true }),
      supabase.from('categories').select('*', { count: 'exact', head: true }),
      supabase.from('subjects').select('*', { count: 'exact', head: true }),
      supabase.from('users').select('*', { count: 'exact', head: true }),
    ]);

    return {
      totalBooks: booksCount.count || 0,
      totalCategories: categoriesCount.count || 0,
      totalSubjects: subjectsCount.count || 0,
      totalAdmins: usersCount.count || 0,
    };
  },

  async getBooks(): Promise<BookWithRelations[]> {
    setupAuthInterceptor();

    const { data, error } = await supabase
      .from('books')
      .select(`
        *,
        category:categories(*),
        subject:subjects(*)
      `)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data as BookWithRelations[];
  },

  async createBook(book: Database['public']['Tables']['books']['Insert']): Promise<Book> {
    setupAuthInterceptor();

    const { data, error } = await supabase
      .from('books')
      .insert(book)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async updateBook(id: string, book: Database['public']['Tables']['books']['Update']): Promise<Book> {
    setupAuthInterceptor();

    const { data, error } = await supabase
      .from('books')
      .update(book)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async deleteBook(id: string): Promise<void> {
    setupAuthInterceptor();

    const { error } = await supabase
      .from('books')
      .delete()
      .eq('id', id);

    if (error) throw error;
  },

  async getCategories(): Promise<Category[]> {
    setupAuthInterceptor();

    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .order('name', { ascending: true });

    if (error) throw error;
    return data;
  },

  async createCategory(category: Database['public']['Tables']['categories']['Insert']): Promise<Category> {
    setupAuthInterceptor();

    const { data, error } = await supabase
      .from('categories')
      .insert(category)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async updateCategory(id: string, category: Database['public']['Tables']['categories']['Update']): Promise<Category> {
    setupAuthInterceptor();

    const { data, error } = await supabase
      .from('categories')
      .update(category)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async deleteCategory(id: string): Promise<void> {
    setupAuthInterceptor();

    const { error } = await supabase
      .from('categories')
      .delete()
      .eq('id', id);

    if (error) throw error;
  },

  async getSubjects(): Promise<Subject[]> {
    setupAuthInterceptor();

    const { data, error } = await supabase
      .from('subjects')
      .select('*')
      .order('name', { ascending: true });

    if (error) throw error;
    return data;
  },

  async createSubject(subject: Database['public']['Tables']['subjects']['Insert']): Promise<Subject> {
    setupAuthInterceptor();

    const { data, error } = await supabase
      .from('subjects')
      .insert(subject)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async updateSubject(id: string, subject: Database['public']['Tables']['subjects']['Update']): Promise<Subject> {
    setupAuthInterceptor();

    const { data, error } = await supabase
      .from('subjects')
      .update(subject)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async deleteSubject(id: string): Promise<void> {
    setupAuthInterceptor();

    const { error } = await supabase
      .from('subjects')
      .delete()
      .eq('id', id);

    if (error) throw error;
  },

  async getUsers(): Promise<Omit<User, 'password'>[]> {
    setupAuthInterceptor();

    const { data, error } = await supabase
      .from('users')
      .select('id, full_name, email, role, is_active, created_at')
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  },

  async createUser(user: { full_name: string; email: string; password: string; role: string }): Promise<void> {
    setupAuthInterceptor();

    const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
    const response = await fetch(`${SUPABASE_URL}/functions/v1/create-user`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(user),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to create user');
    }
  },

  async updateUserStatus(id: string, isActive: boolean): Promise<User> {
    setupAuthInterceptor();

    const { data, error } = await supabase
      .from('users')
      .update({ is_active: isActive })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  },
};
