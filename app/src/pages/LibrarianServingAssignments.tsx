import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  Empty,
  Select,
  Space,
  Statistic,
  Table,
  Tag,
  Tooltip,
  Typography,
  message,
} from "antd";
import {
  ClockCircleOutlined,
  ReloadOutlined,
  SaveOutlined,
  TeamOutlined,
  WarningOutlined,
} from "@ant-design/icons";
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
  const { t, themeMode } = useAppSettings();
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

  const userById = useMemo(
    () => new Map(assignableUsers.map((user) => [user.id, user])),
    [assignableUsers],
  );

  const assignmentStats = useMemo(() => {
    const assignedSlots = sortedSlots.filter(
      (slot) => slot.assigned_user_ids.length > 0,
    ).length;
    const totalAssignments = sortedSlots.reduce(
      (sum, slot) => sum + slot.assigned_user_ids.length,
      0,
    );

    return {
      assignedSlots,
      totalAssignments,
      unassignedSlots: Math.max(sortedSlots.length - assignedSlots, 0),
    };
  }, [sortedSlots]);

  const slotsByDay = useMemo(() => {
    return dayLabels(t).map((day) => ({
      ...day,
      slots: sortedSlots.filter((slot) => slot.day_of_week === day.value),
    }));
  }, [sortedSlots, t]);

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

  const renderAssigneeOption = (user: AssignableUser) => (
    <div className="flex min-w-0 flex-col">
      <span className="truncate font-medium">{user.full_name}</span>
      <span className="text-xs text-slate-500">
        {user.role}
        {/*{user.email ? ` - ${user.email}` : ""}*/}
      </span>
    </div>
  );

  const columns: ColumnsType<ServingSlotRow> = [
    {
      title: t("servingTime"),
      key: "time",
      width: 180,
      render: (_, record) => `${record.start_time} - ${record.end_time}`,
    },
    {
      title: t("assignedTo"),
      key: "assigned",
      render: (_, record) => (
        <Select
          mode="multiple"
          allowClear
          showSearch
          optionFilterProp="searchText"
          className="w-full min-w-[280px]"
          value={record.assigned_user_ids}
          options={assignableUsers.map((user) => ({
            value: user.id,
            label: renderAssigneeOption(user),
            searchText: `${user.full_name} ${user.role} ${user.email || ""}`,
          }))}
          maxTagCount="responsive"
          placeholder={t("assignedTo")}
          onChange={(value) => handleAssignedChange(record.id, value)}
        />
      ),
    },
    {
      title: t("status"),
      key: "status",
      width: 140,
      render: (_, record) =>
        record.assigned_user_ids.length ? (
          <Tag color="success">{record.assigned_user_ids.length}</Tag>
        ) : (
          <Tag icon={<WarningOutlined />} color="warning">
            {t("unassigned")}
          </Tag>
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
    <div className="space-y-5">
      <div className="overflow-hidden rounded-3xl border border-emerald-100 bg-gradient-to-br from-emerald-950 via-emerald-800 to-teal-700 p-6 text-white shadow-sm">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-sm text-emerald-50 ring-1 ring-white/15">
              <ClockCircleOutlined />
              {t("servingAssignmentsStaticHint")}
            </div>
            <h1 className="mb-2 text-3xl font-bold tracking-tight">
              {t("servingAssignments")}
            </h1>
            <p className="mb-0 max-w-3xl text-sm leading-6 text-emerald-50/90">
              {t("servingAssignmentsHelper")}
            </p>
          </div>
          <Space wrap>
            <Button
              icon={<ReloadOutlined />}
              onClick={loadData}
              loading={loading}
              ghost
            >
              {t("refresh")}
            </Button>
            <Button
              type="primary"
              icon={<SaveOutlined />}
              onClick={handleSave}
              loading={saving}
              disabled={loading}
            >
              {t("saveAssignments")}
            </Button>
          </Space>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card className="rounded-2xl border-emerald-100">
          <Statistic
            title={t("assignedSlots")}
            value={assignmentStats.assignedSlots}
            suffix={`/ ${sortedSlots.length}`}
            prefix={<TeamOutlined />}
          />
        </Card>
        <Card className="rounded-2xl border-emerald-100">
          <Statistic
            title={t("totalAssignments")}
            value={assignmentStats.totalAssignments}
            prefix={<TeamOutlined />}
          />
        </Card>
        <Card className="rounded-2xl border-emerald-100">
          <Statistic
            title={t("unassignedSlots")}
            value={assignmentStats.unassignedSlots}
            valueStyle={{
              color: assignmentStats.unassignedSlots ? "#d97706" : "#059669",
            }}
            prefix={<WarningOutlined />}
          />
        </Card>
      </div>

      {assignmentStats.unassignedSlots > 0 && (
        <Alert
          type="warning"
          showIcon
          className="rounded-2xl"
          message={t("unassignedSlotsWarning")}
        />
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {slotsByDay.map((day) => {
          const assignedCount = day.slots.filter(
            (slot) => slot.assigned_user_ids.length,
          ).length;
          const assignedNames = [
            ...new Set(
              day.slots
                .flatMap((slot) => slot.assigned_user_ids)
                .map((id) => userById.get(id)?.full_name)
                .filter(Boolean),
            ),
          ];

          return (
            <Card
              key={day.value}
              className="rounded-2xl border-slate-100 shadow-sm"
              title={
                <div className="flex flex-wrap items-center gap-2">
                <span>{day.label}</span>
                  <Badge
                    color={assignedCount === day.slots.length ? "green" : "gold"}
                    text={`${assignedCount}/${day.slots.length}`}
                  />
                </div>
              }
              extra={
                <Tooltip title={assignedNames.join(", ") || t("unassigned")}>
                  <Typography.Text type="secondary" className="text-xs">
                    {assignedNames.length
                      ? `${assignedNames.length} ${t("librarian")}`
                      : t("unassigned")}
                  </Typography.Text>
                </Tooltip>
              }
            >
              <Table
                rowKey="id"
                columns={columns}
                dataSource={day.slots}
                loading={loading}
                pagination={false}
                size="middle"
                scroll={{ x: "max-content" }}
                locale={{
                  emptyText: <Empty description={t("noData")} />,
                }}
              />
            </Card>
          );
        })}
      </div>

      <div
        className="sticky bottom-4 z-10 rounded-2xl border border-emerald-100 p-3 shadow-lg backdrop-blur"
        style={{ background: themeMode === "dark" ? "rgba(7,26,19,0.95)" : "rgba(255,255,255,0.95)" }}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Typography.Text type="secondary">
            {assignmentStats.unassignedSlots
              ? t("reviewUnassignedBeforeSaving")
              : t("allServingSlotsAssigned")}
          </Typography.Text>
          <Space wrap>
            <Button icon={<ReloadOutlined />} onClick={loadData} loading={loading}>
              {t("refresh")}
            </Button>
          <Button
            type="primary"
            icon={<SaveOutlined />}
            onClick={handleSave}
            loading={saving}
            disabled={loading}
          >
            {t("saveAssignments")}
          </Button>
          </Space>
        </div>
      </div>
    </div>
  );
};
