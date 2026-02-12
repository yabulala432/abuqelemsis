import bcrypt from "bcryptjs";
import config from "../../config/api.config";
export const generateRandomStr = (len: number = 10) => {
	const characters =
		"abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
	let result = "";
	let charactersLength = characters.length;
	for (var i = 0; i < len; i++) {
		result += characters.charAt(Math.floor(Math.random() * charactersLength));
	}
	return result;
};

export const hashPassword = async (password: string) =>
	bcrypt.hash(password, config.BCRYPT_SALT_ROUNDS);

interface NormalizePhoneResult {
	success: boolean;
	normalizedPhone?: string;
	error?: string;
}

export const normalizeEthiopianPhoneNumber = (
	phoneNumber: string
): NormalizePhoneResult => {
	let normalizedPhone = phoneNumber.replace(/[^\d+]/g, "");

	if (normalizedPhone.indexOf("+") !== normalizedPhone.lastIndexOf("+")) {
		return {
			success: false,
			error: "Invalid phone number format. Contains multiple '+' signs.",
		};
	}

	const EXPECTED_FULL_LENGTH = 13;
	const ETHIOPIAN_COUNTRY_CODE = "+251";
	const ETHIOPIAN_COUNTRY_CODE_WITHOUT_PLUS = "251";

	if (normalizedPhone.startsWith(ETHIOPIAN_COUNTRY_CODE)) {
		if (normalizedPhone.length !== EXPECTED_FULL_LENGTH) {
			return {
				success: false,
				error: "Phone number must be 9 digits after the country code.",
			};
		}
	} else if (normalizedPhone.startsWith(ETHIOPIAN_COUNTRY_CODE_WITHOUT_PLUS)) {
		normalizedPhone = "+" + normalizedPhone;
		if (normalizedPhone.length !== EXPECTED_FULL_LENGTH) {
			return {
				success: false,
				error: "Phone number must be 9 digits after the country code.",
			};
		}
	} else if (normalizedPhone.startsWith("0")) {
		if (normalizedPhone.length !== 10) {
			return {
				success: false,
				error: "Phone number must be 10 digits when starting with 0.",
			};
		}
		normalizedPhone = ETHIOPIAN_COUNTRY_CODE + normalizedPhone.slice(1);
	} else if (
		normalizedPhone.length === 9 &&
		(normalizedPhone.startsWith("9") || normalizedPhone.startsWith("7"))
	) {
		normalizedPhone = ETHIOPIAN_COUNTRY_CODE + normalizedPhone;
	} else {
		return {
			success: false,
			error:
				"Invalid phone number format. Must be a valid Ethiopian phone number.",
		};
	}

	if (normalizedPhone.length !== EXPECTED_FULL_LENGTH) {
		return {
			success: false,
			error: "Invalid phone number length after normalization.",
		};
	}

	return {
		success: true,
		normalizedPhone,
	};
};

export const generateOTP = () => {
	return Math.floor(1000 + Math.random() * 9000).toString();
};
