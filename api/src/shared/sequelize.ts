import { Sequelize } from "sequelize";
import config from "../config/db.config";
import { DBLogger } from "../utils/loggers/winston";

console.log({ config });

const sequelize = new Sequelize(config.DB, config.USER, config.PASSWORD, {
  host: config.HOST,
  dialect: "postgres",
  port: config.DB_PORT,
  ...config.pool,
  // password: "root",

  dialectOptions: { decimalNumbers: true },
  logging: DBLogger,
});

export default sequelize;
