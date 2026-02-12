import { NextFunction, Request, Response } from "express";
import logger from "../utils/loggers/winston";
import dayjs from "dayjs";
import { HttpError } from "../errors/errors";

export const errorHandler = (
	err: any,
	_req: Request,
	res: Response,
	next: NextFunction
) => {
	let statusCode = 500;
	let message = "Internal Server Error";
	let errors: string[] = [];
	let stack: string | undefined;

	if (err instanceof HttpError) {
		statusCode = err.statusCode;
		message = err.message;
		if (!err.isOperational) {
			logger.error(`Critical Non-Operational Error: ${err.message}`, {
				timestamp: dayjs().toISOString(),
				stack: err.stack,
				details: err,
			});
			message = "Internal Server Error";
			statusCode = 500;
		} else {
			logger.warn(`Operational Error (${statusCode}): ${err.message}`, {
				timestamp: dayjs().toISOString(),
				details: err,
			});
		}
	} else if (err instanceof Error) {
		message = err.message || message;
		logger.error(`Unhandled System Error: ${err.message}`, {
			timestamp: dayjs().toISOString(),
			stack: err.stack,
			details: err,
		});
	} else {
		logger.error(`Unexpected Error Type: ${err}`, {
			timestamp: dayjs().toISOString(),
			details: err,
		});
	}

	if (err.errors && Array.isArray(err.errors)) {
		errors = err.errors
			.map((e: any) => e.msg || e.message || e.error)
			.filter(Boolean);
	} else if (message && statusCode !== 500) {
		errors.push(message);
	}

	if (process.env.NODE_ENV !== "production") {
		stack = err.stack;
	}

	res.status(statusCode).json({
		timestamp: dayjs().toISOString(),
		message:
			statusCode === 500
				? "An unexpected error occurred. Please try again later."
				: message,
		errors: errors.length > 0 ? errors : [message],
		code: statusCode,
		...(stack && { stack }),
	});
};
