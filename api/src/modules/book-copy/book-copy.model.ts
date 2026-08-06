import { Sequelize, Model, DataTypes, Optional } from "sequelize";

export type CopyStatus = "AVAILABLE" | "LOST" | "DAMAGED";

interface BookCopyAttributes {
  id: string;
  copy_label?: string | null;
  copy_number?: number | null;
  published_year?: string | null;
  status: CopyStatus;
  book_id: string;
}

interface BookCopyCreationAttributes
  extends Optional<BookCopyAttributes, "id" | "status" | "copy_label" | "copy_number" | "published_year"> {}

export class BookCopy
  extends Model<BookCopyAttributes, BookCopyCreationAttributes>
  implements BookCopyAttributes
{
  public id!: string;
  public copy_label?: string | null;
  public copy_number?: number | null;
  public published_year?: string | null;
  public status!: CopyStatus;
  public book_id!: string;

  public readonly created_at!: Date;
  public readonly updated_at!: Date;

  static associate(models: any) {
    this.belongsTo(models.Book, { foreignKey: "book_id", as: "book" });
  }
}

export default (sequelize: Sequelize): typeof BookCopy => {
  BookCopy.init(
    {
      id: {
        type: DataTypes.UUID,
        primaryKey: true,
        defaultValue: DataTypes.UUIDV4,
      },
      copy_label: {
        type: DataTypes.STRING(50),
        allowNull: true,
      },
      copy_number: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      published_year: {
        type: DataTypes.STRING(50),
        allowNull: true,
      },
      status: {
        type: DataTypes.ENUM("AVAILABLE", "LOST", "DAMAGED"),
        allowNull: false,
        defaultValue: "AVAILABLE",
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
    },
    {
      sequelize,
      tableName: "book_copies",
      timestamps: true,
      underscored: true,
      createdAt: "created_at",
      updatedAt: "updated_at",
      indexes: [
        {
          unique: true,
          fields: ["book_id", "copy_label"],
        },
      ],
    }
  );

  return BookCopy;
};
