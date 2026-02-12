import { Sequelize, Model, DataTypes, Optional } from "sequelize";

interface SubjectAttributes {
  id: string;
  code: string;
  name: string;
  description?: string | null;
}

interface SubjectCreationAttributes
  extends Optional<SubjectAttributes, "id" | "description"> {}

export class Subject
  extends Model<SubjectAttributes, SubjectCreationAttributes>
  implements SubjectAttributes
{
  public id!: string;
  public code!: string;
  public name!: string;
  public description?: string | null;

  public readonly created_at!: Date;
  public readonly updated_at!: Date;

  static associate(models: any) {
    this.hasMany(models.Book, { foreignKey: "subject_id", as: "books" });
  }
}

export default (sequelize: Sequelize): typeof Subject => {
  Subject.init(
    {
      id: {
        type: DataTypes.UUID,
        primaryKey: true,
        defaultValue: DataTypes.UUIDV4,
      },
      code: {
        type: DataTypes.STRING(50),
        allowNull: false,
        unique: true,
      },
      name: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      description: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
    },
    {
      sequelize,
      tableName: "subjects",
      timestamps: true,
      underscored: true,
      createdAt: "created_at",
      updatedAt: "updated_at",
    }
  );

  return Subject;
};
