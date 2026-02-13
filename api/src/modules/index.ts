import { Model } from "sequelize";
import sequelize from "../shared/sequelize";
import path from "path";
import fs from "fs";
import logger from "../utils/loggers/winston";

import RefreshTokenFactory, { RefreshToken } from "./auth/refresh-token.modal";

interface Models {
	[key: string]: typeof Model;
}

const models: Models = {};

export function loadModels() {
	const modelsDir = path.join(__dirname, "..", "modules");
	RefreshTokenFactory(sequelize);
	const skippedModules = new Set(["subject", "category"]);

	fs.readdirSync(modelsDir).forEach((dir) => {
		const moduleDirPath = path.join(modelsDir, dir);

		// Skip if not a directory
		if (!fs.statSync(moduleDirPath).isDirectory()) return;
		if (skippedModules.has(dir)) return;

		fs.readdirSync(moduleDirPath)
			.filter(
				(file) => file.endsWith(".model.ts") || file.endsWith(".model.js")
			)
			.forEach((file) => {
				const modelFilePath = path.join(moduleDirPath, file);

				try {
					const modelModule = require(modelFilePath);
					const modelInitializer = modelModule.default;

					if (typeof modelInitializer === "function") {
						const initializedModel = modelInitializer(sequelize);

						if (
							initializedModel &&
							initializedModel.prototype instanceof Model
						) {
							models[initializedModel.name] = initializedModel;
							logger.info(
								`✅ Loaded model: ${initializedModel.name} from ${modelFilePath}`
							);
						} else {
							logger.warn(
								`⚠️ Skipped: ${modelFilePath} - Not a valid Sequelize Model subclass`
							);
						}
					} else {
						logger.warn(
							`⚠️ Skipped: ${modelFilePath} - Default export is not a function`
						);
					}
				} catch (error) {
					logger.error(`❌ Error loading model from ${modelFilePath}:`, error);
				}
			});
	});

	logger.info("All loaded models:", Object.keys(models));
}

export function setupAssociations() {
	Object.values(models).forEach((model: any) => {
		if (typeof model.associate === "function") {
			try {
				logger.debug(`Calling associate for model: ${model.name}`);

				model.associate(models);
			} catch (error) {
				logger.error(
					`❌ Error setting up association for model ${model.name}:`,
					error
				);
				throw error;
			}
		}
	});
	logger.info("✅ Model associations set up successfully.");
}

export { models };
