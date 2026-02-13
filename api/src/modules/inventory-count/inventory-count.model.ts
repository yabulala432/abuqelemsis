import { Sequelize, Model, DataTypes, Optional } from "sequelize";

export type InventoryCountStatus = "DRAFT" | "IN_PROGRESS" | "COMPLETED";

interface InventoryCountAttributes {
  id: string;
  name: string;
  status: InventoryCountStatus;
  started_at?: Date | null;
  ended_at?: Date | null;
  notes?: string | null;
}

interface InventoryCountCreationAttributes
  extends Optional<
    InventoryCountAttributes,
    "id" | "status" | "started_at" | "ended_at" | "notes"
  > {}

export class InventoryCount
  extends Model<InventoryCountAttributes, InventoryCountCreationAttributes>
  implements InventoryCountAttributes
{
  public id!: string;
  public name!: string;
  public status!: InventoryCountStatus;
  public started_at?: Date | null;
  public ended_at?: Date | null;
  public notes?: string | null;

  public readonly created_at!: Date;
  public readonly updated_at!: Date;

  static associate(models: any) {
    this.hasMany(models.InventoryCountItem, {
      foreignKey: "count_id",
      as: "items",
    });
  }
}

export default (sequelize: Sequelize): typeof InventoryCount => {
  InventoryCount.init(
    {
      id: {
        type: DataTypes.UUID,
        primaryKey: true,
        defaultValue: DataTypes.UUIDV4,
      },
      name: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      status: {
        type: DataTypes.ENUM("DRAFT", "IN_PROGRESS", "COMPLETED"),
        allowNull: false,
        defaultValue: "IN_PROGRESS",
      },
      started_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      ended_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      notes: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
    },
    {
      sequelize,
      tableName: "inventory_counts",
      timestamps: true,
      underscored: true,
      createdAt: "created_at",
      updatedAt: "updated_at",
    }
  );

  return InventoryCount;
};
