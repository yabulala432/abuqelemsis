export const Messages = {
	/**
	 * General Error Messages
	 */
	ADMIN_NOT_FOUND: "Admin not found",
	NOT_IMPLEMENTED_ERROR: "Not Implemented!",
	SERVICE_UNAVAILABLE_ERROR: "Service Unavailable!",
	FORBIDDEN_ERROR: "Authorization Failure: You're not allowed!",
	INTERNAL_SERVER_ERROR: "Internal Error: Something went wrong!",
	UNAUTHORIZED_ERROR: "Authorization Failure: You're not authorized!",

	FILES_NOT_VALID: "File format not valid",

	LOGIN_FAILED_INVALID_CREDENTIALS: "Login failed: Invalid email or password.",
	ACCOUNT_LOCKED:
		"Account locked due to too many failed attempts. Please try again in an hour.",
	USER_NOT_FOUND: "Authentication failed: User not found.",
	INVALID_TOKEN_PAYLOAD: "Authentication failed: Invalid token payload.",
};

export const ErrorCodes = {
	BAD_INPUT_ERROR: 400,
	UNAUTHORIZED_ERROR: 401,
	FORBIDDEN_ERROR: 403,
	NOT_FOUND_ERROR: 404,
	INTERNAL_SERVER_ERROR: 500,
};
