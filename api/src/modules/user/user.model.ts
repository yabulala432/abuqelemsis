import { Sequelize, Model, DataTypes, Optional } from "sequelize";
import bcrypt from "bcryptjs";

import { InternalServerError } from "../../errors/errors";
import { hashPassword } from "../../utils/helper/helper";
import logger from "../../utils/loggers/winston";

export type UserRole = "SUPER_ADMIN" | "ADMIN" | "LIBRARIAN";

interface UserAttributes {
  id: string;
  full_name: string;
  email: string;
  password: string;
  role: UserRole;
  is_active: boolean;
}

interface UserCreationAttributes
  extends Optional<UserAttributes, "id" | "role" | "is_active"> {}

export class User
  extends Model<UserAttributes, UserCreationAttributes>
  implements UserAttributes
{
  public id!: string;
  public full_name!: string;
  public email!: string;
  public password!: string;
  public role!: UserRole;
  public is_active!: boolean;

  public readonly created_at!: Date;
  public readonly updated_at!: Date;

  public async comparePassword(candidatePassword: string): Promise<boolean> {
    if (!this.password) {
      return false;
    }
    return bcrypt.compare(candidatePassword, this.password);
  }

  public static async hashPassword(password: string): Promise<string> {
    const saltRounds = 10;
    return bcrypt.hash(password, saltRounds);
  }

  public toJSON() {
    const values = { ...this.get() } as any;
    delete values.password;
    return values;
  }
}

export default (sequelize: Sequelize): typeof User => {
  User.init(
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
      email: {
        type: DataTypes.STRING(255),
        allowNull: false,
        unique: true,
      },
      password: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      role: {
        type: DataTypes.ENUM("SUPER_ADMIN", "ADMIN", "LIBRARIAN"),
        allowNull: false,
        defaultValue: "ADMIN",
      },
      is_active: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
    },
    {
      sequelize,
      tableName: "users",
      timestamps: true,
      underscored: true,
      createdAt: "created_at",
      updatedAt: "updated_at",
      defaultScope: {
        attributes: {
          exclude: ["password"],
        },
      },
      scopes: {
        withSensitive: {
          attributes: { include: ["password"] },
        },
      },
    }
  );

  User.beforeCreate(async (user) => {
    if (user.password) {
      try {
        user.password = await User.hashPassword(user.password);
      } catch (error) {
        logger.error("Error hashing password during user creation:", error);
        throw new InternalServerError(
          "Failed to hash password during user creation."
        );
      }
    }
  });

  User.beforeUpdate(async (user) => {
    if (user.changed("password") && user.password) {
      try {
        user.password = await hashPassword(user.password);
      } catch (error) {
        logger.error("Error hashing password during user update:", error);
        throw new InternalServerError(
          "Failed to hash password during user update."
        );
      }
    }
  });

  return User;
};
