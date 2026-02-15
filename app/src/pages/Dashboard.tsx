import { useEffect, useState } from 'react';
import { Card, Row, Col, Statistic, Spin } from 'antd';
import {
  BookOutlined,
  TagsOutlined,
  ReadOutlined,
  UserOutlined,
  CopyOutlined,
} from '@ant-design/icons';
import { apiService } from '../services/api.service';
import type { DashboardStats } from '../types/entities';
import { useAppSettings } from '../contexts/AppSettingsContext';

export const Dashboard = () => {
  const { t } = useAppSettings();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    try {
      const data = await apiService.getDashboardStats();
      setStats(data);
    } catch (error) {
      console.error('Failed to load stats:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">{t('dashboardTitle')}</h1>
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title={t('totalBooks')}
              value={stats?.totalBooks || 0}
              prefix={<BookOutlined className="text-blue-500" />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title={t('totalSections')}
              value={stats?.totalSections || 0}
              prefix={<TagsOutlined className="text-green-500" />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title={t('totalContents')}
              value={stats?.totalContents || 0}
              prefix={<ReadOutlined className="text-orange-500" />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title={t('totalCopies')}
              value={stats?.totalCopies || 0}
              prefix={<CopyOutlined className="text-purple-500" />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title={t('totalAdmins')}
              value={stats?.totalAdmins || 0}
              prefix={<UserOutlined className="text-gray-500" />}
            />
          </Card>
        </Col>
      </Row>
    </div>
  );
};
