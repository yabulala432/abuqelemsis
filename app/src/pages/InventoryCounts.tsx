import { useEffect, useMemo, useState } from "react";
import {
  Button,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Table,
  Tag,
  message,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import type {
  SorterResult,
  TablePaginationConfig,
} from "antd/es/table/interface";
import {
  PlusOutlined,
  EyeOutlined,
  FileTextOutlined,
  CheckOutlined,
  MinusOutlined,
  SearchOutlined,
  DeleteOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import moment from "moment";
import DualDatePicker from "../components/DualDatePicker";
import { apiService } from "../services/api.service";
import type {
  InventoryCountItemWithBook,
  InventoryCountWithSection,
  Section,
} from "../types/entities";
import { useAppSettings } from "../contexts/AppSettingsContext";
import { authService } from "../services/auth.service";

type ItemStatusFilter =
  | "ALL"
  | "UNSAVED"
  | "NOT_COUNTED"
  | "MATCHED"
  | "MISSING"
  | "INCREASED";

const statusColor: Record<string, string> = {
  DRAFT: "default",
  IN_PROGRESS: "blue",
  COMPLETED: "green",
};

export const InventoryCounts = () => {
  const { t } = useAppSettings();
  const [counts, setCounts] = useState<InventoryCountWithSection[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [loading, setLoading] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [itemsModalOpen, setItemsModalOpen] = useState(false);
  const [selectedCount, setSelectedCount] = useState<InventoryCountWithSection | null>(
    null,
  );
  const [items, setItems] = useState<InventoryCountItemWithBook[]>([]);
  const [itemsLoading, setItemsLoading] = useState(false);
  const [draftActuals, setDraftActuals] = useState<Record<string, number | null>>(
    {},
  );
  const [savingAll, setSavingAll] = useState(false);
  const [exportingReportId, setExportingReportId] = useState<string | null>(
    null,
  );
  const [itemSearch, setItemSearch] = useState("");
  const [itemStatusFilter, setItemStatusFilter] =
    useState<ItemStatusFilter>("ALL");
  const [itemSortBy, setItemSortBy] = useState<string>("code");
  const [itemSortOrder, setItemSortOrder] = useState<"asc" | "desc">("asc");
  const [form] = Form.useForm();
  const currentUser = authService.getCurrentUser();
  const canDeleteCounts = currentUser?.role === "SUPER_ADMIN" || currentUser?.role === "ADMIN";

  const normalizeActualCount = (
    value: number | string | null | undefined,
  ): number | null | "INVALID" => {
    if (value === null || value === undefined || value === "") return null;
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed < 0) return "INVALID";
    return Math.floor(parsed);
  };

  useEffect(() => {
    loadCounts();
    loadSections();
  }, []);

  const loadCounts = async () => {
    setLoading(true);
    try {
      const data = await apiService.getInventoryCounts();
      setCounts(data);
    } catch {
      message.error(t("loadFailed"));
    } finally {
      setLoading(false);
    }
  };

  const loadSections = async () => {
    try {
      const data = await apiService.getSections();
      setSections(data);
    } catch {
      message.error(t("failedLoadSections"));
    }
  };

  const openItems = async (count: InventoryCountWithSection) => {
    setSelectedCount(count);
    setItemsModalOpen(true);
    setDraftActuals({});
    setItemSearch("");
    setItemStatusFilter("ALL");
    setItemSortBy("code");
    setItemSortOrder("asc");
  };

  const loadCountItems = async (countId: string) => {
    setItemsLoading(true);
    try {
      const data = await apiService.getInventoryCountItems(countId, {
        search: itemSearch || undefined,
        status:
          itemStatusFilter === "ALL" || itemStatusFilter === "UNSAVED"
            ? undefined
            : itemStatusFilter,
        sort_by: itemSortBy,
        sort_order: itemSortOrder,
      });
      setItems(data);
    } catch {
      message.error(t("loadFailed"));
    } finally {
      setItemsLoading(false);
    }
  };

  useEffect(() => {
    if (!itemsModalOpen || !selectedCount?.id) return;
    const timer = setTimeout(() => {
      loadCountItems(selectedCount.id);
    }, 200);
    return () => clearTimeout(timer);
  }, [
    itemsModalOpen,
    selectedCount?.id,
    itemSearch,
    itemStatusFilter,
    itemSortBy,
    itemSortOrder,
  ]);

  const handleExportReport = async (count: InventoryCountWithSection) => {
    setExportingReportId(count.id);
    try {
      await apiService.exportInventoryCountReport(count.id);
      message.success(t("exportStarted"));
    } catch {
      message.error(t("exportFailed"));
    } finally {
      setExportingReportId(null);
    }
  };

  const handleCreate = async () => {
    try {
      const values = await form.validateFields();
      await apiService.createInventoryCount({
        section_id: values.section_id,
        count_date: values.count_date.format("YYYY-MM-DD"),
        notes: values.notes || null,
      });
      message.success(t("startInventoryCount"));
      setCreateModalOpen(false);
      form.resetFields();
      loadCounts();
    } catch {
      message.error(t("loadFailed"));
    }
  };

  const handleComplete = async (count: InventoryCountWithSection) => {
    try {
      await apiService.updateInventoryCount(count.id, {
        status: "COMPLETED",
        ended_at: new Date().toISOString(),
      });
      message.success(t("complete"));
      loadCounts();
    } catch {
      message.error(t("loadFailed"));
    }
  };

  const handleDeleteCount = async (count: InventoryCountWithSection) => {
    try {
      await apiService.deleteInventoryCount(count.id);
      message.success(t("deleteSuccess"));
      loadCounts();
    } catch {
      message.error(t("deleteFailed"));
    }
  };

  const getEffectiveActual = (record: InventoryCountItemWithBook) =>
    draftActuals[record.id] !== undefined
      ? draftActuals[record.id]
      : (record.actual_count ?? null);

  const getRowStatus = (
    record: InventoryCountItemWithBook,
  ): ItemStatusFilter | "UNSAVED" => {
    const effectiveActual = getEffectiveActual(record);
    if (isDirty(record)) return "UNSAVED";
    if (effectiveActual === null || effectiveActual === undefined) return "NOT_COUNTED";

    const diff = Number(effectiveActual) - Number(record.expected_count || 0);
    if (diff === 0) return "MATCHED";
    if (diff < 0) return "MISSING";
    return "INCREASED";
  };

  const getDifference = (record: InventoryCountItemWithBook) => {
    const effectiveActual = getEffectiveActual(record);
    if (effectiveActual === null || effectiveActual === undefined) {
      return -Number(record.expected_count || 0);
    }
    return Number(effectiveActual) - Number(record.expected_count || 0);
  };

  const handleSaveItem = async (itemId: string) => {
    if (!selectedCount) return;
    try {
      const currentItem = items.find((item) => item.id === itemId);
      const actualRaw =
        draftActuals[itemId] !== undefined
          ? draftActuals[itemId]
          : (currentItem?.actual_count ?? null);
      const actual = normalizeActualCount(actualRaw);
      if (actual === "INVALID") {
        message.error(t("invalidCountValue"));
        return;
      }
      await apiService.updateInventoryCountItem(selectedCount.id, itemId, {
        actual_count: actual ?? null,
      });
      setDraftActuals((prev) => {
        const next = { ...prev };
        delete next[itemId];
        return next;
      });
      setItems((prev) =>
        prev.map((item) =>
          item.id === itemId ? { ...item, actual_count: actual ?? null } : item,
        ),
      );
    } catch {
      message.error(t("loadFailed"));
    }
  };

  const handleSaveAll = async () => {
    if (!selectedCount) return;
    const dirtyItems = items.filter((item) => {
      if (draftActuals[item.id] === undefined) return false;
      const draftValue = draftActuals[item.id];
      const actualValue = item.actual_count ?? null;
      return draftValue !== actualValue;
    });

    if (!dirtyItems.length) return;

    setSavingAll(true);
    try {
      for (const item of dirtyItems) {
        const actualRaw =
          draftActuals[item.id] !== undefined
            ? draftActuals[item.id]
            : (item.actual_count ?? null);
        const actual = normalizeActualCount(actualRaw);
        if (actual === "INVALID") {
          message.error(t("invalidCountValue"));
          return;
        }
        await apiService.updateInventoryCountItem(selectedCount.id, item.id, {
          actual_count: actual ?? null,
        });
      }
      const updates = new Map<string, number | null>();
      dirtyItems.forEach((item) => {
        const normalized = normalizeActualCount(
          draftActuals[item.id] !== undefined
            ? draftActuals[item.id]
            : (item.actual_count ?? null),
        );
        if (normalized !== "INVALID") {
          updates.set(item.id, normalized ?? null);
        }
      });

      setItems((prev) =>
        prev.map((item) =>
          updates.has(item.id)
            ? { ...item, actual_count: updates.get(item.id) ?? null }
            : item,
        ),
      );
      setDraftActuals((prev) => {
        const next = { ...prev };
        dirtyItems.forEach((item) => {
          delete next[item.id];
        });
        return next;
      });
    } catch {
      message.error(t("loadFailed"));
    } finally {
      setSavingAll(false);
    }
  };

  const columns: ColumnsType<InventoryCountWithSection> = [
    {
      title: t("section"),
      key: "section",
      render: (_, record) => record.section?.name || "-",
      sorter: (a, b) => (a.section?.name || "").localeCompare(b.section?.name || ""),
    },
    {
      title: t("countDate"),
      dataIndex: "count_date",
      key: "count_date",
      defaultSortOrder: "descend",
      sorter: (a, b) => (a.count_date || "").localeCompare(b.count_date || ""),
      render: (value) => (value ? dayjs(value).format("YYYY-MM-DD") : "-"),
    },
    {
      title: t("status"),
      dataIndex: "status",
      key: "status",
      render: (status) => (
        <Tag color={statusColor[status] || "default"}>{status}</Tag>
      ),
    },
    {
      title: t("started"),
      dataIndex: "started_at",
      key: "started_at",
      render: (value) => (value ? new Date(value).toLocaleString() : "-"),
    },
    {
      title: t("ended"),
      dataIndex: "ended_at",
      key: "ended_at",
      render: (value) => (value ? new Date(value).toLocaleString() : "-"),
    },
    {
      title: t("actions"),
      key: "actions",
      render: (_, record) => (
        <Space>
          <Button icon={<EyeOutlined />} onClick={() => openItems(record)}>
            {t("countItems")}
          </Button>
          <Button
            icon={<FileTextOutlined />}
            onClick={() => handleExportReport(record)}
            loading={exportingReportId === record.id}
          >
            {t("exportReport")}
          </Button>
          {record.status !== "COMPLETED" && (
            <Button
              icon={<CheckOutlined />}
              onClick={() => handleComplete(record)}
            >
              {t("complete")}
            </Button>
          )}
          {canDeleteCounts && (
            <Button
              danger
              icon={<DeleteOutlined />}
              onClick={() => {
                Modal.confirm({
                  title: t("deleteInventoryCountConfirm"),
                  okText: t("yes"),
                  okType: "danger",
                  cancelText: t("no"),
                  onOk: () => handleDeleteCount(record),
                });
              }}
            >
              {t("delete")}
            </Button>
          )}
        </Space>
      ),
    },
  ];

  const isDirty = (record: InventoryCountItemWithBook) => {
    if (draftActuals[record.id] === undefined) return false;
    const draftValue = draftActuals[record.id];
    const actualValue = record.actual_count ?? null;
    return draftValue !== actualValue;
  };

  const filteredItems = useMemo(() => {
    if (itemStatusFilter !== "UNSAVED") return items;
    return items.filter((item) => isDirty(item));
  }, [items, itemStatusFilter, draftActuals]);

  const unsavedCount = useMemo(
    () =>
      items.filter((item) => {
        if (draftActuals[item.id] === undefined) return false;
        const draftValue = draftActuals[item.id];
        const actualValue = item.actual_count ?? null;
        return draftValue !== actualValue;
      }).length,
    [items, draftActuals],
  );

  const itemColumns: ColumnsType<InventoryCountItemWithBook> = useMemo(
    () => [
      {
        title: t("code"),
        dataIndex: ["book", "code"],
        key: "code",
        width: 140,
        sorter: true,
        sortOrder: itemSortBy === "code" ? (itemSortOrder === "desc" ? "descend" : "ascend") : null,
      },
      {
        title: t("title"),
        dataIndex: ["book", "title"],
        key: "title",
        width: 260,
        sorter: true,
        sortOrder: itemSortBy === "title" ? (itemSortOrder === "desc" ? "descend" : "ascend") : null,
      },
      {
        title: t("author"),
        dataIndex: ["book", "author"],
        key: "author",
        width: 180,
        sorter: true,
        sortOrder: itemSortBy === "author" ? (itemSortOrder === "desc" ? "descend" : "ascend") : null,
      },
      {
        title: t("expected"),
        dataIndex: "expected_count",
        key: "expected_count",
        width: 120,
        sorter: true,
        sortOrder:
          itemSortBy === "expected_count"
            ? (itemSortOrder === "desc" ? "descend" : "ascend")
            : null,
      },
      {
        title: t("actual"),
        key: "actual_count",
        width: 190,
        render: (_, record) => (
          <div className="flex items-center gap-2">
            <Button
              size="large"
              icon={<MinusOutlined />}
              onClick={() => {
                const current =
                  draftActuals[record.id] !== undefined
                    ? draftActuals[record.id]
                    : (record.actual_count ?? 0);
                const next = Math.max(0, Number(current) - 1);
                setDraftActuals((prev) => ({
                  ...prev,
                  [record.id]: next,
                }));
              }}
              style={{ width: 44, height: 40 }}
            />
            <InputNumber
              min={0}
              controls={false}
              value={
                draftActuals[record.id] !== undefined
                  ? draftActuals[record.id]
                  : (record.actual_count ?? undefined)
              }
              onChange={(value) => {
                const normalized = normalizeActualCount(
                  value as number | string | null | undefined,
                );
                if (normalized === "INVALID") return;
                setDraftActuals((prev) => ({
                  ...prev,
                  [record.id]: normalized,
                }));
              }}
              style={{ width: "100%" }}
            />
            <Button
              size="large"
              icon={<PlusOutlined />}
              onClick={() => {
                const current =
                  draftActuals[record.id] !== undefined
                    ? draftActuals[record.id]
                    : (record.actual_count ?? 0);
                const next = Number(current) + 1;
                setDraftActuals((prev) => ({
                  ...prev,
                  [record.id]: next,
                }));
              }}
              style={{ width: 44, height: 40 }}
            />
          </div>
        ),
      },
      {
        title: t("difference"),
        key: "difference",
        width: 120,
        render: (_, record) => getDifference(record),
      },
      {
        title: t("status"),
        key: "status",
        width: 140,
        render: (_, record) => {
          const status = getRowStatus(record);
          if (status === "UNSAVED") return <Tag color="orange">{t("unsaved")}</Tag>;
          if (status === "NOT_COUNTED") return <Tag color="default">{t("notCounted")}</Tag>;
          if (status === "MATCHED") return <Tag color="green">{t("saved")}</Tag>;
          if (status === "MISSING") return <Tag color="red">{t("missing")}</Tag>;
          return <Tag color="purple">{t("increased")}</Tag>;
        },
      },
      {
        title: t("save"),
        key: "save",
        width: 100,
        render: (_, record) => (
          <Button
            type={isDirty(record) ? "primary" : "default"}
            onClick={() => handleSaveItem(record.id)}
            disabled={!isDirty(record)}
          >
            {t("save")}
          </Button>
        ),
      },
    ],
    [draftActuals, t, itemSortBy, itemSortOrder],
  );

  const handleItemTableChange = (
    _pagination: TablePaginationConfig,
    _filters: Record<string, unknown>,
    sorter: SorterResult<InventoryCountItemWithBook> | SorterResult<InventoryCountItemWithBook>[],
  ) => {
    const currentSorter = Array.isArray(sorter) ? sorter[0] : sorter;
    if (currentSorter?.order) {
      const field = String(currentSorter.columnKey || currentSorter.field || "");
      setItemSortBy(field);
      setItemSortOrder(currentSorter.order === "descend" ? "desc" : "asc");
      return;
    }

    setItemSortBy("code");
    setItemSortOrder("asc");
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">{t("inventoryTitle")}</h1>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => setCreateModalOpen(true)}
        >
          {t("startNewCount")}
        </Button>
      </div>

      <Table
        columns={columns}
        dataSource={counts}
        rowKey="id"
        loading={loading}
        pagination={{ pageSize: 10 }}
      />

      <Modal
        title={t("startInventoryCount")}
        open={createModalOpen}
        onOk={handleCreate}
        onCancel={() => setCreateModalOpen(false)}
        okText={t("save")}
        cancelText={t("cancel")}
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="section_id"
            label={t("section")}
            rules={[{ required: true, message: t("selectSection") }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              options={sections.map((section) => ({
                value: section.id,
                label: section.name,
              }))}
            />
          </Form.Item>
          <Form.Item
            name="count_date"
            label={t("countDate")}
            rules={[{ required: true, message: t("selectDate") }]}
            initialValue={dayjs()}
            getValueProps={(v) => ({
              value: v ? moment(v.format("YYYY-MM-DD")) : undefined,
            })}
            normalize={(v) => (v ? dayjs(v.format("YYYY-MM-DD")) : v)}
          >
            <DualDatePicker className="w-full" />
          </Form.Item>
          <Form.Item name="notes" label={t("notes")}>
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={
          selectedCount
            ? `${t("countItems")} - ${selectedCount.section?.name || "-"} (${selectedCount.count_date})`
            : t("countItems")
        }
        open={itemsModalOpen}
        onCancel={() => setItemsModalOpen(false)}
        footer={null}
        width={1200}
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-sm text-gray-600">
          <span>
            {t("unsavedChanges")}: {unsavedCount}
          </span>
          <div className="flex gap-2">
            <Input
              allowClear
              prefix={<SearchOutlined />}
              placeholder={t("searchBooks")}
              value={itemSearch}
              onChange={(e) => setItemSearch(e.target.value)}
              style={{ width: 280 }}
            />
            <Select<ItemStatusFilter>
              value={itemStatusFilter}
              onChange={(value) => setItemStatusFilter(value)}
              style={{ width: 180 }}
              options={[
                { value: "ALL", label: t("all") },
                { value: "UNSAVED", label: t("unsaved") },
                { value: "NOT_COUNTED", label: t("notCounted") },
                { value: "MATCHED", label: t("saved") },
                { value: "MISSING", label: t("missing") },
                { value: "INCREASED", label: t("increased") },
              ]}
            />
            <Button
              type="primary"
              onClick={handleSaveAll}
              loading={savingAll}
              disabled={unsavedCount === 0}
            >
              {t("saveProgress")}
            </Button>
          </div>
        </div>
        <Table
          columns={itemColumns}
          dataSource={filteredItems}
          rowKey="id"
          loading={itemsLoading}
          pagination={{ pageSize: 10 }}
          onChange={handleItemTableChange}
          rowClassName={(record) => (isDirty(record) ? "bg-amber-50" : "")}
          scroll={{ x: 1100 }}
        />
      </Modal>
    </div>
  );
};
