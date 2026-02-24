import { Sequelize, Model, DataTypes, Optional } from "sequelize";

interface JournalTemplateAttributes {
  id: string;
  name: string;
  description?: string | null;
  is_active: boolean;
}

interface JournalTemplateCreationAttributes
  extends Optional<JournalTemplateAttributes, "id" | "description" | "is_active"> {}

export class LibrarianJournalTemplate
  extends Model<JournalTemplateAttributes, JournalTemplateCreationAttributes>
  implements JournalTemplateAttributes
{
  public id!: string;
  public name!: string;
  public description?: string | null;
  public is_active!: boolean;

  public readonly created_at!: Date;
  public readonly updated_at!: Date;

  static associate(models: any) {
    this.hasMany(models.LibrarianJournalField, {
      foreignKey: "template_id",
      as: "fields",
    });

    this.hasMany(models.LibrarianJournalEntry, {
      foreignKey: "template_id",
      as: "entries",
    });
  }
}

export default (sequelize: Sequelize): typeof LibrarianJournalTemplate => {
  LibrarianJournalTemplate.init(
    {
      id: {
        type: DataTypes.UUID,
        primaryKey: true,
        defaultValue: DataTypes.UUIDV4,
      },
      name: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      description: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      is_active: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
    },
    {
      sequelize,
      tableName: "librarian_journal_templates",
      timestamps: true,
      underscored: true,
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
  );

  return LibrarianJournalTemplate;
};
