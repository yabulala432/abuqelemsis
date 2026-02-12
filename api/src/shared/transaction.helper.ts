// transaction.helper.ts
import { Transaction } from "sequelize";
import sequelize from "./sequelize";

export class TransactionHelper {
  static async createSafeTransaction(existingTransaction?: Transaction) {
    if (existingTransaction) {
      return { transaction: existingTransaction, shouldCommit: false };
    }

    const transaction = await sequelize.transaction();
    return { transaction, shouldCommit: true };
  }

  static async commitSafe(transaction: Transaction, shouldCommit: boolean) {
    if (shouldCommit) {
      await transaction.commit();
    }
  }

  static async rollbackSafe(transaction: Transaction, shouldCommit: boolean) {
    if (shouldCommit) {
      await transaction.rollback();
    }
  }
}
