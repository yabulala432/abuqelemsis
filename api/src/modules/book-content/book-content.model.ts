import { Sequelize, Model, DataTypes, Optional } from "sequelize";

interface BookContentAttributes {
  id: string;
  book_id: string;
  content_id: string;
}

interface BookContentCreationAttributes
  extends Optional<BookContentAttributes, "id"> {}

export class BookContent
  extends Model<BookContentAttributes, BookContentCreationAttributes>
  implements BookContentAttributes
{
  public id!: string;
  public book_id!: string;
  public content_id!: string;

  public readonly created_at!: Date;
  public readonly updated_at!: Date;
}

export default (sequelize: Sequelize): typeof BookContent => {
  BookContent.init(
    {
      id: {
        type: DataTypes.UUID,
        primaryKey: true,
        defaultValue: DataTypes.UUIDV4,
      },
      book_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: "books",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      content_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: "contents",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
    },
    {
      sequelize,
      tableName: "book_contents",
      timestamps: true,
      underscored: true,
      createdAt: "created_at",
      updatedAt: "updated_at",
      indexes: [
        {
          unique: true,
          fields: ["book_id", "content_id"],
        },
      ],
    }
  );

  return BookContent;
};
