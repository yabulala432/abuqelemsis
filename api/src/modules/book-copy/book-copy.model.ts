import { Sequelize, Model, DataTypes, Optional } from "sequelize";

export type CopyStatus = "AVAILABLE" | "LOST" | "DAMAGED";

interface BookCopyAttributes {
  id: string;
  barcode: string;
  status: CopyStatus;
  book_id: string;
}

interface BookCopyCreationAttributes
  extends Optional<BookCopyAttributes, "id" | "status"> {}

export class BookCopy
  extends Model<BookCopyAttributes, BookCopyCreationAttributes>
  implements BookCopyAttributes
{
  public id!: string;
  public barcode!: string;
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
      barcode: {
        type: DataTypes.STRING(100),
        allowNull: false,
        unique: true,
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
    }
  );

  return BookCopy;
};
