import sequelize from "../../shared/sequelize";
import logger from "../loggers/winston";

export default async function initializeDB() {
	try {
		logger.info("Attempting to authenticate database connection...");
		await sequelize.authenticate();
		logger.info("✅ Database connection authenticated successfully.");

		logger.info(
			"Attempting to synchronize models with database (creating/updating tables)..."
		);
		await sequelize.sync({ alter: true });
		logger.info(
			"✅ Database models synchronized successfully (tables created/updated)."
		);
	} catch (err) {
		logger.error("❌ DB connection or synchronization error:", err);
		logger.error(
			"Please ensure your database server is running and accessible, and credentials are correct."
		);
		throw err;
	}
}
