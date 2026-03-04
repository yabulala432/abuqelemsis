import { Sequelize, Model, DataTypes, Optional } from "sequelize";

export type BookIncidentType = "DAMAGED" | "RIPPED" | "MISSING" | "OTHER";

interface BookIncidentAttributes {
  id: string;
  book_copy_id: string;
  reported_by_user_id?: string | null;
  reported_by_user_ids?: string[] | null;
  incident_type: BookIncidentType;
  incident_date: string;
  description?: string | null;
  action_taken?: string | null;
  resolved: boolean;
  resolved_at?: Date | null;
  resolved_notes?: string | null;
}

interface BookIncidentCreationAttributes
  extends Optional<
    BookIncidentAttributes,
    | "id"
    | "reported_by_user_id"
    | "reported_by_user_ids"
    | "description"
    | "action_taken"
    | "resolved"
    | "resolved_at"
    | "resolved_notes"
  > {}

export class BookIncident
  extends Model<BookIncidentAttributes, BookIncidentCreationAttributes>
  implements BookIncidentAttributes
{
  public id!: string;
  public book_copy_id!: string;
  public reported_by_user_id?: string | null;
  public reported_by_user_ids?: string[] | null;
  public incident_type!: BookIncidentType;
  public incident_date!: string;
  public description?: string | null;
  public action_taken?: string | null;
  public resolved!: boolean;
  public resolved_at?: Date | null;
  public resolved_notes?: string | null;

  public readonly created_at!: Date;
  public readonly updated_at!: Date;

  static associate(models: any) {
    this.belongsTo(models.BookCopy, {
      foreignKey: "book_copy_id",
      as: "book_copy",
    });

    this.belongsTo(models.User, {
      foreignKey: "reported_by_user_id",
      as: "reported_by_user",
    });
  }
}

export default (sequelize: Sequelize): typeof BookIncident => {
  BookIncident.init(
    {
      id: {
        type: DataTypes.UUID,
        primaryKey: true,
        defaultValue: DataTypes.UUIDV4,
      },
      book_copy_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: "book_copies",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT",
      },
      reported_by_user_id: {
        type: DataTypes.UUID,
        allowNull: true,
        references: {
          model: "users",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "SET NULL",
      },
      reported_by_user_ids: {
        type: DataTypes.JSONB,
        allowNull: true,
      },
      incident_type: {
        type: DataTypes.ENUM("DAMAGED", "RIPPED", "MISSING", "OTHER"),
        allowNull: false,
      },
      incident_date: {
        type: DataTypes.DATEONLY,
        allowNull: false,
      },
      description: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      action_taken: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      resolved: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      resolved_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      resolved_notes: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
    },
    {
      sequelize,
      tableName: "book_incidents",
      timestamps: true,
      underscored: true,
      createdAt: "created_at",
      updatedAt: "updated_at",
      indexes: [
        { fields: ["incident_date", "incident_type"] },
        { fields: ["book_copy_id"] },
      ],
    },
  );

  return BookIncident;
};
