import { Sequelize, Model, DataTypes, Optional } from "sequelize";

interface AttendanceTemplateAttributes {
  id: string;
  name: string;
  description?: string | null;
  is_active: boolean;
}

interface AttendanceTemplateCreationAttributes
  extends Optional<AttendanceTemplateAttributes, "id" | "description" | "is_active"> {}

export class LibrarianAttendanceTemplate
  extends Model<AttendanceTemplateAttributes, AttendanceTemplateCreationAttributes>
  implements AttendanceTemplateAttributes
{
  public id!: string;
  public name!: string;
  public description?: string | null;
  public is_active!: boolean;

  public readonly created_at!: Date;
  public readonly updated_at!: Date;

  static associate(models: any) {
    this.hasMany(models.LibrarianAttendanceSlot, {
      foreignKey: "template_id",
      as: "slots",
    });

    this.hasMany(models.LibrarianAttendanceLog, {
      foreignKey: "template_id",
      as: "logs",
    });
  }
}

export default (sequelize: Sequelize): typeof LibrarianAttendanceTemplate => {
  LibrarianAttendanceTemplate.init(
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
      tableName: "librarian_attendance_templates",
      timestamps: true,
      underscored: true,
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
  );

  return LibrarianAttendanceTemplate;
};
