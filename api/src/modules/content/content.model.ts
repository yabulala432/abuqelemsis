import { Sequelize, Model, DataTypes, Optional } from "sequelize";

interface ContentAttributes {
  id: string;
  name: string;
  description?: string | null;
}

interface ContentCreationAttributes
  extends Optional<ContentAttributes, "id" | "description"> {}

export class Content
  extends Model<ContentAttributes, ContentCreationAttributes>
  implements ContentAttributes
{
  public id!: string;
  public name!: string;
  public description?: string | null;

  public readonly created_at!: Date;
  public readonly updated_at!: Date;

  static associate(models: any) {
    this.belongsToMany(models.Book, {
      through: models.BookContent,
      foreignKey: "content_id",
      otherKey: "book_id",
      as: "books",
    });
  }
}

export default (sequelize: Sequelize): typeof Content => {
  Content.init(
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
      description: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
    },
    {
      sequelize,
      tableName: "contents",
      timestamps: true,
      underscored: true,
      createdAt: "created_at",
      updatedAt: "updated_at",
    }
  );

  return Content;
};
