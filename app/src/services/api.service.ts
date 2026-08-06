import type {
  Book,
  BookWithRelations,
  Content,
  Section,
  User,
  DashboardStats,
  DashboardAnalytics,
  JournalTrafficAnalytics,
  InventoryCount,
  InventoryCountWithSection,
  InventoryCountItemWithBook,
  LibrarianAttendanceTemplateWithSlots,
  LibrarianAttendanceLogWithRelations,
  LibrarianAttendanceSlotWithUser,
  LibrarianJournalTemplateWithFields,
  LibrarianJournalDefinition,
  LibrarianJournalEntryWithRelations,
  BorrowerWithRegistrar,
  BookLoanWithRelations,
  BookIncidentWithRelations,
} from "../types/entities";
import type { Database } from "../types/database";
import { authService } from "./auth.service";
import { getApiBaseUrl } from "./apiBaseUrl";

const API_URL = getApiBaseUrl();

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

type BookUpsertInput = Database["public"]["Tables"]["books"]["Insert"] & {
  content_ids?: string[];
};

type BookUpdateInput = Database["public"]["Tables"]["books"]["Update"] & {
  content_ids?: string[];
};

const request = async <T>(
  path: string,
  options: RequestInit = {},
): Promise<T> => {
  const headers: HeadersInit = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  if (!("Authorization" in headers)) {
    const token = authService.getToken();
    if (token && authService.isTokenValid(token)) {
      (headers as Record<string, string>).Authorization = `Bearer ${token}`;
    } else if (token) {
      authService.removeToken();
    }
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let message = "Request failed";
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

const requestPublic = async <T>(
  path: string,
  options: RequestInit = {},
): Promise<T> => {
  const headers: HeadersInit = {
    ...(options.body ? { "Content-Type": "application/json" } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let message = "Request failed";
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

const downloadFile = async (path: string, fallbackName: string) => {
  const token = authService.getToken();
  const validToken = token && authService.isTokenValid(token) ? token : null;
  const response = await fetch(`${API_URL}${path}`, {
    method: "GET",
    headers: validToken
      ? {
          Authorization: `Bearer ${validToken}`,
        }
      : {},
  });

  if (!response.ok) {
    throw new Error("Download failed");
  }

  const blob = await response.blob();
  const disposition = response.headers.get("content-disposition") || "";
  const fileNameMatch = disposition.match(/filename="?([^"]+)"?/i);
  const fileName = fileNameMatch?.[1] || fallbackName;

  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.URL.revokeObjectURL(url);
};

const buildQuery = (
  params: Record<string, string | number | undefined | null>,
) => {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "") return;
    query.set(key, String(value));
  });
  const qs = query.toString();
  return qs ? `?${qs}` : "";
};

export const apiService = {
  async getDashboardStats(): Promise<DashboardStats> {
    return request<DashboardStats>("/dashboard/stats", {
      method: "GET",
    });
  },

  async getDashboardAnalytics(
    params: { from?: string; to?: string } = {},
  ): Promise<DashboardAnalytics> {
    const query = buildQuery(params);
    return request<DashboardAnalytics>(`/dashboard/analytics${query}`, {
      method: "GET",
    });
  },

  async exportDashboardAnalytics(
    params: { from?: string; to?: string } = {},
  ): Promise<void> {
    const query = buildQuery(params);
    await downloadFile(
      `/dashboard/analytics/export${query}`,
      `dashboard_analytics_${Date.now()}.xlsx`,
    );
  },

  async getBooksPaged(
    page = 1,
    limit = 10,
    params: {
      search?: string;
      section_id?: string;
      content_id?: string;
      include_copies?: string;
      sort_by?: string;
      sort_order?: "asc" | "desc";
    } = {},
  ): Promise<PaginatedResponse<BookWithRelations>> {
    const query = buildQuery({
      page,
      limit,
      search: params.search,
      section_id: params.section_id,
      content_id: params.content_id,
      include_copies: params.include_copies,
      sort_by: params.sort_by,
      sort_order: params.sort_order,
    });
    return request<PaginatedResponse<BookWithRelations>>(
      `/books/paged${query}`,
      {
        method: "GET",
      },
    );
  },

  async getPublicBooksPaged(
    page = 1,
    limit = 10,
    params: {
      search?: string;
      section_id?: string;
      content_id?: string;
      sort_by?: string;
      sort_order?: "asc" | "desc";
    } = {},
  ): Promise<PaginatedResponse<BookWithRelations>> {
    const query = buildQuery({
      page,
      limit,
      search: params.search,
      section_id: params.section_id,
      content_id: params.content_id,
      sort_by: params.sort_by,
      sort_order: params.sort_order,
    });
    return requestPublic<PaginatedResponse<BookWithRelations>>(
      `/books/paged${query}`,
      {
        method: "GET",
      },
    );
  },

  async getBooks(
    params: {
      search?: string;
      section_id?: string;
      content_id?: string;
      include_copies?: string;
      sort_by?: string;
      sort_order?: "asc" | "desc";
    } = {},
  ): Promise<BookWithRelations[]> {
    const query = buildQuery({
      search: params.search,
      section_id: params.section_id,
      content_id: params.content_id,
      include_copies: params.include_copies,
      sort_by: params.sort_by,
      sort_order: params.sort_order,
    });
    return request<BookWithRelations[]>(`/books${query}`, {
      method: "GET",
    });
  },

  async createBook(book: BookUpsertInput): Promise<Book> {
    return request<Book>("/books", {
      method: "POST",
      body: JSON.stringify(book),
    });
  },

  async updateBook(id: string, book: BookUpdateInput): Promise<Book> {
    return request<Book>(`/books/${id}`, {
      method: "PUT",
      body: JSON.stringify(book),
    });
  },

  async deleteBook(id: string): Promise<void> {
    await request<void>(`/books/${id}`, {
      method: "DELETE",
    });
  },

  async getSectionsPaged(
    page = 1,
    limit = 10,
  ): Promise<PaginatedResponse<Section>> {
    const query = buildQuery({ page, limit });
    return request<PaginatedResponse<Section>>(`/sections/paged${query}`, {
      method: "GET",
    });
  },

  async getSections(): Promise<Section[]> {
    return request<Section[]>("/sections", {
      method: "GET",
    });
  },

  async getPublicSections(): Promise<Section[]> {
    return requestPublic<Section[]>("/sections", {
      method: "GET",
    });
  },

  async createSection(
    section: Database["public"]["Tables"]["sections"]["Insert"],
  ): Promise<Section> {
    return request<Section>("/sections", {
      method: "POST",
      body: JSON.stringify(section),
    });
  },

  async updateSection(
    id: string,
    section: Database["public"]["Tables"]["sections"]["Update"],
  ): Promise<Section> {
    return request<Section>(`/sections/${id}`, {
      method: "PUT",
      body: JSON.stringify(section),
    });
  },

  async deleteSection(id: string): Promise<void> {
    await request<void>(`/sections/${id}`, {
      method: "DELETE",
    });
  },

  async getContentsPaged(
    page = 1,
    limit = 10,
  ): Promise<PaginatedResponse<Content>> {
    const query = buildQuery({ page, limit });
    return request<PaginatedResponse<Content>>(`/contents/paged${query}`, {
      method: "GET",
    });
  },

  async getContents(): Promise<Content[]> {
    return request<Content[]>("/contents", {
      method: "GET",
    });
  },

  async getPublicContents(): Promise<Content[]> {
    return requestPublic<Content[]>("/contents", {
      method: "GET",
    });
  },

  async createContent(
    content: Database["public"]["Tables"]["contents"]["Insert"],
  ): Promise<Content> {
    return request<Content>("/contents", {
      method: "POST",
      body: JSON.stringify(content),
    });
  },

  async updateContent(
    id: string,
    content: Database["public"]["Tables"]["contents"]["Update"],
  ): Promise<Content> {
    return request<Content>(`/contents/${id}`, {
      method: "PUT",
      body: JSON.stringify(content),
    });
  },

  async deleteContent(id: string): Promise<void> {
    await request<void>(`/contents/${id}`, {
      method: "DELETE",
    });
  },

  async getInventoryCounts(): Promise<InventoryCountWithSection[]> {
    return request<InventoryCountWithSection[]>("/inventory-counts", {
      method: "GET",
    });
  },

  async createInventoryCount(payload: {
    section_id: string;
    count_date: string;
    notes?: string | null;
  }): Promise<InventoryCount> {
    return request<InventoryCount>("/inventory-counts", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async updateInventoryCount(
    id: string,
    payload: {
      section_id?: string;
      count_date?: string;
      status?: string;
      notes?: string | null;
      started_at?: string | null;
      ended_at?: string | null;
    },
  ): Promise<InventoryCount> {
    return request<InventoryCount>(`/inventory-counts/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  async deleteInventoryCount(id: string): Promise<void> {
    await request<void>(`/inventory-counts/${id}`, {
      method: "DELETE",
    });
  },

  async getInventoryCountItems(
    id: string,
    params: {
      search?: string;
      status?: "NOT_COUNTED" | "MATCHED" | "MISSING" | "INCREASED";
      sort_by?: string;
      sort_order?: "asc" | "desc";
    } = {},
  ): Promise<InventoryCountItemWithBook[]> {
    const query = buildQuery(params);
    return request<InventoryCountItemWithBook[]>(
      `/inventory-counts/${id}/items${query}`,
      {
        method: "GET",
      },
    );
  },

  async updateInventoryCountItem(
    countId: string,
    itemId: string,
    payload: { actual_count?: number | null; notes?: string | null },
  ): Promise<InventoryCountItemWithBook> {
    return request<InventoryCountItemWithBook>(
      `/inventory-counts/${countId}/items/${itemId}`,
      {
        method: "PUT",
        body: JSON.stringify(payload),
      },
    );
  },

  async getInventoryCountReport(id: string): Promise<{
    total_expected: number;
    total_actual: number;
    total_difference: number;
    not_counted_items: number;
    matched_items: number;
    mismatched_items: number;
    missing_books: number;
    increased_books: number;
    missing_quantity: number;
    increased_quantity: number;
    rows: Array<{
      item_id: string;
      book_id: string;
      code: string;
      title: string;
      author: string | null;
      section: string | null;
      expected_count: number;
      actual_count: number | null;
      difference: number;
      status: "NOT_COUNTED" | "MATCHED" | "MISSING" | "INCREASED";
      missing_quantity: number;
      increased_quantity: number;
      notes: string | null;
    }>;
  }> {
    return request(`/inventory-counts/${id}/report`, {
      method: "GET",
    });
  },

  async exportInventoryCountReport(id: string): Promise<void> {
    await downloadFile(
      `/inventory-counts/${id}/report/export`,
      `inventory-report-${id}.xlsx`,
    );
  },

  async exportBooksMainData(): Promise<void> {
    await downloadFile(
      "/books/export/main-data",
      `main_data_export_${Date.now()}.xlsx`,
    );
  },

  async importBooksMainData(file: File): Promise<{
    message: string;
    summary: {
      rows_processed: number;
      rows_skipped: number;
      sections_created: number;
      contents_created: number;
      books_created: number;
      books_updated: number;
      copies_created: number;
      content_links_created: number;
    };
  }> {
    const token = authService.getToken();
    const validToken = token && authService.isTokenValid(token) ? token : null;
    const response = await fetch(`${API_URL}/books/import/main-data`, {
      method: "POST",
      headers: {
        ...(validToken ? { Authorization: `Bearer ${validToken}` } : {}),
        "Content-Type":
          file.type ||
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      },
      body: file,
    });

    if (!response.ok) {
      let message = "Request failed";
      try {
        const data = await response.json();
        message = data?.message || data?.error || message;
      } catch {
        // ignore
      }
      throw new Error(message);
    }

    return response.json();
  },

  async getLibrarianAssignableUsers(): Promise<
    Array<Pick<User, "id" | "full_name" | "email" | "role" | "is_active">>
  > {
    return request("/librarian-journal/assignable-users", {
      method: "GET",
    });
  },

  async getAttendanceTemplates(): Promise<
    LibrarianAttendanceTemplateWithSlots[]
  > {
    return request("/librarian-journal/attendance-templates", {
      method: "GET",
    });
  },

  async createAttendanceTemplate(payload: {
    name: string;
    description?: string | null;
    is_active?: boolean;
    slots: Array<{
      day_of_week: number;
      start_time: string;
      end_time: string;
      label?: string | null;
      assigned_user_id?: string | null;
      assigned_user_ids?: string[] | null;
      sort_order?: number;
    }>;
  }): Promise<LibrarianAttendanceTemplateWithSlots> {
    return request("/librarian-journal/attendance-templates", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async updateAttendanceTemplate(
    id: string,
    payload: {
      name?: string;
      description?: string | null;
      is_active?: boolean;
      slots?: Array<{
        day_of_week: number;
        start_time: string;
        end_time: string;
        label?: string | null;
        assigned_user_id?: string | null;
        assigned_user_ids?: string[] | null;
        sort_order?: number;
      }>;
    },
  ): Promise<LibrarianAttendanceTemplateWithSlots> {
    return request(`/librarian-journal/attendance-templates/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  async deleteAttendanceTemplate(id: string): Promise<void> {
    await request<void>(`/librarian-journal/attendance-templates/${id}`, {
      method: "DELETE",
    });
  },

  async updateAttendanceAssignments(payload: {
    assignments: Array<{
      slot_id: string;
      assigned_user_id?: string | null;
      assigned_user_ids?: string[] | null;
    }>;
  }): Promise<LibrarianAttendanceTemplateWithSlots> {
    return request("/librarian-journal/attendance-assignments", {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  async getJournalTemplates(): Promise<LibrarianJournalTemplateWithFields[]> {
    return request("/librarian-journal/journal-templates", {
      method: "GET",
    });
  },

  async getJournalDefinition(): Promise<LibrarianJournalDefinition> {
    return request("/librarian-journal/journal-definition", {
      method: "GET",
    });
  },

  async createJournalTemplate(payload: {
    name: string;
    description?: string | null;
    is_active?: boolean;
    fields: Array<{
      key: string;
      label: string;
      field_type: "CHECKBOX" | "NUMBER" | "BOOLEAN" | "CHOICE";
      options?: string[];
      required?: boolean;
      sort_order?: number;
    }>;
  }): Promise<LibrarianJournalTemplateWithFields> {
    return request("/librarian-journal/journal-templates", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async updateJournalTemplate(
    id: string,
    payload: {
      name?: string;
      description?: string | null;
      is_active?: boolean;
      fields?: Array<{
        key: string;
        label: string;
        field_type: "CHECKBOX" | "NUMBER" | "BOOLEAN" | "CHOICE";
        options?: string[];
        required?: boolean;
        sort_order?: number;
      }>;
    },
  ): Promise<LibrarianJournalTemplateWithFields> {
    return request(`/librarian-journal/journal-templates/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  async deleteJournalTemplate(id: string): Promise<void> {
    await request<void>(`/librarian-journal/journal-templates/${id}`, {
      method: "DELETE",
    });
  },

  async getAttendanceSchedule(
    date: string,
  ): Promise<LibrarianAttendanceSlotWithUser[]> {
    const query = buildQuery({ date });
    return request(`/librarian-journal/attendance-schedule${query}`, {
      method: "GET",
    });
  },

  async getAttendanceLogs(
    params: {
      from?: string;
      to?: string;
      user_id?: string;
      template_id?: string;
    } = {},
  ): Promise<LibrarianAttendanceLogWithRelations[]> {
    const query = buildQuery(params);
    return request(`/librarian-journal/attendance-logs${query}`, {
      method: "GET",
    });
  },

  async createAttendanceLog(payload: {
    template_id?: string;
    slot_id: string;
    service_date: string;
    user_id?: string;
    user_ids?: string[];
    arrival_time?: string | null;
    opening_time?: string | null;
    leave_time?: string | null;
    notes?: string | null;
    service_events?: string | null;
  }): Promise<LibrarianAttendanceLogWithRelations> {
    return request("/librarian-journal/attendance-logs", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async updateAttendanceLog(
    id: string,
    payload: {
      arrival_time?: string | null;
      opening_time?: string | null;
      leave_time?: string | null;
      notes?: string | null;
      service_events?: string | null;
    },
  ): Promise<LibrarianAttendanceLogWithRelations> {
    return request(`/librarian-journal/attendance-logs/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  async getJournalEntries(
    params: {
      from?: string;
      to?: string;
      user_id?: string;
      template_id?: string;
    } = {},
  ): Promise<LibrarianJournalEntryWithRelations[]> {
    const query = buildQuery(params);
    return request(`/librarian-journal/journal-entries${query}`, {
      method: "GET",
    });
  },

  async createJournalEntry(payload: {
    service_date: string;
    user_id?: string;
    user_ids?: string[];
    serving_slot_id?: string | null;
    shift_start?: string | null;
    shift_end?: string | null;
    notes?: string | null;
    field_values?: Record<string, unknown>;
  }): Promise<
    LibrarianJournalEntryWithRelations | LibrarianJournalEntryWithRelations[]
  > {
    return request("/librarian-journal/journal-entries", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async updateJournalEntry(
    id: string,
    payload: {
      service_date?: string;
      serving_slot_id?: string | null;
      shift_start?: string | null;
      shift_end?: string | null;
      notes?: string | null;
      field_values?: Record<string, unknown>;
    },
  ): Promise<LibrarianJournalEntryWithRelations> {
    return request(`/librarian-journal/journal-entries/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  async getJournalTrafficAnalytics(
    params: {
      from?: string;
      to?: string;
      user_id?: string;
      template_id?: string;
    } = {},
  ): Promise<JournalTrafficAnalytics> {
    const query = buildQuery(params);
    return request(`/librarian-journal/journal-analytics${query}`, {
      method: "GET",
    });
  },

  async getBorrowers(
    params: {
      search?: string;
      is_authorized?: boolean;
      is_active?: boolean;
    } = {},
  ): Promise<BorrowerWithRegistrar[]> {
    const query = buildQuery({
      search: params.search,
      is_authorized:
        params.is_authorized === undefined
          ? undefined
          : String(params.is_authorized),
      is_active:
        params.is_active === undefined ? undefined : String(params.is_active),
    });
    return request(`/lending/borrowers${query}`, {
      method: "GET",
    });
  },

  async createBorrower(payload: {
    full_name: string;
    phone?: string | null;
    email?: string | null;
    address?: string | null;
    is_authorized?: boolean;
    is_active?: boolean;
    notes?: string | null;
  }): Promise<BorrowerWithRegistrar> {
    return request("/lending/borrowers", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async updateBorrower(
    id: string,
    payload: {
      full_name?: string;
      phone?: string | null;
      email?: string | null;
      address?: string | null;
      is_authorized?: boolean;
      is_active?: boolean;
      notes?: string | null;
    },
  ): Promise<BorrowerWithRegistrar> {
    return request(`/lending/borrowers/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  async getLendingLibrarians(): Promise<
    Array<Pick<User, "id" | "full_name" | "email" | "role">>
  > {
    return request("/lending/librarians", {
      method: "GET",
    });
  },

  async getAvailableBookCopies(search?: string): Promise<
    Array<{
      id: string;
      copy_label: string | null;
      copy_number: number | null;
      status: string;
      book_id: string;
      book?: {
        id: string;
        code: string;
        title: string;
        author: string | null;
        section?: {
          id: string;
          name: string;
        } | null;
      } | null;
    }>
  > {
    const query = buildQuery({ search });
    return request(`/lending/available-copies${query}`, {
      method: "GET",
    });
  },

  async getLendingBookCopies(
    params: { search?: string; status?: string; section_id?: string } = {},
  ): Promise<
    Array<{
      id: string;
      copy_label: string | null;
      copy_number: number | null;
      status: string;
      book_id: string;
      book?: {
        id: string;
        code: string;
        title: string;
        author: string | null;
        section?: {
          id: string;
          name: string;
        } | null;
      } | null;
    }>
  > {
    const query = buildQuery(params);
    return request(`/lending/copies${query}`, {
      method: "GET",
    });
  },

  async getBookLoans(
    params: {
      from?: string;
      to?: string;
      status?: "BORROWED" | "RETURNED";
      borrower_id?: string;
      issued_by_user_id?: string;
      search?: string;
    } = {},
  ): Promise<BookLoanWithRelations[]> {
    const query = buildQuery(params);
    return request(`/lending/loans${query}`, {
      method: "GET",
    });
  },

  async createBookLoan(payload: {
    borrower_id: string;
    book_copy_id: string;
    issue_date?: string;
    due_date?: string | null;
    notes?: string | null;
  }): Promise<BookLoanWithRelations> {
    return request("/lending/loans", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async returnBookLoan(
    id: string,
    payload: {
      returned_at?: string | null;
      notes?: string | null;
    } = {},
  ): Promise<BookLoanWithRelations> {
    return request(`/lending/loans/${id}/return`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  async getBookIncidents(
    params: {
      from?: string;
      to?: string;
      incident_type?: "DAMAGED" | "RIPPED" | "MISSING" | "OTHER";
      resolved?: boolean;
      reported_by_user_id?: string;
    } = {},
  ): Promise<BookIncidentWithRelations[]> {
    const query = buildQuery({
      from: params.from,
      to: params.to,
      incident_type: params.incident_type,
      resolved:
        params.resolved === undefined ? undefined : String(params.resolved),
      reported_by_user_id: params.reported_by_user_id,
    });
    return request(`/lending/incidents${query}`, {
      method: "GET",
    });
  },

  async createBookIncident(payload: {
    book_copy_id: string;
    incident_type: "DAMAGED" | "RIPPED" | "MISSING" | "OTHER";
    incident_date?: string;
    user_ids?: string[];
    description?: string | null;
    action_taken?: string | null;
  }): Promise<BookIncidentWithRelations> {
    return request("/lending/incidents", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async updateBookIncident(
    id: string,
    payload: {
      description?: string | null;
      action_taken?: string | null;
      resolved?: boolean;
      resolved_at?: string | null;
      resolved_notes?: string | null;
    },
  ): Promise<BookIncidentWithRelations> {
    return request(`/lending/incidents/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  async getUsersPaged(
    page = 1,
    limit = 10,
  ): Promise<PaginatedResponse<Omit<User, "password">>> {
    const query = buildQuery({ page, limit });
    return request<PaginatedResponse<Omit<User, "password">>>(
      `/users/paged${query}`,
      {
        method: "GET",
      },
    );
  },

  async getUsers(): Promise<Omit<User, "password">[]> {
    return request<Omit<User, "password">[]>("/users", {
      method: "GET",
    });
  },

  async createUser(user: {
    full_name: string;
    email: string;
    password: string;
    role: string;
  }): Promise<User> {
    return request<User>("/users", {
      method: "POST",
      body: JSON.stringify(user),
    });
  },

  async updateUserStatus(id: string, isActive: boolean): Promise<User> {
    return request<User>(`/users/${id}`, {
      method: "PUT",
      body: JSON.stringify({ is_active: isActive }),
    });
  },

  async deleteUser(id: string): Promise<void> {
    await request<void>(`/users/${id}`, {
      method: "DELETE",
    });
  },

  async resetUserPassword(
    id: string,
  ): Promise<{ message: string; default_password: string }> {
    return request(`/users/${id}/reset-password`, {
      method: "POST",
    });
  },

  async changePassword(payload: {
    current_password: string;
    new_password: string;
    confirm_password: string;
  }): Promise<{ message: string }> {
    return request("/users/change-password", {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },
};
