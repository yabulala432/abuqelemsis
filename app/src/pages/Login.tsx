import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Form, Input, Button, Card, message } from "antd";
import { LockOutlined, MailOutlined } from "@ant-design/icons";
import { authService } from "../services/auth.service";
import { useAppSettings } from "../contexts/AppSettingsContext";

export const Login = () => {
  const { t } = useAppSettings();
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const onFinish = async (values: { email: string; password: string }) => {
    setLoading(true);
    try {
      const response = await authService.login(values.email, values.password);
      authService.setToken(response.token);
      message.success(t("loginSuccess"));
      navigate("/dashboard");
    } catch (error) {
      message.error(error instanceof Error ? error.message : t("loginFailed"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-md shadow-lg">
        <div className="text-center mb-8">
          <img
            src="/abuqelemsis_logo.png"
            alt="Logo"
            className="w-32 h-32 mx-auto mb-4"
          />
          <h1 className="text-3xl font-bold mb-2">{t("loginTitle")}</h1>
          <p className="text-gray-600">{t("adminPortal")}</p>
        </div>

        <Form name="login" onFinish={onFinish} layout="vertical" size="large">
          <Form.Item
            name="email"
            rules={[
              { required: true, message: t("inputYourEmail") },
              { type: "email", message: t("enterValidEmail") },
            ]}
          >
            <Input
              prefix={<MailOutlined />}
              placeholder={t("inputEmail")}
              autoComplete="email"
            />
          </Form.Item>

          <Form.Item
            name="password"
            rules={[{ required: true, message: t("inputYourPassword") }]}
          >
            <Input.Password
              prefix={<LockOutlined />}
              placeholder={t("inputPassword")}
              autoComplete="current-password"
            />
          </Form.Item>

          <Form.Item>
            <Button
              type="primary"
              htmlType="submit"
              loading={loading}
              block
              className="h-10"
            >
              {t("signIn")}
            </Button>
          </Form.Item>
        </Form>
      </Card>
    </div>
  );
};
