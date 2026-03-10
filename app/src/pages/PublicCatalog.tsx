import { useEffect, useMemo, useState } from "react";
import { Card, Input, Select, Table, Typography, message } from "antd";
import type { ColumnsType, TablePaginationConfig } from "antd/es/table";
import { apiService } from "../services/api.service";
import type { BookWithRelations, Section } from "../types/entities";
import type { Content } from "../types/entities";
import { useAppSettings } from "../contexts/AppSettingsContext";

type Row = BookWithRelations;

export const PublicCatalog = () => {
  const { t } = useAppSettings();

  const [sections, setSections] = useState<Section[]>([]);
  const [loadingSections, setLoadingSections] = useState(false);

  const [contents, setContents] = useState<Content[]>([]);
  const [loadingContents, setLoadingContents] = useState(false);

  const [sectionId, setSectionId] = useState<string | undefined>(undefined);
  const [contentId, setContentId] = useState<string | undefined>(undefined);
  const [search, setSearch] = useState("");

  const [rows, setRows] = useState<Row[]>([]);
  const [loadingBooks, setLoadingBooks] = useState(false);
  const [pagination, setPagination] = useState<{
    page: number;
    limit: number;
    total: number;
  }>({ page: 1, limit: 20, total: 0 });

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

  const loadBooks = async (next?: Partial<{ page: number; limit: number; sectionId?: string; search: string }>) => {
    const nextSectionId = next?.sectionId ?? sectionId;
    if (!nextSectionId) {
      setRows([]);
      setPagination((prev) => ({ ...prev, total: 0, page: 1 }));
      return;
    }

    const page = next?.page ?? pagination.page;
    const limit = next?.limit ?? pagination.limit;
    const query = next?.search ?? search;

    setLoadingBooks(true);
    try {
      const response = await apiService.getPublicBooksPaged(page, limit, {
        section_id: nextSectionId,
        content_id: contentId,
        search: query || undefined,
        sort_by: "title",
        sort_order: "asc",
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
    () => sections.map((section) => ({ value: section.id, label: section.name })),
    [sections],
  );

  const contentOptions = useMemo(
    () => contents.map((content) => ({ value: content.id, label: content.name })),
    [contents],
  );

  const columns = useMemo<ColumnsType<Row>>(
    () => [
      { title: t("code"), dataIndex: "code", key: "code", width: 140 },
      { title: t("title"), dataIndex: "title", key: "title" },
      {
        title: t("author"),
        dataIndex: "author",
        key: "author",
        width: 220,
        render: (value: string | null) => value || "-",
      },
    ],
    [t],
  );

  const handleTableChange = (nextPagination: TablePaginationConfig) => {
    void loadBooks({
      page: nextPagination.current || 1,
      limit: nextPagination.pageSize || pagination.limit,
    });
  };

  return (
    <div className="max-w-5xl mx-auto p-4 md:p-8">
      <div className="mb-4">
        <Typography.Title level={2} style={{ marginBottom: 0 }}>
          {t("publicCatalogTitle")}
        </Typography.Title>
        <Typography.Text type="secondary">{t("publicCatalogSubtitle")}</Typography.Text>
      </div>

      <Card>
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
                if (!value) {
                  setContentId(undefined);
                }
                setPagination((prev) => ({ ...prev, page: 1 }));
                void loadBooks({ page: 1, sectionId: value || undefined });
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
                setPagination((prev) => ({ ...prev, page: 1 }));
                void loadBooks({ page: 1 });
              }}
              style={{ width: "100%" }}
              disabled={!sectionId}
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
                setPagination((prev) => ({ ...prev, page: 1 }));
                void loadBooks({ page: 1, search: value });
              }}
              disabled={!sectionId}
            />
          </div>
        </div>
      </Card>

      <Card className="mt-4">
        {!sectionId ? (
          <Typography.Text type="secondary">{t("publicCatalogSelectSectionToView")}</Typography.Text>
        ) : (
          <Table
            rowKey="id"
            loading={loadingBooks}
            columns={columns}
            dataSource={rows}
            onChange={handleTableChange}
            pagination={{
              current: pagination.page,
              pageSize: pagination.limit,
              total: pagination.total,
              showSizeChanger: true,
            }}
          />
        )}
      </Card>
    </div>
  );
};
