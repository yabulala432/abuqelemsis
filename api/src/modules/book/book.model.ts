import { Sequelize, Model, DataTypes, Optional } from "sequelize";

interface BookAttributes {
  id: string;
  title: string;
  author?: string | null;
  publisher?: string | null;
  year?: number | null;
  language?: string | null;
  isbn?: string | null;
  accession_number: string;
  shelf_location?: string | null;
  book_count: number;
  category_id?: string | null;
  subject_id?: string | null;
}

interface BookCreationAttributes
  extends Optional<
    BookAttributes,
    | "id"
    | "author"
    | "publisher"
    | "year"
    | "language"
    | "isbn"
    | "shelf_location"
    | "category_id"
    | "subject_id"
    | "book_count"
  > {}

export class Book
  extends Model<BookAttributes, BookCreationAttributes>
  implements BookAttributes
{
  public id!: string;
  public title!: string;
  public author?: string | null;
  public publisher?: string | null;
  public year?: number | null;
  public language?: string | null;
  public isbn?: string | null;
  public accession_number!: string;
  public shelf_location?: string | null;
  public book_count!: number;
  public category_id?: string | null;
  public subject_id?: string | null;

  public readonly created_at!: Date;
  public readonly updated_at!: Date;

  static associate(models: any) {
    this.belongsTo(models.Category, {
      foreignKey: "category_id",
      as: "category",
    });

    this.belongsTo(models.Subject, {
      foreignKey: "subject_id",
      as: "subject",
    });

    this.hasMany(models.BookCopy, { foreignKey: "book_id", as: "copies" });
  }
}

export default (sequelize: Sequelize): typeof Book => {
  Book.init(
    {
      id: {
        type: DataTypes.UUID,
        primaryKey: true,
        defaultValue: DataTypes.UUIDV4,
      },
      title: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      author: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      publisher: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      year: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      language: {
        type: DataTypes.STRING(100),
        allowNull: true,
      },
      isbn: {
        type: DataTypes.STRING(100),
        allowNull: true,
      },
      accession_number: {
        type: DataTypes.STRING(100),
        allowNull: false,
        unique: true,
      },
      shelf_location: {
        type: DataTypes.STRING(100),
        allowNull: true,
      },
      book_count: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 1,
      },
      category_id: {
        type: DataTypes.UUID,
        allowNull: true,
        references: {
          model: "categories",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "SET NULL",
      },
      subject_id: {
        type: DataTypes.UUID,
        allowNull: true,
        references: {
          model: "subjects",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "SET NULL",
      },
    },
    {
      sequelize,
      tableName: "books",
      timestamps: true,
      underscored: true,
      createdAt: "created_at",
      updatedAt: "updated_at",
    }
  );

  return Book;
};
