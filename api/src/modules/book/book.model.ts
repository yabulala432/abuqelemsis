import { Sequelize, Model, DataTypes, Optional } from "sequelize";

export interface BookAcquisitionEntry {
  donor_name?: string | null;
  price?: number | null;
  received_by?: string | null;
  received_month?: string | null;
  received_year?: string | null;
}

interface BookAttributes {
  id: string;
  code: string;
  title: string;
  title_norm?: string | null;
  author?: string | null;
  author_norm?: string | null;
  publisher?: string | null;
  published_year?: string | null;
  translator?: string | null;
  donor_name?: string | null;
  price?: number | null;
  received_by?: string | null;
  received_month?: string | null;
  received_year?: string | null;
  acquisition_entries?: BookAcquisitionEntry[] | null;
  design_illustration?: string | null;
  age_range?: string | null;
  total_copies: number;
  section_id: string;
}

interface BookCreationAttributes
  extends Optional<
    BookAttributes,
    | "id"
    | "author"
    | "publisher"
    | "published_year"
    | "translator"
    | "donor_name"
    | "price"
    | "received_by"
    | "received_month"
    | "received_year"
    | "acquisition_entries"
    | "design_illustration"
    | "age_range"
    | "total_copies"
  > {}

export class Book
  extends Model<BookAttributes, BookCreationAttributes>
  implements BookAttributes
{
  public id!: string;
  public code!: string;
  public title!: string;
  public title_norm?: string | null;
  public author?: string | null;
  public author_norm?: string | null;
  public publisher?: string | null;
  public published_year?: string | null;
  public translator?: string | null;
  public donor_name?: string | null;
  public price?: number | null;
  public received_by?: string | null;
  public received_month?: string | null;
  public received_year?: string | null;
  public acquisition_entries?: BookAcquisitionEntry[] | null;
  public design_illustration?: string | null;
  public age_range?: string | null;
  public total_copies!: number;
  public section_id!: string;

  public readonly created_at!: Date;
  public readonly updated_at!: Date;

  static associate(models: any) {
    this.belongsTo(models.Section, {
      foreignKey: "section_id",
      as: "section",
    });

    this.belongsToMany(models.Content, {
      through: models.BookContent,
      foreignKey: "book_id",
      otherKey: "content_id",
      as: "contents",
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
      code: {
        type: DataTypes.STRING(100),
        allowNull: false,
      },
      title: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      title_norm: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      author: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      author_norm: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      publisher: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      published_year: {
        type: DataTypes.STRING(50),
        allowNull: true,
      },
      translator: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      donor_name: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      price: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: true,
      },
      received_by: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      received_month: {
        type: DataTypes.STRING(50),
        allowNull: true,
      },
      received_year: {
        type: DataTypes.STRING(50),
        allowNull: true,
      },
      acquisition_entries: {
        type: DataTypes.JSONB,
        allowNull: true,
        defaultValue: [],
      },
      design_illustration: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      age_range: {
        type: DataTypes.STRING(50),
        allowNull: true,
      },
      total_copies: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 1,
      },
      section_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: "sections",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT",
      },
    },
    {
      sequelize,
      tableName: "books",
      timestamps: true,
      underscored: true,
      createdAt: "created_at",
      updatedAt: "updated_at",
      indexes: [
        {
          unique: true,
          fields: ["code", "title", "section_id"],
        },
      ],
    }
  );

  return Book;
};
