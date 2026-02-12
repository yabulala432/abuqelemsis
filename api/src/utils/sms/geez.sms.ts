import axios from "axios";
import config from "../../config/sms.config";
import apiConfig from "../../config/api.config";
import logger from "../loggers/winston";

export const sendSMS = async (phone: string, message: string) => {
	const recipient = phone.replace("+", "");

	if (apiConfig.NODE_ENV === "development") {
		logger.info(
			`[DEVELOPMENT MODE] SMS would have been sent to ${recipient} with message: "${message}"`
		);
		return Promise.resolve("SMS simulated successfully in development mode.");
	}

	try {
		const params = {
			token: config.API_TOKEN,
			phone: recipient,
			msg: message,
			shortcode_id: config.SHORT_CODE,
		};

		const response = await axios.get(config.SMS_URL, { params });

		if (!response.data.error) {
			logger.info(
				`SMS sent successfully to ${recipient}: ${response.data.msg}`
			);
			return Promise.resolve(response.data.msg);
		} else {
			logger.error(`SMS API error for ${recipient}:`, response.data);
			console.error("SMS API error:", response.data);
			return Promise.reject(
				new Error(response.data.msg || "Failed to send SMS")
			);
		}
	} catch (error: any) {
		logger.error("SMS sending error:", error.response?.data || error);
		console.error("SMS sending error:", error.response?.data || error);
		return Promise.reject(error);
	}
};
