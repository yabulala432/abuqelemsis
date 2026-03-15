import { useEffect, useMemo, useState } from "react";
import { Alert, Button, Card, Select, Space, Table, message } from "antd";
import type { ColumnsType } from "antd/es/table";
import { apiService } from "../services/api.service";
import type { LibrarianAttendanceSlotWithUser, User } from "../types/entities";
import { useAppSettings } from "../contexts/AppSettingsContext";

type AssignableUser = Pick<User, "id" | "full_name" | "email" | "role">;
type StaticServingSlot = {
  id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  sort_order: number;
};
type ServingSlotRow = StaticServingSlot & {
  db_slot_id: string | null;
  assigned_user_ids: string[];
};

const dayLabels = (t: (key: any) => string) => [
  { value: 0, label: t("sunday") },
  { value: 1, label: t("monday") },
  { value: 2, label: t("tuesday") },
  { value: 3, label: t("wednesday") },
  { value: 4, label: t("thursday") },
  { value: 5, label: t("friday") },
  { value: 6, label: t("saturday") },
];

const WEEKDAY_SLOTS = [
  { start_time: "10:00", end_time: "12:00" },
  { start_time: "12:00", end_time: "14:00" },
];

const WEEKEND_SLOTS = [
  { start_time: "04:00", end_time: "06:00" },
  { start_time: "06:00", end_time: "08:00" },
  { start_time: "08:00", end_time: "10:00" },
  { start_time: "10:00", end_time: "12:00" },
  { start_time: "12:00", end_time: "14:00" },
];

const STATIC_SERVING_SLOTS: StaticServingSlot[] = [0, 1, 2, 3, 4, 5, 6].flatMap(
  (day) => {
    const source = day === 0 || day === 6 ? WEEKEND_SLOTS : WEEKDAY_SLOTS;
    return source.map((slot, index) => ({
      id: `${day}-${slot.start_time}-${slot.end_time}`,
      day_of_week: day,
      start_time: slot.start_time,
      end_time: slot.end_time,
      sort_order: index,
    }));
  },
);

const getSlotKey = (slot: {
  day_of_week: number;
  start_time: string;
  end_time: string;
}) => `${slot.day_of_week}-${slot.start_time}-${slot.end_time}`;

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
  const [assignableUsers, setAssignableUsers] = useState<AssignableUser[]>([]);
  const [slots, setSlots] = useState<ServingSlotRow[]>([]);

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

      setAssignableUsers(usersData);

      const fixedTemplate = templatesData[0];
      const templateSlots = fixedTemplate?.slots || [];
      const slotByKey = new Map(
        templateSlots.map((slot) => [getSlotKey(slot), slot]),
      );

      const mergedSlots: ServingSlotRow[] = STATIC_SERVING_SLOTS.map((slot) => {
        const dbSlot = slotByKey.get(getSlotKey(slot));
        return {
          ...slot,
          db_slot_id: dbSlot?.id ?? null,
          assigned_user_ids: dbSlot ? normalizeAssignedIds(dbSlot) : [],
        };
      });
      setSlots(mergedSlots);
    } catch {
      message.error(t("loadFailed"));
    } finally {
      setLoading(false);
    }
  };

  const sortedSlots = useMemo(() => {
    return [...slots].sort((a, b) => {
      if (a.day_of_week !== b.day_of_week) return a.day_of_week - b.day_of_week;
      if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
      return a.start_time.localeCompare(b.start_time);
    });
  }, [slots]);

  const handleAssignedChange = (slotId: string, userIds: string[]) => {
    setSlots((prev) =>
      prev.map((slot) =>
        slot.id === slotId
          ? {
              ...slot,
              assigned_user_ids: userIds,
            }
          : slot,
      ),
    );
  };

  const columns: ColumnsType<ServingSlotRow> = [
    {
      title: t("day"),
      dataIndex: "day_of_week",
      key: "day_of_week",
      render: (value: number) =>
        dayLabels(t).find((item) => item.value === value)?.label || value,
    },
    {
      title: t("servingTime"),
      key: "time",
      render: (_, record) => `${record.start_time} - ${record.end_time}`,
    },
    {
      title: t("assignedTo"),
      key: "assigned",
      render: (_, record) => (
        <Select
          mode="multiple"
          allowClear
          className="min-w-[260px]"
          value={record.assigned_user_ids}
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
    const missingSlot = sortedSlots.find((slot) => !slot.db_slot_id);
    if (missingSlot) {
      message.error(t("loadFailed"));
      return;
    }

    setSaving(true);
    try {
      await apiService.updateAttendanceAssignments({
        assignments: sortedSlots.map((slot) => ({
          slot_id: String(slot.db_slot_id),
          assigned_user_ids: slot.assigned_user_ids.length
            ? slot.assigned_user_ids
            : null,
        })),
      });
      message.success(t("save"));
      await loadData();
    } catch {
      message.error(t("failedSaveContent"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{t("servingAssignments")}</h1>
        <Space>
          <Button
            type="primary"
            onClick={handleSave}
            loading={saving}
            disabled={loading}
          >
            {t("saveAssignments")}
          </Button>
        </Space>
      </div>

      {/* <Alert
        className="mb-4"
        type="info"
        showIcon
        message={t('servingAssignmentsStaticHint')}
      /> */}

      <Card className="mb-4">
        <Table
          rowKey="id"
          columns={columns}
          dataSource={sortedSlots}
          loading={loading}
          pagination={false}
          scroll={{ x: "max-content" }}
        />
      </Card>
    </div>
  );
};
