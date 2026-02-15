import { useEffect, useMemo, useState } from "react";
import {
  Button,
  Form,
  Input,
  InputNumber,
  Modal,
  Space,
  Table,
  Tag,
  message,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  PlusOutlined,
  EyeOutlined,
  FileTextOutlined,
  CheckOutlined,
  MinusOutlined,
} from "@ant-design/icons";
import { apiService } from "../services/api.service";
import type {
  InventoryCount,
  InventoryCountItemWithBook,
} from "../types/entities";
import { useAppSettings } from "../contexts/AppSettingsContext";

const statusColor: Record<string, string> = {
  DRAFT: "default",
  IN_PROGRESS: "blue",
  COMPLETED: "green",
};

export const InventoryCounts = () => {
  const { t } = useAppSettings();
  const [counts, setCounts] = useState<InventoryCount[]>([]);
  const [loading, setLoading] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [itemsModalOpen, setItemsModalOpen] = useState(false);
  const [selectedCount, setSelectedCount] = useState<InventoryCount | null>(
    null,
  );
  const [items, setItems] = useState<InventoryCountItemWithBook[]>([]);
  const [itemsLoading, setItemsLoading] = useState(false);
  const [draftActuals, setDraftActuals] = useState<
    Record<string, number | null>
  >({});
  const [savingAll, setSavingAll] = useState(false);
  const [exportingReportId, setExportingReportId] = useState<string | null>(
    null,
  );
  const [form] = Form.useForm();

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

  const openItems = async (count: InventoryCount) => {
    setSelectedCount(count);
    setItemsModalOpen(true);
    setItemsLoading(true);
    try {
      const data = await apiService.getInventoryCountItems(count.id);
      setItems(data);
      setDraftActuals({});
    } catch {
      message.error(t("loadFailed"));
    } finally {
      setItemsLoading(false);
    }
  };

  const handleExportReport = async (count: InventoryCount) => {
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
        name: values.name,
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

  const handleComplete = async (count: InventoryCount) => {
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

  const columns: ColumnsType<InventoryCount> = [
    {
      title: t("name"),
      dataIndex: "name",
      key: "name",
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

  const itemColumns: ColumnsType<InventoryCountItemWithBook> = useMemo(
    () => [
      {
        title: t("code"),
        dataIndex: ["book", "code"],
        key: "code",
        width: 140,
      },
      {
        title: t("title"),
        dataIndex: ["book", "title"],
        key: "title",
        width: 260,
      },
      {
        title: t("section"),
        key: "section",
        render: (_, record) => record.book?.section?.name || "-",
        width: 220,
      },
      {
        title: t("expected"),
        dataIndex: "expected_count",
        key: "expected_count",
        width: 120,
      },
      {
        title: t("actual"),
        key: "actual_count",
        width: 160,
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
        title: t("status"),
        key: "status",
        width: 120,
        render: (_, record) => {
          if (isDirty(record)) {
            return <Tag color="orange">{t("unsaved")}</Tag>;
          }
          if (
            record.actual_count === null ||
            record.actual_count === undefined
          ) {
            return <Tag color="default">{t("notCounted")}</Tag>;
          }
          return <Tag color="green">{t("saved")}</Tag>;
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
    [draftActuals, selectedCount, items, t],
  );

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
            name="name"
            label={t("name")}
            rules={[{ required: true, message: t("pleaseEnterName") }]}
          >
            <Input />
          </Form.Item>
          <Form.Item name="notes" label={t("notes")}>
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={
          selectedCount
            ? `${t("countItems")} - ${selectedCount.name}`
            : t("countItems")
        }
        open={itemsModalOpen}
        onCancel={() => setItemsModalOpen(false)}
        footer={null}
        width={1000}
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-sm text-gray-600">
          <span>
            {t("unsavedChanges")}: {" "}
            {
              items.filter((item) => {
                if (draftActuals[item.id] === undefined) return false;
                const draftValue = draftActuals[item.id];
                const actualValue = item.actual_count ?? null;
                return draftValue !== actualValue;
              }).length
            }
          </span>
          <Button
            type="primary"
            onClick={handleSaveAll}
            loading={savingAll}
            disabled={
              !items.some((item) => {
                if (draftActuals[item.id] === undefined) return false;
                const draftValue = draftActuals[item.id];
                const actualValue = item.actual_count ?? null;
                return draftValue !== actualValue;
              })
            }
          >
            {t("saveProgress")}
          </Button>
        </div>
        <Table
          columns={itemColumns}
          dataSource={items}
          rowKey="id"
          loading={itemsLoading}
          pagination={{ pageSize: 10 }}
          rowClassName={(record) => (isDirty(record) ? "bg-amber-50" : "")}
          scroll={{ x: 900 }}
        />
      </Modal>
    </div>
  );
};
