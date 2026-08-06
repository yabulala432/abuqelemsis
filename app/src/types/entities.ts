import type { Database } from "./database";

export type User = Database["public"]["Tables"]["users"]["Row"];
export type Section = Database["public"]["Tables"]["sections"]["Row"];
export type Content = Database["public"]["Tables"]["contents"]["Row"];
export type Book = Database["public"]["Tables"]["books"]["Row"];
export type BookContent = Database["public"]["Tables"]["book_contents"]["Row"];
export type BookCopy = Database["public"]["Tables"]["book_copies"]["Row"];
export type InventoryCount =
  Database["public"]["Tables"]["inventory_counts"]["Row"];
export type InventoryCountItem =
  Database["public"]["Tables"]["inventory_count_items"]["Row"];
export type LibrarianAttendanceTemplate =
  Database["public"]["Tables"]["librarian_attendance_templates"]["Row"];
export type LibrarianAttendanceSlot =
  Database["public"]["Tables"]["librarian_attendance_slots"]["Row"];
export type LibrarianAttendanceLog =
  Database["public"]["Tables"]["librarian_attendance_logs"]["Row"];
export type LibrarianJournalTemplate =
  Database["public"]["Tables"]["librarian_journal_templates"]["Row"];
export type LibrarianJournalField =
  Database["public"]["Tables"]["librarian_journal_fields"]["Row"];
export type LibrarianJournalEntry =
  Database["public"]["Tables"]["librarian_journal_entries"]["Row"];
export type Borrower = Database["public"]["Tables"]["borrowers"]["Row"];
export type BookLoan = Database["public"]["Tables"]["book_loans"]["Row"];
export type BookIncident =
  Database["public"]["Tables"]["book_incidents"]["Row"];

export interface BookWithRelations extends Book {
  section?: Section | null;
  contents?: Content[];
  copies?: BookCopy[];
  availability?: {
    total_copies: number;
    physical_available_copies: number;
    available_now: number;
    borrowed_copies: number;
    damaged_copies: number;
    missing_copies: number;
    on_hold_copies: number;
    unresolved_incidents: number;
    unresolved_incidents_by_type: Record<string, number>;
  };
}

export interface InventoryCountWithSection extends InventoryCount {
  section?: Section | null;
}

export interface InventoryCountItemWithBook extends InventoryCountItem {
  book?: BookWithRelations | null;
}

export interface LibrarianAttendanceSlotWithUser extends LibrarianAttendanceSlot {
  assigned_user?: Pick<User, "id" | "full_name" | "email" | "role"> | null;
  template?: Pick<
    LibrarianAttendanceTemplate,
    "id" | "name" | "description" | "is_active"
  > | null;
}

export interface LibrarianAttendanceTemplateWithSlots extends LibrarianAttendanceTemplate {
  slots?: LibrarianAttendanceSlotWithUser[];
}

export interface LibrarianAttendanceLogWithRelations extends LibrarianAttendanceLog {
  user?: Pick<User, "id" | "full_name" | "email"> | null;
  slot?: Pick<
    LibrarianAttendanceSlot,
    "id" | "day_of_week" | "start_time" | "end_time" | "label"
  > | null;
  template?: Pick<LibrarianAttendanceTemplate, "id" | "name"> | null;
}

export interface LibrarianJournalTemplateWithFields extends LibrarianJournalTemplate {
  fields?: LibrarianJournalField[];
}

export interface LibrarianJournalDefinition {
  template: {
    id: string;
    name: string;
    description: string | null;
    is_active: boolean;
    is_system: boolean;
  };
  fields: Array<{
    id: string;
    template_id: string;
    key: string;
    label: string;
    field_type: LibrarianJournalField["field_type"];
    options?: string[] | null;
    required: boolean;
    sort_order: number;
  }>;
}

export interface LibrarianJournalEntryWithRelations extends LibrarianJournalEntry {
  user?: Pick<User, "id" | "full_name" | "email"> | null;
  template?: Pick<LibrarianJournalTemplate, "id" | "name"> | null;
}

export interface DashboardStats {
  totalBooks: number;
  totalSections: number;
  totalContents: number;
  totalCopies: number;
  totalAdmins: number;
  totalBorrowers: number;
  activeLoans: number;
  totalIncidents: number;
}

export interface BorrowerWithRegistrar extends Borrower {
  registered_by_user?: Pick<User, "id" | "full_name" | "email"> | null;
}

