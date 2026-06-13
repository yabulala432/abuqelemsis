import { Sequelize, Model, DataTypes, Optional } from "sequelize";

interface AttendanceLogAttributes {
  id: string;
  template_id: string;
  slot_id: string;
  user_id: string;
  service_date: string;
  arrival_time?: Date | null;
  opening_time?: Date | null;
  leave_time?: Date | null;
  notes?: string | null;
  service_events?: string | null;
}

interface AttendanceLogCreationAttributes
  extends Optional<
    AttendanceLogAttributes,
    "id" | "arrival_time" | "opening_time" | "leave_time" | "notes" | "service_events"
  > {}

export class LibrarianAttendanceLog
  extends Model<AttendanceLogAttributes, AttendanceLogCreationAttributes>
  implements AttendanceLogAttributes
{
  public id!: string;
  public template_id!: string;
  public slot_id!: string;
  public user_id!: string;
  public service_date!: string;
  public arrival_time?: Date | null;
  public opening_time?: Date | null;
  public leave_time?: Date | null;
  public notes?: string | null;
  public service_events?: string | null;

  public readonly created_at!: Date;
  public readonly updated_at!: Date;

  static associate(models: any) {
    this.belongsTo(models.LibrarianAttendanceTemplate, {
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

export default (sequelize: Sequelize): typeof LibrarianAttendanceLog => {
  LibrarianAttendanceLog.init(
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
      slot_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: "librarian_attendance_slots",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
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
      arrival_time: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      opening_time: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      leave_time: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      notes: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      service_events: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
    },
    {
      sequelize,
      tableName: "librarian_attendance_logs",
      timestamps: true,
      underscored: true,
      createdAt: "created_at",
      updatedAt: "updated_at",
      indexes: [
        {
          unique: true,
          fields: ["service_date", "slot_id", "user_id"],
        },
        {
          fields: ["service_date", "user_id"],
        },
      ],
    },
  );

  return LibrarianAttendanceLog;
};
