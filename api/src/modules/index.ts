import { Model, ModelStatic } from "sequelize";
import sequelize from "../shared/sequelize";
import logger from "../utils/loggers/winston";

import RefreshTokenFactory from "./auth/refresh-token.modal";
import BookFactory from "./book/book.model";
import BookContentFactory from "./book-content/book-content.model";
import BookCopyFactory from "./book-copy/book-copy.model";
import ContentFactory from "./content/content.model";
import InventoryCountItemFactory from "./inventory-count/inventory-count-item.model";
import InventoryCountFactory from "./inventory-count/inventory-count.model";
import BookIncidentFactory from "./lending/book-incident.model";
import BookLoanFactory from "./lending/book-loan.model";
import BorrowerFactory from "./lending/borrower.model";
import AttendanceLogFactory from "./librarian-journal/attendance-log.model";
import AttendanceSlotFactory from "./librarian-journal/attendance-slot.model";
import AttendanceTemplateFactory from "./librarian-journal/attendance-template.model";
import JournalEntryFactory from "./librarian-journal/journal-entry.model";
import JournalFieldFactory from "./librarian-journal/journal-field.model";
import JournalTemplateFactory from "./librarian-journal/journal-template.model";
import SectionFactory from "./section/section.model";
import UserFactory from "./user/user.model";

interface Models {
	[key: string]: ModelStatic<Model>;
}

const models: Models = {};

export function loadModels() {
	if (Object.keys(models).length) return;

	// Note: Subject is intentionally excluded here (see `modules/subject`), since
	// it references fields that are not present on current tables/models.
	const initializers = [
		RefreshTokenFactory,
		BookFactory,
		BookContentFactory,
		BookCopyFactory,
		ContentFactory,
		InventoryCountFactory,
		InventoryCountItemFactory,
		BookIncidentFactory,
		BookLoanFactory,
		BorrowerFactory,
		AttendanceLogFactory,
		AttendanceSlotFactory,
		AttendanceTemplateFactory,
		JournalEntryFactory,
		JournalFieldFactory,
		JournalTemplateFactory,
		SectionFactory,
		UserFactory,
	];

	for (const init of initializers) {
		const initializedModel = init(sequelize) as unknown as ModelStatic<Model>;
		models[initializedModel.name] = initializedModel;
		logger.info(`✅ Loaded model: ${initializedModel.name}`);
	}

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
