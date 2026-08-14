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
  Pagination,
} from "antd";
import {
  AuditOutlined,
  ReloadOutlined,
  TeamOutlined,
  ReadOutlined,
  AlertOutlined,
  PlusOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import moment from "moment";
import DualDatePicker from "../components/DualDatePicker";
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

  // Pagination states
  const [loansPage, setLoansPage] = useState(1);
  const [borrowersPage, setBorrowersPage] = useState(1);
  const [incidentsPage, setIncidentsPage] = useState(1);
  const pageSize = 10;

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

  const [incidentDetailsModalOpen, setIncidentDetailsModalOpen] =
    useState(false);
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
      setBorrowersPage(1);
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
      setLoansPage(1);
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
      setIncidentsPage(1);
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
      render: (value) => <span className="font-medium text-slate-950">{value}</span>,
    },
    {
      title: t("contactInfoTitle"),
      key: "contact",
      render: (_, record) => (
        <div className="text-xs">
          <div>{record.phone || "-"}</div>
          <div className="text-slate-500">{record.email || "-"}</div>
        </div>
      ),
    },
    {
      title: t("authorizedTitle"),
      key: "is_authorized",
      width: 100,
      render: (_, record) => (
        <Switch
          size="small"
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
      width: 100,
      render: (_, record) => (
        <Switch
          size="small"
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
      render: (_, record) => <span className="font-medium text-slate-950">{record.borrower?.full_name || "-"}</span>,
    },
    {
      title: t("bookCopyTitle"),
      key: "book",
      render: (_, record) => {
        const book = record.book_copy?.book;
        const copy = record.book_copy;
        const suffix = copy?.copy_label ? ` (${copy.copy_label})` : "";
        return book ? (
          <div>
            <div className="font-medium">{book.title}</div>
            <div className="text-[10px] text-slate-500">{book.code}{suffix}</div>
          </div>
        ) : "-";
      },
    },
    {
      title: t("issueDateTitle"),
      dataIndex: "issue_date",
      key: "issue_date",
      width: 120,
    },
    {
      title: t("dueDateTitle"),
      dataIndex: "due_date",
      key: "due_date",
      width: 120,
      render: (value) => value || "-",
    },
    {
      title: t("status"),
      dataIndex: "status",
      key: "status",
      width: 110,
      render: (value) =>
        value === "BORROWED" ? (
          <Tag color="cyan">{getLoanStatusLabel(value)}</Tag>
        ) : (
          <Tag color="green">{getLoanStatusLabel(value)}</Tag>
        ),
    },
    {
      title: t("actions"),
      key: "actions",
      width: 180,
      render: (_, record) => (
        <Space>
          {record.status === "BORROWED" && (
            <Popconfirm
              title={t("returnBookConfirm")}
              onConfirm={() => submitReturnLoan(record)}
              okText={t("yes")}
              cancelText={t("no")}
            >
              <Button size="small" type="primary">{t("markReturnedTitle")}</Button>
            </Popconfirm>
          )}
          <Button size="small" icon={<SearchOutlined />} onClick={() => openLoanDetailsModal(record)}>
            {t("view")}
          </Button>
        </Space>
      ),
    },
  ];

  const incidentColumns: ColumnsType<BookIncidentWithRelations> = [
    {
      title: t("incidentDateTitle"),
      dataIndex: "incident_date",
      key: "incident_date",
      width: 120,
    },
    {
      title: t("bookCopyTitle"),
      key: "book",
      render: (_, record) => {
        const book = record.book_copy?.book;
        const copy = record.book_copy;
        const suffix = copy?.copy_label ? ` (${copy.copy_label})` : "";
        return book ? (
          <div>
            <div className="font-medium">{book.title}</div>
            <div className="text-[10px] text-slate-500">{book.code}{suffix}</div>
          </div>
        ) : "-";
      },
    },
    {
      title: t("incidentTypeTitle"),
      dataIndex: "incident_type",
      key: "incident_type",
      width: 120,
      render: (value) => (
        <Tag color={incidentColors[value] || "default"}>
          {getIncidentTypeLabel(value)}
        </Tag>
      ),
    },
    {
      title: t("status"),
      key: "resolved",
      width: 100,
      render: (_, record) =>
        record.resolved ? (
          <Tag color="green">{t("resolvedTitle")}</Tag>
        ) : (
          <Tag color="orange">{t("openTitle")}</Tag>
        ),
    },
    {
      title: t("actions"),
      key: "actions",
      width: 180,
      render: (_, record) => (
        <Space>
          {!record.resolved && (
            <Button size="small" type="primary" onClick={() => openResolveModal(record)}>
              {t("resolveTitle")}
            </Button>
          )}
          <Button size="small" icon={<SearchOutlined />} onClick={() => openIncidentDetailsModal(record)}>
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

  const currentLoans = useMemo(() => {
    const start = (loansPage - 1) * pageSize;
    return loans.slice(start, start + pageSize);
  }, [loans, loansPage]);

  const currentBorrowers = useMemo(() => {
    const start = (borrowersPage - 1) * pageSize;
    return borrowers.slice(start, start + pageSize);
  }, [borrowers, borrowersPage]);

  const currentIncidents = useMemo(() => {
    const start = (incidentsPage - 1) * pageSize;
    return incidents.slice(start, start + pageSize);
  }, [incidents, incidentsPage]);

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-3xl border border-emerald-100 bg-gradient-to-br from-slate-950 via-emerald-950 to-teal-800 p-4 sm:p-6 text-white shadow-sm">
        <div className="flex flex-col gap-3 sm:gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="mb-2 sm:mb-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-2.5 py-0.5 sm:px-3 sm:py-1 text-xs sm:text-sm text-emerald-50 ring-1 ring-white/15">
              <AuditOutlined />
              {t("lendingTitle")}
            </div>
            <h1 className="mb-1 sm:mb-2 text-2xl sm:text-3xl font-bold tracking-tight">
              {t("lendingTitle")}
            </h1>
            <p className="mb-0 max-w-3xl text-xs sm:text-sm leading-5 sm:leading-6 text-emerald-50/90">
              {t("lendingHelper")}
            </p>
          </div>
          <Button
            icon={<ReloadOutlined />}
            onClick={loadInitial}
            loading={loanLoading || borrowerLoading || incidentLoading}
            ghost
            size="small"
          >
            <span className="hidden sm:inline">{t("refresh")}</span>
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
            valueStyle={
              openIncidentsCount > 0 ? { color: "#d97706" } : undefined
            }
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
                    size="small"
                    onClick={() => {
                      loanForm.resetFields();
                      loanForm.setFieldValue("issue_date", dayjs());
                      setLoanCopies([]);
                      setLoanModalOpen(true);
                    }}
                  >
                    <span className="hidden sm:inline">
                      {t("createLoanTitle")}
                    </span>
                    <span className="sm:hidden">
                      <PlusOutlined />
                    </span>
                  </Button>
                }
              >
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-4">
                  <Input
                    allowClear
                    placeholder={t("searchLoansPlaceholder")}
                    size="small"
                    prefix={<SearchOutlined />}
                    value={loanSearch}
                    onChange={(e) => {
                      setLoanSearch(e.target.value);
                      loadLoans({ search: e.target.value });
                    }}
                  />
                  <Select
                    allowClear
                    placeholder={t("loanStatusFilterTitle")}
                    value={loanStatus}
                    size="small"
                    onChange={(value) => {
                      setLoanStatus(value);
                      loadLoans({ status: value });
                    }}
                    options={loanStatusOptions}
                  />
                  <Button onClick={() => loadLoans()} size="small">
                    {t("applyFilters")}
                  </Button>
                </div>
                {/* Mobile Card View - Loans */}
                <div className="block lg:hidden space-y-3">
                  {loanLoading ? (
                    <Card className="rounded-xl">
                      <Empty description={t("loading")} />
                    </Card>
                  ) : currentLoans.length === 0 ? (
                    <Card className="rounded-xl">
                      <Empty description={t("noData")} />
                    </Card>
                  ) : (
                    <>
                      {currentLoans.map((loan) => (
                        <Card
                          key={loan.id}
                          className="rounded-xl shadow-sm hover:shadow-md transition-shadow"
                        >
                          <div className="space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-1">
                                  <Tag
                                    color={
                                      loan.status === "BORROWED"
                                        ? "cyan"
                                        : "green"
                                    }
                                    className="text-xs"
                                  >
                                    {getLoanStatusLabel(loan.status)}
                                  </Tag>
                                </div>
                                <h3 className="font-semibold text-sm text-slate-950 mb-0.5">
                                  {loan.borrower?.full_name || "-"}
                                </h3>
                                <p className="text-xs text-slate-600 mb-0 line-clamp-1">
                                  {(() => {
                                    const book = loan.book_copy?.book;
                                    const copy = loan.book_copy;
                                    const suffix = copy?.copy_label
                                      ? ` (${copy.copy_label})`
                                      : "";
                                    return book
                                      ? `${book.code} - ${book.title}${suffix}`
                                      : "-";
                                  })()}
                                </p>
                              </div>
                            </div>
                            <div className="grid grid-cols-2 gap-2 text-xs">
                              <div>
                                <span className="text-slate-500">
                                  {t("issueDateTitle")}:
                                </span>
                                <div className="font-medium">
                                  {loan.issue_date}
                                </div>
                              </div>
                              <div>
                                <span className="text-slate-500">
                                  {t("dueDateTitle")}:
                                </span>
                                <div className="font-medium">
                                  {loan.due_date || "-"}
                                </div>
                              </div>
                            </div>
                            {loan.notes && (
                              <p className="text-xs text-slate-600 mb-0 line-clamp-2">
                                {loan.notes}
                              </p>
                            )}
                            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                              {loan.status === "BORROWED" ? (
                                <>
                                  <Popconfirm
                                    title={t("returnBookConfirm")}
                                    onConfirm={() => submitReturnLoan(loan)}
                                    okText={t("yes")}
                                    cancelText={t("no")}
                                  >
                                    <Button size="small" type="primary">
                                      {t("markReturnedTitle")}
                                    </Button>
                                  </Popconfirm>
                                  <Button
                                    size="small"
                                    onClick={() => openLoanDetailsModal(loan)}
                                  >
                                    {t("view")}
                                  </Button>
                                </>
                              ) : (
                                <Button
                                  size="small"
                                  onClick={() => openLoanDetailsModal(loan)}
                                >
                                  {t("view")}
                                </Button>
                              )}
                            </div>
                          </div>
                        </Card>
                      ))}
                      <div className="flex justify-center pt-6 pb-2">
                        <Pagination
                          size="small"
                          current={loansPage}
                          pageSize={pageSize}
                          total={loans.length}
                          showSizeChanger={false}
                          onChange={(p) => {
                            setLoansPage(p);
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          }}
                          responsive
                        />
                      </div>
                    </>
                  )}
                </div>

                {/* Desktop Table View - Loans */}
                <div className="hidden lg:block">
                  <Table
                    rowKey="id"
                    loading={loanLoading}
                    columns={loanColumns}
                    dataSource={loans}
                    size="small"
                    scroll={{ x: "max-content" }}
                    pagination={{
                      current: loansPage,
                      pageSize,
                      total: loans.length,
                      showSizeChanger: true,
                      showQuickJumper: true,
                      position: ["bottomCenter"],
                      onChange: (p, s) => setLoansPage(p),
                      showTotal: (total) => (
                        <span className="text-xs sm:text-sm font-medium text-slate-500">
                          {t("total")}: {total} {t("bookLoansTabTitle")}
                        </span>
                      ),
                    }}
                    locale={{ emptyText: <Empty description={t("noData")} /> }}
                  />
                </div>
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
                      size="small"
                      onClick={() => {
                        borrowerForm.resetFields();
                        setBorrowerModalOpen(true);
                      }}
                    >
                      <span className="hidden sm:inline">
                        {t("registerBorrowerTitle")}
                      </span>
                      <span className="sm:hidden">
                        <PlusOutlined />
                      </span>
                    </Button>
                  ) : null
                }
              >
                <div className="flex gap-2 mb-4">
                  <Input
                    allowClear
                    placeholder={t("searchBorrowersPlaceholder")}
                    size="small"
                    prefix={<SearchOutlined />}
                    value={borrowerSearch}
                    onChange={(e) => {
                      setBorrowerSearch(e.target.value);
                      loadBorrowers(e.target.value);
                    }}
                  />
                  <Button onClick={() => loadBorrowers()} size="small">
                    {t("applyFilters")}
                  </Button>
                </div>
                {/* Mobile Card View - Borrowers */}
                <div className="block lg:hidden space-y-3">
                  {borrowerLoading ? (
                    <Card className="rounded-xl">
                      <Empty description={t("loading")} />
                    </Card>
                  ) : currentBorrowers.length === 0 ? (
                    <Card className="rounded-xl">
                      <Empty description={t("noData")} />
                    </Card>
                  ) : (
                    <>
                      {currentBorrowers.map((borrower) => (
                        <Card
                          key={borrower.id}
                          className="rounded-xl shadow-sm hover:shadow-md transition-shadow"
                        >
                          <div className="space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex-1 min-w-0">
                                <h3 className="font-semibold text-sm text-slate-950 mb-1">
                                  {borrower.full_name}
                                </h3>
                                <p className="text-xs text-slate-600 mb-0">
                                  {borrower.phone || "-"} /{" "}
                                  {borrower.email || "-"}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-3 pt-2 border-t border-slate-100">
                              <div className="flex items-center gap-2">
                                <span className="text-xs text-slate-500">
                                  {t("authorizedTitle")}:
                                </span>
                                <Switch
                                  checked={borrower.is_authorized}
                                  size="small"
                                  onChange={(checked) =>
                                    updateBorrowerStatus(borrower, {
                                      is_authorized: checked,
                                    })
                                  }
                                />
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="text-xs text-slate-500">
                                  {t("active")}:
                                </span>
                                <Switch
                                  checked={borrower.is_active}
                                  size="small"
                                  onChange={(checked) =>
                                    updateBorrowerStatus(borrower, {
                                      is_active: checked,
                                    })
                                  }
                                />
                              </div>
                            </div>
                            {borrower.registered_by_user && (
                              <p className="text-xs text-slate-500 mb-0">
                                {t("registeredByTitle")}:{" "}
                                {borrower.registered_by_user.full_name}
                              </p>
                            )}
                          </div>
                        </Card>
                      ))}
                      <div className="flex justify-center pt-6 pb-2">
                        <Pagination
                          size="small"
                          current={borrowersPage}
                          pageSize={pageSize}
                          total={borrowers.length}
                          showSizeChanger={false}
                          onChange={(p) => {
                            setBorrowersPage(p);
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          }}
                          responsive
                        />
                      </div>
                    </>
                  )}
                </div>

                {/* Desktop Table View - Borrowers */}
                <div className="hidden lg:block">
                  <Table
                    rowKey="id"
                    loading={borrowerLoading}
                    columns={borrowerColumns}
                    dataSource={borrowers}
                    size="small"
                    scroll={{ x: "max-content" }}
                    pagination={{
                      current: borrowersPage,
                      pageSize,
                      total: borrowers.length,
                      showSizeChanger: true,
                      showQuickJumper: true,
                      position: ["bottomCenter"],
                      onChange: (p) => setBorrowersPage(p),
                      showTotal: (total) => (
                        <span className="text-xs sm:text-sm font-medium text-slate-500">
                          {t("total")}: {total} {t("borrowersTabTitle")}
                        </span>
                      ),
                    }}
                    locale={{ emptyText: <Empty description={t("noData")} /> }}
                  />
                </div>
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
                    size="small"
                    onClick={() => {
                      incidentForm.resetFields();
                      incidentForm.setFieldValue("incident_date", dayjs());
                      setIncidentCopies([]);
                      setIncidentModalOpen(true);
                    }}
                  >
                    <span className="hidden sm:inline">
                      {t("recordIncidentTitle")}
                    </span>
                    <span className="sm:hidden">
                      <PlusOutlined />
                    </span>
                  </Button>
                }
              >
                <div className="grid grid-cols-1 md:grid-cols-4 gap-2 mb-4">
                  <Select
                    allowClear
                    placeholder={t("incidentTypeTitle")}
                    value={incidentTypeFilter}
                    size="small"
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
                    size="small"
                    onChange={(value) => {
                      setIncidentResolvedFilter(value);
                      loadIncidents({ resolved: value });
                    }}
                    options={[
                      { value: "false", label: t("openTitle") },
                      { value: "true", label: t("resolvedTitle") },
                    ]}
                  />
                  <Button
                    onClick={() => loadIncidents()}
                    size="small"
                    className="md:col-span-2"
                  >
                    {t("applyFilters")}
                  </Button>
                </div>
                {/* Mobile Card View - Incidents */}
                <div className="block lg:hidden space-y-3">
                  {incidentLoading ? (
                    <Card className="rounded-xl">
                      <Empty description={t("loading")} />
                    </Card>
                  ) : currentIncidents.length === 0 ? (
                    <Card className="rounded-xl">
                      <Empty description={t("noData")} />
                    </Card>
                  ) : (
                    <>
                      {currentIncidents.map((incident) => (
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
                                      incidentColors[incident.incident_type] ||
                                      "default"
                                    }
                                    className="text-xs"
                                  >
                                    {getIncidentTypeLabel(incident.incident_type)}
                                  </Tag>
                                  <Tag
                                    color={
                                      incident.resolved ? "green" : "orange"
                                    }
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
                                    const suffix = copy?.copy_label
                                      ? ` (${copy.copy_label})`
                                      : "";
                                    return book
                                      ? `${book.code} - ${book.title}${suffix}`
                                      : "-";
                                  })()}
                                </p>
                                <p className="text-xs text-slate-500 mb-0">
                                  {incident.incident_date || "-"} ·{" "}
                                  {incident.reported_by_user?.full_name || "-"}
                                </p>
                              </div>
                            </div>
                            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                              {incident.resolved ? (
                                <Button
                                  size="small"
                                  onClick={() =>
                                    openIncidentDetailsModal(incident)
                                  }
                                >
                                  {t("view")}
                                </Button>
                              ) : (
                                <>
                                  <Button
                                    size="small"
                                    type="primary"
                                    onClick={() => openResolveModal(incident)}
                                  >
                                    {t("resolveTitle")}
                                  </Button>
                                  <Button
                                    size="small"
                                    onClick={() =>
                                      openIncidentDetailsModal(incident)
                                    }
                                  >
                                    {t("view")}
                                  </Button>
                                </>
                              )}
                            </div>
                          </div>
                        </Card>
                      ))}
                      <div className="flex justify-center pt-6 pb-2">
                        <Pagination
                          size="small"
                          current={incidentsPage}
                          pageSize={pageSize}
                          total={incidents.length}
                          showSizeChanger={false}
                          onChange={(p) => {
                            setIncidentsPage(p);
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          }}
                          responsive
                        />
                      </div>
                    </>
                  )}
                </div>

                {/* Desktop Table View - Incidents */}
                <div className="hidden lg:block">
                  <Table
                    rowKey="id"
                    loading={incidentLoading}
                    columns={incidentColumns}
                    dataSource={incidents}
                    size="small"
                    scroll={{ x: "max-content" }}
                    pagination={{
                      current: incidentsPage,
                      pageSize,
                      total: incidents.length,
                      showSizeChanger: true,
                      showQuickJumper: true,
                      position: ["bottomCenter"],
                      onChange: (p) => setIncidentsPage(p),
                      showTotal: (total) => (
                        <span className="text-xs sm:text-sm font-medium text-slate-500">
                          {t("total")}: {total} {t("bookIncidentsTabTitle")}
                        </span>
                      ),
                    }}
                    locale={{ emptyText: <Empty description={t("noData")} /> }}
                  />
                </div>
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
            <Select
              showSearch
              optionFilterProp="label"
              options={borrowerOptions}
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
            <Form.Item
              name="issue_date"
              label={t("issueDateTitle")}
              getValueProps={(v) => ({
                value: v ? moment(v.format("YYYY-MM-DD")) : undefined,
              })}
              normalize={(v) => (v ? dayjs(v.format("YYYY-MM-DD")) : v)}
            >
              <DualDatePicker style={{ width: "100%" }} />
            </Form.Item>
            <Form.Item
              name="due_date"
              label={t("dueDateTitle")}
              getValueProps={(v) => ({
                value: v ? moment(v.format("YYYY-MM-DD")) : undefined,
              })}
              normalize={(v) => (v ? dayjs(v.format("YYYY-MM-DD")) : v)}
            >
              <DualDatePicker style={{ width: "100%" }} />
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
              rules={[
                { required: true, message: t("selectIncidentTypeTitle") },
              ]}
            >
              <Select options={incidentTypeOptions} />
            </Form.Item>
            <Form.Item
              name="incident_date"
              label={t("incidentDateTitle")}
              getValueProps={(v) => ({
                value: v ? moment(v.format("YYYY-MM-DD")) : undefined,
              })}
              normalize={(v) => (v ? dayjs(v.format("YYYY-MM-DD")) : v)}
            >
              <DualDatePicker style={{ width: "100%" }} />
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
              <Tag
                color={
                  incidentColors[viewingIncident.incident_type] || "default"
                }
              >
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
                <Tag color="green">{t("resolvedTitle")}</Tag>
              ) : (
                <Tag color="orange">{t("openTitle")}</Tag>
              )}
            </Descriptions.Item>
            <Descriptions.Item label={t("description")}>
              <Typography.Paragraph
                style={{ marginBottom: 0, whiteSpace: "pre-wrap" }}
              >
                {viewingIncident.description || "-"}
              </Typography.Paragraph>
            </Descriptions.Item>
            <Descriptions.Item label={t("actionTakenTitle")}>
              <Typography.Paragraph
                style={{ marginBottom: 0, whiteSpace: "pre-wrap" }}
              >
                {viewingIncident.action_taken || "-"}
              </Typography.Paragraph>
            </Descriptions.Item>
            <Descriptions.Item label={t("resolvedAtTitle")}>
              {viewingIncident.resolved_at
                ? dayjs(viewingIncident.resolved_at).format("YYYY-MM-DD HH:mm")
                : "-"}
            </Descriptions.Item>
            <Descriptions.Item label={t("resolutionNotesTitle")}>
              <Typography.Paragraph
                style={{ marginBottom: 0, whiteSpace: "pre-wrap" }}
              >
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
