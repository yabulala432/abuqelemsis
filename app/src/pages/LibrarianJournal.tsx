import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Badge,
  Button,
  Card,
  DatePicker,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  QRCode,
  Select,
  Space,
  Statistic,
  Switch,
  Tag,
  Table,
  Tabs,
  TimePicker,
  Tooltip,
  Typography,
  message,
} from "antd";
import {
  BookOutlined,
  CalendarOutlined,
  EditOutlined,
  FileTextOutlined,
  MinusOutlined,
  PlusOutlined,
  QrcodeOutlined,
  ReloadOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import dayjs, { type Dayjs } from "dayjs";
import type { ColumnsType } from "antd/es/table";
import { apiService } from "../services/api.service";
import type {
  LibrarianAttendanceLogWithRelations,
  LibrarianJournalDefinition,
  LibrarianJournalEntryWithRelations,
  LibrarianAttendanceSlotWithUser,
  BookIncidentWithRelations,
  BookLoanWithRelations,
  BorrowerWithRegistrar,
  InventoryCountWithSection,
  Section,
  User,
} from "../types/entities";
import { useAppSettings } from "../contexts/AppSettingsContext";
import { authService } from "../services/auth.service";
import type { TranslationKey } from "../i18n/translations";
import {
  formatEthiopianDateFromGregorian,
  formatEthiopianDateFromIso,
} from "../utils/ethiopianDate";

type UnifiedNote = {
  id: string;
  source:
    | "ATTENDANCE"
    | "JOURNAL"
    | "INCIDENT"
    | "LOAN"
    | "BORROWER"
    | "INVENTORY";
  title: string;
  content: string;
  date: string;
  user: string;
  extra?: string;
};

type ChoiceFieldProps = {
  field: { id: string; key: string; label: string; options: unknown[] };
  options: string[];
  form: ReturnType<typeof Form.useForm>[0];
  onChangeOption: (fieldKey: string, option: string, delta: number) => void;
  translateLabel: (label: string) => string;
  translateOption: (option: string) => string;
  totalLabel: string;
};

const ChoiceField = ({
  field,
  options,
  form,
  onChangeOption,
  translateLabel,
  translateOption,
  totalLabel,
}: ChoiceFieldProps) => {
  const fieldValues = Form.useWatch(["field_values", field.key], form) as
    | Record<string, number>
    | undefined;
  const total = options.reduce(
    (sum, opt) => sum + (Number(fieldValues?.[opt]) || 0),
    0,
  );

  return (
    <div className="group rounded-2xl border border-slate-100 bg-slate-50/50 p-4 transition-all hover:bg-slate-50 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900/40 dark:hover:bg-slate-900/60">
      <div className="flex items-center justify-between mb-4">
        <span className="text-[13px] font-bold text-slate-600 uppercase tracking-wider dark:text-slate-400">
          {translateLabel(field.label)}
        </span>
        <div className="flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-100 dark:bg-emerald-950/30 dark:text-emerald-400 dark:ring-emerald-900/50">
          <span className="opacity-60">{totalLabel}:</span>
          <span>{total}</span>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {options.map((option) => {
          const val = Number(fieldValues?.[option]) || 0;
          return (
            <div
              key={`${field.id}-${option}`}
              className="flex flex-col items-center gap-3 rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-200/60 transition-all hover:ring-emerald-300 dark:bg-slate-800 dark:ring-slate-700 dark:hover:ring-emerald-500/50"
            >
              <span className="text-[12px] text-slate-500 font-semibold text-center leading-tight dark:text-slate-400">
                {translateOption(option)}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  size="small"
                  shape="circle"
                  icon={<MinusOutlined className="text-[10px]" />}
                  onClick={() => onChangeOption(field.key, option, -1)}
                  disabled={val <= 0}
                  className="flex h-6 w-6 items-center justify-center border-slate-200 text-slate-400 hover:border-red-200 hover:text-red-500 dark:border-slate-700 dark:text-slate-500 dark:hover:border-red-500/50"
                />
                <Form.Item name={["field_values", field.key, option]} noStyle>
                  <InputNumber
                    min={0}
                    size="small"
                    className="w-10 text-center font-bold text-slate-700 dark:text-slate-200"
                    bordered={false}
                    controls={false}
                  />
                </Form.Item>
                <Button
                  size="small"
                  shape="circle"
                  type="primary"
                  icon={<PlusOutlined className="text-[10px]" />}
                  onClick={() => onChangeOption(field.key, option, 1)}
                  className="flex h-6 w-6 items-center justify-center bg-emerald-600 hover:bg-emerald-500 border-none shadow-sm dark:bg-emerald-700 dark:hover:bg-emerald-600"
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const LibrarianJournal = () => {
  const { t } = useAppSettings();
  const currentUser = authService.getCurrentUser();
  const isLibrarian = currentUser?.role === "LIBRARIAN";
  const isAdmin =
    currentUser?.role === "ADMIN" || currentUser?.role === "SUPER_ADMIN";

  const [journalDefinition, setJournalDefinition] =
    useState<LibrarianJournalDefinition | null>(null);
  const [attendanceLogs, setAttendanceLogs] = useState<
    LibrarianAttendanceLogWithRelations[]
  >([]);
  const [journalEntries, setJournalEntries] = useState<
    LibrarianJournalEntryWithRelations[]
  >([]);
  const [bookIncidents, setBookIncidents] = useState<
    BookIncidentWithRelations[]
  >([]);
  const [bookLoans, setBookLoans] = useState<BookLoanWithRelations[]>([]);
  const [borrowers, setBorrowers] = useState<BorrowerWithRegistrar[]>([]);
  const [inventoryCounts, setInventoryCounts] = useState<
    InventoryCountWithSection[]
  >([]);

  const [assignableUsers, setAssignableUsers] = useState<
    Array<Pick<User, "id" | "full_name" | "email" | "role">>
  >([]);
  const [schedule, setSchedule] = useState<LibrarianAttendanceSlotWithUser[]>(
    [],
  );
  const [journalSchedule, setJournalSchedule] = useState<
    LibrarianAttendanceSlotWithUser[]
  >([]);
  const [sections, setSections] = useState<Section[]>([]);
  type IncidentBookCopy = Awaited<
    ReturnType<typeof apiService.getLendingBookCopies>
  >[number];
  const [bookCopies, setBookCopies] = useState<IncidentBookCopy[]>([]);

  const catalogUrl = useMemo(() => `${window.location.origin}/catalog`, []);
  const [loading, setLoading] = useState(false);
  const [incidentCopyLoading, setIncidentCopyLoading] = useState(false);
  const [attendanceLogModalOpen, setAttendanceLogModalOpen] = useState(false);
  const [journalEntryModalOpen, setJournalEntryModalOpen] = useState(false);
  const [bookIncidentModalOpen, setBookIncidentModalOpen] = useState(false);

  const [editingAttendanceLog, setEditingAttendanceLog] =
    useState<LibrarianAttendanceLogWithRelations | null>(null);
  const [editingJournalEntry, setEditingJournalEntry] =
    useState<LibrarianJournalEntryWithRelations | null>(null);

  const [attendanceFilterFrom, setAttendanceFilterFrom] = useState<
    string | undefined
  >(undefined);
  const [attendanceFilterTo, setAttendanceFilterTo] = useState<
    string | undefined
  >(undefined);
  const [journalFilterFrom, setJournalFilterFrom] = useState<
    string | undefined
  >(undefined);
  const [journalFilterTo, setJournalFilterTo] = useState<string | undefined>(
    undefined,
  );
  const [incidentFilterFrom, setIncidentFilterFrom] = useState<
    string | undefined
  >(undefined);
  const [incidentFilterTo, setIncidentFilterTo] = useState<string | undefined>(
    undefined,
  );
  const [incidentTypeFilter, setIncidentTypeFilter] = useState<
    string | undefined
  >(undefined);

  const [notesSourceFilter, setNotesSourceFilter] = useState<string>("ALL");

  const [attendanceLogForm] = Form.useForm();
  const [journalEntryForm] = Form.useForm();
  const [bookIncidentForm] = Form.useForm();

  const watchedAttendanceDate = Form.useWatch(
    "service_date",
    attendanceLogForm,
  );
  const watchedAttendanceSlotId = Form.useWatch("slot_id", attendanceLogForm);
  const watchedIncidentSectionId = Form.useWatch(
    "section_id",
    bookIncidentForm,
  );
  // const watchedJournalServingSlotId = Form.useWatch(
  //   "serving_slot_id",
  //   journalEntryForm,
  // );

  useEffect(() => {
    loadEverything();
  }, []);

  useEffect(() => {
    if (watchedAttendanceDate) {
      loadSchedule(dayjs(watchedAttendanceDate).format("YYYY-MM-DD"));
    }
  }, [watchedAttendanceDate]);

  const loadEverything = async () => {
    setLoading(true);
    try {
      const promises: any[] = [
        apiService.getJournalDefinition(),
        apiService.getAttendanceLogs(),
        apiService.getJournalEntries(),
        apiService.getBookIncidents(),
        apiService.getSections(),
        apiService.getLibrarianAssignableUsers(),
      ];

      if (isAdmin) {
        promises.push(apiService.getBookLoans());
        promises.push(apiService.getBorrowers());
        promises.push(apiService.getInventoryCounts());
      }

      const results = await Promise.all(promises);

      setJournalDefinition(results[0]);
      setAttendanceLogs(results[1]);
      setJournalEntries(results[2]);
      setBookIncidents(results[3]);
      setSections(results[4]);
      setAssignableUsers(results[5] || []);

      if (isAdmin) {
        setBookLoans(results[6] || []);
        setBorrowers(results[7] || []);
        setInventoryCounts(results[8] || []);
      }
    } catch {
      message.error(t("loadFailed"));
    } finally {
      setLoading(false);
    }
  };

  const loadSchedule = async (date: string) => {
    try {
      const data = await apiService.getAttendanceSchedule(date);
      setSchedule(data);
    } catch {
      setSchedule([]);
    }
  };

  const loadJournalSchedule = async (date: string) => {
    try {
      const data = await apiService.getAttendanceSchedule(date);
      setJournalSchedule(data);
      return data;
    } catch {
      setJournalSchedule([]);
      return [] as LibrarianAttendanceSlotWithUser[];
    }
  };

  const loadAttendanceLogs = async () => {
    try {
      const data = await apiService.getAttendanceLogs({
        from: attendanceFilterFrom,
        to: attendanceFilterTo,
      });
      setAttendanceLogs(data);
    } catch {
      message.error(t("loadFailed"));
    }
  };

  const loadJournalEntries = async () => {
    try {
      const data = await apiService.getJournalEntries({
        from: journalFilterFrom,
        to: journalFilterTo,
      });
      setJournalEntries(data);
    } catch {
      message.error(t("loadFailed"));
    }
  };

  const loadBookIncidents = async () => {
    try {
      const data = await apiService.getBookIncidents({
        from: incidentFilterFrom,
        to: incidentFilterTo,
        incident_type: incidentTypeFilter as
          | "DAMAGED"
          | "RIPPED"
          | "MISSING"
          | "OTHER"
          | undefined,
      });
      setBookIncidents(data);
    } catch {
      message.error(t("failedLoadIncidents"));
    }
  };

  const resolveAssignedUserIds = (slot: LibrarianAttendanceSlotWithUser) => {
    const ids = Array.isArray(slot.assigned_user_ids)
      ? slot.assigned_user_ids.map((id) => String(id))
      : [];
    if (slot.assigned_user_id && !ids.includes(slot.assigned_user_id)) {
      ids.unshift(slot.assigned_user_id);
    }
    return ids;
  };

  const resolveAssignedUsersLabel = (slot: LibrarianAttendanceSlotWithUser) => {
    const ids = resolveAssignedUserIds(slot);
    if (!ids.length) {
      return slot.assigned_user?.full_name || "-";
    }
    const names = ids
      .map((id) => assignableUsers.find((user) => user.id === id)?.full_name)
      .filter(Boolean);
    if (names.length) return names.join(", ");
    return slot.assigned_user?.full_name || "-";
  };

  const selectedSlot = useMemo(
    () => schedule.find((slot) => slot.id === watchedAttendanceSlotId),
    [schedule, watchedAttendanceSlotId],
  );

  const isOpeningTimeSlot =
    (selectedSlot?.day_of_week === 0 || selectedSlot?.day_of_week === 6) &&
    selectedSlot?.start_time === "04:00" &&
    selectedSlot?.end_time === "06:00";

  useEffect(() => {
    if (!selectedSlot) return;
    attendanceLogForm.setFieldsValue({ template_id: selectedSlot.template_id });
  }, [selectedSlot, attendanceLogForm]);

  const openAttendanceLogModal = () => {
    setEditingAttendanceLog(null);
    attendanceLogForm.resetFields();
    const today = dayjs();
    const currentUserId = currentUser?.id ? String(currentUser.id) : undefined;
    attendanceLogForm.setFieldsValue({
      service_date: today,
      arrival_time: dayjs(),
      ...(currentUserId ? { user_ids: [currentUserId] } : {}),
    });
    loadSchedule(today.format("YYYY-MM-DD"));
    setAttendanceLogModalOpen(true);
  };

  const openAttendanceLogEditModal = (
    log: LibrarianAttendanceLogWithRelations,
  ) => {
    setEditingAttendanceLog(log);
    attendanceLogForm.resetFields();
    const serviceDate = dayjs(log.service_date);
    attendanceLogForm.setFieldsValue({
      service_date: serviceDate,
      template_id: log.template_id,
      slot_id: log.slot_id,
      arrival_time: log.arrival_time ? dayjs(log.arrival_time) : null,
      leave_time: log.leave_time ? dayjs(log.leave_time) : null,
      opening_time: log.opening_time ? dayjs(log.opening_time) : null,
      notes: log.notes || null,
      service_events: log.service_events || null,
    });
    loadSchedule(serviceDate.format("YYYY-MM-DD"));
    setAttendanceLogModalOpen(true);
  };

  const submitAttendanceLog = async () => {
    try {
      const values = await attendanceLogForm.validateFields();
      if (editingAttendanceLog) {
        await apiService.updateAttendanceLog(editingAttendanceLog.id, {
          arrival_time: values.arrival_time
            ? dayjs(values.arrival_time)
                .year(values.service_date.year())
                .month(values.service_date.month())
                .date(values.service_date.date())
                .toISOString()
            : null,
          leave_time: values.leave_time
            ? dayjs(values.leave_time)
                .year(values.service_date.year())
                .month(values.service_date.month())
                .date(values.service_date.date())
                .toISOString()
            : null,
          opening_time: values.opening_time
            ? dayjs(values.opening_time)
                .year(values.service_date.year())
                .month(values.service_date.month())
                .date(values.service_date.date())
                .toISOString()
            : null,
          notes: values.notes || null,
          service_events: values.service_events || null,
        });
      } else {
        const selectedUserIds = Array.isArray(values.user_ids)
          ? values.user_ids
          : undefined;
        await apiService.createAttendanceLog({
          template_id: values.template_id,
          slot_id: values.slot_id,
          service_date: values.service_date.format("YYYY-MM-DD"),
          user_ids: selectedUserIds,
          arrival_time: values.arrival_time
            ? dayjs(values.arrival_time)
                .year(values.service_date.year())
                .month(values.service_date.month())
                .date(values.service_date.date())
                .toISOString()
            : null,
          leave_time: values.leave_time
            ? dayjs(values.leave_time)
                .year(values.service_date.year())
                .month(values.service_date.month())
                .date(values.service_date.date())
                .toISOString()
            : null,
          opening_time: values.opening_time
            ? dayjs(values.opening_time)
                .year(values.service_date.year())
                .month(values.service_date.month())
                .date(values.service_date.date())
                .toISOString()
            : null,
          notes: values.notes || null,
          service_events: values.service_events || null,
        });
      }
      message.success(t("save"));
      setAttendanceLogModalOpen(false);
      attendanceLogForm.resetFields();
      setEditingAttendanceLog(null);
      loadAttendanceLogs();
    } catch {
      message.error(t("loadFailed"));
    }
  };

  const buildJournalFieldValues = (
    fields: LibrarianJournalDefinition["fields"],
    existingValues: Record<string, unknown> | null | undefined,
  ) => {
    const values = { ...(existingValues || {}) } as Record<string, unknown>;
    if (!fields.length) return values;

    fields.forEach((field) => {
      if (field.field_type === "CHOICE") {
        const current = (values[field.key] || {}) as Record<string, unknown>;
        const options = Array.isArray(field.options)
          ? field.options.map((option) => String(option))
          : [];
        const normalized: Record<string, number> = {};
        options.forEach((option) => {
          const raw = current[option];
          const numeric = Number(raw ?? 0);
          normalized[option] =
            Number.isFinite(numeric) && numeric >= 0 ? Math.floor(numeric) : 0;
        });
        values[field.key] = normalized;
      }
    });

    return values;
  };

  const handleChoiceChange = (
    fieldKey: string,
    option: string,
    delta: number,
  ) => {
    const existing = journalEntryForm.getFieldValue("field_values") || {};
    const current = Number(existing?.[fieldKey]?.[option]) || 0;
    journalEntryForm.setFieldsValue({
      field_values: {
        ...existing,
        [fieldKey]: {
          ...(existing?.[fieldKey] || {}),
          [option]: Math.max(0, current + delta),
        },
      },
    });
  };

  const translateJournalFieldLabel = (label: string) => {
    const fieldLabelMap: Partial<Record<string, TranslationKey>> = {
      Newness: "journalFieldNewness",
      Age: "journalFieldAge",
      Purpose: "journalFieldPurpose",
    };
    const translationKey = fieldLabelMap[label];
    return translationKey ? t(translationKey) : label;
  };

  const translateJournalOption = (option: string) => {
    const optionMap: Partial<Record<string, TranslationKey>> = {
      New: "journalOptionNew",
      "Not New": "journalOptionNotNew",
      Child: "journalOptionChild",
      Adult: "journalOptionAdult",
      "Own Book": "journalOptionOwnBook",
      "Library Book": "journalOptionLibraryBook",
    };
    const translationKey = optionMap[option];
    return translationKey ? t(translationKey) : option;
  };

  const journalFields = useMemo(
    () =>
      (journalDefinition?.fields || [])
        .slice()
        .sort((a, b) => a.sort_order - b.sort_order),
    [journalDefinition],
  );

  const openJournalEntryModal = async (
    entry?: LibrarianJournalEntryWithRelations,
  ) => {
    let resolvedJournalFields = journalFields;
    if (!resolvedJournalFields.length) {
      try {
        const definition = await apiService.getJournalDefinition();
        setJournalDefinition(definition);
        resolvedJournalFields = (definition.fields || [])
          .slice()
          .sort((a, b) => a.sort_order - b.sort_order);
      } catch (error) {
        message.error(error instanceof Error ? error.message : t("loadFailed"));
        return;
      }
    }

    if (!resolvedJournalFields.length) {
      message.error(t("journalTemplateMissing"));
      return;
    }

    const serviceDate = entry ? dayjs(entry.service_date) : dayjs();

    journalEntryForm.resetFields();
    if (entry) {
      setEditingJournalEntry(entry);
      journalEntryForm.setFieldsValue({
        service_date: serviceDate,
        user_ids: resolveJournalEntryUserIds(entry),
        notes: entry.notes || null,
        field_values: buildJournalFieldValues(
          resolvedJournalFields,
          (entry.field_values || {}) as Record<string, unknown>,
        ),
      });
    } else {
      setEditingJournalEntry(null);
      const currentUserId = currentUser?.id
        ? String(currentUser.id)
        : undefined;
      journalEntryForm.setFieldsValue({
        service_date: serviceDate,
        user_ids: currentUserId ? [currentUserId] : [],
        field_values: buildJournalFieldValues(resolvedJournalFields, {}),
      });
    }

    const slots = await loadJournalSchedule(serviceDate.format("YYYY-MM-DD"));

    if (entry) {
      const matchedSlot = slots.find(
        (slot) =>
          slot.start_time === (entry.shift_start || undefined) &&
          slot.end_time === (entry.shift_end || undefined),
      );
      if (matchedSlot) {
        journalEntryForm.setFieldValue("serving_slot_id", matchedSlot.id);
      }
    } else if (slots.length === 1) {
      journalEntryForm.setFieldValue("serving_slot_id", slots[0].id);
    }

    setJournalEntryModalOpen(true);
  };

  const submitJournalEntry = async () => {
    try {
      const values = await journalEntryForm.validateFields();

      const choiceFields = journalFields.filter(
        (f) => f.field_type === "CHOICE",
      );
      if (choiceFields.length > 1) {
        const totals = choiceFields.map((f) => {
          const fieldVals = (values.field_values?.[f.key] || {}) as Record<
            string,
            number
          >;
          const options = Array.isArray(f.options)
            ? f.options.map((o) => String(o))
            : [];
          return options.reduce(
            (sum, opt) => sum + (Number(fieldVals[opt]) || 0),
            0,
          );
        });
        const allMatch = totals.every((t) => t === totals[0]);
        if (!allMatch) {
          message.error(t("journalTotalsMismatch"));
          return;
        }
      }

      const servingSlot = journalSchedule.find(
        (slot) => slot.id === values.serving_slot_id,
      );
      if (!servingSlot) {
        message.error(t("servingPeriodRequired"));
        return;
      }
      if (editingJournalEntry) {
        await apiService.updateJournalEntry(editingJournalEntry.id, {
          service_date: values.service_date
            ? values.service_date.format("YYYY-MM-DD")
            : undefined,
          serving_slot_id: values.serving_slot_id,
          shift_start: servingSlot.start_time,
          shift_end: servingSlot.end_time,
          notes: values.notes || null,
          field_values: values.field_values || {},
        });
      } else {
        await apiService.createJournalEntry({
          service_date: values.service_date.format("YYYY-MM-DD"),
          user_ids: Array.isArray(values.user_ids)
            ? values.user_ids
            : undefined,
          serving_slot_id: values.serving_slot_id,
          shift_start: servingSlot.start_time,
          shift_end: servingSlot.end_time,
          notes: values.notes || null,
          field_values: values.field_values || {},
        });
      }
      message.success(t("save"));
      setJournalEntryModalOpen(false);
      journalEntryForm.resetFields();
      setEditingJournalEntry(null);
      loadJournalEntries();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t("loadFailed"));
    }
  };

  const handleJournalDateChange = async (value: Dayjs | null) => {
    if (!value) {
      setJournalSchedule([]);
      journalEntryForm.setFieldValue("serving_slot_id", undefined);
      return;
    }

    const slots = await loadJournalSchedule(value.format("YYYY-MM-DD"));
    if (slots.length === 1) {
      journalEntryForm.setFieldValue("serving_slot_id", slots[0].id);
      return;
    }

    journalEntryForm.setFieldValue("serving_slot_id", undefined);
  };

  const openBookIncidentModal = () => {
    const currentUserId = currentUser?.id ? String(currentUser.id) : undefined;
    bookIncidentForm.resetFields();
    bookIncidentForm.setFieldsValue({
      incident_date: dayjs(),
      reported_by_user_ids: currentUserId ? [currentUserId] : [],
    });
    setBookCopies([]);
    setBookIncidentModalOpen(true);
  };

  const loadIncidentCopies = async (sectionId?: string) => {
    if (!sectionId) {
      setBookCopies([]);
      return;
    }

    setIncidentCopyLoading(true);
    try {
      const data = await apiService.getLendingBookCopies({
        section_id: sectionId,
      });
      setBookCopies(data);
    } catch {
      setBookCopies([]);
    } finally {
      setIncidentCopyLoading(false);
    }
  };

  const submitBookIncident = async () => {
    try {
      const values = await bookIncidentForm.validateFields();
      await apiService.createBookIncident({
        book_copy_id: values.book_copy_id,
        incident_type: values.incident_type,
        incident_date: values.incident_date
          ? values.incident_date.format("YYYY-MM-DD")
          : undefined,
        user_ids: Array.isArray(values.reported_by_user_ids)
          ? values.reported_by_user_ids
          : [],
        description: values.description || null,
        action_taken: values.action_taken || null,
      });
      message.success(t("incidentCreated"));
      setBookIncidentModalOpen(false);
      bookIncidentForm.resetFields();
      setBookCopies([]);
      await loadEverything();
    } catch {
      message.error(t("failedSaveIncident"));
    }
  };

  const selectedScheduleSlots = useMemo(() => schedule, [schedule]);
  const journalServingPeriodOptions = useMemo(
    () =>
      journalSchedule.map((slot) => ({
        value: slot.id,
        label: (() => {
          const label = resolveAssignedUsersLabel(slot);
          return `${slot.start_time} - ${slot.end_time}${label !== "-" ? ` (${label})` : ""}`;
        })(),
      })),
    [journalSchedule, assignableUsers],
  );

  const incidentCopyOptions = useMemo(
    () =>
      bookCopies.map((copy) => ({
        value: copy.id,
        label: `${copy.book?.code || "-"} - ${copy.book?.title || "-"}${copy.copy_label ? ` (${copy.copy_label})` : ""}`,
      })),
    [bookCopies],
  );

  const incidentTypeOptions = useMemo(
    () => [
      { value: "DAMAGED", label: t("incidentTypeDamaged") },
      { value: "RIPPED", label: t("incidentTypeRipped") },
      { value: "MISSING", label: t("incidentTypeMissing") },
      { value: "OTHER", label: t("incidentTypeOther") },
    ],
    [t],
  );

  const getIncidentTypeLabel = (type?: string) => {
    if (type === "DAMAGED") return t("incidentTypeDamaged");
    if (type === "RIPPED") return t("incidentTypeRipped");
    if (type === "MISSING") return t("incidentTypeMissing");
    if (type === "OTHER") return t("incidentTypeOther");
    return type || "-";
  };

  const sectionOptions = useMemo(
    () =>
      sections.map((section) => ({
        value: section.id,
        label: section.name,
      })),
    [sections],
  );

  const incidentRecorderOptions = useMemo(
    () =>
      assignableUsers.map((user) => ({
        value: user.id,
        label: `${user.full_name} (${user.role})`,
      })),
    [assignableUsers],
  );

  const attendanceRecorderOptions = useMemo(
    () =>
      assignableUsers.map((user) => ({
        value: user.id,
        label: `${user.full_name} (${user.role})${user.email ? ` - ${user.email}` : ""}`,
      })),
    [assignableUsers],
  );

  const journalEntryRecorderOptions = useMemo(() => {
    const users = isLibrarian
      ? assignableUsers.filter((user) => user.role === "LIBRARIAN")
      : assignableUsers;
    return users.map((user) => ({
      value: user.id,
      label: `${user.full_name} (${user.role})`,
    }));
  }, [assignableUsers, isLibrarian]);

  const resolveIncidentRecorderNames = (
    incident: BookIncidentWithRelations,
  ) => {
    const ids = Array.isArray(incident.reported_by_user_ids)
      ? incident.reported_by_user_ids.map((id) => String(id))
      : incident.reported_by_user_id
        ? [incident.reported_by_user_id]
        : [];
    if (!ids.length) return "-";
    const names = ids
      .map((id) => assignableUsers.find((user) => user.id === id)?.full_name)
      .filter(Boolean);
    if (names.length) return names.join(", ");
    return incident.reported_by_user?.full_name || "-";
  };

  const resolveJournalEntryUserIds = (
    entry: LibrarianJournalEntryWithRelations,
  ) => {
    const values =
      entry.field_values &&
      typeof entry.field_values === "object" &&
      !Array.isArray(entry.field_values)
        ? (entry.field_values as Record<string, unknown>)
        : {};
    const sharedIds = Array.isArray(values._shared_user_ids)
      ? values._shared_user_ids.map((id) => String(id))
      : [];
    const ids = [...new Set(sharedIds.filter(Boolean))];
    if (entry.user_id && !ids.includes(entry.user_id)) {
      ids.unshift(entry.user_id);
    }
    return ids;
  };

  const resolveJournalEntryUserNames = (
    entry: LibrarianJournalEntryWithRelations,
  ) => {
    const ids = resolveJournalEntryUserIds(entry);
    if (!ids.length) return entry.user?.full_name || "-";
    const names = ids
      .map((id) => assignableUsers.find((user) => user.id === id)?.full_name)
      .filter(Boolean);
    if (names.length) return names.join(", ");
    return entry.user?.full_name || "-";
  };

  // const selectedJournalSlot = useMemo(
  //   () =>
  //     journalSchedule.find((slot) => slot.id === watchedJournalServingSlotId),
  //   [journalSchedule, watchedJournalServingSlotId],
  // );

  const allNotes = useMemo(() => {
    const notes: UnifiedNote[] = [];

    attendanceLogs.forEach((log) => {
      if (log.notes) {
        notes.push({
          id: `attendance-notes-${log.id}`,
          source: "ATTENDANCE",
          title: t("notes"),
          content: log.notes,
          date: log.service_date,
          user: log.user?.full_name || "-",
        });
      }
      if (log.service_events) {
        notes.push({
          id: `attendance-events-${log.id}`,
          source: "ATTENDANCE",
          title: t("serviceEvents"),
          content: log.service_events,
          date: log.service_date,
          user: log.user?.full_name || "-",
        });
      }
    });

    journalEntries.forEach((entry) => {
      if (entry.notes) {
        notes.push({
          id: `journal-${entry.id}`,
          source: "JOURNAL",
          title: t("notes"),
          content: entry.notes,
          date: entry.service_date,
          user: resolveJournalEntryUserNames(entry),
        });
      }
    });

    bookIncidents.forEach((incident) => {
      if (incident.description) {
        notes.push({
          id: `incident-desc-${incident.id}`,
          source: "INCIDENT",
          title: t("description"),
          content: incident.description,
          date: incident.incident_date || incident.created_at,
          user: resolveIncidentRecorderNames(incident),
          extra: incident.book_copy?.book
            ? `${incident.book_copy.book.code} - ${incident.book_copy.book.title}`
            : undefined,
        });
      }
      if (incident.action_taken) {
        notes.push({
          id: `incident-action-${incident.id}`,
          source: "INCIDENT",
          title: t("actionTakenTitle"),
          content: incident.action_taken,
          date: incident.incident_date || incident.created_at,
          user: resolveIncidentRecorderNames(incident),
          extra: incident.book_copy?.book
            ? `${incident.book_copy.book.code} - ${incident.book_copy.book.title}`
            : undefined,
        });
      }
    });

    if (isAdmin) {
      bookLoans.forEach((loan) => {
        if (loan.notes) {
          notes.push({
            id: `loan-${loan.id}`,
            source: "LOAN",
            title: t("notes"),
            content: loan.notes,
            date: loan.issue_date,
            user: loan.issued_by_user?.full_name || "-",
            extra: `${loan.borrower?.full_name || "-"} | ${loan.book_copy?.book?.title || "-"}`,
          });
        }
      });

      borrowers.forEach((borrower) => {
        if (borrower.notes) {
          notes.push({
            id: `borrower-${borrower.id}`,
            source: "BORROWER",
            title: t("notes"),
            content: borrower.notes,
            date: borrower.created_at,
            user: borrower.registered_by_user?.full_name || "-",
            extra: borrower.full_name,
          });
        }
      });

      inventoryCounts.forEach((count) => {
        if (count.notes) {
          notes.push({
            id: `inventory-${count.id}`,
            source: "INVENTORY",
            title: t("notes"),
            content: count.notes,
            date: count.count_date,
            user: "-",
            extra: count.section?.name,
          });
        }
      });
    }

    return notes
      .filter((n) => {
        if (notesSourceFilter === "ALL") return true;
        return n.source === notesSourceFilter;
      })
      .sort((a, b) => dayjs(b.date).valueOf() - dayjs(a.date).valueOf());
  }, [
    attendanceLogs,
    journalEntries,
    bookIncidents,
    bookLoans,
    borrowers,
    inventoryCounts,
    notesSourceFilter,
    isAdmin,
    t,
  ]);

  const notesFeedColumns: ColumnsType<UnifiedNote> = [
    {
      title: t("dateTitle"),
      dataIndex: "date",
      key: "date",
      width: 140,
      render: (value) => formatEthiopianDateFromIso(value),
    },
    {
      title: t("sourceTitle"),
      dataIndex: "source",
      key: "source",
      width: 120,
      render: (source: UnifiedNote["source"]) => {
        const sourceMap: Record<
          UnifiedNote["source"],
          { color: string; label: string }
        > = {
          ATTENDANCE: { color: "blue", label: t("attendanceSource") },
          JOURNAL: { color: "cyan", label: t("journalSource") },
          INCIDENT: { color: "orange", label: t("incidentSource") },
          LOAN: { color: "purple", label: t("loanSource") },
          BORROWER: { color: "magenta", label: t("borrowerSource") },
          INVENTORY: { color: "volcano", label: t("inventorySource") },
        };
        const config = sourceMap[source];
        return <Tag color={config.color}>{config.label}</Tag>;
      },
    },
    {
      title: t("contentTitle"),
      key: "content",
      render: (_, record) => (
        <div className="flex flex-col gap-1.5 py-1">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500">
            <span>{record.title}</span>
            {record.extra && (
              <>
                <span className="opacity-40">•</span>
                <span className="lowercase font-medium text-emerald-600 dark:text-emerald-400">
                  {record.extra}
                </span>
              </>
            )}
          </div>
          <div className="text-[13px] leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
            {record.content}
          </div>
        </div>
      ),
    },
    {
      title: t("recordedBy"),
      dataIndex: "user",
      key: "user",
      width: 160,
      render: (val) => (
        <span className="text-xs font-medium text-slate-500">{val}</span>
      ),
    },
  ];

  useEffect(() => {
    if (!journalFields.length) return;
    const currentValues = journalEntryForm.getFieldValue("field_values") as
      | Record<string, unknown>
      | undefined;
    const nextValues = buildJournalFieldValues(journalFields, currentValues);
    journalEntryForm.setFieldsValue({ field_values: nextValues });
  }, [journalFields, journalEntryForm]);

  const openIncidentsCount = useMemo(
    () => bookIncidents.filter((incident) => !incident.resolved).length,
    [bookIncidents],
  );

  const journalSummary = useMemo(
    () => ({
      attendanceLogs: attendanceLogs.length,
      journalEntries: journalEntries.length,
      openIncidents: openIncidentsCount,
      recordedToday:
        attendanceLogs.filter((log) =>
          dayjs(log.service_date).isSame(dayjs(), "day"),
        ).length +
        journalEntries.filter((entry) =>
          dayjs(entry.service_date).isSame(dayjs(), "day"),
        ).length,
    }),
    [attendanceLogs, journalEntries, openIncidentsCount],
  );

  const renderDateFilters = (
    fromValue: string | undefined,
    setFromValue: (value: string | undefined) => void,
    toValue: string | undefined,
    setToValue: (value: string | undefined) => void,
    onApply: () => void,
    extra?: ReactNode,
  ) => (
    <div className="mb-4 rounded-2xl border border-slate-200 p-3 dark:border-slate-800">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap gap-2">
          <DatePicker
            placeholder={t("fromDate")}
            value={fromValue ? dayjs(fromValue) : null}
            onChange={(value) =>
              setFromValue(value ? value.format("YYYY-MM-DD") : undefined)
            }
            inputReadOnly
            format={(value) =>
              formatEthiopianDateFromGregorian(
                value.year(),
                value.month() + 1,
                value.date(),
              )
            }
          />
          <DatePicker
            placeholder={t("toDate")}
            value={toValue ? dayjs(toValue) : null}
            onChange={(value) =>
              setToValue(value ? value.format("YYYY-MM-DD") : undefined)
            }
            inputReadOnly
            format={(value) =>
              formatEthiopianDateFromGregorian(
                value.year(),
                value.month() + 1,
                value.date(),
              )
            }
          />
          {extra}
        </div>
        <Button icon={<ReloadOutlined />} onClick={onApply}>
          {t("applyFilters")}
        </Button>
      </div>
    </div>
  );

  const attendanceLogColumns: ColumnsType<LibrarianAttendanceLogWithRelations> =
    [
      {
        title: t("countDate"),
        dataIndex: "service_date",
        key: "service_date",
        render: (value) => (value ? formatEthiopianDateFromIso(value) : "-"),
      },
      {
        title: t("name"),
        key: "template",
        render: (_, record) => record.template?.name || "-",
      },
      {
        title: t("servingTime"),
        key: "slot",
        render: (_, record) =>
          record.slot ? (
            <Tag color="green">
              {record.slot.start_time} - {record.slot.end_time}
            </Tag>
          ) : (
            "-"
          ),
      },
      {
        title: t("fullName"),
        key: "user",
        render: (_, record) => (
          <div className="flex min-w-[160px] flex-col">
            <span className="font-medium">{record.user?.full_name || "-"}</span>
            {record.user?.email && (
              <span className="text-xs text-slate-500">
                {record.user.email}
              </span>
            )}
          </div>
        ),
      },
      {
        title: t("arrivalTime"),
        dataIndex: "arrival_time",
        key: "arrival_time",
        render: (value) => (value ? dayjs(value).format("HH:mm") : "-"),
      },
      {
        title: t("openingTime"),
        dataIndex: "opening_time",
        key: "opening_time",
        render: (value) => (value ? dayjs(value).format("HH:mm") : "-"),
      },
      {
        title: t("leaveTime"),
        dataIndex: "leave_time",
        key: "leave_time",
        render: (value) => (value ? dayjs(value).format("HH:mm") : "-"),
      },
      {
        title: t("notes"),
        dataIndex: "notes",
        key: "notes",
        render: (value) =>
          value ? (
            <Typography.Paragraph
              className="mb-0 max-w-sm"
              ellipsis={{ rows: 2, expandable: true, symbol: t("more") }}
            >
              {value}
            </Typography.Paragraph>
          ) : (
            "-"
          ),
      },
      {
        title: t("actions"),
        key: "actions",
        width: 120,
        render: (_, record) => (
          <Space>
            <Button
              type="text"
              icon={<EditOutlined />}
              onClick={() => openAttendanceLogEditModal(record)}
              disabled={isLibrarian && record.user_id !== currentUser?.id}
            />
          </Space>
        ),
      },
    ];

  const journalEntryColumns: ColumnsType<LibrarianJournalEntryWithRelations> = [
    {
      title: t("countDate"),
      dataIndex: "service_date",
      key: "service_date",
      render: (value) => (value ? formatEthiopianDateFromIso(value) : "-"),
    },
    {
      title: t("name"),
      key: "template",
      render: (_, record) => record.template?.name || "-",
    },
    {
      title: t("fullName"),
      key: "user",
      render: (_, record) => (
        <div className="min-w-[170px] font-medium">
          {resolveJournalEntryUserNames(record)}
        </div>
      ),
    },
    {
      title: t("notes"),
      dataIndex: "notes",
      key: "notes",
      render: (value) =>
        value ? (
          <Typography.Paragraph
            className="mb-0 max-w-sm"
            ellipsis={{ rows: 2, expandable: true, symbol: t("more") }}
          >
            {value}
          </Typography.Paragraph>
        ) : (
          "-"
        ),
    },
    {
      title: t("fieldsData"),
      key: "field_values",
      render: (_, record) => {
        if (!record.field_values) return "-";
        const fields = journalFields;
        const values = record.field_values as Record<string, unknown>;

        if (!fields.length) {
          return <span className="text-xs">-</span>;
        }

        return (
          <div className="flex flex-col gap-2 text-xs">
            {fields.map((field) => {
              const value = values[field.key];
              if (
                field.field_type === "CHOICE" &&
                value &&
                typeof value === "object"
              ) {
                const entries = Array.isArray(field.options)
                  ? field.options.map((rawOption) => {
                      const option = String(rawOption);
                      return {
                        label: option,
                        count: Number(
                          (value as Record<string, unknown>)[option] ?? 0,
                        ),
                      };
                    })
                  : [];
                const visible = entries.filter((entry) =>
                  Number.isFinite(entry.count),
                );
                if (!visible.length) return null;
                return (
                  <div key={field.id}>
                    <div className="font-medium">
                      {translateJournalFieldLabel(field.label)}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {visible.map((entry) => (
                        <span
                          key={`${field.id}-${entry.label}`}
                          className="rounded-full bg-emerald-50 px-2 py-1 text-emerald-800"
                        >
                          {translateJournalOption(entry.label)}: {entry.count}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              }

              if (value === undefined || value === null || value === "")
                return null;
              return (
                <div
                  key={field.id}
                  className="flex flex-wrap items-center gap-2"
                >
                  <span className="font-medium">
                    {translateJournalFieldLabel(field.label)}:
                  </span>
                  <span>{String(value)}</span>
                </div>
              );
            })}
          </div>
        );
      },
    },
    {
      title: t("actions"),
      key: "actions",
      width: 120,
      render: (_, record) => (
        <Space>
          <Button
            type="text"
            icon={<EditOutlined />}
            onClick={() => openJournalEntryModal(record)}
            disabled={isLibrarian && record.user_id !== currentUser?.id}
          />
        </Space>
      ),
    },
  ];

  const incidentTypeColor = (type?: string) => {
    if (type === "MISSING") return "red";
    if (type === "DAMAGED") return "orange";
    if (type === "RIPPED") return "gold";
    if (type === "OTHER") return "blue";
    return "default";
  };

  const incidentColumns: ColumnsType<BookIncidentWithRelations> = [
    {
      title: t("incidentDateTitle"),
      dataIndex: "incident_date",
      key: "incident_date",
      render: (value) => (value ? formatEthiopianDateFromIso(value) : "-"),
    },
    {
      title: t("bookCopyTitle"),
      key: "book_copy",
      render: (_, record) => {
        const book = record.book_copy?.book;
        const copy = record.book_copy;
        if (!book) return "-";
        const suffix = copy?.copy_label ? ` (${copy.copy_label})` : "";
        return `${book.code} - ${book.title}${suffix}`;
      },
    },
    {
      title: t("incidentTypeTitle"),
      dataIndex: "incident_type",
      key: "incident_type",
      render: (value) => (
        <Tag color={incidentTypeColor(value)}>
          {getIncidentTypeLabel(value)}
        </Tag>
      ),
    },
    {
      title: t("recordedByTitle"),
      key: "recorded_by_users",
      render: (_, record) => resolveIncidentRecorderNames(record),
    },
    {
      title: t("description"),
      dataIndex: "description",
      key: "description",
      render: (value) => value || "-",
    },
    {
      title: t("status"),
      key: "resolved",
      render: (_, record) =>
        record.resolved ? (
          <Tag color="success">{t("resolvedTitle")}</Tag>
        ) : (
          <Tag color="warning">{t("openTitle")}</Tag>
        ),
    },
  ];

  const operationalTabs = [
    ...(isAdmin
      ? [
          {
            key: "admin_notes_feed",
            label: (
              <span className="inline-flex items-center gap-2">
                <FileTextOutlined />
                {t("notesFeedTabTitle")}
                <Badge
                  count={allNotes.length}
                  size="small"
                  className="bg-emerald-500"
                />
              </span>
            ),
            children: (
              <Card
                className="rounded-2xl border-slate-100 shadow-sm"
                title={
                  <div className="flex flex-col">
                    <span className="text-sm sm:text-base">
                      {t("notesFeedTabTitle")}
                    </span>
                    <Typography.Text type="secondary" className="text-xs">
                      {t("notesFeedHelper")}
                    </Typography.Text>
                  </div>
                }
                extra={
                  <Select
                    value={notesSourceFilter}
                    onChange={setNotesSourceFilter}
                    size="small"
                    className="w-32 sm:w-40"
                    options={[
                      { value: "ALL", label: t("allSources") },
                      { value: "ATTENDANCE", label: t("attendanceSource") },
                      { value: "JOURNAL", label: t("journalSource") },
                      { value: "INCIDENT", label: t("incidentSource") },
                      { value: "LOAN", label: t("loanSource") },
                      { value: "BORROWER", label: t("borrowerSource") },
                      { value: "INVENTORY", label: t("inventorySource") },
                    ]}
                  />
                }
              >
                {/* Mobile Card View - Notes Feed */}
                <div className="block lg:hidden space-y-3">
                  {loading ? (
                    <Card className="rounded-xl">
                      <Empty description={t("loading")} />
                    </Card>
                  ) : allNotes.length === 0 ? (
                    <Card className="rounded-xl">
                      <Empty description={t("noData")} />
                    </Card>
                  ) : (
                    allNotes.map((note) => (
                      <Card
                        key={note.id}
                        className="rounded-xl shadow-sm hover:shadow-md transition-shadow"
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <Tag
                                  color={
                                    note.source === "ATTENDANCE"
                                      ? "blue"
                                      : note.source === "JOURNAL"
                                        ? "cyan"
                                        : note.source === "INCIDENT"
                                          ? "orange"
                                          : note.source === "LOAN"
                                            ? "purple"
                                            : note.source === "BORROWER"
                                              ? "magenta"
                                              : "volcano"
                                  }
                                  className="text-xs"
                                >
                                  {
                                    {
                                      ATTENDANCE: t("attendanceSource"),
                                      JOURNAL: t("journalSource"),
                                      INCIDENT: t("incidentSource"),
                                      LOAN: t("loanSource"),
                                      BORROWER: t("borrowerSource"),
                                      INVENTORY: t("inventorySource"),
                                    }[note.source]
                                  }
                                </Tag>
                                <span className="text-xs text-slate-500">
                                  {formatEthiopianDateFromIso(note.date)}
                                </span>
                              </div>
                              <h4 className="text-xs font-bold uppercase tracking-wide text-slate-400 mb-1">
                                {note.title}
                                {note.extra && (
                                  <span className="text-emerald-600 ml-1">
                                    · {note.extra}
                                  </span>
                                )}
                              </h4>
                              <p className="text-sm text-slate-700 mb-1 whitespace-pre-wrap">
                                {note.content}
                              </p>
                              <p className="text-xs text-slate-500 mb-0">
                                {t("recordedBy")}: {note.user}
                              </p>
                            </div>
                          </div>
                        </div>
                      </Card>
                    ))
                  )}
                </div>

                {/* Desktop Table View - Notes Feed */}
                <div className="hidden lg:block">
                  <Table
                    rowKey="id"
                    columns={notesFeedColumns}
                    dataSource={allNotes}
                    loading={loading}
                    size="small"
                    scroll={{ x: "max-content" }}
                    pagination={{ pageSize: 10, showSizeChanger: true }}
                    locale={{ emptyText: <Empty description={t("noData")} /> }}
                  />
                </div>
              </Card>
            ),
          },
        ]
      : []),
    {
      key: "attendance_logs",
      label: (
        <span className="inline-flex items-center gap-2">
          {t("attendanceLogs")}
          <Badge count={attendanceLogs.length} size="small" />
        </span>
      ),
      children: (
        <Card
          className="rounded-2xl border-slate-100 shadow-sm"
          title={
            <div className="flex flex-col">
              <span className="text-sm sm:text-base">
                {t("attendanceLogs")}
              </span>
              <Typography.Text type="secondary" className="text-xs">
                {t("attendanceLogsHelper")}
              </Typography.Text>
            </div>
          }
          extra={
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={openAttendanceLogModal}
              size="small"
            >
              <span className="hidden sm:inline">{t("addAttendanceLog")}</span>
            </Button>
          }
        >
          {renderDateFilters(
            attendanceFilterFrom,
            setAttendanceFilterFrom,
            attendanceFilterTo,
            setAttendanceFilterTo,
            loadAttendanceLogs,
          )}
          {/* Mobile Card View - Attendance Logs */}
          <div className="block lg:hidden space-y-3">
            {loading ? (
              <Card className="rounded-xl">
                <Empty description={t("loading")} />
              </Card>
            ) : attendanceLogs.length === 0 ? (
              <Card className="rounded-xl">
                <Empty description={t("noData")} />
              </Card>
            ) : (
              attendanceLogs.map((log) => (
                <Card
                  key={log.id}
                  className="rounded-xl shadow-sm hover:shadow-md transition-shadow"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <Tag color="green" className="text-xs">
                            {formatEthiopianDateFromIso(log.service_date)}
                          </Tag>
                          {log.slot && (
                            <Tag color="blue" className="text-xs">
                              {log.slot.start_time} - {log.slot.end_time}
                            </Tag>
                          )}
                        </div>
                        <h3 className="font-semibold text-sm text-slate-950 mb-0.5">
                          {log.template?.name || "-"}
                        </h3>
                        <p className="text-xs text-slate-600 mb-0">
                          {log.user?.full_name || "-"}
                        </p>
                      </div>
                      {(!isLibrarian || log.user_id === currentUser?.id) && (
                        <Button
                          type="text"
                          size="small"
                          icon={<EditOutlined />}
                          onClick={() => openAttendanceLogEditModal(log)}
                        />
                      )}
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-xs pt-2 border-t border-slate-100">
                      <div>
                        <span className="text-slate-500">
                          {t("arrivalTime")}:
                        </span>
                        <div className="font-medium">
                          {log.arrival_time
                            ? dayjs(log.arrival_time).format("HH:mm")
                            : "-"}
                        </div>
                      </div>
                      {log.opening_time && (
                        <div>
                          <span className="text-slate-500">
                            {t("openingTime")}:
                          </span>
                          <div className="font-medium">
                            {dayjs(log.opening_time).format("HH:mm")}
                          </div>
                        </div>
                      )}
                      <div>
                        <span className="text-slate-500">
                          {t("leaveTime")}:
                        </span>
                        <div className="font-medium">
                          {log.leave_time
                            ? dayjs(log.leave_time).format("HH:mm")
                            : "-"}
                        </div>
                      </div>
                    </div>
                    {log.notes && (
                      <Typography.Paragraph
                        className="mb-0 text-xs text-slate-600"
                        ellipsis={{ rows: 2 }}
                      >
                        {log.notes}
                      </Typography.Paragraph>
                    )}
                  </div>
                </Card>
              ))
            )}
          </div>

          {/* Desktop Table View - Attendance Logs */}
          <div className="hidden lg:block">
            <Table
              rowKey="id"
              columns={attendanceLogColumns}
              dataSource={attendanceLogs}
              loading={loading}
              size="small"
              scroll={{ x: "max-content" }}
              pagination={{ pageSize: 8, showSizeChanger: true }}
              locale={{ emptyText: <Empty description={t("noData")} /> }}
            />
          </div>
        </Card>
      ),
    },
    {
      key: "journal_entries",
      label: (
        <span className="inline-flex items-center gap-2">
          {t("journalEntries")}
          <Badge count={journalEntries.length} size="small" />
        </span>
      ),
      children: (
        <Card
          className="rounded-2xl border-slate-100 shadow-sm"
          title={
            <div className="flex flex-col">
              <span className="text-sm sm:text-base">
                {t("journalEntries")}
              </span>
              <Typography.Text type="secondary" className="text-xs">
                {t("journalEntriesHelper")}
              </Typography.Text>
            </div>
          }
          extra={
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => openJournalEntryModal()}
              size="small"
            >
              <span className="hidden sm:inline">{t("addJournalEntry")}</span>
            </Button>
          }
        >
          {renderDateFilters(
            journalFilterFrom,
            setJournalFilterFrom,
            journalFilterTo,
            setJournalFilterTo,
            loadJournalEntries,
          )}
          {/* Mobile Card View - Journal Entries */}
          <div className="block lg:hidden space-y-3">
            {loading ? (
              <Card className="rounded-xl">
                <Empty description={t("loading")} />
              </Card>
            ) : journalEntries.length === 0 ? (
              <Card className="rounded-xl">
                <Empty description={t("noData")} />
              </Card>
            ) : (
              journalEntries.map((entry) => (
                <Card
                  key={entry.id}
                  className="rounded-xl shadow-sm hover:shadow-md transition-shadow"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <Tag color="cyan" className="text-xs">
                            {formatEthiopianDateFromIso(entry.service_date)}
                          </Tag>
                        </div>
                        <h3 className="font-semibold text-sm text-slate-950 mb-0.5">
                          {entry.template?.name || "-"}
                        </h3>
                        <p className="text-xs text-slate-600 mb-0">
                          {resolveJournalEntryUserNames(entry)}
                        </p>
                      </div>
                      {(!isLibrarian || entry.user_id === currentUser?.id) && (
                        <Button
                          type="text"
                          size="small"
                          icon={<EditOutlined />}
                          onClick={() => openJournalEntryModal(entry)}
                        />
                      )}
                    </div>
                    {entry.notes && (
                      <Typography.Paragraph
                        className="mb-0 text-xs text-slate-600"
                        ellipsis={{ rows: 2 }}
                      >
                        {entry.notes}
                      </Typography.Paragraph>
                    )}
                    {entry.field_values && (
                      <div className="space-y-2 pt-2 border-t border-slate-100">
                        {journalFields.map((field) => {
                          const values = entry.field_values as Record<
                            string,
                            unknown
                          >;
                          const value = values[field.key];
                          if (
                            field.field_type === "CHOICE" &&
                            value &&
                            typeof value === "object"
                          ) {
                            const entries = Array.isArray(field.options)
                              ? field.options.map((rawOption) => {
                                  const option = String(rawOption);
                                  return {
                                    label: option,
                                    count: Number(
                                      (value as Record<string, unknown>)[
                                        option
                                      ] ?? 0,
                                    ),
                                  };
                                })
                              : [];
                            const visible = entries.filter((entry) =>
                              Number.isFinite(entry.count),
                            );
                            if (!visible.length) return null;
                            return (
                              <div key={field.id} className="text-xs">
                                <div className="font-medium text-slate-700 mb-1">
                                  {translateJournalFieldLabel(field.label)}
                                </div>
                                <div className="flex flex-wrap gap-1">
                                  {visible.map((entry) => (
                                    <span
                                      key={`${field.id}-${entry.label}`}
                                      className="rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-800"
                                    >
                                      {translateJournalOption(entry.label)}:{" "}
                                      {entry.count}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            );
                          }
                          return null;
                        })}
                      </div>
                    )}
                  </div>
                </Card>
              ))
            )}
          </div>

          {/* Desktop Table View - Journal Entries */}
          <div className="hidden lg:block">
            <Table
              rowKey="id"
              columns={journalEntryColumns}
              dataSource={journalEntries}
              loading={loading}
              size="small"
              scroll={{ x: "max-content" }}
              pagination={{ pageSize: 8, showSizeChanger: true }}
              locale={{ emptyText: <Empty description={t("noData")} /> }}
            />
          </div>
        </Card>
      ),
    },
    {
      key: "book_incidents",
      label: (
        <span className="inline-flex items-center gap-2">
          {t("bookIncidentsTabTitle")}
          <Badge count={openIncidentsCount} size="small" />
        </span>
      ),
      children: (
        <Card
          className="rounded-2xl border-slate-100 shadow-sm"
          title={
            <div className="flex flex-col">
              <span className="text-sm sm:text-base">
                {t("bookIncidentsTabTitle")}
              </span>
              <Typography.Text type="secondary" className="text-xs">
                {t("bookIncidentsHelper")}
              </Typography.Text>
            </div>
          }
          extra={
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={openBookIncidentModal}
              size="small"
            >
              <span className="hidden sm:inline">
                {t("recordIncidentTitle")}
              </span>
            </Button>
          }
        >
          {renderDateFilters(
            incidentFilterFrom,
            setIncidentFilterFrom,
            incidentFilterTo,
            setIncidentFilterTo,
            loadBookIncidents,
            <Select
              allowClear
              placeholder={t("incidentTypeTitle")}
              className="min-w-[180px]"
              value={incidentTypeFilter}
              onChange={(value) => setIncidentTypeFilter(value || undefined)}
              options={incidentTypeOptions}
            />,
          )}
          {/* Mobile Card View - Book Incidents */}
          <div className="block lg:hidden space-y-3">
            {loading ? (
              <Card className="rounded-xl">
                <Empty description={t("loading")} />
              </Card>
            ) : bookIncidents.length === 0 ? (
              <Card className="rounded-xl">
                <Empty description={t("noData")} />
              </Card>
            ) : (
              bookIncidents.map((incident) => (
                <Card
                  key={incident.id}
                  className="rounded-xl shadow-sm hover:shadow-md transition-shadow"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <Tag
                            color={
                              incident.incident_type === "MISSING"
                                ? "red"
                                : incident.incident_type === "DAMAGED"
                                  ? "orange"
                                  : incident.incident_type === "RIPPED"
                                    ? "gold"
                                    : "blue"
                            }
                            className="text-xs"
                          >
                            {getIncidentTypeLabel(incident.incident_type)}
                          </Tag>
                          <Tag
                            color={incident.resolved ? "success" : "warning"}
                            className="text-xs"
                          >
                            {incident.resolved
                              ? t("resolvedTitle")
                              : t("openTitle")}
                          </Tag>
                        </div>
                        <p className="text-xs text-slate-600 mb-0.5 line-clamp-1">
                          {(() => {
                            const book = incident.book_copy?.book;
                            const copy = incident.book_copy;
                            if (!book) return "-";
                            const suffix = copy?.copy_label
                              ? ` (${copy.copy_label})`
                              : "";
                            return `${book.code} - ${book.title}${suffix}`;
                          })()}
                        </p>
                        <p className="text-xs text-slate-500 mb-0">
                          {formatEthiopianDateFromIso(
                            incident.incident_date || incident.created_at,
                          )}{" "}
                          · {resolveIncidentRecorderNames(incident)}
                        </p>
                      </div>
                    </div>
                    {incident.description && (
                      <p className="text-xs text-slate-600 mb-0 line-clamp-2">
                        {incident.description}
                      </p>
                    )}
                  </div>
                </Card>
              ))
            )}
          </div>

          {/* Desktop Table View - Book Incidents */}
          <div className="hidden lg:block">
            <Table
              rowKey="id"
              columns={incidentColumns}
              dataSource={bookIncidents}
              loading={loading}
              size="small"
              scroll={{ x: "max-content" }}
              pagination={{ pageSize: 8, showSizeChanger: true }}
              locale={{ emptyText: <Empty description={t("noData")} /> }}
            />
          </div>
        </Card>
      ),
    },
    {
      key: "qrcode",
      label: (
        <span className="inline-flex items-center gap-2">
          <QrcodeOutlined />
          {t("catalogQrCode")}
        </span>
      ),
      children: (
        <Card className="overflow-hidden rounded-2xl border-emerald-100 shadow-sm">
          <div className="grid gap-4 sm:gap-6 md:grid-cols-[260px_1fr] md:items-center">
            <div className="rounded-3xl bg-white p-5 shadow-inner ring-1 ring-slate-100 mx-auto">
              <QRCode
                value={catalogUrl}
                size={220}
                bordered={false}
                color="#0d3326"
              />
            </div>
            <div>
              <Typography.Title level={3} className="!mb-2 text-lg sm:text-xl">
                {t("catalogQrCode")}
              </Typography.Title>
              <Typography.Paragraph
                type="secondary"
                className="max-w-2xl text-xs sm:text-sm"
              >
                {t("catalogQrCodeHelper")}
              </Typography.Paragraph>
              <Space wrap size="small">
                <Button
                  type="primary"
                  href={catalogUrl}
                  target="_blank"
                  size="small"
                >
                  {t("openCatalog")}
                </Button>
                <Tooltip title={catalogUrl}>
                  <Tag color="green" className="max-w-full truncate text-xs">
                    {catalogUrl}
                  </Tag>
                </Tooltip>
              </Space>
            </div>
          </div>
        </Card>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-3xl border border-emerald-100 bg-gradient-to-br from-slate-950 via-emerald-950 to-teal-800 p-4 sm:p-6 text-white shadow-sm">
        <div className="flex flex-col gap-3 sm:gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="mb-2 sm:mb-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-2.5 py-0.5 sm:px-3 sm:py-1 text-xs sm:text-sm text-emerald-50 ring-1 ring-white/15">
              <CalendarOutlined />
              {formatEthiopianDateFromIso(dayjs().format("YYYY-MM-DD"))}
            </div>
            <h1 className="mb-1 sm:mb-2 text-2xl sm:text-3xl font-bold tracking-tight">
              {t("librarianJournal")}
            </h1>
            <p className="mb-0 max-w-3xl text-xs sm:text-sm leading-5 sm:leading-6 text-emerald-50/90">
              {t("librarianJournalHelper")}
            </p>
          </div>
          <Space wrap size="small" className="w-full sm:w-auto">
            <Button
              icon={<ReloadOutlined />}
              onClick={loadEverything}
              loading={loading}
              size="small"
            >
              <span className="hidden sm:inline">{t("refresh")}</span>
            </Button>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => openJournalEntryModal()}
              size="small"
            >
              <span className="hidden md:inline">{t("addJournalEntry")}</span>
              <span className="md:hidden">
                <FileTextOutlined />
              </span>
            </Button>
          </Space>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card className="rounded-2xl border-slate-100">
          <Statistic
            title={t("attendanceLogs")}
            value={journalSummary.attendanceLogs}
            prefix={<CalendarOutlined />}
          />
        </Card>
        <Card className="rounded-2xl border-slate-100">
          <Statistic
            title={t("journalEntries")}
            value={journalSummary.journalEntries}
            prefix={<FileTextOutlined />}
          />
        </Card>
        <Card className="rounded-2xl border-slate-100">
          <Statistic
            title={t("openIncidents")}
            value={journalSummary.openIncidents}
            valueStyle={{
              color: journalSummary.openIncidents ? "#dc2626" : "#059669",
            }}
            prefix={<WarningOutlined />}
          />
        </Card>
        <Card className="rounded-2xl border-slate-100">
          <Statistic
            title={t("recordedToday")}
            value={journalSummary.recordedToday}
            prefix={<BookOutlined />}
          />
        </Card>
      </div>

      <Tabs className="rounded-2xl p-4 shadow-sm" items={operationalTabs} />

      <Modal
        title={t("recordIncidentTitle")}
        open={bookIncidentModalOpen}
        onCancel={() => {
          setBookIncidentModalOpen(false);
          bookIncidentForm.resetFields();
          setBookCopies([]);
        }}
        onOk={submitBookIncident}
      >
        <Form
          form={bookIncidentForm}
          layout="horizontal"
          labelCol={{ flex: "140px" }}
          wrapperCol={{ flex: "auto" }}
          labelAlign="left"
        >
          <Form.Item
            name="incident_date"
            label={t("incidentDateTitle")}
            rules={[{ required: true }]}
          >
            <DatePicker
              className="w-full"
              inputReadOnly
              format={(value) =>
                formatEthiopianDateFromGregorian(
                  value.year(),
                  value.month() + 1,
                  value.date(),
                )
              }
            />
          </Form.Item>
          <Form.Item
            name="section_id"
            label={t("section")}
            rules={[{ required: true, message: t("selectSection") }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              options={sectionOptions}
              onChange={(value) => {
                bookIncidentForm.setFieldValue("book_copy_id", undefined);
                loadIncidentCopies(value || undefined);
              }}
            />
          </Form.Item>
          <Form.Item
            name="book_copy_id"
            label={t("bookCopyTitle")}
            rules={[{ required: true, message: t("selectBookCopyTitle") }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              options={incidentCopyOptions}
              loading={incidentCopyLoading}
              disabled={!watchedIncidentSectionId}
            />
          </Form.Item>
          <Form.Item
            name="incident_type"
            label={t("incidentTypeTitle")}
            rules={[{ required: true, message: t("selectIncidentTypeTitle") }]}
          >
            <Select options={incidentTypeOptions} />
          </Form.Item>
          <Form.Item name="reported_by_user_ids" label={t("recordedByTitle")}>
            <Select
              mode="multiple"
              allowClear
              options={incidentRecorderOptions}
              placeholder={t("recordedByTitle")}
            />
          </Form.Item>
          <Form.Item name="action_taken" label={t("actionTakenTitle")}>
            <Input />
          </Form.Item>
          <Form.Item name="description" label={t("description")}>
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={
          <div className="flex items-center gap-2 text-emerald-800">
            <CalendarOutlined />
            <span>
              {editingAttendanceLog
                ? t("editAttendanceLog")
                : t("addAttendanceLog")}
            </span>
          </div>
        }
        open={attendanceLogModalOpen}
        onCancel={() => {
          setAttendanceLogModalOpen(false);
          setEditingAttendanceLog(null);
        }}
        onOk={submitAttendanceLog}
        okButtonProps={{
          className:
            "bg-emerald-600 hover:bg-emerald-500 border-none shadow-md",
        }}
      >
        <Form form={attendanceLogForm} layout="vertical" size="middle">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4">
            <Form.Item
              name="service_date"
              label={t("countDate")}
              rules={[{ required: true }]}
              className="mb-4"
            >
              <DatePicker
                className="w-full"
                inputReadOnly
                format={(value) =>
                  formatEthiopianDateFromGregorian(
                    value.year(),
                    value.month() + 1,
                    value.date(),
                  )
                }
                disabled={!!editingAttendanceLog}
              />
            </Form.Item>
            <Form.Item
              name="slot_id"
              label={t("servingTime")}
              rules={[{ required: true }]}
              className="mb-4"
            >
              <Select
                disabled={!!editingAttendanceLog}
                options={selectedScheduleSlots.map((slot) => ({
                  value: slot.id,
                  label: (() => {
                    const label = resolveAssignedUsersLabel(slot);
                    return `${slot.start_time} - ${slot.end_time}${label !== "-" ? ` (${label})` : ""}`;
                  })(),
                }))}
              />
            </Form.Item>
          </div>
          <Form.Item name="template_id" hidden rules={[{ required: true }]}>
            <Input />
          </Form.Item>

          {!editingAttendanceLog && (
            <Form.Item name="user_ids" label={t("assignedTo")} className="mb-4">
              <Select
                mode="multiple"
                allowClear
                showSearch
                optionFilterProp="label"
                options={attendanceRecorderOptions}
                placeholder={t("assignedTo")}
              />
            </Form.Item>
          )}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-x-3">
            <Form.Item
              name="arrival_time"
              label={t("arrivalTime")}
              className="mb-4"
            >
              <TimePicker format="HH:mm" className="w-full" />
            </Form.Item>
            {isOpeningTimeSlot && (
              <Form.Item
                name="opening_time"
                label={t("openingTime")}
                className="mb-4"
              >
                <TimePicker format="HH:mm" className="w-full" />
              </Form.Item>
            )}
            <Form.Item
              name="leave_time"
              label={t("leaveTime")}
              className="mb-4"
            >
              <TimePicker format="HH:mm" className="w-full" />
            </Form.Item>
          </div>
          <Form.Item
            name="service_events"
            label={t("serviceEvents")}
            className="mb-4"
          >
            <Input.TextArea rows={2} className="rounded-xl" />
          </Form.Item>
          <Form.Item name="notes" label={t("notes")} className="mb-2">
            <Input.TextArea rows={2} className="rounded-xl" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={
          <div className="flex items-center gap-2 text-emerald-800">
            <FileTextOutlined />
            <span>
              {editingJournalEntry
                ? t("editJournalEntry")
                : t("addJournalEntry")}
            </span>
          </div>
        }
        open={journalEntryModalOpen}
        width={680}
        centered
        styles={{
          body: {
            maxHeight: "calc(100vh - 300px)",
            overflowY: "auto",
            paddingRight: "12px",
          },
        }}
        onCancel={() => {
          setJournalEntryModalOpen(false);
          setEditingJournalEntry(null);
        }}
        onOk={submitJournalEntry}
        okButtonProps={{
          className:
            "bg-emerald-600 hover:bg-emerald-500 border-none shadow-md",
        }}
      >
        <Form form={journalEntryForm} layout="vertical" size="middle">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4">
            <Form.Item
              name="service_date"
              label={t("countDate")}
              rules={[{ required: true }]}
              className="mb-4"
            >
              <DatePicker
                className="w-full"
                inputReadOnly
                onChange={handleJournalDateChange}
                format={(value) =>
                  formatEthiopianDateFromGregorian(
                    value.year(),
                    value.month() + 1,
                    value.date(),
                  )
                }
              />
            </Form.Item>
            <Form.Item
              name="serving_slot_id"
              label={t("servingTime")}
              rules={[{ required: true, message: t("servingPeriodRequired") }]}
              className="mb-4"
            >
              <Select
                showSearch
                optionFilterProp="label"
                options={journalServingPeriodOptions}
                placeholder={t("servingTime")}
                notFoundContent={t("servingPeriodUnavailable")}
              />
            </Form.Item>
          </div>

          <Form.Item name="user_ids" label={t("assignedTo")} className="mb-4">
            <Select
              mode="multiple"
              allowClear
              showSearch
              optionFilterProp="label"
              disabled={!!editingJournalEntry}
              options={journalEntryRecorderOptions}
              placeholder={t("assignedTo")}
            />
          </Form.Item>

          {journalFields.some((f) => f.field_type === "NUMBER") && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 mb-2">
              {journalFields
                .filter((field) => field.field_type === "NUMBER")
                .map((field) => (
                  <Form.Item
                    key={field.id}
                    name={["field_values", field.key]}
                    label={translateJournalFieldLabel(field.label)}
                    rules={field.required ? [{ required: true }] : undefined}
                    className="mb-4"
                  >
                    <InputNumber className="w-full" />
                  </Form.Item>
                ))}
            </div>
          )}

          {(() => {
            const choiceFields = journalFields.filter(
              (f) => f.field_type === "CHOICE",
            );
            const hasMismatch =
              choiceFields.length > 1 &&
              (() => {
                const totals = choiceFields.map((f) => {
                  const fv = (journalEntryForm.getFieldValue([
                    "field_values",
                    f.key,
                  ]) || {}) as Record<string, number>;
                  const opts = Array.isArray(f.options)
                    ? f.options.map(String)
                    : [];
                  return opts.reduce((s, o) => s + (Number(fv[o]) || 0), 0);
                });
                return !totals.every((t) => t === totals[0]);
              })();
            if (!choiceFields.length) return null;
            return (
              <div className="mb-4">
                <div
                  className="grid gap-4"
                  style={{
                    gridTemplateColumns:
                      choiceFields.length > 1
                        ? "repeat(auto-fill, minmax(280px, 1fr))"
                        : "1fr",
                  }}
                >
                  {choiceFields.map((field) => {
                    const options = Array.isArray(field.options)
                      ? field.options.map((o) => String(o))
                      : [];
                    return (
                      <ChoiceField
                        key={field.id}
                        field={field}
                        options={options}
                        form={journalEntryForm}
                        onChangeOption={handleChoiceChange}
                        translateLabel={translateJournalFieldLabel}
                        translateOption={translateJournalOption}
                        totalLabel={t("total")}
                      />
                    );
                  })}
                </div>
                {hasMismatch && (
                  <div className="mt-3 flex items-center gap-2 rounded-xl border border-orange-100 bg-orange-50 px-4 py-3 text-sm text-orange-700 shadow-sm animate-pulse">
                    <WarningOutlined className="text-base" />
                    <span className="font-medium">
                      {t("journalTotalsMismatch")}
                    </span>
                  </div>
                )}
              </div>
            );
          })()}

          <div className="flex flex-wrap gap-x-6">
            {journalFields
              .filter((f) => f.field_type === "BOOLEAN")
              .map((field) => (
                <Form.Item
                  key={field.id}
                  name={["field_values", field.key]}
                  label={translateJournalFieldLabel(field.label)}
                  valuePropName="checked"
                  rules={field.required ? [{ required: true }] : undefined}
                  className="mb-4"
                >
                  <Switch />
                </Form.Item>
              ))}
          </div>

          <Form.Item name="notes" label={t("notes")} className="mb-2">
            <Input.TextArea
              rows={3}
              placeholder={t("addNotesPlaceholder" as TranslationKey) || ""}
              className="rounded-xl"
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
