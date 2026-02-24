import { Sequelize, Model, DataTypes, Optional } from "sequelize";

export type InventoryCountStatus = "DRAFT" | "IN_PROGRESS" | "COMPLETED";

interface InventoryCountAttributes {
  id: string;
  section_id?: string | null;
  count_date?: string | null;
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
  public section_id?: string | null;
  public count_date?: string | null;
  public status!: InventoryCountStatus;
  public started_at?: Date | null;
  public ended_at?: Date | null;
  public notes?: string | null;

  public readonly created_at!: Date;
  public readonly updated_at!: Date;

  static associate(models: any) {
    this.belongsTo(models.Section, {
      foreignKey: "section_id",
      as: "section",
    });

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
      section_id: {
        type: DataTypes.UUID,
        allowNull: true,
        references: {
          model: "sections",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT",
      },
      count_date: {
        type: DataTypes.DATEONLY,
        allowNull: true,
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
