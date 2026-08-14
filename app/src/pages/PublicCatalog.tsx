import { useEffect, useMemo, useRef, useState } from "react";
import {
  Button,
  Card,
  Grid,
  Input,
  Modal,
  Pagination,
  Select,
  Switch,
  Table,
  Tag,
  Typography,
  message,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import type {
  SorterResult,
  TablePaginationConfig,
} from "antd/es/table/interface";
import { apiService } from "../services/api.service";
import type { BookWithRelations, Section } from "../types/entities";
import type { Content } from "../types/entities";
import { useAppSettings } from "../contexts/AppSettingsContext";

type Row = BookWithRelations;

export const PublicCatalog = () => {
  const { language, setLanguage, themeMode, setThemeMode, t } =
    useAppSettings();

  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;

  const [sections, setSections] = useState<Section[]>([]);
  const [loadingSections, setLoadingSections] = useState(false);

  const [contents, setContents] = useState<Content[]>([]);
  const [loadingContents, setLoadingContents] = useState(false);

  const [sectionId, setSectionId] = useState<string | undefined>(undefined);
  const [contentId, setContentId] = useState<string | undefined>(undefined);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<string>("code");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");

  const [rows, setRows] = useState<Row[]>([]);
  const [loadingBooks, setLoadingBooks] = useState(false);
  const [pagination, setPagination] = useState<{
    page: number;
    limit: number;
    total: number;
  }>({ page: 1, limit: 20, total: 0 });

  const mobileScrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [rulesModalOpen, setRulesModalOpen] = useState(false);

  useEffect(() => {
    void loadSections();
    void loadContents();
  }, []);

  const loadSections = async () => {
    setLoadingSections(true);
    try {
      const data = await apiService.getPublicSections();
      setSections(data);
    } catch {
      setSections([]);
      message.error(t("failedLoadLookups"));
    } finally {
      setLoadingSections(false);
    }
  };

  const loadContents = async () => {
    setLoadingContents(true);
    try {
      const data = await apiService.getPublicContents();
      setContents(data);
    } catch {
      setContents([]);
      message.error(t("failedLoadLookups"));
    } finally {
      setLoadingContents(false);
    }
  };

  const loadBooks = async (
    next?: Partial<{
      page: number;
      limit: number;
      sectionId?: string;
      contentId?: string;
      search: string;
      sortBy: string;
      sortOrder: "asc" | "desc";
    }>,
  ) => {
    const nextSectionId = next?.sectionId ?? sectionId;
    const nextContentId = next?.contentId ?? contentId;
    const nextSearch = next?.search ?? search;
    const nextSortBy = next?.sortBy ?? sortBy;
    const nextSortOrder = next?.sortOrder ?? sortOrder;

    if (!nextSectionId && !nextContentId && !nextSearch.trim()) {
      setRows([]);
      setPagination((prev) => ({ ...prev, total: 0, page: 1 }));
      return;
    }

    const page = next?.page ?? pagination.page;
    const limit = next?.limit ?? pagination.limit;

    setLoadingBooks(true);
    try {
      const response = await apiService.getPublicBooksPaged(page, limit, {
        section_id: nextSectionId,
        content_id: nextContentId,
        search: nextSearch.trim() || undefined,
        sort_by: nextSortBy,
        sort_order: nextSortOrder,
      });
      setRows(response.data);
      setPagination({
        page: response.pagination.page,
        limit: response.pagination.limit,
        total: response.pagination.total,
      });
    } catch {
      setRows([]);
      setPagination((prev) => ({ ...prev, total: 0 }));
      message.error(t("failedLoadBooks"));
    } finally {
      setLoadingBooks(false);
    }
  };

  const sectionOptions = useMemo(
    () =>
      sections.map((section) => ({ value: section.id, label: section.name })),
    [sections],
  );

  const contentOptions = useMemo(
    () =>
      contents.map((content) => ({ value: content.id, label: content.name })),
    [contents],
  );

  const columns = useMemo<ColumnsType<Row>>(() => {
    const orderFor = (columnKey: string) => {
      if (sortBy !== columnKey) return null;
      return sortOrder === "desc" ? "descend" : "ascend";
    };

    return [
      {
        title: t("code"),
        dataIndex: "code",
        key: "code",
        width: isMobile ? 110 : 140,
        sorter: true,
        sortOrder: orderFor("code"),
      },
      {
        title: t("title"),
        dataIndex: "title",
        key: "title",
        sorter: true,
        sortOrder: orderFor("title"),
      },
      {
        title: t("author"),
        dataIndex: "author",
        key: "author",
        width: 220,
        sorter: true,
        sortOrder: orderFor("author"),
        responsive: ["md"],
        render: (value: string | null) => value || "-",
      },
      {
        title: t("availabilityTitle"),
        key: "availability",
        width: 260,
        responsive: ["md"],
        render: (_: unknown, record) => {
          const availability = record.availability;
          if (!availability) return "-";

          const tags = [
            <Tag key="available" color="green">
              {t("availableNowShort")}: {availability.available_now}
            </Tag>,
          ];

          if (availability.borrowed_copies > 0) {
            tags.push(
              <Tag key="borrowed" color="orange">
                {t("borrowedShort")}: {availability.borrowed_copies}
              </Tag>,
            );
          }
          if (availability.on_hold_copies > 0) {
            tags.push(
              <Tag key="hold" color="red">
                {t("onHoldShort")}: {availability.on_hold_copies}
              </Tag>,
            );
          }
          if (availability.unresolved_incidents > 0) {
            tags.push(
              <Tag key="incidents" color="red">
                {t("unresolvedIncidentsShort")}:{" "}
                {availability.unresolved_incidents}
              </Tag>,
            );
          }
          if (availability.damaged_copies > 0) {
            tags.push(
              <Tag key="damaged" color="volcano">
                {t("damagedShort")}: {availability.damaged_copies}
              </Tag>,
            );
          }
          if (availability.missing_copies > 0) {
            tags.push(
              <Tag key="missing" color="magenta">
                {t("missingShort")}: {availability.missing_copies}
              </Tag>,
            );
          }

          return <div className="flex flex-wrap gap-1">{tags}</div>;
        },
      },
    ];
  }, [t, sortBy, sortOrder, isMobile]);

  const handleTableChange = (
    nextPagination: TablePaginationConfig,
    _filters: Record<string, unknown>,
    sorter: SorterResult<Row> | SorterResult<Row>[],
  ) => {
    const currentSorter = Array.isArray(sorter) ? sorter[0] : sorter;

    let nextSortBy = sortBy;
    let nextSortOrder: "asc" | "desc" = sortOrder;
    if (currentSorter?.order) {
      nextSortBy = String(
        currentSorter.columnKey || currentSorter.field || "code",
      );
      nextSortOrder = currentSorter.order === "descend" ? "desc" : "asc";
    } else {
      nextSortBy = "code";
      nextSortOrder = "asc";
    }

    setSortBy(nextSortBy);
    setSortOrder(nextSortOrder);
    void loadBooks({
      page: nextPagination.current || 1,
      limit: nextPagination.pageSize || pagination.limit,
      sortBy: nextSortBy,
      sortOrder: nextSortOrder,
    });
  };

  const shouldShowTable = Boolean(sectionId || contentId || search.trim());

  return (
    <div className="max-w-5xl mx-auto p-4 md:p-8">
      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        {/* <div>
          <Typography.Title level={4} style={{ marginBottom: 0 }}>
            {t("publicCatalogTitle")}
          </Typography.Title>
          </div> */}
        <div className="flex items-center gap-3">
          <Typography.Text type="secondary">
            {t("publicCatalogSubtitle")}
          </Typography.Text>
          <Button onClick={() => setRulesModalOpen(true)}>
            {t("readersDutyAndRight")}
          </Button>
        </div>

        <div className={isMobile ? "w-full" : undefined}>
          <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-center md:justify-end md:gap-4">
            <div className="flex items-center gap-2 w-full md:w-auto">
              <span className="font-medium">{t("language")}:</span>
              <Select
                value={language}
                onChange={(value) => setLanguage(value as "en" | "am")}
                style={isMobile ? { flex: 1, minWidth: 0 } : { width: 130 }}
                options={[
                  { value: "en", label: t("english") },
                  { value: "am", label: t("amharic") },
                ]}
              />
              {/* </div>

            <div className="flex items-center gap-2 w-full md:w-auto"> */}
              <span className="font-medium">{t("theme")}:</span>
              <Switch
                checked={themeMode === "dark"}
                checkedChildren={t("dark")}
                unCheckedChildren={t("light")}
                onChange={(checked) => setThemeMode(checked ? "dark" : "light")}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="app-main-content p-4 md:p-6 rounded-lg shadow-sm">
        <div
          ref={isMobile ? mobileScrollContainerRef : undefined}
          className={
            isMobile
              ? "max-h-[calc(100vh-220px)] overflow-y-auto pr-1"
              : undefined
          }
        >
          <div
            className={
              isMobile ? "sticky top-0 z-10 bg-inherit pb-3" : undefined
            }
          >
            <Card size={isMobile ? "small" : undefined}>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div>
                  <div className="mb-1 font-medium">{t("filterBySection")}</div>
                  <Select
                    showSearch
                    allowClear
                    optionFilterProp="label"
                    placeholder={t("publicCatalogPickSectionHint")}
                    value={sectionId}
                    loading={loadingSections}
                    options={sectionOptions}
                    onChange={(value) => {
                      setSectionId(value || undefined);
                      setRows([]);
                      setPagination((prev) => ({ ...prev, page: 1 }));
                      void loadBooks({
                        page: 1,
                        sectionId: value || undefined,
                      });
                    }}
                    style={{ width: "100%" }}
                  />
                </div>

                <div>
                  <div className="mb-1 font-medium">{t("filterByContent")}</div>
                  <Select
                    showSearch
                    allowClear
                    optionFilterProp="label"
                    placeholder={t("filterByContent")}
                    value={contentId}
                    loading={loadingContents}
                    options={contentOptions}
                    onChange={(value) => {
                      setContentId(value || undefined);
                      setRows([]);
                      setPagination((prev) => ({ ...prev, page: 1 }));
                      void loadBooks({
                        page: 1,
                        contentId: value || undefined,
                      });
                    }}
                    style={{ width: "100%" }}
                  />
                </div>

                <div className="md:col-span-2">
                  <div className="mb-1 font-medium">{t("searchBooks")}</div>
                  <Input.Search
                    allowClear
                    placeholder={t("publicCatalogSearchPlaceholder")}
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    onSearch={(value) => {
                      setSearch(value);
                      setRows([]);
                      setPagination((prev) => ({ ...prev, page: 1 }));
                      void loadBooks({ page: 1, search: value });
                    }}
                  />
                </div>
              </div>
            </Card>
          </div>

          <Card
            className={isMobile ? "mt-0" : "mt-4"}
            size={isMobile ? "small" : undefined}
            loading={
              shouldShowTable && isMobile && loadingBooks && rows.length === 0
            }
          >
            {!shouldShowTable ? (
              <Typography.Text type="secondary">
                {t("publicCatalogSelectSectionToView")}
              </Typography.Text>
            ) : isMobile ? (
              <div className="flex flex-col gap-3">
                {rows.length === 0 && !loadingBooks ? (
                  <Typography.Text type="secondary">
                    {t("publicCatalogNoResults")}
                  </Typography.Text>
                ) : (
                  <>
                    {rows.map((row) => (
                      <Card key={row.id} size="small">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <Typography.Text
                              strong
                              className="block"
                              ellipsis={{ tooltip: row.title }}
                            >
                              {row.title}
                            </Typography.Text>
                            <Typography.Text
                              type="secondary"
                              className="block"
                              ellipsis={{ tooltip: row.author || "-" }}
                            >
                              {t("author")}: {row.author || "-"}
                            </Typography.Text>
                          </div>
                          <Tag className="shrink-0">{row.code}</Tag>
                        </div>
                      </Card>
                    ))}

                    {pagination.total > 0 && (
                      <div className="flex justify-center pt-1">
                        <Pagination
                          size="small"
                          current={pagination.page}
                          pageSize={pagination.limit}
                          total={pagination.total}
                          showSizeChanger={false}
                          responsive
                          disabled={loadingBooks}
                          onChange={(page, pageSize) => {
                            mobileScrollContainerRef.current?.scrollTo({
                              top: 0,
                              behavior: "smooth",
                            });
                            void loadBooks({ page, limit: pageSize });
                          }}
                        />
                      </div>
                    )}
                  </>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table
                  rowKey="id"
                  loading={loadingBooks}
                  columns={columns}
                  dataSource={rows}
                  onChange={handleTableChange}
                  size={isMobile ? "small" : "middle"}
                  scroll={{ x: "max-content" }}
                  pagination={{
                    current: pagination.page,
                    pageSize: pagination.limit,
                    total: pagination.total,
                    showSizeChanger: true,
                  }}
                />
              </div>
            )}
          </Card>
        </div>
      </div>
      <Modal
        open={rulesModalOpen}
        onCancel={() => setRulesModalOpen(false)}
        footer={null}
        title={t("readersDutyAndRight")}
        width={600}
      >
        <div style={{ whiteSpace: "pre-line", lineHeight: 1.8 }}>
          {`የአንባቢያን ግዴታ
  ወደ ቤተ መጻሕፍቱ ሲመጡ ማህተም ያለው ማንነትን ሊገልጽ የሚችል መታወቂያ መያዝ አለበት፡፡
  ለአንባያን መጽሐፍ ያልታደሰ መታወቂያ፣ ፓስፖርት እና የነዋሪነት ወረቀት እንዲሁም በሰው መታወቂያ
እና ፓስፖርት መጽሐፍ ማውጣት የተከለከለ ነው፡፡
  በስራ ቦታ፣ በመንጃ ፈቃድ፣ ዓመተ ምህረቱ ያለፈበት ትምህርት ቤት መታወቂያ፣ በኤቲኤም ካርድ፣
 በባንክ ቡክ መጽሐፍ ለአንበቢያን መስጠት ፈጽሞ የተከለከለ ነው፡፡
 ሥርዓተ ቤተ ክርስቲያንን የጠበቀ አለባበስ መልበስ፡፡
 ሌሎች ተጠቃሚዎችን የሚረብሹ ሽታ ያላቸውን ነገሮች ይዞም ሆኖ ተቀብቶ አለመግባት፡፡
 በቤተ-መጽሐፍት ውስጥ እሳት ፈጣሪ፣ ስለት ነገርና ምግብ ነክ ነገርን ይዞ መግባት ፈጽሞ የተከለከለ
ነው፡፡
 በሌሎች ሰዎች መታወቂያ መጠቀም ፈጽሞ የተከለከለ ነው፡፡
 ወደ ቤተ መጻሕፍቱ ሲገቡ ስልክን ድምጽ አልባ ማድረግ ፤ ቤተ መጻሕፍቱ ውስጥ ስልክ ማውራት
ፈጽሞ የተከለከለ ነው፡፡
 ጎን ለጎን ተቀምጦ አለማውራት የቡድን ሥራ መስራት ፈጽሞ የተከለከለ ነው፡፡
 በአንድ መጽሐፍ ከአንድ ሰው በላይ አለመጠቀም፡፡
 መጻሕፍትን እንደ ራስ ንብረት መንከባከብ አለማጠፍ ፣አለማቆሸሽ፣ መጻሕፍት ላይ አስደግፎ አለመጻፍ
እና ፎቶ አለማንሳት፡፡
 የቤተ መጻሕፍቱን ወንበሮች ከቦታ ቦታ አለማንቀሳቀስ ተጠቅመው ሲጨርሱ እንደነበረው መመለስ፡፡
 ከመጻሕፍቱ ላይ ምንም ነገር አለመገንጠል፡፡
 የቤተ መጻሕፍቱን ንጽሕና መጠበቅ ቆሻሻን በተዘጋጀው ቦታ ብቻ መጣል፡፡
 የትኛውንም የቤተ መጻሕፍቱን መገልገያ ንብረት ወደ ውጪ ይዞ መውጣት የተከለከለ ነው፡፡
 በአንድ ጊዜ ከመጽሐፍ ቅዱስ በስተቀር ሌላ ሁለት መጻሕፍት ይዞ አለመጠቀም፡፡

የአንባቢያን መብት
 በቤተ-መጽሐፍቱ የሚገኙ ለንባብ አገልግሎት የወጡ መጽሐፍት፣ መጽሔቶች እና የህትመት ውጤቶች
በነጻ የመጠቀም መብት አለው፡፡
 የቤተ-መጻሕፍቱን መጻሕፍት በታደሰ የቀበሌ መታወቂያ፣ ፓስፖርት እና የነዋሪነት ወረቀት ውጪ
በመያዝ መገልገል ይችላሉ፡፡
 በአገልግሎት አሰጣጡ ላይ የተሰማቸውን አስተያየት የመስጠት መብት አለው፡፡
 ቤተ-መጻሕፍቱ እንዲካፈሉ በሚጠራቸው መርሃ ግብሮች ላይ የመገኘት መብት አለው፡፡
 ቤተ-መጻሕፍቱን በንብረት፣ በመጽሐፍ እና በገንዘብ ድጋፍ የማድረግ መብት አለው፡፡
`}
        </div>
      </Modal>
    </div>
  );
};
