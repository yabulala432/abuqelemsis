export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type UserRole = 'SUPER_ADMIN' | 'ADMIN' | 'LIBRARIAN';
export type CopyStatus = 'AVAILABLE' | 'LOST' | 'DAMAGED';
export type InventoryCountStatus = 'DRAFT' | 'IN_PROGRESS' | 'COMPLETED';

export interface Database {
  public: {
    Tables: {
      users: {
        Row: {
          id: string;
          full_name: string;
          email: string;
          password: string;
          role: UserRole;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          full_name: string;
          email: string;
          password: string;
          role?: UserRole;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          email?: string;
          password?: string;
          role?: UserRole;
          is_active?: boolean;
          created_at?: string;
        };
      };
      sections: {
        Row: {
          id: string;
          name: string;
          sheet_index: number | null;
          description: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          sheet_index?: number | null;
          description?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          sheet_index?: number | null;
          description?: string | null;
          created_at?: string;
        };
      };
      contents: {
        Row: {
          id: string;
          name: string;
          description: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          description?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          description?: string | null;
          created_at?: string;
        };
      };
      books: {
        Row: {
          id: string;
          code: string;
          title: string;
          author: string | null;
          publisher: string | null;
          published_year: string | null;
          translator: string | null;
          donor_name: string | null;
          price: number | null;
          received_by: string | null;
          received_month: string | null;
          received_year: string | null;
          design_illustration: string | null;
          age_range: string | null;
          total_copies: number;
          section_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          code: string;
          title: string;
          author?: string | null;
          publisher?: string | null;
          published_year?: string | null;
          translator?: string | null;
          donor_name?: string | null;
          price?: number | null;
          received_by?: string | null;
          received_month?: string | null;
          received_year?: string | null;
          design_illustration?: string | null;
          age_range?: string | null;
          total_copies?: number;
          section_id: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          code?: string;
          title?: string;
          author?: string | null;
          publisher?: string | null;
          published_year?: string | null;
          translator?: string | null;
          donor_name?: string | null;
          price?: number | null;
          received_by?: string | null;
          received_month?: string | null;
          received_year?: string | null;
          design_illustration?: string | null;
          age_range?: string | null;
          total_copies?: number;
          section_id?: string;
          created_at?: string;
        };
      };
      book_contents: {
        Row: {
          id: string;
          book_id: string;
          content_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          book_id: string;
          content_id: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          book_id?: string;
          content_id?: string;
          created_at?: string;
        };
      };
      book_copies: {
        Row: {
          id: string;
          copy_label: string | null;
          copy_number: number | null;
          status: CopyStatus;
          book_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          copy_label?: string | null;
          copy_number?: number | null;
          status?: CopyStatus;
          book_id: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          copy_label?: string | null;
          copy_number?: number | null;
          status?: CopyStatus;
          book_id?: string;
          created_at?: string;
        };
      };
      inventory_counts: {
        Row: {
          id: string;
          name: string;
          status: InventoryCountStatus;
          started_at: string | null;
          ended_at: string | null;
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          status?: InventoryCountStatus;
          started_at?: string | null;
          ended_at?: string | null;
          notes?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          status?: InventoryCountStatus;
          started_at?: string | null;
          ended_at?: string | null;
          notes?: string | null;
          created_at?: string;
        };
      };
      inventory_count_items: {
        Row: {
          id: string;
          count_id: string;
          book_id: string;
          expected_count: number;
          actual_count: number | null;
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          count_id: string;
          book_id: string;
          expected_count: number;
          actual_count?: number | null;
          notes?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          count_id?: string;
          book_id?: string;
          expected_count?: number;
          actual_count?: number | null;
          notes?: string | null;
          created_at?: string;
        };
      };
    };
  };
}
