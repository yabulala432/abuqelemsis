export class HttpError extends Error {
	public statusCode: number;
	public isOperational: boolean;

	constructor(
		statusCode: number,
		message: string,
		isOperational: boolean = true
	) {
		super(message);
		this.statusCode = statusCode;
		this.isOperational = isOperational;

		Object.setPrototypeOf(this, HttpError.prototype);
	}
}

export class BadRequestError extends HttpError {
	constructor(message: string = "Bad Request") {
		super(400, message);
	}
}

export class UnauthorizedError extends HttpError {
	constructor(message: string = "Unauthorized") {
		super(401, message);
	}
}

export class ForbiddenError extends HttpError {
	constructor(message: string = "Forbidden") {
		super(403, message);
	}
}

export class NotFoundError extends HttpError {
	constructor(message: string = "Not Found") {
		super(404, message);
	}
}

export class InternalServerError extends HttpError {
	constructor(
		message: string = "Internal Server Error",
		isOperational: boolean = false
	) {
		super(500, message, isOperational);
	}
}
