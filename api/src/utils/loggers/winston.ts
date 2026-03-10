import { createLogger, transports, format } from "winston";
import DailyRotateFile from "winston-daily-rotate-file";
import config from "../../config/logger.config";

const isVercel =
	!!process.env.VERCEL ||
	!!process.env.VERCEL_ENV ||
	typeof process.env.NOW_REGION === "string";
const isServerless = isVercel || typeof process.env.AWS_LAMBDA_FUNCTION_NAME === "string";
const enableFileTransports = !isServerless && process.env.LOG_TO_FILES !== "0";

const loggerTransports: any[] = [
	new transports.Console({
		level: "debug",
		format: !isServerless
			? format.combine(
					format.colorize(),
					format.printf(({ level, message, timestamp, ...meta }) => {
						return `${timestamp} [${level}]: ${message} ${
							Object.keys(meta).length ? JSON.stringify(meta, null, 2) : ""
						}`;
					})
				)
			: undefined,
	}),
];

if (enableFileTransports) {
	try {
		loggerTransports.push(
			new DailyRotateFile({
				filename: "./logs/error-%DATE%.log",
				datePattern: "YYYY-MM-DD",
				level: "error",
				zippedArchive: true,
				maxSize: "20m",
				maxFiles: "30d",
			}),
			new DailyRotateFile({
				filename: "./logs/info-%DATE%.log",
				datePattern: "YYYY-MM-DD",
				level: "info",
				zippedArchive: true,
				maxSize: "20m",
				maxFiles: "30d",
			})
		);
	} catch {
		// If the filesystem is read-only (common in serverless), fall back to console-only logging.
	}
}

const logger = createLogger({
	level: "info",
	silent: config.winston.silent,
	format: format.combine(
		format.timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
		format.errors({ stack: true }),
		format.splat(),
		format.json()
	),
	transports: loggerTransports,
});

export const DBLogger = (msg: string, options?: any) => {
	const clean = msg.replace("Executing (default):", "").trim();
	if (/INFORMATION_SCHEMA|PRAGMA/i.test(clean)) return;

	// Try to get bind or replacements params
	let paramStr = "";
	if (options) {
		if (options.bind) {
			paramStr = ` | bind params: ${JSON.stringify(options.bind)}`;
		} else if (options.replacements) {
			paramStr = ` | replacements: ${JSON.stringify(options.replacements)}`;
		}
	}

	const selectMatch = clean.match(/^SELECT .* FROM [`"]?([^."` ]+)["` ]?/i);
	const insertMatch = clean.match(/^INSERT INTO [`"]?([^."` ]+)["` ]?/i);
	const updateMatch = clean.match(/^UPDATE [`"]?([^."` ]+)["` ]?/i);
	const deleteMatch = clean.match(/^DELETE FROM [`"]?([^."` ]+)["` ]?/i);
	const createTableMatch = clean.match(/^CREATE TABLE [`"]?([^."` ]+)["` ]?/i);
	const alterTableMatch = clean.match(/^ALTER TABLE [`"]?([^."` ]+)["` ]?/i);
	const dropTableMatch = clean.match(
		/^DROP TABLE (IF EXISTS )?[`"]?([^."` ]+)["` ]?/i
	);
	const showTablesMatch = clean.match(/^SHOW TABLES/i);

	if (createTableMatch) {
		logger.info(`[DB] CREATE TABLE → ${createTableMatch[1]}${paramStr}`);
	} else if (alterTableMatch) {
		logger.info(`[DB] ALTER TABLE → ${alterTableMatch[1]}${paramStr}`);
	} else if (dropTableMatch) {
		logger.warn(
			`[DB] DROP TABLE → ${dropTableMatch[2] || dropTableMatch[1]}${paramStr}`
		);
	} else if (selectMatch) {
		logger.debug(`[DB] SELECT → ${selectMatch[1]}${paramStr}`);
	} else if (insertMatch) {
		logger.debug(`[DB] INSERT → ${insertMatch[1]}${paramStr}`);
	} else if (updateMatch) {
		logger.debug(`[DB] UPDATE → ${updateMatch[1]}${paramStr}`);
	} else if (deleteMatch) {
		logger.debug(`[DB] DELETE → ${deleteMatch[1]}${paramStr}`);
	} else if (showTablesMatch) {
		logger.debug(`[DB] SHOW TABLES${paramStr}`);
	}
};

export default logger;
