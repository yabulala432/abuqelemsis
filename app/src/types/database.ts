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
export type JournalFieldType = 'CHECKBOX' | 'NUMBER' | 'BOOLEAN' | 'CHOICE';
export type BookLoanStatus = 'BORROWED' | 'RETURNED';
export type BookIncidentType = 'DAMAGED' | 'RIPPED' | 'MISSING' | 'OTHER';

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
          acquisition_entries: Json[] | null;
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
          acquisition_entries?: Json[] | null;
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
          acquisition_entries?: Json[] | null;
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
          section_id: string;
          count_date: string;
          status: InventoryCountStatus;
          started_at: string | null;
          ended_at: string | null;
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          section_id: string;
          count_date: string;
          status?: InventoryCountStatus;
          started_at?: string | null;
          ended_at?: string | null;
          notes?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          section_id?: string;
          count_date?: string;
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
      librarian_attendance_templates: {
        Row: {
          id: string;
          name: string;
          description: string | null;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          description?: string | null;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          description?: string | null;
          is_active?: boolean;
          created_at?: string;
        };
      };
      librarian_attendance_slots: {
        Row: {
          id: string;
          template_id: string;
          day_of_week: number;
          start_time: string;
          end_time: string;
          label: string | null;
          assigned_user_id: string | null;
          assigned_user_ids?: Json[] | null;
          sort_order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          template_id: string;
          day_of_week: number;
          start_time: string;
          end_time: string;
          label?: string | null;
          assigned_user_id?: string | null;
          assigned_user_ids?: Json[] | null;
          sort_order?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          template_id?: string;
          day_of_week?: number;
          start_time?: string;
          end_time?: string;
          label?: string | null;
          assigned_user_id?: string | null;
          assigned_user_ids?: Json[] | null;
          sort_order?: number;
          created_at?: string;
        };
      };
      librarian_attendance_logs: {
        Row: {
          id: string;
          template_id: string;
          slot_id: string;
          user_id: string;
          service_date: string;
          arrival_time: string | null;
          opening_time: string | null;
          leave_time: string | null;
          notes: string | null;
          service_events: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          template_id: string;
          slot_id: string;
          user_id: string;
          service_date: string;
          arrival_time?: string | null;
          opening_time?: string | null;
          leave_time?: string | null;
          notes?: string | null;
          service_events?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          template_id?: string;
          slot_id?: string;
          user_id?: string;
          service_date?: string;
          arrival_time?: string | null;
          opening_time?: string | null;
          leave_time?: string | null;
          notes?: string | null;
          service_events?: string | null;
          created_at?: string;
        };
      };
      librarian_journal_templates: {
        Row: {
          id: string;
          name: string;
          description: string | null;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          description?: string | null;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          description?: string | null;
          is_active?: boolean;
          created_at?: string;
        };
      };
      librarian_journal_fields: {
        Row: {
          id: string;
          template_id: string;
          key: string;
          label: string;
          field_type: JournalFieldType;
          options?: Json[] | null;
          required: boolean;
          sort_order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          template_id: string;
          key: string;
          label: string;
          field_type: JournalFieldType;
          options?: Json[] | null;
          required?: boolean;
          sort_order?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          template_id?: string;
          key?: string;
          label?: string;
          field_type?: JournalFieldType;
          options?: Json[] | null;
          required?: boolean;
          sort_order?: number;
          created_at?: string;
        };
      };
      librarian_journal_entries: {
        Row: {
          id: string;
          template_id: string;
          user_id: string;
          service_date: string;
          shift_start: string | null;
          shift_end: string | null;
          notes: string | null;
          field_values: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          template_id: string;
          user_id: string;
          service_date: string;
          shift_start?: string | null;
          shift_end?: string | null;
          notes?: string | null;
          field_values?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          template_id?: string;
          user_id?: string;
          service_date?: string;
          shift_start?: string | null;
          shift_end?: string | null;
          notes?: string | null;
          field_values?: Json;
          created_at?: string;
        };
      };
      borrowers: {
        Row: {
          id: string;
          full_name: string;
          phone: string | null;
          email: string | null;
          address: string | null;
          is_authorized: boolean;
          is_active: boolean;
          registered_by_user_id: string | null;
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          full_name: string;
          phone?: string | null;
          email?: string | null;
          address?: string | null;
          is_authorized?: boolean;
          is_active?: boolean;
          registered_by_user_id?: string | null;
          notes?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          phone?: string | null;
          email?: string | null;
          address?: string | null;
          is_authorized?: boolean;
          is_active?: boolean;
          registered_by_user_id?: string | null;
          notes?: string | null;
          created_at?: string;
        };
      };
      book_loans: {
        Row: {
          id: string;
          borrower_id: string;
          book_copy_id: string;
          issued_by_user_id: string;
          issue_date: string;
          due_date: string | null;
          returned_at: string | null;
          returned_by_user_id: string | null;
          status: BookLoanStatus;
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          borrower_id: string;
          book_copy_id: string;
          issued_by_user_id: string;
          issue_date: string;
          due_date?: string | null;
          returned_at?: string | null;
          returned_by_user_id?: string | null;
          status?: BookLoanStatus;
          notes?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          borrower_id?: string;
          book_copy_id?: string;
          issued_by_user_id?: string;
          issue_date?: string;
          due_date?: string | null;
          returned_at?: string | null;
          returned_by_user_id?: string | null;
          status?: BookLoanStatus;
          notes?: string | null;
          created_at?: string;
        };
      };
      book_incidents: {
        Row: {
          id: string;
          book_copy_id: string;
          reported_by_user_id: string | null;
          reported_by_user_ids: Json[] | null;
          incident_type: BookIncidentType;
          incident_date: string;
          description: string | null;
          action_taken: string | null;
          resolved: boolean;
          resolved_at: string | null;
          resolved_notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          book_copy_id: string;
          reported_by_user_id?: string | null;
          reported_by_user_ids?: Json[] | null;
          incident_type: BookIncidentType;
          incident_date: string;
          description?: string | null;
          action_taken?: string | null;
          resolved?: boolean;
          resolved_at?: string | null;
          resolved_notes?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          book_copy_id?: string;
          reported_by_user_id?: string | null;
          reported_by_user_ids?: Json[] | null;
          incident_type?: BookIncidentType;
          incident_date?: string;
          description?: string | null;
          action_taken?: string | null;
          resolved?: boolean;
          resolved_at?: string | null;
          resolved_notes?: string | null;
          created_at?: string;
        };
      };
    };
  };
}
