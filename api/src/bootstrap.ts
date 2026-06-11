import pg from "pg";
pg.types.setTypeParser(1700, (val) => parseFloat(val)); // NUMERIC/DECIMAL

import dotenv from "dotenv";
dotenv.config();

import logger from "./utils/loggers/winston";
import initializeDB from "./utils/database/sequelize";
import { loadModels, setupAssociations } from "./modules";

let bootstrapPromise: Promise<void> | null = null;

export function bootstrap() {
  if (bootstrapPromise) return bootstrapPromise;

  bootstrapPromise = (async () => {
    loadModels();
    setupAssociations();

    await initializeDB();
    logger.info("✅ Database ready.");
  })();

  return bootstrapPromise;
}

