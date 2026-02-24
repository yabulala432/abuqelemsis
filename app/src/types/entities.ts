import type { Database } from './database';

export type User = Database['public']['Tables']['users']['Row'];
export type Section = Database['public']['Tables']['sections']['Row'];
export type Content = Database['public']['Tables']['contents']['Row'];
export type Book = Database['public']['Tables']['books']['Row'];
export type BookContent = Database['public']['Tables']['book_contents']['Row'];
export type BookCopy = Database['public']['Tables']['book_copies']['Row'];
export type InventoryCount = Database['public']['Tables']['inventory_counts']['Row'];
export type InventoryCountItem = Database['public']['Tables']['inventory_count_items']['Row'];
export type LibrarianAttendanceTemplate = Database['public']['Tables']['librarian_attendance_templates']['Row'];
export type LibrarianAttendanceSlot = Database['public']['Tables']['librarian_attendance_slots']['Row'];
export type LibrarianAttendanceLog = Database['public']['Tables']['librarian_attendance_logs']['Row'];
export type LibrarianJournalTemplate = Database['public']['Tables']['librarian_journal_templates']['Row'];
export type LibrarianJournalField = Database['public']['Tables']['librarian_journal_fields']['Row'];
export type LibrarianJournalEntry = Database['public']['Tables']['librarian_journal_entries']['Row'];

export interface BookWithRelations extends Book {
  section?: Section | null;
  contents?: Content[];
}

export interface InventoryCountWithSection extends InventoryCount {
  section?: Section | null;
}

export interface InventoryCountItemWithBook extends InventoryCountItem {
  book?: BookWithRelations | null;
}

export interface LibrarianAttendanceSlotWithUser extends LibrarianAttendanceSlot {
  assigned_user?: Pick<User, 'id' | 'full_name' | 'email' | 'role'> | null;
  template?: Pick<LibrarianAttendanceTemplate, 'id' | 'name' | 'description' | 'is_active'> | null;
}

export interface LibrarianAttendanceTemplateWithSlots extends LibrarianAttendanceTemplate {
  slots?: LibrarianAttendanceSlotWithUser[];
}

export interface LibrarianAttendanceLogWithRelations extends LibrarianAttendanceLog {
  user?: Pick<User, 'id' | 'full_name' | 'email'> | null;
  slot?: Pick<LibrarianAttendanceSlot, 'id' | 'day_of_week' | 'start_time' | 'end_time' | 'label'> | null;
  template?: Pick<LibrarianAttendanceTemplate, 'id' | 'name'> | null;
}

export interface LibrarianJournalTemplateWithFields extends LibrarianJournalTemplate {
  fields?: LibrarianJournalField[];
}

export interface LibrarianJournalEntryWithRelations extends LibrarianJournalEntry {
  user?: Pick<User, 'id' | 'full_name' | 'email'> | null;
  template?: Pick<LibrarianJournalTemplate, 'id' | 'name'> | null;
}

export interface DashboardStats {
  totalBooks: number;
  totalSections: number;
  totalContents: number;
  totalCopies: number;
  totalAdmins: number;
}
