import { useEffect, useMemo, useState } from "react";
import {
  Button,
  Card,
  Col,
  DatePicker,
  Descriptions,
  Modal,
  Progress,
  QRCode,
  Row,
  Space,
  Spin,
  Statistic,
  Table,
  Typography,
  message,
} from "antd";
import {
  BookOutlined,
  TagsOutlined,
  ReadOutlined,
  UserOutlined,
  CopyOutlined,
  TeamOutlined,
  SwapOutlined,
  AlertOutlined,
  DownloadOutlined,
} from "@ant-design/icons";
import dayjs, { type Dayjs } from "dayjs";
import { apiService } from "../services/api.service";
import type {
  DashboardAnalytics,
  DashboardStats,
  JournalTrafficAnalytics,
  LibrarianAttendanceLogWithRelations,
} from "../types/entities";
import { useAppSettings } from "../contexts/AppSettingsContext";
import { EChart } from "../components/charts/EChart";

const { RangePicker } = DatePicker;

export const Dashboard = () => {
  const { t } = useAppSettings();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [analytics, setAnalytics] = useState<DashboardAnalytics | null>(null);
  const [journalAnalytics, setJournalAnalytics] =
    useState<JournalTrafficAnalytics | null>(null);
  const [attendanceLogs, setAttendanceLogs] = useState<
    LibrarianAttendanceLogWithRelations[]
  >([]);
  const [attendanceLogDetailsOpen, setAttendanceLogDetailsOpen] =
    useState(false);
  const [viewingAttendanceLog, setViewingAttendanceLog] =
    useState<LibrarianAttendanceLogWithRelations | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [range, setRange] = useState<[Dayjs, Dayjs]>([
    dayjs().startOf("month"),
    dayjs().endOf("month"),
  ]);

  const catalogUrl = useMemo(() => `${window.location.origin}/catalog`, []);

  const buildApiRange = (selectedRange: [Dayjs, Dayjs]) => ({
    from: selectedRange[0].startOf("month").format("YYYY-MM-DD"),
    to: selectedRange[1].endOf("month").format("YYYY-MM-DD"),
  });

  useEffect(() => {
    loadDashboard();
  }, []);

  const loadDashboard = async (nextRange?: [Dayjs, Dayjs]) => {
    setLoading(true);
    const selectedRange = nextRange || range;

    try {
      const apiRange = buildApiRange(selectedRange);
      const [
        statsData,
        analyticsData,
        journalAnalyticsData,
        attendanceLogsData,
      ] = await Promise.all([
        apiService.getDashboardStats(),
        apiService.getDashboardAnalytics(apiRange),
        apiService.getJournalTrafficAnalytics(apiRange),
        apiService.getAttendanceLogs(apiRange),
      ]);

      setStats(statsData);
      setAnalytics(analyticsData);
      setJournalAnalytics(journalAnalyticsData);
      setAttendanceLogs(attendanceLogsData || []);
    } catch (error) {
      console.error("Failed to load dashboard:", error);
      message.error(t("loadFailed"));
    } finally {
      setLoading(false);
    }
  };

  const handleApplyRange = () => {
    loadDashboard(range);
  };

  const handleExport = async () => {
    try {
      setExporting(true);
      await apiService.exportDashboardAnalytics(buildApiRange(range));
      message.success(t("exportStarted"));
    } catch (error) {
      console.error("Export failed:", error);
      message.error(t("exportFailed"));
    } finally {
      setExporting(false);
    }
  };

  const trendRows = useMemo(() => {
    if (!analytics?.loans_trend?.length) return [];
    return analytics.loans_trend;
  }, [analytics]);

  const maxTrendValue = useMemo(() => {
    if (!trendRows.length) return 1;
    const max = Math.max(
      ...trendRows.map((item) => Math.max(item.loans, item.returns)),
    );
    return max || 1;
  }, [trendRows]);

  const dayTimeTopRows = useMemo(() => {
    if (!journalAnalytics?.heatmap?.length) return [];
    const rows: Array<{ label: string; user_count: number }> = [];
    journalAnalytics.heatmap.forEach((dayRow) => {
      dayRow.hours.forEach((hourRow) => {
        if (hourRow.user_count > 0) {
          rows.push({
            label: `${dayRow.label.slice(0, 3)} ${hourRow.label}`,
            user_count: hourRow.user_count,
          });
        }
      });
    });

    return rows.sort((a, b) => b.user_count - a.user_count).slice(0, 18);
  }, [journalAnalytics]);

  const dashboardServiceEventsRows = useMemo(() => {
    const rows = Array.isArray(attendanceLogs) ? attendanceLogs : [];
    return rows
      .filter((log) => Boolean(log.service_events) || Boolean(log.notes))
      .slice()
      .sort((a, b) => {
        const aKey = `${a.service_date || ""} ${a.arrival_time || ""}`;
        const bKey = `${b.service_date || ""} ${b.arrival_time || ""}`;
        return bKey.localeCompare(aKey);
      });
  }, [attendanceLogs]);

  const formatMinutes = (minutes?: number | null) => {
    const value = Number(minutes || 0);
    if (!Number.isFinite(value) || value <= 0) return `0 ${t("minutesShort")}`;
    const total = Math.round(value);
    const hours = Math.floor(total / 60);
    const mins = total % 60;
    if (hours > 0 && mins > 0) return `${hours} ${t("hoursShort")} ${mins} ${t("minutesShort")}`;
    if (hours > 0) return `${hours} ${t("hoursShort")}`;
    return `${mins} ${t("minutesShort")}`;
  };

  const openAttendanceLogDetails = (
    log: LibrarianAttendanceLogWithRelations,
  ) => {
    setViewingAttendanceLog(log);
    setAttendanceLogDetailsOpen(true);
  };

  const getIncidentTypeLabel = (type?: string) => {
    if (type === "DAMAGED") return t("incidentTypeDamaged");
    if (type === "RIPPED") return t("incidentTypeRipped");
    if (type === "MISSING") return t("incidentTypeMissing");
    if (type === "OTHER") return t("incidentTypeOther");
    return type || "-";
  };

  const dayBarOption = useMemo(() => {
    const source = journalAnalytics?.by_day_of_week || [];
    return {
      tooltip: { trigger: "axis" },
      grid: { left: 40, right: 20, top: 20, bottom: 30 },
      xAxis: {
        type: "category",
        data: source.map((row) => row.label.slice(0, 3)),
      },
      yAxis: { type: "value" },
      series: [
        {
          name: t("journalEstimatedUsersTitle"),
          type: "bar",
          barMaxWidth: 36,
          itemStyle: { color: "#13c2c2" },
          data: source.map((row) => row.user_count),
        },
      ],
    };
  }, [journalAnalytics, t]);

  const hourLineOption = useMemo(() => {
    const source = journalAnalytics?.by_hour_of_day || [];
    return {
      tooltip: { trigger: "axis" },
      grid: { left: 40, right: 20, top: 20, bottom: 30 },
      xAxis: {
        type: "category",
        data: source.map((row) => row.label),
      },
      yAxis: { type: "value" },
      series: [
        {
          name: t("journalEstimatedUsersTitle"),
          type: "line",
          smooth: true,
          itemStyle: { color: "#1677ff" },
          areaStyle: { color: "rgba(22,119,255,0.18)" },
          data: source.map((row) => row.user_count),
        },
      ],
    };
  }, [journalAnalytics, t]);

  const dayTimeBarOption = useMemo(() => {
    return {
      tooltip: { trigger: "axis" },
      grid: { left: 50, right: 20, top: 20, bottom: 90 },
      xAxis: {
        type: "category",
        data: dayTimeTopRows.map((row) => row.label),
        axisLabel: {
          rotate: 45,
        },
      },
      yAxis: { type: "value" },
      series: [
        {
          type: "bar",
          barMaxWidth: 24,
          itemStyle: { color: "#08979c" },
          data: dayTimeTopRows.map((row) => row.user_count),
        },
      ],
    };
  }, [dayTimeTopRows]);

  const dailyLineOption = useMemo(() => {
    const source = journalAnalytics?.daily_trend || [];
    return {
      tooltip: { trigger: "axis" },
      grid: { left: 40, right: 20, top: 20, bottom: 40 },
      xAxis: {
        type: "category",
        data: source.map((row) => row.date),
      },
      yAxis: { type: "value" },
      series: [
        {
          name: t("journalEstimatedUsersTitle"),
          type: "line",
          smooth: true,
          itemStyle: { color: "#52c41a" },
          areaStyle: { color: "rgba(82,196,26,0.18)" },
          data: source.map((row) => row.user_count),
        },
      ],
    };
  }, [journalAnalytics, t]);

  const librarianBarOption = useMemo(() => {
    const source = (journalAnalytics?.by_librarian || []).slice(0, 10);
    return {
      tooltip: { trigger: "axis" },
      grid: { left: 50, right: 20, top: 20, bottom: 60 },
      xAxis: {
        type: "category",
        data: source.map((row) => row.full_name),
        axisLabel: {
          rotate: 35,
        },
      },
      yAxis: { type: "value" },
      series: [
        {
          type: "bar",
          itemStyle: { color: "#722ed1" },
          data: source.map((row) => row.estimated_users),
        },
      ],
    };
  }, [journalAnalytics]);

  const timeManagementPieOption = useMemo(() => {
    const tm = analytics?.time_management;
    if (!tm) return null;
    const scheduled = Math.max(0, Number(tm.summary.scheduled_minutes || 0));
    const unserved = Math.max(
      0,
      Math.min(
        scheduled,
        Number(tm.summary.estimated_unserved_minutes_if_unlogged_closed || 0),
      ),
    );
    const served = Math.max(0, scheduled - unserved);

    return {
      tooltip: { trigger: "item" },
      legend: { bottom: 0 },
      series: [
        {
          name: t("timeManagementTitle"),
          type: "pie",
          radius: ["45%", "70%"],
          avoidLabelOverlap: true,
          itemStyle: { borderRadius: 6, borderColor: "#fff", borderWidth: 2 },
          label: { show: false },
          emphasis: { label: { show: true, fontSize: 14, fontWeight: "bold" } },
          labelLine: { show: false },
          data: [
            { value: served, name: t("servedTimeTitle") },
            { value: unserved, name: t("unservedTimeTitle") },
          ],
        },
      ],
    };
  }, [analytics, t]);

  const timeManagementDailyStackOption = useMemo(() => {
    const tm = analytics?.time_management;
    if (!tm) return null;
    const source = tm.by_day || [];
    const labels = source.map((row) => row.date);
    const unserved = source.map((row) => {
      const scheduled = Math.max(0, Number(row.scheduled_minutes || 0));
      const value = Math.max(
        0,
        Math.min(
          scheduled,
          Number(row.estimated_unserved_minutes_if_unlogged_closed || 0),
        ),
      );
      return value;
    });
    const served = source.map((row, idx) => {
      const scheduled = Math.max(0, Number(row.scheduled_minutes || 0));
      return Math.max(0, scheduled - (unserved[idx] || 0));
    });

    return {
      tooltip: { trigger: "axis" },
      grid: { left: 50, right: 20, top: 20, bottom: 80 },
      legend: { bottom: 0 },
      xAxis: {
        type: "category",
        data: labels,
        axisLabel: { rotate: 45 },
      },
      yAxis: { type: "value" },
      series: [
        {
          name: t("servedTimeTitle"),
          type: "bar",
          stack: "time",
          itemStyle: { color: "#52c41a" },
          data: served,
        },
        {
          name: t("unservedTimeTitle"),
          type: "bar",
          stack: "time",
          itemStyle: { color: "#fa541c" },
          data: unserved,
        },
      ],
    };
  }, [analytics, t]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">{t("dashboardTitle")}</h1>

      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title={t("totalBooks")}
              value={stats?.totalBooks || 0}
              prefix={<BookOutlined className="text-blue-500" />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title={t("totalSections")}
              value={stats?.totalSections || 0}
              prefix={<TagsOutlined className="text-green-500" />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title={t("totalContents")}
              value={stats?.totalContents || 0}
              prefix={<ReadOutlined className="text-orange-500" />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title={t("totalCopies")}
              value={stats?.totalCopies || 0}
              prefix={<CopyOutlined className="text-purple-500" />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title={t("totalAdmins")}
              value={stats?.totalAdmins || 0}
              prefix={<UserOutlined className="text-gray-500" />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title={t("totalBorrowers")}
              value={stats?.totalBorrowers || 0}
              prefix={<TeamOutlined className="text-cyan-500" />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title={t("activeLoans")}
              value={stats?.activeLoans || 0}
              prefix={<SwapOutlined className="text-indigo-500" />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title={t("totalIncidents")}
              value={stats?.totalIncidents || 0}
              prefix={<AlertOutlined className="text-red-500" />}
            />
          </Card>
        </Col>
      </Row>

      <Card
        className="mt-6"
        color="white"
        title={t("dashboardPublicCatalogTitle")}
      >
        <Row gutter={[16, 16]} align="middle">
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
          <Col xs={24} md={16}>
            <Typography.Text type="secondary">
              {t("dashboardPublicCatalogHint")}
            </Typography.Text>
            <div className="mt-3 flex gap-2 flex-wrap">
              <Button
                type="primary"
                onClick={() => window.open(catalogUrl, "_blank")}
              >
                {t("openPublicCatalog")}
              </Button>
              {/* <Button
                icon={<CopyOutlined />}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(catalogUrl);
                    message.success(t("copiedToClipboard"));
                  } catch {
                    message.error(t("loadFailed"));
                  }
                }}
              >
                {t("copyPublicCatalogLink")}
              </Button> */}
            </div>
            <Typography.Text className="mt-2 block" code>
              {catalogUrl}
            </Typography.Text>
          </Col>
        </Row>
      </Card>

      <Card className="mt-6" title={t("analyticsRangeTitle")}>
        <div className="flex flex-wrap gap-3 items-center">
          <RangePicker
            picker="month"
            value={range}
            onChange={(value) => {
              if (!value || !value[0] || !value[1]) return;
              setRange([value[0].startOf("month"), value[1].endOf("month")]);
            }}
            allowClear={false}
          />
          <Button type="primary" onClick={handleApplyRange}>
            {t("applyFilters")}
          </Button>
          <Button
            icon={<DownloadOutlined />}
            loading={exporting}
            onClick={handleExport}
          >
            {t("exportAnalytics")}
          </Button>
          <Typography.Text type="secondary">
            {analytics?.range.from} → {analytics?.range.to}
          </Typography.Text>
        </div>
      </Card>

      <Row gutter={[16, 16]} className="mt-1">
        <Col xs={24} xl={14}>
          <Card title={t("loanTrendTitle")}>
            {trendRows.length === 0 ? (
              <Typography.Text type="secondary">{t("noData")}</Typography.Text>
            ) : (
              <div className="space-y-3">
                {trendRows.map((row) => {
                  const loansPercent = Math.round(
                    (row.loans / maxTrendValue) * 100,
                  );
                  const returnsPercent = Math.round(
                    (row.returns / maxTrendValue) * 100,
                  );

                  return (
                    <div key={row.period}>
                      <div className="flex justify-between text-sm mb-1">
                        <span>{row.period}</span>
                        <span>
                          {t("issued")}: {row.loans} | {t("returned")}:{" "}
                          {row.returns}
                        </span>
                      </div>
                      <Progress
                        percent={loansPercent}
                        showInfo={false}
                        strokeColor="#1677ff"
                        size="small"
                      />
                      <Progress
                        percent={returnsPercent}
                        showInfo={false}
                        strokeColor="#52c41a"
                        size="small"
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </Col>

        <Col xs={24} xl={10}>
          <Card title={t("topBorrowersTitle")}>
            {analytics?.top_borrowers?.length ? (
              analytics.top_borrowers.map((row) => (
                <div key={row.borrower_id} className="mb-3">
                  <div className="flex justify-between text-sm mb-1">
                    <span>{row.borrower_name}</span>
                    <span>{row.loans}</span>
                  </div>
                  <Progress
                    percent={Math.round(
                      (row.loans /
                        Math.max(
                          ...analytics.top_borrowers.map((item) => item.loans),
                        )) *
                        100,
                    )}
                    showInfo={false}
                    strokeColor="#13c2c2"
                    size="small"
                  />
                </div>
              ))
            ) : (
              <Typography.Text type="secondary">{t("noData")}</Typography.Text>
            )}
          </Card>

          <Card className="mt-4" title={t("incidentDistributionTitle")}>
            {analytics?.incidents_by_type?.length ? (
              analytics.incidents_by_type.map((row) => (
                <div key={row.incident_type} className="mb-2">
                  <div className="flex justify-between text-sm">
                    <span>{getIncidentTypeLabel(row.incident_type)}</span>
                    <span>{row.count}</span>
                  </div>
                  <Progress
                    percent={Math.round(
                      (row.count /
                        Math.max(
                          ...analytics.incidents_by_type.map(
                            (item) => item.count,
                          ),
                        )) *
                        100,
                    )}
                    showInfo={false}
                    strokeColor="#fa541c"
                    size="small"
                  />
                </div>
              ))
            ) : (
              <Typography.Text type="secondary">{t("noData")}</Typography.Text>
            )}
          </Card>
        </Col>
      </Row>

      <Card className="mt-6" title={t("timeManagementTitle")}>
        {!analytics?.time_management ? (
          <Typography.Text type="secondary">{t("noData")}</Typography.Text>
        ) : (
          <>
            <Row gutter={[16, 16]}>
              <Col xs={24} md={8}>
                <Statistic
                  title={t("scheduledServiceTimeTitle")}
                  value={formatMinutes(
                    analytics.time_management.summary.scheduled_minutes,
                  )}
                />
              </Col>
              <Col xs={24} md={8}>
                <Statistic
                  title={t("confirmedUnservedTimeTitle")}
                  value={formatMinutes(
                    analytics.time_management.summary.confirmed_unserved_minutes,
                  )}
                />
              </Col>
              <Col xs={24} md={8}>
                <Statistic
                  title={t("estimatedUnservedTimeTitle")}
                  value={formatMinutes(
                    analytics.time_management.summary
                      .estimated_unserved_minutes_if_unlogged_closed,
                  )}
                />
              </Col>
              <Col xs={24} md={6}>
                <Statistic
                  title={t("slotLogCoverageRateTitle")}
                  value={`${analytics.time_management.summary.data_completeness.slot_log_coverage_rate}%`}
                />
              </Col>
              <Col xs={24} md={6}>
                <Statistic
                  title={t("startPunctualityRateTitle")}
                  value={`${analytics.time_management.summary.start_punctuality_rate}%`}
                />
              </Col>
              <Col xs={24} md={6}>
                <Statistic
                  title={t("avgLateStartTitle")}
                  value={formatMinutes(
                    analytics.time_management.summary.late_start_minutes.average,
                  )}
                />
              </Col>
              <Col xs={24} md={6}>
                <Statistic
                  title={t("p90LateStartTitle")}
                  value={formatMinutes(
                    analytics.time_management.summary.late_start_minutes.p90,
                  )}
                />
              </Col>
            </Row>

            <Row gutter={[16, 16]} className="mt-4">
              <Col xs={24} md={10}>
                {timeManagementPieOption ? (
                  <EChart option={timeManagementPieOption} height={300} />
                ) : null}
              </Col>
              <Col xs={24} md={14}>
                {timeManagementDailyStackOption ? (
                  <EChart option={timeManagementDailyStackOption} height={300} />
                ) : null}
              </Col>
            </Row>

            <Typography.Paragraph className="mt-3 mb-0" type="secondary">
              {t("graceMinutesTitle")}: {analytics.time_management.grace_minutes}{" "}
              {t("minutesShort")}
            </Typography.Paragraph>
            <Typography.Paragraph className="mb-0" type="secondary">
              {t("timeManagementNotBlamingNote")}
            </Typography.Paragraph>
            <Typography.Paragraph className="mb-0" type="secondary">
              {t("timeManagementDefinitionConfirmed")}
            </Typography.Paragraph>
            <Typography.Paragraph className="mb-0" type="secondary">
              {t("timeManagementDefinitionEstimated")}
            </Typography.Paragraph>
            {analytics.time_management.data_quality?.note &&
            !analytics.time_management.data_quality.template_id ? (
              <Typography.Paragraph className="mb-0" type="secondary">
                {analytics.time_management.data_quality.note}
              </Typography.Paragraph>
            ) : null}

            <div className="mt-4">
              <Table
                rowKey="date"
                dataSource={analytics.time_management.by_day || []}
                pagination={{ pageSize: 10 }}
                columns={[
                  { title: t("countDate"), dataIndex: "date", key: "date" },
                  {
                    title: t("scheduledSlotsTitle"),
                    dataIndex: "scheduled_slots",
                    key: "scheduled_slots",
                  },
                  {
                    title: t("coverageTitle"),
                    dataIndex: "slot_log_coverage_rate",
                    key: "slot_log_coverage_rate",
                    render: (value: number) => `${value}%`,
                  },
                  {
                    title: t("startPunctualityRateTitle"),
                    dataIndex: "start_punctuality_rate",
                    key: "start_punctuality_rate",
                    render: (value: number) => `${value}%`,
                  },
                  {
                    title: t("confirmedUnservedTimeTitle"),
                    dataIndex: "confirmed_unserved_minutes",
                    key: "confirmed_unserved_minutes",
                    render: (value: number) => formatMinutes(value),
                  },
                  {
                    title: t("estimatedUnservedTimeTitle"),
                    dataIndex: "estimated_unserved_minutes_if_unlogged_closed",
                    key: "estimated_unserved_minutes_if_unlogged_closed",
                    render: (value: number) => formatMinutes(value),
                  },
                ]}
              />
            </div>
          </>
        )}
      </Card>

      <Card className="mt-6" title={t("serviceEvents")}>
        <Table
          rowKey="id"
          dataSource={dashboardServiceEventsRows}
          pagination={{ pageSize: 8 }}
          scroll={{ x: "max-content" }}
          columns={[
            {
              title: t("countDate"),
              dataIndex: "service_date",
              key: "service_date",
            },
            {
              title: t("fullName"),
              key: "user",
              render: (_, record) => record.user?.full_name || "-",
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
              title: t("serviceEvents"),
              dataIndex: "service_events",
              key: "service_events",
              ellipsis: true,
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
              title: t("actions"),
              key: "actions",
              render: (_, record) => (
                <Button
                  size="small"
                  onClick={() => openAttendanceLogDetails(record)}
                >
                  {t("view")}
                </Button>
              ),
            },
          ]}
        />
      </Card>

      <Card className="mt-6" title={t("journalTrafficTitle")}>
        {!journalAnalytics ? (
          <Typography.Text type="secondary">{t("noData")}</Typography.Text>
        ) : (
          <>
            <Row gutter={[16, 16]}>
              <Col xs={24} md={8}>
                <Card size="small" title={t("journalTotalEntriesTitle")}>
                  <Statistic value={journalAnalytics.summary.total_entries} />
                </Card>
              </Col>
              <Col xs={24} md={8}>
                <Card size="small" title={t("journalEstimatedUsersTitle")}>
                  <Statistic
                    value={journalAnalytics.summary.total_estimated_users}
                  />
                </Card>
              </Col>
              <Col xs={24} md={8}>
                <Card size="small" title={t("journalPeakWindowTitle")}>
                  <Typography.Text>
                    {journalAnalytics.summary.peak_day || "-"} /{" "}
                    {journalAnalytics.summary.peak_hour || "-"}
                  </Typography.Text>
                </Card>
              </Col>
            </Row>

            <Row gutter={[16, 16]} className="mt-2">
              <Col xs={24} xl={12}>
                <Card size="small" title={t("journalByDayTitle")}>
                  <EChart option={dayBarOption} height={300} />
                </Card>
              </Col>
              <Col xs={24} xl={12}>
                <Card size="small" title={t("journalByHourTitle")}>
                  <EChart option={hourLineOption} height={300} />
                </Card>
              </Col>
            </Row>

            <Row gutter={[16, 16]} className="mt-2">
              <Col xs={24} xl={14}>
                <Card size="small" title={t("journalDayTimeBarTitle")}>
                  <EChart option={dayTimeBarOption} height={340} />
                </Card>
              </Col>
              <Col xs={24} xl={10}>
                <Card size="small" title={t("journalDailyTrendTitle")}>
                  <EChart option={dailyLineOption} height={340} />
                </Card>
              </Col>
            </Row>

            <Row gutter={[16, 16]} className="mt-2">
              <Col xs={24} xl={16}>
                <Card size="small" title={t("journalByLibrarianTitle")}>
                  <EChart option={librarianBarOption} height={320} />
                </Card>
              </Col>
              <Col xs={24} xl={8}>
                <Card size="small" title={t("journalInferenceTitle")}>
                  <div className="text-sm space-y-1">
                    {/* <div className="flex justify-between">
                      <span>{t("journalKeywordMatchedTitle")}</span>
                      <span>
                        {journalAnalytics.summary.keyword_matched_entries}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>{t("journalFallbackMatchedTitle")}</span>
                      <span>
                        {journalAnalytics.summary.numeric_fallback_entries}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>{t("journalZeroMatchedTitle")}</span>
                      <span>
                        {journalAnalytics.summary.zero_metric_entries}
                      </span>
                    </div> */}
                    <div className="mt-3">
                      <div className="font-medium">
                        {t("journalTopTimeSlotsTitle")}
                      </div>
                      {(journalAnalytics.top_time_slots || [])
                        .slice(0, 8)
                        .map((slot) => (
                          <div key={slot.slot} className="flex justify-between">
                            <span>{slot.slot}</span>
                            <span>{slot.user_count}</span>
                          </div>
                        ))}
                    </div>
                  </div>
                </Card>
              </Col>
            </Row>

            <Typography.Text type="secondary" className="mt-3 block">
              {t("journalChartCdnNote")}
            </Typography.Text>
          </>
        )}
      </Card>

      <Modal
        title={t("attendanceLogDetailsTitle")}
        open={attendanceLogDetailsOpen}
        footer={null}
        onCancel={() => {
          setAttendanceLogDetailsOpen(false);
          setViewingAttendanceLog(null);
        }}
      >
        {viewingAttendanceLog ? (
          <Space direction="vertical" style={{ width: "100%" }} size="middle">
            <Descriptions column={1} size="small" bordered>
              <Descriptions.Item label={t("countDate")}>
                {viewingAttendanceLog.service_date || "-"}
              </Descriptions.Item>
              <Descriptions.Item label={t("fullName")}>
                {viewingAttendanceLog.user?.full_name || "-"}
              </Descriptions.Item>
              <Descriptions.Item label={t("servingTime")}>
                {viewingAttendanceLog.slot
                  ? `${viewingAttendanceLog.slot.start_time} - ${viewingAttendanceLog.slot.end_time}`
                  : "-"}
              </Descriptions.Item>
              <Descriptions.Item label={t("serviceEvents")}>
                <Typography.Paragraph
                  style={{ marginBottom: 0, whiteSpace: "pre-wrap" }}
                >
                  {viewingAttendanceLog.service_events || "-"}
                </Typography.Paragraph>
              </Descriptions.Item>
              <Descriptions.Item label={t("notes")}>
                <Typography.Paragraph
                  style={{ marginBottom: 0, whiteSpace: "pre-wrap" }}
                >
                  {viewingAttendanceLog.notes || "-"}
                </Typography.Paragraph>
              </Descriptions.Item>
            </Descriptions>
          </Space>
        ) : null}
      </Modal>
    </div>
  );
};
