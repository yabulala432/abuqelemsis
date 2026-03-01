import { Sequelize, Model, DataTypes, Optional } from "sequelize";

interface AttendanceSlotAttributes {
  id: string;
  template_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  label?: string | null;
  assigned_user_id?: string | null;
  assigned_user_ids?: string[] | null;
  sort_order: number;
}

interface AttendanceSlotCreationAttributes
  extends Optional<
    AttendanceSlotAttributes,
    "id" | "label" | "assigned_user_id" | "assigned_user_ids" | "sort_order"
  > {}

export class LibrarianAttendanceSlot
  extends Model<AttendanceSlotAttributes, AttendanceSlotCreationAttributes>
  implements AttendanceSlotAttributes
{
  public id!: string;
  public template_id!: string;
  public day_of_week!: number;
  public start_time!: string;
  public end_time!: string;
  public label?: string | null;
  public assigned_user_id?: string | null;
  public assigned_user_ids?: string[] | null;
  public sort_order!: number;

  public readonly created_at!: Date;
  public readonly updated_at!: Date;

  static associate(models: any) {
    this.belongsTo(models.LibrarianAttendanceTemplate, {
      foreignKey: "template_id",
      as: "template",
    });

    this.belongsTo(models.User, {
      foreignKey: "assigned_user_id",
      as: "assigned_user",
    });

    this.hasMany(models.LibrarianAttendanceLog, {
      foreignKey: "slot_id",
      as: "logs",
    });
  }
}

export default (sequelize: Sequelize): typeof LibrarianAttendanceSlot => {
  LibrarianAttendanceSlot.init(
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
          model: "librarian_attendance_templates",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      day_of_week: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      start_time: {
        type: DataTypes.STRING(5),
        allowNull: false,
      },
      end_time: {
        type: DataTypes.STRING(5),
        allowNull: false,
      },
      label: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      assigned_user_id: {
        type: DataTypes.UUID,
        allowNull: true,
        references: {
          model: "users",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "SET NULL",
      },
      assigned_user_ids: {
        type: DataTypes.JSONB,
        allowNull: true,
      },
      sort_order: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
    },
    {
      sequelize,
      tableName: "librarian_attendance_slots",
      timestamps: true,
      underscored: true,
      createdAt: "created_at",
      updatedAt: "updated_at",
      indexes: [
        {
          fields: ["template_id", "day_of_week", "sort_order"],
        },
      ],
    },
  );

  return LibrarianAttendanceSlot;
};
