import { useEffect, useMemo, useState } from 'react';
import { Button, Card, Select, Space, Table, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { apiService } from '../services/api.service';
import type {
  LibrarianAttendanceTemplateWithSlots,
  LibrarianAttendanceSlotWithUser,
  User,
} from '../types/entities';
import { useAppSettings } from '../contexts/AppSettingsContext';

type AssignableUser = Pick<User, 'id' | 'full_name' | 'email' | 'role'>;

const dayLabels = (t: (key: any) => string) => [
  { value: 0, label: t('sunday') },
  { value: 1, label: t('monday') },
  { value: 2, label: t('tuesday') },
  { value: 3, label: t('wednesday') },
  { value: 4, label: t('thursday') },
  { value: 5, label: t('friday') },
  { value: 6, label: t('saturday') },
];

const normalizeAssignedIds = (slot: LibrarianAttendanceSlotWithUser) => {
  const ids = Array.isArray(slot.assigned_user_ids)
    ? slot.assigned_user_ids.map((id) => String(id))
    : [];
  if (slot.assigned_user_id && !ids.includes(slot.assigned_user_id)) {
    ids.unshift(slot.assigned_user_id);
  }
  return ids;
};

export const LibrarianServingAssignments = () => {
  const { t } = useAppSettings();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [templates, setTemplates] = useState<LibrarianAttendanceTemplateWithSlots[]>([]);
  const [assignableUsers, setAssignableUsers] = useState<AssignableUser[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [slots, setSlots] = useState<LibrarianAttendanceSlotWithUser[]>([]);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [templatesData, usersData] = await Promise.all([
        apiService.getAttendanceTemplates(),
        apiService.getLibrarianAssignableUsers(),
      ]);
      setTemplates(templatesData);
      setAssignableUsers(usersData);
      const active = templatesData.find((item) => item.is_active) || templatesData[0] || null;
      setSelectedTemplateId(active?.id ?? null);
      setSlots(active?.slots ? [...active.slots] : []);
    } catch {
      message.error(t('loadFailed'));
    } finally {
      setLoading(false);
    }
  };

  const selectedTemplate = useMemo(
    () => templates.find((item) => item.id === selectedTemplateId) || null,
    [templates, selectedTemplateId],
  );

  useEffect(() => {
    if (!selectedTemplate) {
      setSlots([]);
      return;
    }
    setSlots(selectedTemplate.slots ? [...selectedTemplate.slots] : []);
  }, [selectedTemplate]);

  const handleAssignedChange = (slotId: string, userIds: string[]) => {
    setSlots((prev) =>
      prev.map((slot) =>
        slot.id === slotId
          ? {
              ...slot,
              assigned_user_ids: userIds,
              assigned_user_id: userIds.length ? String(userIds[0]) : null,
            }
          : slot,
      ),
    );
  };

  const sortedSlots = useMemo(() => {
    return [...slots].sort((a, b) => {
      if (a.day_of_week !== b.day_of_week) return a.day_of_week - b.day_of_week;
      if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
      return a.start_time.localeCompare(b.start_time);
    });
  }, [slots]);

  const columns: ColumnsType<LibrarianAttendanceSlotWithUser> = [
    {
      title: t('day'),
      dataIndex: 'day_of_week',
      key: 'day_of_week',
      render: (value: number) => dayLabels(t).find((item) => item.value === value)?.label || value,
    },
    {
      title: t('servingTime'),
      key: 'time',
      render: (_, record) => `${record.start_time} - ${record.end_time}`,
    },
    {
      title: t('assignedTo'),
      key: 'assigned',
      render: (_, record) => (
        <Select
          mode="multiple"
          allowClear
          className="min-w-[240px]"
          value={normalizeAssignedIds(record)}
          options={assignableUsers.map((user) => ({
            value: user.id,
            label: `${user.full_name} (${user.role})`,
          }))}
          onChange={(value) => handleAssignedChange(record.id, value)}
        />
      ),
    },
  ];

  const handleSave = async () => {
    if (!selectedTemplate) return;
    setSaving(true);
    try {
      await apiService.updateAttendanceTemplate(selectedTemplate.id, {
        slots: sortedSlots.map((slot, index) => ({
          day_of_week: slot.day_of_week,
          start_time: slot.start_time,
          end_time: slot.end_time,
          label: slot.label ?? null,
          assigned_user_id:
            Array.isArray(slot.assigned_user_ids) && slot.assigned_user_ids.length
              ? String(slot.assigned_user_ids[0])
              : null,
          assigned_user_ids:
            Array.isArray(slot.assigned_user_ids) && slot.assigned_user_ids.length
              ? slot.assigned_user_ids.map((id) => String(id))
              : undefined,
          sort_order: slot.sort_order ?? index,
        })),
      });
      message.success(t('save'));
      await loadData();
    } catch {
      message.error(t('failedSaveContent'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h1 className="text-2xl font-bold">{t('servingAssignments')}</h1>
        <Space>
          {templates.length > 1 && (
            <Select
              placeholder={t('selectTemplate')}
              value={selectedTemplateId || undefined}
              options={templates.map((template) => ({
                value: template.id,
                label: template.name,
              }))}
              onChange={(value) => setSelectedTemplateId(value)}
              style={{ minWidth: 240 }}
            />
          )}
          <Button type="primary" onClick={handleSave} loading={saving} disabled={!selectedTemplate}>
            {t('saveAssignments')}
          </Button>
        </Space>
      </div>

      <Card>
        <Table
          rowKey="id"
          columns={columns}
          dataSource={sortedSlots}
          loading={loading}
          pagination={false}
          scroll={{ x: 'max-content' }}
        />
      </Card>
    </div>
  );
};
