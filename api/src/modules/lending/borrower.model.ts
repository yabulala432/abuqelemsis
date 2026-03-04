import { Sequelize, Model, DataTypes, Optional } from "sequelize";

interface BorrowerAttributes {
  id: string;
  full_name: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  is_authorized: boolean;
  is_active: boolean;
  registered_by_user_id?: string | null;
  notes?: string | null;
}

interface BorrowerCreationAttributes
  extends Optional<
    BorrowerAttributes,
    "id" | "phone" | "email" | "address" | "is_authorized" | "is_active" | "registered_by_user_id" | "notes"
  > {}

export class Borrower
  extends Model<BorrowerAttributes, BorrowerCreationAttributes>
  implements BorrowerAttributes
{
  public id!: string;
  public full_name!: string;
  public phone?: string | null;
  public email?: string | null;
  public address?: string | null;
  public is_authorized!: boolean;
  public is_active!: boolean;
  public registered_by_user_id?: string | null;
  public notes?: string | null;

  public readonly created_at!: Date;
  public readonly updated_at!: Date;

  static associate(models: any) {
    this.belongsTo(models.User, {
      foreignKey: "registered_by_user_id",
      as: "registered_by_user",
    });

    this.hasMany(models.BookLoan, {
      foreignKey: "borrower_id",
      as: "loans",
    });
  }
}

export default (sequelize: Sequelize): typeof Borrower => {
  Borrower.init(
    {
      id: {
        type: DataTypes.UUID,
        primaryKey: true,
        defaultValue: DataTypes.UUIDV4,
      },
      full_name: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      phone: {
        type: DataTypes.STRING(50),
        allowNull: true,
      },
      email: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      address: {
        type: DataTypes.STRING(500),
        allowNull: true,
      },
      is_authorized: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      is_active: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      registered_by_user_id: {
        type: DataTypes.UUID,
        allowNull: true,
        references: {
          model: "users",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "SET NULL",
      },
      notes: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
    },
    {
      sequelize,
      tableName: "borrowers",
      timestamps: true,
      underscored: true,
      createdAt: "created_at",
      updatedAt: "updated_at",
      indexes: [
        { fields: ["full_name"] },
        { fields: ["is_authorized", "is_active"] },
      ],
    },
  );

  return Borrower;
};
