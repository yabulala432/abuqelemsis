import { Sequelize, Model, DataTypes, Optional } from "sequelize";

interface SectionAttributes {
  id: string;
  name: string;
  sheet_index?: number | null;
  description?: string | null;
}

interface SectionCreationAttributes
  extends Optional<SectionAttributes, "id" | "sheet_index" | "description"> {}

export class Section
  extends Model<SectionAttributes, SectionCreationAttributes>
  implements SectionAttributes
{
  public id!: string;
  public name!: string;
  public sheet_index?: number | null;
  public description?: string | null;

  public readonly created_at!: Date;
  public readonly updated_at!: Date;

  static associate(models: any) {
    this.hasMany(models.Book, { foreignKey: "section_id", as: "books" });
  }
}

export default (sequelize: Sequelize): typeof Section => {
  Section.init(
    {
      id: {
        type: DataTypes.UUID,
        primaryKey: true,
        defaultValue: DataTypes.UUIDV4,
      },
      name: {
        type: DataTypes.STRING(255),
        allowNull: false,
        unique: true,
      },
      sheet_index: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      description: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
    },
    {
      sequelize,
      tableName: "sections",
      timestamps: true,
      underscored: true,
      createdAt: "created_at",
      updatedAt: "updated_at",
    }
  );

  return Section;
};
