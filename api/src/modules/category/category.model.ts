import { Sequelize, Model, DataTypes, Optional } from "sequelize";

interface CategoryAttributes {
  id: string;
  code: string;
  name: string;
  description?: string | null;
}

interface CategoryCreationAttributes
  extends Optional<CategoryAttributes, "id" | "description"> {}

export class Category
  extends Model<CategoryAttributes, CategoryCreationAttributes>
  implements CategoryAttributes
{
  public id!: string;
  public code!: string;
  public name!: string;
  public description?: string | null;

  public readonly created_at!: Date;
  public readonly updated_at!: Date;

  static associate(models: any) {
    this.hasMany(models.Book, { foreignKey: "category_id", as: "books" });
  }
}

export default (sequelize: Sequelize): typeof Category => {
  Category.init(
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
      tableName: "categories",
      timestamps: true,
      underscored: true,
      createdAt: "created_at",
      updatedAt: "updated_at",
    }
  );

  return Category;
};
