import { Sequelize, Model, DataTypes, Optional } from "sequelize";
interface JournalEntryAttributes {
  id: string;
  template_id: string;
  slot_id?: string | null;
  user_id: string;
  service_date: string;
  shift_start?: string | null;
  shift_end?: string | null;
  notes?: string | null;
  field_values: Record<string, unknown>;
}

interface JournalEntryCreationAttributes
  extends Optional<
    JournalEntryAttributes,
    "id" | "slot_id" | "shift_start" | "shift_end" | "notes" | "field_values"
  > {}

export class LibrarianJournalEntry
  extends Model<JournalEntryAttributes, JournalEntryCreationAttributes>
  implements JournalEntryAttributes
{
  public id!: string;
  public template_id!: string;
  public slot_id?: string | null;
  public user_id!: string;
  public service_date!: string;
  public shift_start?: string | null;
  public shift_end?: string | null;
  public notes?: string | null;
  public field_values!: Record<string, unknown>;

  public readonly created_at!: Date;
  public readonly updated_at!: Date;

  static associate(models: any) {
    this.belongsTo(models.LibrarianJournalTemplate, {
      foreignKey: "template_id",
      as: "template",
    });

    this.belongsTo(models.LibrarianAttendanceSlot, {
      foreignKey: "slot_id",
      as: "slot",
    });

    this.belongsTo(models.User, {
      foreignKey: "user_id",
      as: "user",
    });
  }
}

export default (sequelize: Sequelize): typeof LibrarianJournalEntry => {
  LibrarianJournalEntry.init(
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
        onDelete: "RESTRICT",
      },
      slot_id: {
        type: DataTypes.UUID,
        allowNull: true,
        references: {
          model: "librarian_attendance_slots",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "SET NULL",
      },
...
      user_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: "users",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT",
      },
      service_date: {
        type: DataTypes.DATEONLY,
        allowNull: false,
      },
      shift_start: {
        type: DataTypes.STRING(5),
        allowNull: true,
      },
      shift_end: {
        type: DataTypes.STRING(5),
        allowNull: true,
      },
      notes: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      field_values: {
        type: DataTypes.JSONB,
        allowNull: false,
        defaultValue: {},
      },
    },
    {
      sequelize,
      tableName: "librarian_journal_entries",
      timestamps: true,
      underscored: true,
      createdAt: "created_at",
      updatedAt: "updated_at",
      indexes: [
        {
          fields: ["service_date", "user_id"],
        },
      ],
    },
  );

  return LibrarianJournalEntry;
};
