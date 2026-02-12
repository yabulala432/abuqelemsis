import type { Database } from './database';

export type User = Database['public']['Tables']['users']['Row'];
export type Category = Database['public']['Tables']['categories']['Row'];
export type Subject = Database['public']['Tables']['subjects']['Row'];
export type Book = Database['public']['Tables']['books']['Row'];
export type BookCopy = Database['public']['Tables']['book_copies']['Row'];

export interface BookWithRelations extends Book {
  category?: Category | null;
  subject?: Subject | null;
}

export interface DashboardStats {
  totalBooks: number;
  totalCategories: number;
  totalSubjects: number;
  totalAdmins: number;
}
