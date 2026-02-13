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

const statusColor: Record<string, string> = {
  DRAFT: "default",
  IN_PROGRESS: "blue",
  COMPLETED: "green",
};

export const InventoryCounts = () => {
  const [counts, setCounts] = useState<InventoryCount[]>([]);
  const [loading, setLoading] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [itemsModalOpen, setItemsModalOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [selectedCount, setSelectedCount] = useState<InventoryCount | null>(
    null,
  );
  const [items, setItems] = useState<InventoryCountItemWithBook[]>([]);
  const [itemsLoading, setItemsLoading] = useState(false);
  const [report, setReport] = useState<{
    total_expected: number;
    total_actual: number;
    total_difference: number;
    missing_count: number;
    mismatched_count: number;
  } | null>(null);
  const [draftActuals, setDraftActuals] = useState<
    Record<string, number | null>
  >({});
  const [savingAll, setSavingAll] = useState(false);
  const [form] = Form.useForm();

  useEffect(() => {
    loadCounts();
  }, []);

  const loadCounts = async () => {
    setLoading(true);
    try {
      const data = await apiService.getInventoryCounts();
      setCounts(data);
    } catch (error) {
      message.error("Failed to load inventory counts");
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
    } catch (error) {
      message.error("Failed to load count items");
    } finally {
      setItemsLoading(false);
    }
  };

  const openReport = async (count: InventoryCount) => {
    setSelectedCount(count);
    setReportModalOpen(true);
    setReport(null);
    try {
      const data = await apiService.getInventoryCountReport(count.id);
      setReport(data);
    } catch (error) {
      message.error("Failed to load report");
    }
  };

  const handleCreate = async () => {
    try {
      const values = await form.validateFields();
      await apiService.createInventoryCount({
        name: values.name,
        notes: values.notes || null,
      });
      message.success("Inventory count started");
      setCreateModalOpen(false);
      form.resetFields();
      loadCounts();
    } catch (error) {
      message.error("Failed to start count");
    }
  };

  const handleComplete = async (count: InventoryCount) => {
    try {
      await apiService.updateInventoryCount(count.id, {
        status: "COMPLETED",
        ended_at: new Date().toISOString(),
      });
      message.success("Inventory count completed");
      loadCounts();
    } catch (error) {
      message.error("Failed to complete count");
    }
  };

  const handleSaveItem = async (itemId: string) => {
    if (!selectedCount) return;
    try {
      const currentItem = items.find((item) => item.id === itemId);
      const actual =
        draftActuals[itemId] !== undefined
          ? draftActuals[itemId]
          : (currentItem?.actual_count ?? null);
      await apiService.updateInventoryCountItem(selectedCount.id, itemId, {
        actual_count: actual ?? null,
      });
      setDraftActuals((prev) => {
        const next = { ...prev };
        delete next[itemId];
        return next;
      });
      message.success("Count updated");
      const data = await apiService.getInventoryCountItems(selectedCount.id);
      setItems(data);
    } catch (error) {
      message.error("Failed to update count item");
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
        const actual =
          draftActuals[item.id] !== undefined
            ? draftActuals[item.id]
            : (item.actual_count ?? null);
        await apiService.updateInventoryCountItem(selectedCount.id, item.id, {
          actual_count: actual ?? null,
        });
      }
      message.success("All changes saved");
      setDraftActuals({});
      const data = await apiService.getInventoryCountItems(selectedCount.id);
      setItems(data);
    } catch (error) {
      message.error("Failed to save all changes");
    } finally {
      setSavingAll(false);
    }
  };

  const columns: ColumnsType<InventoryCount> = [
    {
      title: "Name",
      dataIndex: "name",
      key: "name",
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      render: (status) => (
        <Tag color={statusColor[status] || "default"}>{status}</Tag>
      ),
    },
    {
      title: "Started",
      dataIndex: "started_at",
      key: "started_at",
      render: (value) => (value ? new Date(value).toLocaleString() : "-"),
    },
    {
      title: "Ended",
      dataIndex: "ended_at",
      key: "ended_at",
      render: (value) => (value ? new Date(value).toLocaleString() : "-"),
    },
    {
      title: "Actions",
      key: "actions",
      render: (_, record) => (
        <Space>
          <Button icon={<EyeOutlined />} onClick={() => openItems(record)}>
            Count Items
          </Button>
          <Button
            icon={<FileTextOutlined />}
            onClick={() => openReport(record)}
          >
            Report
          </Button>
          {record.status !== "COMPLETED" && (
            <Button
              icon={<CheckOutlined />}
              onClick={() => handleComplete(record)}
            >
              Complete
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
        title: "Code",
        dataIndex: ["book", "code"],
        key: "code",
        width: 140,
      },
      {
        title: "Title",
        dataIndex: ["book", "title"],
        key: "title",
        width: 260,
      },
      {
        title: "Section",
        key: "section",
        render: (_, record) => record.book?.section?.name || "-",
        width: 220,
      },
      {
        title: "Expected",
        dataIndex: "expected_count",
        key: "expected_count",
        width: 120,
      },
      {
        title: "Actual",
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
              onChange={(value) =>
                setDraftActuals((prev) => ({
                  ...prev,
                  [record.id]: value === null ? null : Number(value),
                }))
              }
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
        title: "Status",
        key: "status",
        width: 120,
        render: (_, record) => {
          if (isDirty(record)) {
            return <Tag color="orange">Unsaved</Tag>;
          }
          if (
            record.actual_count === null ||
            record.actual_count === undefined
          ) {
            return <Tag color="default">Not counted</Tag>;
          }
          return <Tag color="green">Saved</Tag>;
        },
      },
      {
        title: "Save",
        key: "save",
        width: 100,
        render: (_, record) => (
          <Button
            type={isDirty(record) ? "primary" : "default"}
            onClick={() => handleSaveItem(record.id)}
            disabled={!isDirty(record)}
          >
            Save
          </Button>
        ),
      },
    ],
    [draftActuals, selectedCount, items],
  );

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Inventory Counts</h1>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => setCreateModalOpen(true)}
        >
          Start New Count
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
        title="Start Inventory Count"
        open={createModalOpen}
        onOk={handleCreate}
        onCancel={() => setCreateModalOpen(false)}
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="name"
            label="Name"
            rules={[{ required: true, message: "Please enter name" }]}
          >
            <Input />
          </Form.Item>
          <Form.Item name="notes" label="Notes">
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={
          selectedCount ? `Count Items - ${selectedCount.name}` : "Count Items"
        }
        open={itemsModalOpen}
        onCancel={() => setItemsModalOpen(false)}
        footer={null}
        width={1000}
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-sm text-gray-600">
          <span>
            Unsaved changes:{" "}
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
            Save Progress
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

      <Modal
        title={selectedCount ? `Report - ${selectedCount.name}` : "Report"}
        open={reportModalOpen}
        onCancel={() => setReportModalOpen(false)}
        footer={null}
      >
        {report ? (
          <div className="space-y-2">
            <p>Total Expected: {report.total_expected}</p>
            <p>Total Actual: {report.total_actual}</p>
            <p>Total Difference: {report.total_difference}</p>
            <p>Missing Count Entries: {report.missing_count}</p>
            <p>Mismatched Items: {report.mismatched_count}</p>
          </div>
        ) : (
          <p>No report data.</p>
        )}
      </Modal>
    </div>
  );
};