export interface BookLoanWithRelations extends BookLoan {
  borrower?: Pick<
    Borrower,
    "id" | "full_name" | "phone" | "email" | "is_authorized" | "is_active"
  > | null;
  book_copy?:
    | (Pick<
        BookCopy,
        "id" | "copy_label" | "copy_number" | "status" | "book_id"
      > & {
        book?:
          | (Pick<Book, "id" | "code" | "title" | "author" | "section_id"> & {
              section?: Pick<Section, "id" | "name"> | null;
            })
          | null;
      })
    | null;
  issued_by_user?: Pick<User, "id" | "full_name" | "email"> | null;
  returned_by_user?: Pick<User, "id" | "full_name" | "email"> | null;
}

export interface BookIncidentWithRelations extends BookIncident {
  book_copy?:
    | (Pick<
        BookCopy,
        "id" | "copy_label" | "copy_number" | "status" | "book_id"
      > & {
        book?:
          | (Pick<Book, "id" | "code" | "title" | "author" | "section_id"> & {
              section?: Pick<Section, "id" | "name"> | null;
            })
          | null;
      })
    | null;
  reported_by_user?: Pick<User, "id" | "full_name" | "email"> | null;
}

export interface DashboardAnalytics {
  range: {
    from: string;
    to: string;
  };
  summary: {
    total_loans: number;
    active_loans: number;
    returned_loans: number;
    overdue_loans: number;
    total_borrowers: number;
    authorized_borrowers: number;
    active_borrowers: number;
    new_borrowers_in_range: number;
    total_incidents: number;
    unresolved_incidents: number;
  };
  loans_trend: Array<{
    period: string;
    loans: number;
    returns: number;
  }>;
  top_borrowers: Array<{
    borrower_id: string;
    borrower_name: string;
    loans: number;
  }>;
  incidents_by_type: Array<{
    incident_type: string;
    count: number;
  }>;
  time_management: {
    range: {
      from: string;
      to: string;
    };
    grace_minutes: number;
    summary: {
      scheduled_slots: number;
      scheduled_minutes: number;
      logged_slots: number;
      logged_minutes: number;
      unlogged_slots: number;
      unlogged_minutes: number;
      slots_with_recorded_start: number;
      slots_with_recorded_end: number;
      on_time_start_slots: number;
      late_start_slots: number;
      start_punctuality_rate: number;
      confirmed_unserved_minutes: number;
      estimated_unserved_minutes_if_unlogged_closed: number;
      late_start_minutes: { average: number; p50: number; p90: number };
      early_close_minutes: { average: number; p50: number; p90: number };
      data_completeness: {
        start_time_record_rate: number;
        end_time_record_rate: number;
        slot_log_coverage_rate: number;
      };
    };
    by_day: Array<{
      date: string;
      scheduled_slots: number;
      scheduled_minutes: number;
      logged_slots: number;
      unlogged_slots: number;
      confirmed_unserved_minutes: number;
      estimated_unserved_minutes_if_unlogged_closed: number;
      slot_log_coverage_rate: number;
      start_punctuality_rate: number;
    }>;
    distributions: {
      late_start_minutes_buckets: Array<{ label: string; count: number }>;
    };
    data_quality: {
      template_id: string | null;
      template_name: string | null;
      slots_in_template: number;
      note: string;
    };
  };
}

export interface JournalTrafficAnalytics {
  range: {
    from: string;
    to: string;
  };
  summary: {
    total_entries: number;
    total_estimated_users: number;
    average_users_per_entry: number;
    peak_day: string | null;
    peak_day_user_count: number;
    peak_hour: string | null;
    peak_hour_user_count: number;
    keyword_matched_entries: number;
    numeric_fallback_entries: number;
    zero_metric_entries: number;
  };
  by_day_of_week: Array<{
    day_of_week: number;
    label: string;
    user_count: number;
    entries: number;
  }>;
  by_hour_of_day: Array<{
    hour: number;
    label: string;
    user_count: number;
    entries: number;
  }>;
  heatmap: Array<{
    day_of_week: number;
    label: string;
    hours: Array<{
      hour: number;
      label: string;
      user_count: number;
      entries: number;
    }>;
  }>;
  daily_trend: Array<{
    date: string;
    user_count: number;
    entries: number;
  }>;
  top_time_slots: Array<{
    slot: string;
    user_count: number;
    entries: number;
  }>;
  by_librarian: Array<{
    user_id: string;
    full_name: string;
    entries: number;
    estimated_users: number;
  }>;
}
