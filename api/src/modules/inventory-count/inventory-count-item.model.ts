import { Sequelize, Model, DataTypes, Optional } from "sequelize";

interface InventoryCountItemAttributes {
  id: string;
  count_id: string;
  book_id: string;
  expected_count: number;
  actual_count?: number | null;
  notes?: string | null;
}

interface InventoryCountItemCreationAttributes
  extends Optional<InventoryCountItemAttributes, "id" | "actual_count" | "notes"> {}

export class InventoryCountItem
  extends Model<InventoryCountItemAttributes, InventoryCountItemCreationAttributes>
  implements InventoryCountItemAttributes
{
  public id!: string;
  public count_id!: string;
  public book_id!: string;
  public expected_count!: number;
  public actual_count?: number | null;
  public notes?: string | null;

  public readonly created_at!: Date;
  public readonly updated_at!: Date;

  static associate(models: any) {
    this.belongsTo(models.InventoryCount, {
      foreignKey: "count_id",
      as: "count",
    });
    this.belongsTo(models.Book, { foreignKey: "book_id", as: "book" });
  }
}

export default (sequelize: Sequelize): typeof InventoryCountItem => {
  InventoryCountItem.init(
    {
      id: {
        type: DataTypes.UUID,
        primaryKey: true,
        defaultValue: DataTypes.UUIDV4,
      },
      count_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
          model: "inventory_counts",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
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
      expected_count: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      actual_count: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      notes: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
    },
    {
      sequelize,
      tableName: "inventory_count_items",
      timestamps: true,
      underscored: true,
      createdAt: "created_at",
      updatedAt: "updated_at",
      indexes: [
        {
          unique: true,
          fields: ["count_id", "book_id"],
        },
      ],
    }
  );

  return InventoryCountItem;
};
