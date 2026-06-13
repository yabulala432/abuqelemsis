import { useEffect, useMemo, useState } from "react";
import {
  Button,
  Card,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Switch,
  Tag,
  Table,
  Tabs,
  TimePicker,
  message,
  Col,
  QRCode,
} from "antd";
import { PlusOutlined, EditOutlined } from "@ant-design/icons";
import dayjs, { type Dayjs } from "dayjs";
import type { ColumnsType } from "antd/es/table";
import { apiService } from "../services/api.service";
import type {
  LibrarianAttendanceLogWithRelations,
  LibrarianJournalDefinition,
  LibrarianJournalEntryWithRelations,
  LibrarianAttendanceSlotWithUser,
  BookIncidentWithRelations,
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

export const LibrarianJournal = () => {
  const { t } = useAppSettings();
  const currentUser = authService.getCurrentUser();
  const isLibrarian = currentUser?.role === "LIBRARIAN";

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
  const watchedJournalServingSlotId = Form.useWatch(
    "serving_slot_id",
    journalEntryForm,
  );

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
      const [
        journalDefinitionData,
        attendanceLogsData,
        journalEntriesData,
        incidentsData,
        sectionsData,
        usersData,
      ] = await Promise.all([
        apiService.getJournalDefinition(),
        apiService.getAttendanceLogs(),
        apiService.getJournalEntries(),
        apiService.getBookIncidents(),
        apiService.getSections(),
        apiService.getLibrarianAssignableUsers(),
      ] as const);

      setJournalDefinition(journalDefinitionData);
      setAttendanceLogs(attendanceLogsData);
      setJournalEntries(journalEntriesData);
      setBookIncidents(incidentsData);
      setSections(sectionsData);
      setAssignableUsers(usersData || []);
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
    const nextValues: Record<string, unknown> = {
      template_id: selectedSlot.template_id,
    };
    if (!editingAttendanceLog) {
      const current = attendanceLogForm.getFieldValue("user_ids") as
        | string[]
        | undefined;
      if (!current || current.length === 0) {
        const assigned = resolveAssignedUserIds(selectedSlot);
        if (assigned.length) {
          nextValues.user_ids = assigned;
        }
      }
    }
    attendanceLogForm.setFieldsValue(nextValues);
  }, [selectedSlot, attendanceLogForm, isLibrarian, editingAttendanceLog]);

  const openAttendanceLogModal = () => {
    setEditingAttendanceLog(null);
    attendanceLogForm.resetFields();
    const today = dayjs();
    attendanceLogForm.setFieldsValue({
      service_date: today,
      arrival_time: dayjs(),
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
        ...(currentUserId ? { user_ids: [currentUserId] } : {}),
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

  const selectedJournalSlot = useMemo(
    () =>
      journalSchedule.find((slot) => slot.id === watchedJournalServingSlotId),
    [journalSchedule, watchedJournalServingSlotId],
  );

  useEffect(() => {
    if (editingJournalEntry) return;
    if (!journalEntryModalOpen) return;

    const currentUserId = currentUser?.id ? String(currentUser.id) : undefined;
    const currentSelected = journalEntryForm.getFieldValue("user_ids") as
      | string[]
      | undefined;

    if (currentSelected && currentSelected.length > 0) return;

    if (selectedJournalSlot) {
      const assigned = resolveAssignedUserIds(selectedJournalSlot);
      const nextIds = isLibrarian
        ? assigned.filter((id) =>
            assignableUsers.some(
              (user) => user.id === id && user.role === "LIBRARIAN",
            ),
          )
        : assigned;

      if (nextIds.length) {
        journalEntryForm.setFieldValue("user_ids", nextIds);
        return;
      }
    }

    if (currentUserId) {
      journalEntryForm.setFieldValue("user_ids", [currentUserId]);
    }
  }, [
    assignableUsers,
    currentUser?.id,
    editingJournalEntry,
    isLibrarian,
    journalEntryForm,
    journalEntryModalOpen,
    selectedJournalSlot,
  ]);

  useEffect(() => {
    if (!journalFields.length) return;
    const currentValues = journalEntryForm.getFieldValue("field_values") as
      | Record<string, unknown>
      | undefined;
    const nextValues = buildJournalFieldValues(journalFields, currentValues);
    journalEntryForm.setFieldsValue({ field_values: nextValues });
  }, [journalFields, journalEntryForm]);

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
          record.slot
            ? `${record.slot.start_time} - ${record.slot.end_time}`
            : "-",
      },
      {
        title: t("fullName"),
        key: "user",
        render: (_, record) => record.user?.full_name || "-",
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
        render: (value) => value || "-",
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
      render: (_, record) => resolveJournalEntryUserNames(record),
    },
    {
      title: t("notes"),
      dataIndex: "notes",
      key: "notes",
      render: (value) => value || "-",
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
                          className="rounded bg-slate-100 px-2 py-1 text-slate-700"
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
    {
      key: "attendance_logs",
      label: t("attendanceLogs"),
      children: (
        <Card
          title={t("attendanceLogs")}
          extra={
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={openAttendanceLogModal}
            >
              {t("addAttendanceLog")}
            </Button>
          }
        >
          <div className="mb-3 flex gap-2 flex-wrap">
            <DatePicker
              placeholder={t("fromDate")}
              value={attendanceFilterFrom ? dayjs(attendanceFilterFrom) : null}
              onChange={(value) =>
                setAttendanceFilterFrom(
                  value ? value.format("YYYY-MM-DD") : undefined,
                )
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
              value={attendanceFilterTo ? dayjs(attendanceFilterTo) : null}
              onChange={(value) =>
                setAttendanceFilterTo(
                  value ? value.format("YYYY-MM-DD") : undefined,
                )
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
            <Button onClick={loadAttendanceLogs}>{t("applyFilters")}</Button>
          </div>
          <Table
            rowKey="id"
            columns={attendanceLogColumns}
            dataSource={attendanceLogs}
            loading={loading}
            scroll={{ x: "max-content" }}
          />
        </Card>
      ),
    },
    {
      key: "journal_entries",
      label: t("journalEntries"),
      children: (
        <Card
          title={t("journalEntries")}
          extra={
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => openJournalEntryModal()}
            >
              {t("addJournalEntry")}
            </Button>
          }
        >
          <div className="mb-3 flex gap-2 flex-wrap">
            <DatePicker
              placeholder={t("fromDate")}
              value={journalFilterFrom ? dayjs(journalFilterFrom) : null}
              onChange={(value) =>
                setJournalFilterFrom(
                  value ? value.format("YYYY-MM-DD") : undefined,
                )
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
              value={journalFilterTo ? dayjs(journalFilterTo) : null}
              onChange={(value) =>
                setJournalFilterTo(
                  value ? value.format("YYYY-MM-DD") : undefined,
                )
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
            <Button onClick={loadJournalEntries}>{t("applyFilters")}</Button>
          </div>
          <Table
            rowKey="id"
            columns={journalEntryColumns}
            dataSource={journalEntries}
            loading={loading}
            scroll={{ x: "max-content" }}
          />
        </Card>
      ),
    },
    {
      key: "book_incidents",
      label: t("bookIncidentsTabTitle"),
      children: (
        <Card
          title={t("bookIncidentsTabTitle")}
          extra={
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={openBookIncidentModal}
            >
              {t("recordIncidentTitle")}
            </Button>
          }
        >
          <div className="mb-3 flex gap-2 flex-wrap">
            <DatePicker
              placeholder={t("fromDate")}
              value={incidentFilterFrom ? dayjs(incidentFilterFrom) : null}
              onChange={(value) =>
                setIncidentFilterFrom(
                  value ? value.format("YYYY-MM-DD") : undefined,
                )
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
              value={incidentFilterTo ? dayjs(incidentFilterTo) : null}
              onChange={(value) =>
                setIncidentFilterTo(
                  value ? value.format("YYYY-MM-DD") : undefined,
                )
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
            <Select
              allowClear
              placeholder={t("incidentTypeTitle")}
              className="min-w-[180px]"
              value={incidentTypeFilter}
              onChange={(value) => setIncidentTypeFilter(value || undefined)}
              options={incidentTypeOptions}
            />
            <Button onClick={loadBookIncidents}>{t("applyFilters")}</Button>
          </div>
          <Table
            rowKey="id"
            columns={incidentColumns}
            dataSource={bookIncidents}
            loading={loading}
            scroll={{ x: "max-content" }}
          />
        </Card>
      ),
    },
    {
      key: "qrcode",
      label: "Qr Code",
      children: (
        <Col xs={24} md={8} style={{ backgroundColor: "#fff", padding: 8 }}>
          <div className="flex justify-center md:justify-center">
            <QRCode
              value={catalogUrl}
              size={170}
              bordered={false}
              color="#000000"
            />
          </div>
        </Col>
      ),
    },
  ];

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">{t("librarianJournal")}</h1>
      <Tabs items={operationalTabs} />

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
          editingAttendanceLog ? t("editAttendanceLog") : t("addAttendanceLog")
        }
        open={attendanceLogModalOpen}
        onCancel={() => {
          setAttendanceLogModalOpen(false);
          setEditingAttendanceLog(null);
        }}
        onOk={submitAttendanceLog}
      >
        <Form
          form={attendanceLogForm}
          layout="horizontal"
          labelCol={{ flex: "120px" }}
          wrapperCol={{ flex: "auto" }}
          labelAlign="left"
        >
          <Form.Item
            name="service_date"
            label={t("countDate")}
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
              disabled={!!editingAttendanceLog}
            />
          </Form.Item>
          <Form.Item name="template_id" hidden rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item
            name="slot_id"
            label={t("servingTime")}
            rules={[{ required: true }]}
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
          {!editingAttendanceLog && (
            <Form.Item name="user_ids" label={t("assignedTo")}>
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-3">
            <Form.Item name="arrival_time" label={t("arrivalTime")}>
              <TimePicker format="HH:mm" className="w-full" />
            </Form.Item>
            {isOpeningTimeSlot && (
              <Form.Item name="opening_time" label={t("openingTime")}>
                <TimePicker format="HH:mm" className="w-full" />
              </Form.Item>
            )}
            <Form.Item name="leave_time" label={t("leaveTime")}>
              <TimePicker format="HH:mm" className="w-full" />
            </Form.Item>
          </div>
          <Form.Item name="service_events" label={t("serviceEvents")}>
            <Input.TextArea rows={2} />
          </Form.Item>
          <Form.Item name="notes" label={t("notes")}>
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={
          editingJournalEntry ? t("editJournalEntry") : t("addJournalEntry")
        }
        open={journalEntryModalOpen}
        onCancel={() => {
          setJournalEntryModalOpen(false);
          setEditingJournalEntry(null);
        }}
        onOk={submitJournalEntry}
      >
        <Form
          form={journalEntryForm}
          layout="horizontal"
          labelCol={{ flex: "120px" }}
          wrapperCol={{ flex: "auto" }}
          labelAlign="left"
        >
          <Form.Item
            name="service_date"
            label={t("countDate")}
            rules={[{ required: true }]}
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
          <Form.Item name="user_ids" label={t("assignedTo")}>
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
          <Form.Item
            name="serving_slot_id"
            label={t("servingTime")}
            rules={[{ required: true, message: t("servingPeriodRequired") }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              options={journalServingPeriodOptions}
              placeholder={t("servingTime")}
              notFoundContent={t("servingPeriodUnavailable")}
            />
          </Form.Item>

          <div className="flex flex-wrap gap-3 mb-3">
            {journalFields
              .filter((field) => field.field_type === "NUMBER")
              .map((field) => (
                <Form.Item
                  key={field.id}
                  name={["field_values", field.key]}
                  label={translateJournalFieldLabel(field.label)}
                  rules={field.required ? [{ required: true }] : undefined}
                  className="mb-0 min-w-[180px] flex-1"
                >
                  <InputNumber className="w-full" />
                </Form.Item>
              ))}
          </div>

          {journalFields
            .filter((field) => field.field_type !== "NUMBER")
            .map((field) => {
              if (field.field_type === "CHOICE") {
                const options = Array.isArray(field.options)
                  ? field.options.map((option) => String(option))
                  : [];
                return (
                  <div key={field.id} className="mb-3">
                    <div className="font-medium mb-2">
                      {translateJournalFieldLabel(field.label)}
                    </div>
                    {options.map((option) => (
                      <Form.Item
                        key={`${field.id}-${option}`}
                        label={translateJournalOption(option)}
                      >
                        <Space>
                          <Button
                            onClick={() => {
                              const current =
                                journalEntryForm.getFieldValue([
                                  "field_values",
                                  field.key,
                                  option,
                                ]) || 0;
                              const existing =
                                journalEntryForm.getFieldValue(
                                  "field_values",
                                ) || {};
                              const fieldValues = {
                                ...existing,
                                [field.key]: {
                                  ...(existing?.[field.key] || {}),
                                  [option]: Math.max(0, Number(current) - 1),
                                },
                              };
                              journalEntryForm.setFieldsValue({
                                field_values: fieldValues,
                              });
                            }}
                          >
                            -
                          </Button>
                          <Form.Item
                            name={["field_values", field.key, option]}
                            noStyle
                          >
                            <InputNumber min={0} />
                          </Form.Item>
                          <Button
                            type="primary"
                            onClick={() => {
                              const current =
                                journalEntryForm.getFieldValue([
                                  "field_values",
                                  field.key,
                                  option,
                                ]) || 0;
                              const existing =
                                journalEntryForm.getFieldValue(
                                  "field_values",
                                ) || {};
                              const fieldValues = {
                                ...existing,
                                [field.key]: {
                                  ...(existing?.[field.key] || {}),
                                  [option]: Number(current) + 1,
                                },
                              };
                              journalEntryForm.setFieldsValue({
                                field_values: fieldValues,
                              });
                            }}
                          >
                            +
                          </Button>
                        </Space>
                      </Form.Item>
                    ))}
                  </div>
                );
              }

              return (
                <Form.Item
                  key={field.id}
                  name={["field_values", field.key]}
                  label={translateJournalFieldLabel(field.label)}
                  valuePropName="checked"
                  rules={field.required ? [{ required: true }] : undefined}
                >
                  <Switch />
                </Form.Item>
              );
            })}

          <Form.Item name="notes" label={t("notes")}>
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
