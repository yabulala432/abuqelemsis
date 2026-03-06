import pg from "pg";
pg.types.setTypeParser(1700, (val) => parseFloat(val)); // NUMERIC/DECIMAL
import dotenv from "dotenv";
dotenv.config();
import app from "./app";
import logger from "./utils/loggers/winston";
import config from "./config/api.config";
import initializeDB from "./utils/database/sequelize";
import { loadModels, setupAssociations } from "./modules";
import sequelize from "./shared/sequelize";

async function startServer() {
  try {
    await initializeDB();
    logger.info("✅ Database connected successfully." + config.NODE_ENV);

    loadModels();

    setupAssociations();

    await sequelize.sync({ alter: true });

    logger.info("✅ Database models synchronized successfully.");

    app.listen(config.PORT, "0.0.0.0", () => {
      logger.info(`🚀 Server running on http://0.0.0.0:${config.PORT}`);
    });
  } catch (error) {
    logger.error("❌ Failed to start server: ", error);
    process.exit(1);
  }
}

startServer();
