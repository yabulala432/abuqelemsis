import app from "./app";
import logger from "./utils/loggers/winston";
import config from "./config/api.config";
import { bootstrap } from "./bootstrap";

async function startServer() {
  try {
    await bootstrap();

    app.listen(config.PORT, "0.0.0.0", () => {
      logger.info(`🚀 Server running on http://0.0.0.0:${config.PORT}`);
    });
  } catch (error) {
    logger.error("❌ Failed to start server: ", error);
    process.exit(1);
  }
}

startServer();

