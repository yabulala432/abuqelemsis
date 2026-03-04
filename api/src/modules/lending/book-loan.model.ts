import { Sequelize, Model, DataTypes, Optional } from "sequelize";

export type BookLoanStatus = "BORROWED" | "RETURNED";

interface BookLoanAttributes {
  id: string;
  borrower_id: string;
  book_copy_id: string;
  issued_by_user_id: string;
  issue_date: string;
  due_date?: string | null;
  returned_at?: Date | null;
  returned_by_user_id?: string | null;
  status: BookLoanStatus;
  notes?: string | null;
}

interface BookLoanCreationAttributes
  extends Optional<
    BookLoanAttributes,
    "id" | "due_date" | "returned_at" | "returned_by_user_id" | "status" | "notes"
  > {}

export class BookLoan
  extends Model<BookLoanAttributes, BookLoanCreationAttributes>
  implements BookLoanAttributes
{
  public id!: string;
  public borrower_id!: string;
  public book_copy_id!: string;
  public issued_by_user_id!: string;
  public issue_date!: string;
  public due_date?: string | null;
  public returned_at?: Date | null;
  public returned_by_user_id?: string | null;
  public status!: BookLoanStatus;
  public notes?: string | null;

  public readonly created_at!: Date;
  public readonly updated_at!: Date;

  static associate(models: any) {
    this.belongsTo(models.Borrower, {
      foreignKey: "borrower_id",
      as: "borrower",
    });

    this.belongsTo(models.BookCopy, {
      foreignKey: "book_copy_id",
      as: "book_copy",
    });

    this.belongsTo(models.User, {
      foreignKey: "issued_by_user_id",
      as: "issued_by_user",
    });

    this.belongsTo(models.User, {
      foreignKey: "returned_by_user_id",
      as: "returned_by_user",
    });
  }
}

export default (sequelize: Sequelize): typeof BookLoan => {
  BookLoan.init(
    {
      id: {
        type: DataTypes.UUID,
        primaryKey: true,
        defaultValue: DataTypes.UUIDV4,
      },
      borrower_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: "borrowers",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT",
      },
      book_copy_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: "book_copies",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT",
      },
      issued_by_user_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: "users",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT",
      },
      issue_date: {
        type: DataTypes.DATEONLY,
        allowNull: false,
      },
      due_date: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      returned_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      returned_by_user_id: {
        type: DataTypes.UUID,
        allowNull: true,
        references: {
          model: "users",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "SET NULL",
      },
      status: {
        type: DataTypes.ENUM("BORROWED", "RETURNED"),
        allowNull: false,
        defaultValue: "BORROWED",
      },
      notes: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
    },
    {
      sequelize,
      tableName: "book_loans",
      timestamps: true,
      underscored: true,
      createdAt: "created_at",
      updatedAt: "updated_at",
      indexes: [
        { fields: ["borrower_id", "status"] },
        { fields: ["book_copy_id", "status"] },
        { fields: ["issue_date", "status"] },
      ],
    },
  );

  return BookLoan;
};
