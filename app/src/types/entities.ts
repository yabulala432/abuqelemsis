import type { Database } from './database';

export type User = Database['public']['Tables']['users']['Row'];
export type Section = Database['public']['Tables']['sections']['Row'];
export type Content = Database['public']['Tables']['contents']['Row'];
export type Book = Database['public']['Tables']['books']['Row'];
export type BookContent = Database['public']['Tables']['book_contents']['Row'];
export type BookCopy = Database['public']['Tables']['book_copies']['Row'];
export type InventoryCount = Database['public']['Tables']['inventory_counts']['Row'];
export type InventoryCountItem = Database['public']['Tables']['inventory_count_items']['Row'];

export interface BookWithRelations extends Book {
  section?: Section | null;
  contents?: Content[];
}

export interface InventoryCountItemWithBook extends InventoryCountItem {
  book?: BookWithRelations | null;
}

export interface DashboardStats {
  totalBooks: number;
  totalSections: number;
  totalContents: number;
  totalCopies: number;
  totalAdmins: number;
}
