import sequelize from "../shared/sequelize";
import JournalTemplateFactory, {
  LibrarianJournalTemplate,
} from "../modules/librarian-journal/journal-template.model";
import JournalFieldFactory, {
  LibrarianJournalField,
} from "../modules/librarian-journal/journal-field.model";

const TEMPLATE_NAME = "Librarian Journal";

const FIELDS = [
  {
    key: "newness",
    label: "Newness",
    field_type: "CHOICE" as const,
    options: ["New", "Not New"],
    required: true,
    sort_order: 0,
  },
  {
    key: "age",
    label: "Age",
    field_type: "CHOICE" as const,
    options: ["Child", "Adult"],
    required: true,
    sort_order: 1,
  },
  {
    key: "purpose",
    label: "Purpose",
    field_type: "CHOICE" as const,
    options: ["Own Book", "Library Book"],
    required: true,
    sort_order: 2,
  },
];

async function seedLibrarianJournal() {
  try {
    JournalTemplateFactory(sequelize);
    JournalFieldFactory(sequelize);

    await sequelize.authenticate();
    await sequelize.sync();

    await sequelize.transaction(async (transaction) => {
      await LibrarianJournalTemplate.update(
        { is_active: false },
        { where: {}, transaction },
      );

      const existing = await LibrarianJournalTemplate.findOne({
        where: { name: TEMPLATE_NAME },
        transaction,
      });

      let template = existing;
      if (!template) {
        template = await LibrarianJournalTemplate.create(
          { name: TEMPLATE_NAME, is_active: true },
          { transaction },
        );
      } else {
        await template.update({ is_active: true }, { transaction });
      }

      await LibrarianJournalField.destroy({
        where: { template_id: template.id },
        transaction,
      });

      await LibrarianJournalField.bulkCreate(
        FIELDS.map((field) => ({
          ...field,
          template_id: template!.id,
        })),
        { transaction },
      );
    });

    console.log("✅ Librarian journal template seeded.");
  } catch (error) {
    console.error("❌ Failed to seed librarian journal template:", error);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

seedLibrarianJournal();
