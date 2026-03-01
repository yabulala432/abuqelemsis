import { useEffect, useMemo, useState } from 'react';
import {
  Button,
  Card,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Switch,
  Table,
  Tabs,
  Tag,
  TimePicker,
  message,
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  MinusCircleOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import type { ColumnsType } from 'antd/es/table';
import { apiService } from '../services/api.service';
import type {
  LibrarianAttendanceTemplateWithSlots,
  LibrarianAttendanceLogWithRelations,
  LibrarianJournalTemplateWithFields,
  LibrarianJournalEntryWithRelations,
  LibrarianAttendanceSlotWithUser,
  User,
} from '../types/entities';
import { useAppSettings } from '../contexts/AppSettingsContext';
import { authService } from '../services/auth.service';

const dayOptions = [
  { value: 0, label: 'Sunday' },
  { value: 1, label: 'Monday' },
  { value: 2, label: 'Tuesday' },
  { value: 3, label: 'Wednesday' },
  { value: 4, label: 'Thursday' },
  { value: 5, label: 'Friday' },
  { value: 6, label: 'Saturday' },
];

const fieldTypeOptions = [
  { value: 'CHECKBOX', label: 'Checkbox' },
  { value: 'NUMBER', label: 'Number' },
  { value: 'BOOLEAN', label: 'Boolean' },
  { value: 'CHOICE', label: 'Choice' },
];

export const LibrarianJournal = () => {
  const { t } = useAppSettings();
  const currentUser = authService.getCurrentUser();
  const isLibrarian = currentUser?.role === 'LIBRARIAN';

  const [attendanceTemplates, setAttendanceTemplates] = useState<LibrarianAttendanceTemplateWithSlots[]>([]);
  const [journalTemplates, setJournalTemplates] = useState<LibrarianJournalTemplateWithFields[]>([]);
  const [attendanceLogs, setAttendanceLogs] = useState<LibrarianAttendanceLogWithRelations[]>([]);
  const [journalEntries, setJournalEntries] = useState<LibrarianJournalEntryWithRelations[]>([]);
  const [assignableUsers, setAssignableUsers] = useState<Array<Pick<User, 'id' | 'full_name' | 'email' | 'role'>>>([]);
  const [schedule, setSchedule] = useState<LibrarianAttendanceSlotWithUser[]>([]);

  const [loading, setLoading] = useState(false);
  const [attendanceTemplateModalOpen, setAttendanceTemplateModalOpen] = useState(false);
  const [journalTemplateModalOpen, setJournalTemplateModalOpen] = useState(false);
  const [attendanceLogModalOpen, setAttendanceLogModalOpen] = useState(false);
  const [journalEntryModalOpen, setJournalEntryModalOpen] = useState(false);

  const [editingAttendanceTemplate, setEditingAttendanceTemplate] = useState<LibrarianAttendanceTemplateWithSlots | null>(null);
  const [editingJournalTemplate, setEditingJournalTemplate] = useState<LibrarianJournalTemplateWithFields | null>(null);
  const [editingJournalEntry, setEditingJournalEntry] = useState<LibrarianJournalEntryWithRelations | null>(null);

  const [attendanceFilterFrom, setAttendanceFilterFrom] = useState<string | undefined>(undefined);
  const [attendanceFilterTo, setAttendanceFilterTo] = useState<string | undefined>(undefined);
  const [journalFilterFrom, setJournalFilterFrom] = useState<string | undefined>(undefined);
  const [journalFilterTo, setJournalFilterTo] = useState<string | undefined>(undefined);

  const [attendanceTemplateForm] = Form.useForm();
  const [journalTemplateForm] = Form.useForm();
  const [attendanceLogForm] = Form.useForm();
  const [journalEntryForm] = Form.useForm();

  const watchedAttendanceDate = Form.useWatch('service_date', attendanceLogForm);
  const watchedAttendanceTemplateId = Form.useWatch('template_id', attendanceLogForm);
  const watchedJournalTemplateId = Form.useWatch('template_id', journalEntryForm);

  useEffect(() => {
    loadEverything();
  }, []);

  useEffect(() => {
    if (watchedAttendanceDate) {
      loadSchedule(dayjs(watchedAttendanceDate).format('YYYY-MM-DD'));
    }
  }, [watchedAttendanceDate]);

  const loadEverything = async () => {
    setLoading(true);
    try {
      const requests: Array<Promise<any>> = [
        apiService.getAttendanceTemplates(),
        apiService.getJournalTemplates(),
        apiService.getAttendanceLogs(),
        apiService.getJournalEntries(),
      ];

      if (!isLibrarian) {
        requests.push(apiService.getLibrarianAssignableUsers());
      }

      const [attendanceTemplatesData, journalTemplatesData, attendanceLogsData, journalEntriesData, usersData] =
        await Promise.all(requests);

      setAttendanceTemplates(attendanceTemplatesData);
      setJournalTemplates(journalTemplatesData);
      setAttendanceLogs(attendanceLogsData);
      setJournalEntries(journalEntriesData);
      if (!isLibrarian && usersData) setAssignableUsers(usersData);
    } catch {
      message.error(t('loadFailed'));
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

  const loadAttendanceLogs = async () => {
    try {
      const data = await apiService.getAttendanceLogs({
        from: attendanceFilterFrom,
        to: attendanceFilterTo,
      });
      setAttendanceLogs(data);
    } catch {
      message.error(t('loadFailed'));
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
      message.error(t('loadFailed'));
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
      return slot.assigned_user?.full_name || '-';
    }
    const names = ids
      .map((id) => assignableUsers.find((user) => user.id === id)?.full_name)
      .filter(Boolean);
    if (names.length) return names.join(', ');
    return slot.assigned_user?.full_name || '-';
  };

  const openAttendanceTemplateModal = (template?: LibrarianAttendanceTemplateWithSlots) => {
    if (template) {
      setEditingAttendanceTemplate(template);
      attendanceTemplateForm.setFieldsValue({
        name: template.name,
        description: template.description,
        is_active: template.is_active,
        slots: (template.slots || []).map((slot) => ({
          day_of_week: slot.day_of_week,
          start_time: dayjs(slot.start_time, 'HH:mm'),
          end_time: dayjs(slot.end_time, 'HH:mm'),
          label: slot.label,
          assigned_user_id: slot.assigned_user_id,
          assigned_user_ids:
            (Array.isArray(slot.assigned_user_ids) && slot.assigned_user_ids.length
              ? slot.assigned_user_ids
              : slot.assigned_user_id
                ? [slot.assigned_user_id]
                : []) ?? [],
          sort_order: slot.sort_order,
        })),
      });
    } else {
      setEditingAttendanceTemplate(null);
      attendanceTemplateForm.resetFields();
      attendanceTemplateForm.setFieldsValue({
        is_active: true,
        slots: [
          {
            day_of_week: 1,
            start_time: dayjs('09:00', 'HH:mm'),
            end_time: dayjs('12:00', 'HH:mm'),
            sort_order: 0,
          },
        ],
      });
    }
    setAttendanceTemplateModalOpen(true);
  };

  const submitAttendanceTemplate = async () => {
    try {
      const values = await attendanceTemplateForm.validateFields();
      const payload = {
        name: values.name,
        description: values.description || null,
        is_active: !!values.is_active,
        slots: (values.slots || []).map((slot: any, index: number) => ({
          day_of_week: slot.day_of_week,
          start_time: slot.start_time.format('HH:mm'),
          end_time: slot.end_time.format('HH:mm'),
          label: slot.label || null,
          assigned_user_id:
            slot.assigned_user_id ||
            (Array.isArray(slot.assigned_user_ids) && slot.assigned_user_ids.length
              ? slot.assigned_user_ids[0]
              : null),
          assigned_user_ids: Array.isArray(slot.assigned_user_ids)
            ? slot.assigned_user_ids
            : slot.assigned_user_id
              ? [slot.assigned_user_id]
              : null,
          sort_order: slot.sort_order ?? index,
        })),
      };

      if (editingAttendanceTemplate) {
        await apiService.updateAttendanceTemplate(editingAttendanceTemplate.id, payload);
      } else {
        await apiService.createAttendanceTemplate(payload);
      }

      message.success(t('save'));
      setAttendanceTemplateModalOpen(false);
      attendanceTemplateForm.resetFields();
      loadEverything();
    } catch {
      message.error(t('failedSaveContent'));
    }
  };

  const deleteAttendanceTemplate = async (id: string) => {
    try {
      await apiService.deleteAttendanceTemplate(id);
      message.success(t('delete'));
      loadEverything();
    } catch {
      message.error(t('failedDeleteContent'));
    }
  };

  const openJournalTemplateModal = (template?: LibrarianJournalTemplateWithFields) => {
    if (template) {
      setEditingJournalTemplate(template);
      journalTemplateForm.setFieldsValue({
        name: template.name,
        description: template.description,
        is_active: template.is_active,
        fields: (template.fields || []).map((field) => ({
          key: field.key,
          label: field.label,
          field_type: field.field_type,
          options: Array.isArray(field.options) ? field.options : [],
          required: field.required,
          sort_order: field.sort_order,
        })),
      });
    } else {
      setEditingJournalTemplate(null);
      journalTemplateForm.resetFields();
      journalTemplateForm.setFieldsValue({
        is_active: true,
        fields: [
          {
            key: 'total_people_served',
            label: 'Total People Served',
            field_type: 'NUMBER',
            required: true,
            sort_order: 0,
          },
        ],
      });
    }
    setJournalTemplateModalOpen(true);
  };

  const submitJournalTemplate = async () => {
    try {
      const values = await journalTemplateForm.validateFields();
      const payload = {
        name: values.name,
        description: values.description || null,
        is_active: !!values.is_active,
        fields: (values.fields || []).map((field: any, index: number) => ({
          key: field.key,
          label: field.label,
          field_type: field.field_type,
          options: field.field_type === 'CHOICE' ? (field.options || []) : undefined,
          required: !!field.required,
          sort_order: field.sort_order ?? index,
        })),
      };

      if (editingJournalTemplate) {
        await apiService.updateJournalTemplate(editingJournalTemplate.id, payload);
      } else {
        await apiService.createJournalTemplate(payload);
      }

      message.success(t('save'));
      setJournalTemplateModalOpen(false);
      journalTemplateForm.resetFields();
      loadEverything();
    } catch {
      message.error(t('failedSaveContent'));
    }
  };

  const deleteJournalTemplate = async (id: string) => {
    try {
      await apiService.deleteJournalTemplate(id);
      message.success(t('delete'));
      loadEverything();
    } catch {
      message.error(t('failedDeleteContent'));
    }
  };

  const openAttendanceLogModal = () => {
    attendanceLogForm.resetFields();
    const today = dayjs();
    attendanceLogForm.setFieldsValue({
      service_date: today,
      arrival_time: dayjs(),
    });
    loadSchedule(today.format('YYYY-MM-DD'));
    setAttendanceLogModalOpen(true);
  };

  const submitAttendanceLog = async () => {
    try {
      const values = await attendanceLogForm.validateFields();
      const selectedUserIds = Array.isArray(values.user_ids)
        ? values.user_ids
        : values.user_id
          ? [values.user_id]
          : undefined;
      await apiService.createAttendanceLog({
        template_id: values.template_id,
        slot_id: values.slot_id,
        service_date: values.service_date.format('YYYY-MM-DD'),
        user_id: values.user_id,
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
        notes: values.notes || null,
        service_events: values.service_events || null,
      });
      message.success(t('save'));
      setAttendanceLogModalOpen(false);
      attendanceLogForm.resetFields();
      loadAttendanceLogs();
    } catch {
      message.error(t('loadFailed'));
    }
  };

  const buildJournalFieldValues = (
    template: LibrarianJournalTemplateWithFields | undefined,
    existingValues: Record<string, unknown> | null | undefined,
  ) => {
    const values = { ...(existingValues || {}) } as Record<string, unknown>;
    if (!template?.fields?.length) return values;

    template.fields.forEach((field) => {
      if (field.field_type === 'CHOICE') {
        const current = (values[field.key] || {}) as Record<string, unknown>;
        const options = Array.isArray(field.options)
          ? field.options.map((option) => String(option))
          : [];
        const normalized: Record<string, number> = {};
        options.forEach((option) => {
          const raw = current[option];
          const numeric = Number(raw ?? 0);
          normalized[option] = Number.isFinite(numeric) && numeric >= 0 ? Math.floor(numeric) : 0;
        });
        values[field.key] = normalized;
      }
    });

    return values;
  };

  const openJournalEntryModal = (entry?: LibrarianJournalEntryWithRelations) => {
    journalEntryForm.resetFields();
    if (entry) {
      setEditingJournalEntry(entry);
      const template = journalTemplates.find((item) => item.id === entry.template_id);
      journalEntryForm.setFieldsValue({
        service_date: dayjs(entry.service_date),
        template_id: entry.template_id,
        user_id: entry.user_id,
        shift_start: entry.shift_start ? dayjs(entry.shift_start, 'HH:mm') : null,
        shift_end: entry.shift_end ? dayjs(entry.shift_end, 'HH:mm') : null,
        notes: entry.notes || null,
        field_values: buildJournalFieldValues(template, (entry.field_values || {}) as Record<string, unknown>),
      });
    } else {
      setEditingJournalEntry(null);
      journalEntryForm.setFieldsValue({
        service_date: dayjs(),
        field_values: {},
      });
    }
    setJournalEntryModalOpen(true);
  };

  const submitJournalEntry = async () => {
    try {
      const values = await journalEntryForm.validateFields();
      if (editingJournalEntry) {
        await apiService.updateJournalEntry(editingJournalEntry.id, {
          service_date: values.service_date ? values.service_date.format('YYYY-MM-DD') : undefined,
          shift_start: values.shift_start ? values.shift_start.format('HH:mm') : null,
          shift_end: values.shift_end ? values.shift_end.format('HH:mm') : null,
          notes: values.notes || null,
          field_values: values.field_values || {},
        });
      } else {
        await apiService.createJournalEntry({
          template_id: values.template_id,
          service_date: values.service_date.format('YYYY-MM-DD'),
          user_id: values.user_id,
          shift_start: values.shift_start ? values.shift_start.format('HH:mm') : null,
          shift_end: values.shift_end ? values.shift_end.format('HH:mm') : null,
          notes: values.notes || null,
          field_values: values.field_values || {},
        });
      }
      message.success(t('save'));
      setJournalEntryModalOpen(false);
      journalEntryForm.resetFields();
      setEditingJournalEntry(null);
      loadJournalEntries();
    } catch {
      message.error(t('loadFailed'));
    }
  };

  const selectedScheduleSlots = useMemo(
    () => schedule.filter((slot) => !watchedAttendanceTemplateId || slot.template_id === watchedAttendanceTemplateId),
    [schedule, watchedAttendanceTemplateId],
  );

  const selectedJournalTemplate = useMemo(
    () => journalTemplates.find((template) => template.id === watchedJournalTemplateId),
    [journalTemplates, watchedJournalTemplateId],
  );

  useEffect(() => {
    if (!watchedJournalTemplateId) return;
    const template = journalTemplates.find((item) => item.id === watchedJournalTemplateId);
    if (!template) return;
    const currentValues = journalEntryForm.getFieldValue('field_values') as Record<string, unknown> | undefined;
    const nextValues = buildJournalFieldValues(template, currentValues);
    journalEntryForm.setFieldsValue({ field_values: nextValues });
  }, [watchedJournalTemplateId, journalTemplates]);

  const attendanceTemplateColumns: ColumnsType<LibrarianAttendanceTemplateWithSlots> = [
    {
      title: t('name'),
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: t('status'),
      key: 'is_active',
      render: (_, record) =>
        record.is_active ? <Tag color="green">Active</Tag> : <Tag>Inactive</Tag>,
    },
    {
      title: t('description'),
      dataIndex: 'description',
      key: 'description',
      render: (value) => value || '-',
    },
    {
      title: t('actions'),
      key: 'actions',
      width: 140,
      render: (_, record) => (
        <Space>
          <Button type="text" icon={<EditOutlined />} onClick={() => openAttendanceTemplateModal(record)} />
          <Popconfirm
            title={t('deleteContentConfirm')}
            onConfirm={() => deleteAttendanceTemplate(record.id)}
          >
            <Button type="text" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const journalTemplateColumns: ColumnsType<LibrarianJournalTemplateWithFields> = [
    {
      title: t('name'),
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: t('status'),
      key: 'is_active',
      render: (_, record) =>
        record.is_active ? <Tag color="green">Active</Tag> : <Tag>Inactive</Tag>,
    },
    {
      title: t('description'),
      dataIndex: 'description',
      key: 'description',
      render: (value) => value || '-',
    },
    {
      title: t('actions'),
      key: 'actions',
      width: 140,
      render: (_, record) => (
        <Space>
          <Button type="text" icon={<EditOutlined />} onClick={() => openJournalTemplateModal(record)} />
          <Popconfirm
            title={t('deleteContentConfirm')}
            onConfirm={() => deleteJournalTemplate(record.id)}
          >
            <Button type="text" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const attendanceLogColumns: ColumnsType<LibrarianAttendanceLogWithRelations> = [
    {
      title: t('countDate'),
      dataIndex: 'service_date',
      key: 'service_date',
      render: (value) => value || '-',
    },
    {
      title: t('name'),
      key: 'template',
      render: (_, record) => record.template?.name || '-',
    },
    {
      title: t('timeSlot'),
      key: 'slot',
      render: (_, record) =>
        record.slot ? `${record.slot.start_time} - ${record.slot.end_time}` : '-',
    },
    {
      title: t('fullName'),
      key: 'user',
      render: (_, record) => record.user?.full_name || '-',
    },
    {
      title: t('arrivalTime'),
      dataIndex: 'arrival_time',
      key: 'arrival_time',
      render: (value) => (value ? dayjs(value).format('HH:mm') : '-'),
    },
    {
      title: t('leaveTime'),
      dataIndex: 'leave_time',
      key: 'leave_time',
      render: (value) => (value ? dayjs(value).format('HH:mm') : '-'),
    },
    {
      title: t('notes'),
      dataIndex: 'notes',
      key: 'notes',
      render: (value) => value || '-',
    },
  ];

  const journalEntryColumns: ColumnsType<LibrarianJournalEntryWithRelations> = [
    {
      title: t('countDate'),
      dataIndex: 'service_date',
      key: 'service_date',
      render: (value) => value || '-',
    },
    {
      title: t('name'),
      key: 'template',
      render: (_, record) => record.template?.name || '-',
    },
    {
      title: t('fullName'),
      key: 'user',
      render: (_, record) => record.user?.full_name || '-',
    },
    {
      title: t('notes'),
      dataIndex: 'notes',
      key: 'notes',
      render: (value) => value || '-',
    },
    {
      title: t('fieldsData'),
      key: 'field_values',
      render: (_, record) =>
        record.field_values ? (
          <pre className="text-xs whitespace-pre-wrap">{JSON.stringify(record.field_values, null, 2)}</pre>
        ) : (
          '-'
        ),
    },
    {
      title: t('actions'),
      key: 'actions',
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

  const operationalTabs = [
    {
      key: 'attendance_logs',
      label: t('attendanceLogs'),
      children: (
        <Card
          title={t('attendanceLogs')}
          extra={
            <Button type="primary" icon={<PlusOutlined />} onClick={openAttendanceLogModal}>
              {t('addAttendanceLog')}
            </Button>
          }
        >
          <div className="mb-3 flex gap-2 flex-wrap">
            <DatePicker
              placeholder={t('fromDate')}
              value={attendanceFilterFrom ? dayjs(attendanceFilterFrom) : null}
              onChange={(value) => setAttendanceFilterFrom(value ? value.format('YYYY-MM-DD') : undefined)}
            />
            <DatePicker
              placeholder={t('toDate')}
              value={attendanceFilterTo ? dayjs(attendanceFilterTo) : null}
              onChange={(value) => setAttendanceFilterTo(value ? value.format('YYYY-MM-DD') : undefined)}
            />
            <Button onClick={loadAttendanceLogs}>{t('applyFilters')}</Button>
          </div>
          <Table
            rowKey="id"
            columns={attendanceLogColumns}
            dataSource={attendanceLogs}
            loading={loading}
            scroll={{ x: 'max-content' }}
          />
        </Card>
      ),
    },
    {
      key: 'journal_entries',
      label: t('journalEntries'),
      children: (
        <Card
          title={t('journalEntries')}
          extra={
            <Button type="primary" icon={<PlusOutlined />} onClick={openJournalEntryModal}>
              {t('addJournalEntry')}
            </Button>
          }
        >
          <div className="mb-3 flex gap-2 flex-wrap">
            <DatePicker
              placeholder={t('fromDate')}
              value={journalFilterFrom ? dayjs(journalFilterFrom) : null}
              onChange={(value) => setJournalFilterFrom(value ? value.format('YYYY-MM-DD') : undefined)}
            />
            <DatePicker
              placeholder={t('toDate')}
              value={journalFilterTo ? dayjs(journalFilterTo) : null}
              onChange={(value) => setJournalFilterTo(value ? value.format('YYYY-MM-DD') : undefined)}
            />
            <Button onClick={loadJournalEntries}>{t('applyFilters')}</Button>
          </div>
          <Table
            rowKey="id"
            columns={journalEntryColumns}
            dataSource={journalEntries}
            loading={loading}
            scroll={{ x: 'max-content' }}
          />
        </Card>
      ),
    },
  ];

  if (!isLibrarian) {
    operationalTabs.push({
      key: 'templates',
      label: t('templates'),
      children: (
        <div className="grid grid-cols-1 gap-4">
          <Card
            title={t('attendanceTemplates')}
            extra={
              <Button type="primary" icon={<PlusOutlined />} onClick={() => openAttendanceTemplateModal()}>
                {t('addTemplate')}
              </Button>
            }
          >
            <Table
              rowKey="id"
              columns={attendanceTemplateColumns}
              dataSource={attendanceTemplates}
              loading={loading}
              expandable={{
                expandedRowRender: (record) => (
                  <Table
                    rowKey="id"
                    pagination={false}
                    size="small"
                    dataSource={record.slots || []}
                    columns={[
                      {
                        title: t('day'),
                        render: (_, slot: any) =>
                          dayOptions.find((item) => item.value === slot.day_of_week)?.label || '-',
                      },
                      {
                        title: t('timeSlot'),
                        render: (_, slot: any) => `${slot.start_time} - ${slot.end_time}`,
                      },
                      {
                        title: t('assignedTo'),
                        render: (_, slot: any) => resolveAssignedUsersLabel(slot),
                      },
                    ]}
                  />
                ),
              }}
            />
          </Card>

          <Card
            title={t('journalTemplates')}
            extra={
              <Button type="primary" icon={<PlusOutlined />} onClick={() => openJournalTemplateModal()}>
                {t('addTemplate')}
              </Button>
            }
          >
            <Table
              rowKey="id"
              columns={journalTemplateColumns}
              dataSource={journalTemplates}
              loading={loading}
              expandable={{
                expandedRowRender: (record) => (
                  <Table
                    rowKey="id"
                    pagination={false}
                    size="small"
                    dataSource={record.fields || []}
                    columns={[
                      { title: t('key'), dataIndex: 'key', key: 'key' },
                      { title: t('name'), dataIndex: 'label', key: 'label' },
                      { title: t('type'), dataIndex: 'field_type', key: 'field_type' },
                      {
                        title: t('required'),
                        dataIndex: 'required',
                        key: 'required',
                        render: (value) => (value ? t('yes') : t('no')),
                      },
                    ]}
                  />
                ),
              }}
            />
          </Card>
        </div>
      ),
    });
  }

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">{t('librarianJournal')}</h1>
      <Tabs items={operationalTabs} />

      <Modal
        title={editingAttendanceTemplate ? t('editTemplate') : t('addTemplate')}
        open={attendanceTemplateModalOpen}
        onCancel={() => setAttendanceTemplateModalOpen(false)}
        onOk={submitAttendanceTemplate}
        width={1000}
      >
        <Form form={attendanceTemplateForm} layout="vertical">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Form.Item name="name" label={t('name')} rules={[{ required: true }]}>
              <Input />
            </Form.Item>
            <Form.Item name="description" label={t('description')} className="md:col-span-2">
              <Input />
            </Form.Item>
          </div>
          <Form.Item name="is_active" label={t('status')} valuePropName="checked">
            <Switch checkedChildren="Active" unCheckedChildren="Inactive" />
          </Form.Item>

          <Form.List name="slots">
            {(fields, { add, remove }) => (
              <div className="space-y-3">
                {fields.map((field) => (
                  <div key={field.key} className="grid grid-cols-1 md:grid-cols-7 gap-2 items-end border p-3 rounded">
                    <Form.Item {...field} name={[field.name, 'day_of_week']} label={t('day')} rules={[{ required: true }]}>
                      <Select options={dayOptions} />
                    </Form.Item>
                    <Form.Item {...field} name={[field.name, 'start_time']} label={t('start')} rules={[{ required: true }]}>
                      <TimePicker format="HH:mm" className="w-full" />
                    </Form.Item>
                    <Form.Item {...field} name={[field.name, 'end_time']} label={t('end')} rules={[{ required: true }]}>
                      <TimePicker format="HH:mm" className="w-full" />
                    </Form.Item>
                    <Form.Item {...field} name={[field.name, 'label']} label={t('name')}>
                      <Input />
                    </Form.Item>
                    <Form.Item {...field} name={[field.name, 'assigned_user_ids']} label={t('assignedTo')}>
                      <Select
                        mode="multiple"
                        allowClear
                        options={assignableUsers.map((user) => ({
                          value: user.id,
                          label: `${user.full_name} (${user.role})`,
                        }))}
                      />
                    </Form.Item>
                    <Form.Item {...field} name={[field.name, 'sort_order']} label={t('order')}>
                      <InputNumber min={0} className="w-full" />
                    </Form.Item>
                    <Form.Item>
                      <Button
                        danger
                        icon={<MinusCircleOutlined />}
                        onClick={() => remove(field.name)}
                        disabled={fields.length <= 1}
                      >
                        {t('delete')}
                      </Button>
                    </Form.Item>
                  </div>
                ))}
                <Button type="dashed" icon={<PlusOutlined />} onClick={() => add({})}>
                  {t('addShift')}
                </Button>
              </div>
            )}
          </Form.List>
        </Form>
      </Modal>

      <Modal
        title={editingJournalTemplate ? t('editTemplate') : t('addTemplate')}
        open={journalTemplateModalOpen}
        onCancel={() => setJournalTemplateModalOpen(false)}
        onOk={submitJournalTemplate}
        width={1000}
      >
        <Form form={journalTemplateForm} layout="vertical">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Form.Item name="name" label={t('name')} rules={[{ required: true }]}>
              <Input />
            </Form.Item>
            <Form.Item name="description" label={t('description')} className="md:col-span-2">
              <Input />
            </Form.Item>
          </div>
          <Form.Item name="is_active" label={t('status')} valuePropName="checked">
            <Switch checkedChildren="Active" unCheckedChildren="Inactive" />
          </Form.Item>

          <Form.List name="fields">
            {(fields, { add, remove }) => (
              <div className="space-y-3">
                {fields.map((field) => (
                  <div key={field.key} className="grid grid-cols-1 md:grid-cols-7 gap-2 items-end border p-3 rounded">
                    <Form.Item {...field} name={[field.name, 'key']} label={t('key')} rules={[{ required: true }]}>
                      <Input />
                    </Form.Item>
                    <Form.Item {...field} name={[field.name, 'label']} label={t('name')} rules={[{ required: true }]}>
                      <Input />
                    </Form.Item>
                    <Form.Item {...field} name={[field.name, 'field_type']} label={t('type')} rules={[{ required: true }]}>
                      <Select options={fieldTypeOptions} />
                    </Form.Item>
                    <Form.Item
                      shouldUpdate={(prev, next) =>
                        prev.fields?.[field.name]?.field_type !== next.fields?.[field.name]?.field_type
                      }
                      noStyle
                    >
                      {({ getFieldValue }) => {
                        const type = getFieldValue(['fields', field.name, 'field_type']);
                        if (type !== 'CHOICE') return null;
                        return (
                          <Form.Item
                            {...field}
                            name={[field.name, 'options']}
                            label={t('choices')}
                            className="md:col-span-2"
                            rules={[{ required: true, message: t('enterChoices') }]}
                          >
                            <Select mode="tags" tokenSeparators={[',']} />
                          </Form.Item>
                        );
                      }}
                    </Form.Item>
                    <Form.Item {...field} name={[field.name, 'required']} label={t('required')} valuePropName="checked">
                      <Switch />
                    </Form.Item>
                    <Form.Item {...field} name={[field.name, 'sort_order']} label={t('order')}>
                      <InputNumber min={0} className="w-full" />
                    </Form.Item>
                    <Form.Item className="md:col-span-2">
                      <Button
                        danger
                        icon={<MinusCircleOutlined />}
                        onClick={() => remove(field.name)}
                        disabled={fields.length <= 1}
                      >
                        {t('delete')}
                      </Button>
                    </Form.Item>
                  </div>
                ))}
                <Button type="dashed" icon={<PlusOutlined />} onClick={() => add({})}>
                  {t('addField')}
                </Button>
              </div>
            )}
          </Form.List>
        </Form>
      </Modal>

      <Modal
        title={t('addAttendanceLog')}
        open={attendanceLogModalOpen}
        onCancel={() => setAttendanceLogModalOpen(false)}
        onOk={submitAttendanceLog}
      >
        <Form form={attendanceLogForm} layout="vertical">
          <Form.Item name="service_date" label={t('countDate')} rules={[{ required: true }]}>
            <DatePicker className="w-full" />
          </Form.Item>
          <Form.Item name="template_id" label={t('attendanceTemplates')} rules={[{ required: true }]}>
            <Select
              options={attendanceTemplates
                .filter((template) => template.is_active)
                .map((template) => ({ value: template.id, label: template.name }))}
            />
          </Form.Item>
          <Form.Item name="slot_id" label={t('timeSlot')} rules={[{ required: true }]}>
            <Select
              options={selectedScheduleSlots.map((slot) => ({
                value: slot.id,
                label: (() => {
                  const label = resolveAssignedUsersLabel(slot);
                  return `${slot.start_time} - ${slot.end_time}${label !== '-' ? ` (${label})` : ''}`;
                })(),
              }))}
            />
          </Form.Item>
          {!isLibrarian && (
            <Form.Item name="user_ids" label={t('assignedTo')}>
              <Select
                mode="multiple"
                allowClear
                options={assignableUsers.map((user) => ({
                  value: user.id,
                  label: `${user.full_name} (${user.role})`,
                }))}
              />
            </Form.Item>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            <Form.Item name="arrival_time" label={t('arrivalTime')}>
              <TimePicker format="HH:mm" className="w-full" />
            </Form.Item>
            <Form.Item name="leave_time" label={t('leaveTime')}>
              <TimePicker format="HH:mm" className="w-full" />
            </Form.Item>
          </div>
          <Form.Item name="notes" label={t('notes')}>
            <Input.TextArea rows={2} />
          </Form.Item>
          <Form.Item name="service_events" label={t('serviceEvents')}>
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={editingJournalEntry ? t('editJournalEntry') : t('addJournalEntry')}
        open={journalEntryModalOpen}
        onCancel={() => {
          setJournalEntryModalOpen(false);
          setEditingJournalEntry(null);
        }}
        onOk={submitJournalEntry}
      >
        <Form form={journalEntryForm} layout="vertical">
          <Form.Item name="service_date" label={t('countDate')} rules={[{ required: true }]}>
            <DatePicker className="w-full" />
          </Form.Item>
          <Form.Item name="template_id" label={t('journalTemplates')} rules={[{ required: true }]}>
            <Select
              options={journalTemplates
                .filter((template) => template.is_active)
                .map((template) => ({ value: template.id, label: template.name }))}
            />
          </Form.Item>
          {!isLibrarian && (
            <Form.Item name="user_id" label={t('assignedTo')}>
              <Select
                allowClear
                options={assignableUsers.map((user) => ({
                  value: user.id,
                  label: `${user.full_name} (${user.role})`,
                }))}
              />
            </Form.Item>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            <Form.Item name="shift_start" label={t('start')}>
              <TimePicker format="HH:mm" className="w-full" />
            </Form.Item>
            <Form.Item name="shift_end" label={t('end')}>
              <TimePicker format="HH:mm" className="w-full" />
            </Form.Item>
          </div>

          {(selectedJournalTemplate?.fields || []).map((field) => {
            if (field.field_type === 'NUMBER') {
              return (
                <Form.Item
                  key={field.id}
                  name={['field_values', field.key]}
                  label={field.label}
                  rules={field.required ? [{ required: true }] : undefined}
                >
                  <InputNumber className="w-full" />
                </Form.Item>
              );
            }

            if (field.field_type === 'CHOICE') {
              const options = Array.isArray(field.options)
                ? field.options.map((option) => String(option))
                : [];
              return (
                <div key={field.id} className="mb-3">
                  <div className="font-medium mb-2">{field.label}</div>
                  {options.map((option) => (
                    <Form.Item key={`${field.id}-${option}`} label={option}>
                      <Space>
                        <Button
                          onClick={() => {
                            const current =
                              journalEntryForm.getFieldValue(['field_values', field.key, option]) || 0;
                            const existing = journalEntryForm.getFieldValue('field_values') || {};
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
                        <Form.Item name={['field_values', field.key, option]} noStyle>
                          <InputNumber min={0} />
                        </Form.Item>
                        <Button
                          type="primary"
                          onClick={() => {
                            const current =
                              journalEntryForm.getFieldValue(['field_values', field.key, option]) || 0;
                            const existing = journalEntryForm.getFieldValue('field_values') || {};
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
                name={['field_values', field.key]}
                label={field.label}
                valuePropName="checked"
                rules={field.required ? [{ required: true }] : undefined}
              >
                <Switch />
              </Form.Item>
            );
          })}

          <Form.Item name="notes" label={t('notes')}>
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
