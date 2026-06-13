import { useEffect, useMemo, useState } from "react";
import {
  Button,
  Card,
  DatePicker,
  Descriptions,
  Empty,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Statistic,
  Switch,
  Table,
  Tabs,
  Tag,
  Typography,
  message,
} from "antd";
import {
  AuditOutlined,
  ReloadOutlined,
  TeamOutlined,
  ReadOutlined,
  AlertOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import type { ColumnsType } from "antd/es/table";
import { apiService } from "../services/api.service";
import { authService } from "../services/auth.service";
import type {
  BookIncidentWithRelations,
  BookLoanWithRelations,
  BorrowerWithRegistrar,
  Section,
} from "../types/entities";
import { useAppSettings } from "../contexts/AppSettingsContext";
import { formatEthiopianDateFromGregorian } from "../utils/ethiopianDate";

const incidentColors: Record<string, string> = {
  DAMAGED: "orange",
  RIPPED: "gold",
  MISSING: "red",
  OTHER: "blue",
};

type LendingBookCopy = Awaited<
  ReturnType<typeof apiService.getLendingBookCopies>
>[number];

export const Lending = () => {
  const { t } = useAppSettings();
  const currentUser = authService.getCurrentUser();
  const canRegisterBorrower =
    currentUser?.role === "SUPER_ADMIN" || currentUser?.role === "ADMIN";

  const [borrowers, setBorrowers] = useState<BorrowerWithRegistrar[]>([]);
  const [loans, setLoans] = useState<BookLoanWithRelations[]>([]);
  const [incidents, setIncidents] = useState<BookIncidentWithRelations[]>([]);

  const [loanDetailsModalOpen, setLoanDetailsModalOpen] = useState(false);
  const [viewingLoan, setViewingLoan] = useState<BookLoanWithRelations | null>(
    null,
  );

  const [loanCopies, setLoanCopies] = useState<LendingBookCopy[]>([]);
  const [incidentCopies, setIncidentCopies] = useState<LendingBookCopy[]>([]);
  const [sections, setSections] = useState<Section[]>([]);

  const [borrowerLoading, setBorrowerLoading] = useState(false);
  const [loanLoading, setLoanLoading] = useState(false);
  const [incidentLoading, setIncidentLoading] = useState(false);
  const [loanCopyLoading, setLoanCopyLoading] = useState(false);
  const [incidentCopyLoading, setIncidentCopyLoading] = useState(false);

  const [borrowerSearch, setBorrowerSearch] = useState("");
  const [loanSearch, setLoanSearch] = useState("");
  const [loanStatus, setLoanStatus] = useState<string | undefined>(undefined);
  const [incidentTypeFilter, setIncidentTypeFilter] = useState<
    string | undefined
  >(undefined);
  const [incidentResolvedFilter, setIncidentResolvedFilter] = useState<
    string | undefined
  >(undefined);

  const [borrowerForm] = Form.useForm();
  const [loanForm] = Form.useForm();
  const [incidentForm] = Form.useForm();
  const watchedLoanSectionId = Form.useWatch("section_id", loanForm);
  const watchedIncidentSectionId = Form.useWatch("section_id", incidentForm);

  const [borrowerModalOpen, setBorrowerModalOpen] = useState(false);
  const [loanModalOpen, setLoanModalOpen] = useState(false);
  const [incidentModalOpen, setIncidentModalOpen] = useState(false);

  const [resolveModalOpen, setResolveModalOpen] = useState(false);
  const [resolvingIncident, setResolvingIncident] =
    useState<BookIncidentWithRelations | null>(null);
  const [resolveForm] = Form.useForm();

  const [incidentDetailsModalOpen, setIncidentDetailsModalOpen] = useState(false);
  const [viewingIncident, setViewingIncident] =
    useState<BookIncidentWithRelations | null>(null);

  useEffect(() => {
    loadInitial();
  }, []);

  const loadInitial = async () => {
    await Promise.all([
      loadBorrowers(),
      loadLoans(),
      loadIncidents(),
      loadSections(),
    ]);
  };

  const loadBorrowers = async (search = borrowerSearch) => {
    setBorrowerLoading(true);
    try {
      const data = await apiService.getBorrowers({ search });
      setBorrowers(data);
    } catch {
      message.error(t("failedLoadBorrowers"));
    } finally {
      setBorrowerLoading(false);
    }
  };

  const loadLoans = async (params?: { search?: string; status?: string }) => {
    setLoanLoading(true);
    try {
      const data = await apiService.getBookLoans({
        search: params?.search ?? loanSearch,
        status: (params?.status ?? loanStatus) as
          | "BORROWED"
          | "RETURNED"
          | undefined,
      });
      setLoans(data);
    } catch {
      message.error(t("failedLoadLoans"));
    } finally {
      setLoanLoading(false);
    }
  };

  const loadIncidents = async (params?: {
    incident_type?: string;
    resolved?: string;
  }) => {
    setIncidentLoading(true);
    try {
      const data = await apiService.getBookIncidents({
        incident_type: (params?.incident_type ?? incidentTypeFilter) as
          | "DAMAGED"
          | "RIPPED"
          | "MISSING"
          | "OTHER"
          | undefined,
        resolved:
          params?.resolved === undefined
            ? incidentResolvedFilter === undefined
              ? undefined
              : incidentResolvedFilter === "true"
            : params.resolved === "true",
      });
      setIncidents(data);
    } catch {
      message.error(t("failedLoadIncidents"));
    } finally {
      setIncidentLoading(false);
    }
  };

  const loadLoanCopies = async (sectionId?: string) => {
    if (!sectionId) {
      setLoanCopies([]);
      return;
    }

    setLoanCopyLoading(true);
    try {
      const data = await apiService.getLendingBookCopies({
        section_id: sectionId,
        status: "AVAILABLE",
      });
      setLoanCopies(data);
    } catch {
      setLoanCopies([]);
    } finally {
      setLoanCopyLoading(false);
    }
  };

  const loadSections = async () => {
    try {
      const data = await apiService.getSections();
      setSections(data);
    } catch {
      setSections([]);
    }
  };

  const loadIncidentCopies = async (sectionId?: string) => {
    if (!sectionId) {
      setIncidentCopies([]);
      return;
    }

    setIncidentCopyLoading(true);
    try {
      const data = await apiService.getLendingBookCopies({
        section_id: sectionId,
      });
      setIncidentCopies(data);
    } catch {
      setIncidentCopies([]);
    } finally {
      setIncidentCopyLoading(false);
    }
  };

  const borrowerOptions = useMemo(
    () =>
      borrowers
        .filter((borrower) => borrower.is_active && borrower.is_authorized)
        .map((borrower) => ({
          value: borrower.id,
          label: `${borrower.full_name}${borrower.phone ? ` (${borrower.phone})` : ""}`,
        })),
    [borrowers],
  );

  const loanCopyOptions = useMemo(
    () =>
      loanCopies.map((copy) => ({
        value: copy.id,
        label: `${copy.book?.code || "-"} - ${copy.book?.title || "-"}${copy.copy_label ? ` (${copy.copy_label})` : ""}`,
      })),
    [loanCopies],
  );

  const sectionOptions = useMemo(
    () =>
      sections.map((section) => ({
        value: section.id,
        label: section.name,
      })),
    [sections],
  );

  const incidentCopyOptions = useMemo(
    () =>
      incidentCopies.map((copy) => ({
        value: copy.id,
        label: `${copy.book?.code || "-"} - ${copy.book?.title || "-"}${copy.copy_label ? ` (${copy.copy_label})` : ""}`,
      })),
    [incidentCopies],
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

  const loanStatusOptions = useMemo(
    () => [
      { value: "BORROWED", label: t("loanStatusBorrowed") },
      { value: "RETURNED", label: t("loanStatusReturned") },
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

  const getLoanStatusLabel = (status?: string) => {
    if (status === "BORROWED") return t("loanStatusBorrowed");
    if (status === "RETURNED") return t("loanStatusReturned");
    return status || "-";
  };

  const submitBorrower = async () => {
    try {
      const values = await borrowerForm.validateFields();
      await apiService.createBorrower({
        full_name: values.full_name,
        phone: values.phone || null,
        email: values.email || null,
        address: values.address || null,
        is_authorized: values.is_authorized ?? true,
        is_active: values.is_active ?? true,
        notes: values.notes || null,
      });
      message.success(t("borrowerCreated"));
      borrowerForm.resetFields();
      setBorrowerModalOpen(false);
      loadBorrowers("");
    } catch {
      message.error(t("failedSaveBorrower"));
    }
  };

  const updateBorrowerStatus = async (
    borrower: BorrowerWithRegistrar,
    payload: { is_authorized?: boolean; is_active?: boolean },
  ) => {
    try {
      await apiService.updateBorrower(borrower.id, payload);
      message.success(t("save"));
      loadBorrowers();
    } catch {
      message.error(t("failedSaveBorrower"));
    }
  };

  const submitLoan = async () => {
    try {
      const values = await loanForm.validateFields();
      await apiService.createBookLoan({
        borrower_id: values.borrower_id,
        book_copy_id: values.book_copy_id,
        issue_date: values.issue_date
          ? values.issue_date.format("YYYY-MM-DD")
          : undefined,
        due_date: values.due_date ? values.due_date.format("YYYY-MM-DD") : null,
        notes: values.notes || null,
      });
      message.success(t("loanCreated"));
      loanForm.resetFields();
      setLoanCopies([]);
      setLoanModalOpen(false);
      loadLoans();
    } catch {
      message.error(t("failedSaveLoan"));
    }
  };

  const submitReturnLoan = async (loan: BookLoanWithRelations) => {
    try {
      await apiService.returnBookLoan(loan.id, {
        returned_at: new Date().toISOString(),
      });
      message.success(t("loanReturned"));
      loadLoans();
      void loadLoanCopies(loanForm.getFieldValue("section_id"));
    } catch {
      message.error(t("failedSaveLoan"));
    }
  };

  const openLoanDetailsModal = (loan: BookLoanWithRelations) => {
    setViewingLoan(loan);
    setLoanDetailsModalOpen(true);
  };

  const submitIncident = async () => {
    try {
      const values = await incidentForm.validateFields();
      await apiService.createBookIncident({
        book_copy_id: values.book_copy_id,
        incident_type: values.incident_type,
        incident_date: values.incident_date
          ? values.incident_date.format("YYYY-MM-DD")
          : undefined,
        description: values.description || null,
        action_taken: values.action_taken || null,
      });
      message.success(t("incidentCreated"));
      incidentForm.resetFields();
      setIncidentCopies([]);
      setIncidentModalOpen(false);
      loadIncidents();
      void loadLoanCopies(loanForm.getFieldValue("section_id"));
    } catch {
      message.error(t("failedSaveIncident"));
    }
  };

  const openResolveModal = (incident: BookIncidentWithRelations) => {
    setResolvingIncident(incident);
    resolveForm.resetFields();
    resolveForm.setFieldsValue({
      action_taken: incident.action_taken || null,
      resolved_notes: incident.resolved_notes || null,
      resolved_at: dayjs(),
    });
    setResolveModalOpen(true);
  };

  const openIncidentDetailsModal = (incident: BookIncidentWithRelations) => {
    setViewingIncident(incident);
    setIncidentDetailsModalOpen(true);
  };

  const submitResolveIncident = async () => {
    if (!resolvingIncident) return;
    try {
      const values = await resolveForm.validateFields();
      await apiService.updateBookIncident(resolvingIncident.id, {
        action_taken: values.action_taken || null,
        resolved: true,
        resolved_at: values.resolved_at
          ? values.resolved_at.toISOString()
          : new Date().toISOString(),
        resolved_notes: values.resolved_notes || null,
      });
      message.success(t("incidentResolved"));
      setResolveModalOpen(false);
      setResolvingIncident(null);
      resolveForm.resetFields();
      loadIncidents();
    } catch {
      message.error(t("failedSaveIncident"));
    }
  };

  const borrowerColumns: ColumnsType<BorrowerWithRegistrar> = [
    {
      title: t("fullName"),
      dataIndex: "full_name",
      key: "full_name",
    },
    {
      title: t("contactInfoTitle"),
      key: "contact",
      render: (_, record) => `${record.phone || "-"} / ${record.email || "-"}`,
    },
    {
      title: t("authorizedTitle"),
      key: "is_authorized",
      render: (_, record) => (
        <Switch
          checked={record.is_authorized}
          onChange={(checked) =>
            updateBorrowerStatus(record, { is_authorized: checked })
          }
        />
      ),
    },
    {
      title: t("active"),
      key: "is_active",
      render: (_, record) => (
        <Switch
          checked={record.is_active}
          onChange={(checked) =>
            updateBorrowerStatus(record, { is_active: checked })
          }
        />
      ),
    },
    {
      title: t("registeredByTitle"),
      key: "registered_by_user",
      render: (_, record) => record.registered_by_user?.full_name || "-",
    },
  ];

  const loanColumns: ColumnsType<BookLoanWithRelations> = [
    {
      title: t("fullName"),
      key: "borrower",
      render: (_, record) => record.borrower?.full_name || "-",
    },
    {
      title: t("bookCopyTitle"),
      key: "book",
      render: (_, record) => {
        const book = record.book_copy?.book;
        const copy = record.book_copy;
        const suffix = copy?.copy_label ? ` (${copy.copy_label})` : "";
        return book ? `${book.code} - ${book.title}${suffix}` : "-";
      },
    },
    {
      title: t("issueDateTitle"),
      dataIndex: "issue_date",
      key: "issue_date",
    },
    {
      title: t("dueDateTitle"),
      dataIndex: "due_date",
      key: "due_date",
      render: (value) => value || "-",
    },
    {
      title: t("notes"),
      dataIndex: "notes",
      key: "notes",
      ellipsis: true,
      render: (value) => value || "-",
    },
    {
      title: t("status"),
      dataIndex: "status",
      key: "status",
      render: (value) =>
        value === "BORROWED" ? (
          <Tag color="processing">{getLoanStatusLabel(value)}</Tag>
        ) : (
          <Tag color="success">{getLoanStatusLabel(value)}</Tag>
        ),
    },
    {
      title: t("issuedByTitle"),
      key: "issued_by_user",
      render: (_, record) => record.issued_by_user?.full_name || "-",
    },
    {
      title: t("returnedAtTitle"),
      key: "returned_at",
      render: (_, record) =>
        record.returned_at
          ? dayjs(record.returned_at).format("YYYY-MM-DD HH:mm")
          : "-",
    },
    {
      title: t("returnedByTitle"),
      key: "returned_by_user",
      render: (_, record) => record.returned_by_user?.full_name || "-",
    },
    {
      title: t("actions"),
      key: "actions",
      render: (_, record) =>
        record.status === "BORROWED" ? (
          <Space>
            <Popconfirm
              title={t("returnBookConfirm")}
              onConfirm={() => submitReturnLoan(record)}
            >
              <Button size="small">{t("markReturnedTitle")}</Button>
            </Popconfirm>
            <Button size="small" onClick={() => openLoanDetailsModal(record)}>
              {t("view")}
            </Button>
          </Space>
        ) : (
          <Button size="small" onClick={() => openLoanDetailsModal(record)}>
            {t("view")}
          </Button>
        ),
    },
  ];

  const incidentColumns: ColumnsType<BookIncidentWithRelations> = [
    {
      title: t("bookCopyTitle"),
      key: "book",
      render: (_, record) => {
        const book = record.book_copy?.book;
        const copy = record.book_copy;
        const suffix = copy?.copy_label ? ` (${copy.copy_label})` : "";
        return book ? `${book.code} - ${book.title}${suffix}` : "-";
      },
    },
    {
      title: t("incidentTypeTitle"),
      dataIndex: "incident_type",
      key: "incident_type",
      render: (value) => (
        <Tag color={incidentColors[value] || "default"}>
          {getIncidentTypeLabel(value)}
        </Tag>
      ),
    },
    {
      title: t("incidentDateTitle"),
      dataIndex: "incident_date",
      key: "incident_date",
    },
    {
      title: t("reportedByTitle"),
      key: "reported_by_user",
      render: (_, record) => record.reported_by_user?.full_name || "-",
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
    {
      title: t("actions"),
      key: "actions",
      render: (_, record) =>
        record.resolved ? (
          <Button size="small" onClick={() => openIncidentDetailsModal(record)}>
            {t("view")}
          </Button>
        ) : (
          <Space>
            <Button size="small" onClick={() => openResolveModal(record)}>
              {t("resolveTitle")}
            </Button>
            <Button size="small" onClick={() => openIncidentDetailsModal(record)}>
              {t("view")}
            </Button>
          </Space>
        ),
    },
  ];

  const activeLoansCount = loans.filter((l) => l.status === "BORROWED").length;
  const openIncidentsCount = incidents.filter((i) => !i.resolved).length;
  const activeBorrowersCount = borrowers.filter(
    (b) => b.is_active && b.is_authorized,
  ).length;

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-3xl border border-emerald-100 bg-gradient-to-br from-slate-950 via-emerald-950 to-teal-800 p-6 text-white shadow-sm">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-sm text-emerald-50 ring-1 ring-white/15">
              <AuditOutlined />
              {t("lendingTitle")}
            </div>
            <h1 className="mb-2 text-3xl font-bold tracking-tight">
              {t("lendingTitle")}
            </h1>
            <p className="mb-0 max-w-3xl text-sm leading-6 text-emerald-50/90">
              {t("lendingHelper")}
            </p>
          </div>
          <Button
            icon={<ReloadOutlined />}
            onClick={loadInitial}
            loading={loanLoading || borrowerLoading || incidentLoading}
            ghost
          >
            {t("refresh")}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card className="rounded-2xl border-slate-100">
          <Statistic
            title={t("activeLoans")}
            value={activeLoansCount}
            prefix={<ReadOutlined />}
            valueStyle={{ color: "#0891b2" }}
          />
        </Card>
        <Card className="rounded-2xl border-slate-100">
          <Statistic
            title={t("totalBorrowers")}
            value={activeBorrowersCount}
            prefix={<TeamOutlined />}
          />
        </Card>
        <Card className="rounded-2xl border-slate-100">
          <Statistic
            title={t("openIncidents")}
            value={openIncidentsCount}
            prefix={<AlertOutlined />}
            valueStyle={openIncidentsCount > 0 ? { color: "#d97706" } : undefined}
          />
        </Card>
      </div>

      <Tabs
        defaultActiveKey="loans"
        items={[
          {
            key: "loans",
            label: t("bookLoansTabTitle"),
            children: (
              <Card
                className="rounded-2xl border-slate-100 shadow-sm"
                title={t("bookLoansTabTitle")}
                extra={
                  <Button
                    type="primary"
                    onClick={() => {
                      loanForm.resetFields();
                      loanForm.setFieldValue("issue_date", dayjs());
                      setLoanCopies([]);
                      setLoanModalOpen(true);
                    }}
                  >
                    {t("createLoanTitle")}
                  </Button>
                }
              >
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-3">
                  <Input.Search
                    allowClear
                    placeholder={t("searchLoansPlaceholder")}
                    onSearch={(value) => {
                      setLoanSearch(value);
                      loadLoans({ search: value });
                    }}
                  />
                  <Select
                    allowClear
                    placeholder={t("loanStatusFilterTitle")}
                    value={loanStatus}
                    onChange={(value) => {
                      setLoanStatus(value);
                      loadLoans({ status: value });
                    }}
                    options={loanStatusOptions}
                  />
                  <Button onClick={() => loadLoans()}>{t("applyFilters")}</Button>
                </div>
                <Table
                  rowKey="id"
                  loading={loanLoading}
                  columns={loanColumns}
                  dataSource={loans}
                  pagination={{ pageSize: 10 }}
                  scroll={{ x: "max-content" }}
                  locale={{ emptyText: <Empty description={t("noData")} /> }}
                />
              </Card>
            ),
          },
          {
            key: "borrowers",
            label: t("borrowersTabTitle"),
            children: (
              <Card
                className="rounded-2xl border-slate-100 shadow-sm"
                title={t("borrowersTabTitle")}
                extra={
                  canRegisterBorrower ? (
                    <Button
                      type="primary"
                      onClick={() => {
                        borrowerForm.resetFields();
                        setBorrowerModalOpen(true);
                      }}
                    >
                      {t("registerBorrowerTitle")}
                    </Button>
                  ) : null
                }
              >
                <div className="flex gap-2 mb-3">
                  <Input.Search
                    allowClear
                    placeholder={t("searchBorrowersPlaceholder")}
                    onSearch={(value) => {
                      setBorrowerSearch(value);
                      loadBorrowers(value);
                    }}
                  />
                  <Button onClick={() => loadBorrowers()}>
                    {t("applyFilters")}
                  </Button>
                </div>
                <Table
                  rowKey="id"
                  loading={borrowerLoading}
                  columns={borrowerColumns}
                  dataSource={borrowers}
                  pagination={{ pageSize: 10 }}
                  scroll={{ x: "max-content" }}
                  locale={{ emptyText: <Empty description={t("noData")} /> }}
                />
              </Card>
            ),
          },

          {
            key: "incidents",
            label: t("bookIncidentsTabTitle"),
            children: (
              <Card
                className="rounded-2xl border-slate-100 shadow-sm"
                title={t("bookIncidentsTabTitle")}
                extra={
                  <Button
                    type="primary"
                    onClick={() => {
                      incidentForm.resetFields();
                      incidentForm.setFieldValue("incident_date", dayjs());
                      setIncidentCopies([]);
                      setIncidentModalOpen(true);
                    }}
                  >
                    {t("recordIncidentTitle")}
                  </Button>
                }
              >
                <div className="grid grid-cols-1 md:grid-cols-4 gap-2 mb-3">
                  <Select
                    allowClear
                    placeholder={t("incidentTypeTitle")}
                    value={incidentTypeFilter}
                    onChange={(value) => {
                      setIncidentTypeFilter(value);
                      loadIncidents({ incident_type: value });
                    }}
                    options={incidentTypeOptions}
                  />
                  <Select
                    allowClear
                    placeholder={t("status")}
                    value={incidentResolvedFilter}
                    onChange={(value) => {
                      setIncidentResolvedFilter(value);
                      loadIncidents({ resolved: value });
                    }}
                    options={[
                      { value: "false", label: t("openTitle") },
                      { value: "true", label: t("resolvedTitle") },
                    ]}
                  />
                  <Button onClick={() => loadIncidents()}>{t("applyFilters")}</Button>
                </div>
                <Table
                  rowKey="id"
                  loading={incidentLoading}
                  columns={incidentColumns}
                  dataSource={incidents}
                  pagination={{ pageSize: 10 }}
                  scroll={{ x: "max-content" }}
                  locale={{ emptyText: <Empty description={t("noData")} /> }}
                />
              </Card>
            ),
          },
        ]}
      />

      <Modal
        title={t("createLoanTitle")}
        open={loanModalOpen}
        onOk={submitLoan}
        onCancel={() => {
          setLoanModalOpen(false);
          loanForm.resetFields();
          setLoanCopies([]);
        }}
        okText={t("save")}
        cancelText={t("cancel")}
        width={600}
      >
        <Form form={loanForm} layout="vertical">
          <Form.Item
            name="borrower_id"
            label={t("borrowerTitle")}
            rules={[{ required: true, message: t("selectBorrowerTitle") }]}
          >
            <Select showSearch optionFilterProp="label" options={borrowerOptions} />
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
                loanForm.setFieldValue("book_copy_id", undefined);
                void loadLoanCopies(value || undefined);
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
              options={loanCopyOptions}
              loading={loanCopyLoading}
              disabled={!watchedLoanSectionId}
              notFoundContent={t("printCodeSearchHint")}
            />
          </Form.Item>
          <div className="grid grid-cols-2 gap-3">
            <Form.Item name="issue_date" label={t("issueDateTitle")}>
              <DatePicker
                style={{ width: "100%" }}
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
            <Form.Item name="due_date" label={t("dueDateTitle")}>
              <DatePicker
                style={{ width: "100%" }}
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
          </div>
          <Form.Item name="notes" label={t("notes")}>
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={t("recordIncidentTitle")}
        open={incidentModalOpen}
        onOk={submitIncident}
        onCancel={() => {
          setIncidentModalOpen(false);
          incidentForm.resetFields();
          setIncidentCopies([]);
        }}
        okText={t("save")}
        cancelText={t("cancel")}
        width={600}
      >
        <Form form={incidentForm} layout="vertical">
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
                incidentForm.setFieldValue("book_copy_id", undefined);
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
          <div className="grid grid-cols-2 gap-3">
            <Form.Item
              name="incident_type"
              label={t("incidentTypeTitle")}
              rules={[{ required: true, message: t("selectIncidentTypeTitle") }]}
            >
              <Select options={incidentTypeOptions} />
            </Form.Item>
            <Form.Item name="incident_date" label={t("incidentDateTitle")}>
              <DatePicker style={{ width: "100%" }} />
            </Form.Item>
          </div>
          <Form.Item name="action_taken" label={t("actionTakenTitle")}>
            <Input />
          </Form.Item>
          <Form.Item name="description" label={t("description")}>
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={t("registerBorrowerTitle")}
        open={borrowerModalOpen}
        onOk={submitBorrower}
        onCancel={() => {
          setBorrowerModalOpen(false);
          borrowerForm.resetFields();
        }}
        okText={t("save")}
        cancelText={t("cancel")}
      >
        <Form form={borrowerForm} layout="vertical">
          <Form.Item
            name="full_name"
            label={t("fullName")}
            rules={[{ required: true, message: t("enterFullName") }]}
          >
            <Input />
          </Form.Item>
          <Form.Item name="phone" label={t("phoneTitle")}>
            <Input />
          </Form.Item>
          <Form.Item name="email" label={t("email")}>
            <Input />
          </Form.Item>
          <Form.Item name="address" label={t("addressTitle")}>
            <Input />
          </Form.Item>
          <div className="grid grid-cols-2 gap-3">
            <Form.Item
              name="is_authorized"
              label={t("authorizedTitle")}
              valuePropName="checked"
              initialValue
            >
              <Switch />
            </Form.Item>
            <Form.Item
              name="is_active"
              label={t("active")}
              valuePropName="checked"
              initialValue
            >
              <Switch />
            </Form.Item>
          </div>
          <Form.Item name="notes" label={t("notes")}>
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={t("resolveIncidentTitle")}
        open={resolveModalOpen}
        onOk={submitResolveIncident}
        onCancel={() => {
          setResolveModalOpen(false);
          setResolvingIncident(null);
          resolveForm.resetFields();
        }}
      >
        <Form form={resolveForm} layout="vertical">
          <Form.Item name="action_taken" label={t("actionTakenTitle")}>
            <Input />
          </Form.Item>
          <Form.Item name="resolved_at" label={t("resolvedAtTitle")}>
            <DatePicker showTime style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item name="resolved_notes" label={t("resolutionNotesTitle")}>
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={t("incidentDetailsTitle")}
        open={incidentDetailsModalOpen}
        footer={null}
        onCancel={() => {
          setIncidentDetailsModalOpen(false);
          setViewingIncident(null);
        }}
      >
        {viewingIncident ? (
          <Descriptions column={1} size="small" bordered>
            <Descriptions.Item label={t("bookCopyTitle")}>
              {(() => {
                const book = viewingIncident.book_copy?.book;
                const copy = viewingIncident.book_copy;
                const suffix = copy?.copy_label ? ` (${copy.copy_label})` : "";
                return book ? `${book.code} - ${book.title}${suffix}` : "-";
              })()}
            </Descriptions.Item>
            <Descriptions.Item label={t("incidentTypeTitle")}>
              <Tag color={incidentColors[viewingIncident.incident_type] || "default"}>
                {getIncidentTypeLabel(viewingIncident.incident_type)}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label={t("incidentDateTitle")}>
              {viewingIncident.incident_date || "-"}
            </Descriptions.Item>
            <Descriptions.Item label={t("reportedByTitle")}>
              {viewingIncident.reported_by_user?.full_name || "-"}
            </Descriptions.Item>
            <Descriptions.Item label={t("status")}>
              {viewingIncident.resolved ? (
                <Tag color="success">{t("resolvedTitle")}</Tag>
              ) : (
                <Tag color="warning">{t("openTitle")}</Tag>
              )}
            </Descriptions.Item>
            <Descriptions.Item label={t("description")}>
              <Typography.Paragraph style={{ marginBottom: 0, whiteSpace: "pre-wrap" }}>
                {viewingIncident.description || "-"}
              </Typography.Paragraph>
            </Descriptions.Item>
            <Descriptions.Item label={t("actionTakenTitle")}>
              <Typography.Paragraph style={{ marginBottom: 0, whiteSpace: "pre-wrap" }}>
                {viewingIncident.action_taken || "-"}
              </Typography.Paragraph>
            </Descriptions.Item>
            <Descriptions.Item label={t("resolvedAtTitle")}>
              {viewingIncident.resolved_at
                ? dayjs(viewingIncident.resolved_at).format("YYYY-MM-DD HH:mm")
                : "-"}
            </Descriptions.Item>
            <Descriptions.Item label={t("resolutionNotesTitle")}>
              <Typography.Paragraph style={{ marginBottom: 0, whiteSpace: "pre-wrap" }}>
                {viewingIncident.resolved_notes || "-"}
              </Typography.Paragraph>
            </Descriptions.Item>
          </Descriptions>
        ) : null}
      </Modal>

      <Modal
        title={t("loanDetailsTitle")}
        open={loanDetailsModalOpen}
        footer={null}
        onCancel={() => {
          setLoanDetailsModalOpen(false);
          setViewingLoan(null);
        }}
      >
        {viewingLoan ? (
          <Descriptions column={1} size="small" bordered>
            <Descriptions.Item label={t("borrowerTitle")}>
              {viewingLoan.borrower?.full_name || "-"}
            </Descriptions.Item>
            <Descriptions.Item label={t("bookCopyTitle")}>
              {(() => {
                const book = viewingLoan.book_copy?.book;
                const copy = viewingLoan.book_copy;
                const suffix = copy?.copy_label ? ` (${copy.copy_label})` : "";
                return book ? `${book.code} - ${book.title}${suffix}` : "-";
              })()}
            </Descriptions.Item>
            <Descriptions.Item label={t("issueDateTitle")}>
              {viewingLoan.issue_date || "-"}
            </Descriptions.Item>
            <Descriptions.Item label={t("dueDateTitle")}>
              {viewingLoan.due_date || "-"}
            </Descriptions.Item>
            <Descriptions.Item label={t("status")}>
              {getLoanStatusLabel(viewingLoan.status)}
            </Descriptions.Item>
            <Descriptions.Item label={t("issuedByTitle")}>
              {viewingLoan.issued_by_user?.full_name || "-"}
            </Descriptions.Item>
            <Descriptions.Item label={t("returnedAtTitle")}>
              {viewingLoan.returned_at
                ? dayjs(viewingLoan.returned_at).format("YYYY-MM-DD HH:mm")
                : "-"}
            </Descriptions.Item>
            <Descriptions.Item label={t("returnedByTitle")}>
              {viewingLoan.returned_by_user?.full_name || "-"}
            </Descriptions.Item>
            <Descriptions.Item label={t("notes")}>
              <Typography.Paragraph
                style={{ marginBottom: 0, whiteSpace: "pre-wrap" }}
              >
                {viewingLoan.notes || "-"}
              </Typography.Paragraph>
            </Descriptions.Item>
          </Descriptions>
        ) : null}
      </Modal>
    </div>
  );
};
