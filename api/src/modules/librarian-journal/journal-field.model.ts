import { Sequelize, Model, DataTypes, Optional } from "sequelize";

export type JournalFieldType = "CHECKBOX" | "NUMBER" | "BOOLEAN" | "CHOICE";

interface JournalFieldAttributes {
  id: string;
  template_id: string;
  key: string;
  label: string;
  field_type: JournalFieldType;
  options?: string[] | null;
  required: boolean;
  sort_order: number;
}

interface JournalFieldCreationAttributes
  extends Optional<
    JournalFieldAttributes,
    "id" | "required" | "sort_order" | "options"
  > {}

export class LibrarianJournalField
  extends Model<JournalFieldAttributes, JournalFieldCreationAttributes>
  implements JournalFieldAttributes
{
  public id!: string;
  public template_id!: string;
  public key!: string;
  public label!: string;
  public field_type!: JournalFieldType;
  public options?: string[] | null;
  public required!: boolean;
  public sort_order!: number;

  public readonly created_at!: Date;
  public readonly updated_at!: Date;

  static associate(models: any) {
    this.belongsTo(models.LibrarianJournalTemplate, {
      foreignKey: "template_id",
      as: "template",
    });
  }
}

export default (sequelize: Sequelize): typeof LibrarianJournalField => {
  LibrarianJournalField.init(
    {
      id: {
        type: DataTypes.UUID,
        primaryKey: true,
        defaultValue: DataTypes.UUIDV4,
      },
      template_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: "librarian_journal_templates",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      key: {
        type: DataTypes.STRING(120),
        allowNull: false,
      },
      label: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      field_type: {
        type: DataTypes.ENUM("CHECKBOX", "NUMBER", "BOOLEAN", "CHOICE"),
        allowNull: false,
      },
      options: {
        type: DataTypes.JSONB,
        allowNull: true,
      },
      required: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      sort_order: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
    },
    {
      sequelize,
      tableName: "librarian_journal_fields",
      timestamps: true,
      underscored: true,
      createdAt: "created_at",
      updatedAt: "updated_at",
      indexes: [
        {
          unique: true,
          fields: ["template_id", "key"],
        },
      ],
    },
  );

  return LibrarianJournalField;
};
