export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type UserRole = 'SUPER_ADMIN' | 'ADMIN';
export type CopyStatus = 'AVAILABLE' | 'LOST' | 'DAMAGED';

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
      categories: {
        Row: {
          id: string;
          code: string;
          name: string;
          description: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          code: string;
          name: string;
          description?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          code?: string;
          name?: string;
          description?: string | null;
          created_at?: string;
        };
      };
      subjects: {
        Row: {
          id: string;
          code: string;
          name: string;
          description: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          code: string;
          name: string;
          description?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          code?: string;
          name?: string;
          description?: string | null;
          created_at?: string;
        };
      };
      books: {
        Row: {
          id: string;
          title: string;
          author: string | null;
          publisher: string | null;
          year: number | null;
          language: string | null;
          isbn: string | null;
          accession_number: string;
          shelf_location: string | null;
          book_count: number;
          category_id: string | null;
          subject_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          author?: string | null;
          publisher?: string | null;
          year?: number | null;
          language?: string | null;
          isbn?: string | null;
          accession_number: string;
          shelf_location?: string | null;
          book_count?: number;
          category_id?: string | null;
          subject_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          author?: string | null;
          publisher?: string | null;
          year?: number | null;
          language?: string | null;
          isbn?: string | null;
          accession_number?: string;
          shelf_location?: string | null;
          book_count?: number;
          category_id?: string | null;
          subject_id?: string | null;
          created_at?: string;
        };
      };
      book_copies: {
        Row: {
          id: string;
          barcode: string;
          status: CopyStatus;
          book_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          barcode: string;
          status?: CopyStatus;
          book_id: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          barcode?: string;
          status?: CopyStatus;
          book_id?: string;
          created_at?: string;
        };
      };
    };
  };
}
