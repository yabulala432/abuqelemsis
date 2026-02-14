import sequelize from "../../shared/sequelize";
import { Book } from "../book/book.model";
import { InventoryCount, InventoryCountStatus } from "./inventory-count.model";
import { InventoryCountItem } from "./inventory-count-item.model";

export class InventoryCountService {
  async createCount(payload: {
    name: string;
    notes?: string | null;
    status?: InventoryCountStatus;
    started_at?: string | null;
  }) {
    return sequelize.transaction(async (transaction) => {
      const count = await InventoryCount.create(
        {
          name: payload.name,
          notes: payload.notes ?? null,
          status: payload.status ?? "IN_PROGRESS",
          started_at: payload.started_at
            ? new Date(payload.started_at)
            : new Date(),
        },
        { transaction },
      );

      const books = await Book.findAll({
        attributes: ["id", "total_copies"],
        transaction,
      });

      const items = books.map((book) => ({
        count_id: count.id,
        book_id: book.id,
        expected_count: book.total_copies,
        actual_count: null,
        notes: null,
      }));

      if (items.length) {
        const batchSize = 500;
        for (let i = 0; i < items.length; i += batchSize) {
          await InventoryCountItem.bulkCreate(items.slice(i, i + batchSize), {
            transaction,
          });
        }
      }

      return InventoryCount.findByPk(count.id, { transaction });
    });
  }

  async findAll() {
    return InventoryCount.findAll({ order: [["created_at", "DESC"]] });
  }

  async findById(id: string) {
    return InventoryCount.findByPk(id);
  }

  async updateCount(id: string, data: any) {
    const count = await InventoryCount.findByPk(id);
    if (!count) return null;

    const payload: any = { ...data };
    if (payload.started_at) payload.started_at = new Date(payload.started_at);
    if (payload.ended_at) payload.ended_at = new Date(payload.ended_at);

    return count.update(payload);
  }

  async listItems(countId: string) {
    return InventoryCountItem.findAll({
      where: { count_id: countId },
      include: [
        {
          association: "book",
          attributes: [
            "id",
            "code",
            "title",
            "author",
            "total_copies",
            "section_id",
          ],
          include: [
            {
              association: "section",
              attributes: ["id", "name", "sheet_index"],
            },
          ],
        },
      ],
      order: [["created_at", "ASC"]],
    });
  }

  async updateItem(countId: string, itemId: string, data: any) {
    const item = await InventoryCountItem.findOne({
      where: { id: itemId, count_id: countId },
    });
    if (!item) return null;

    return item.update(data);
  }

  async report(countId: string) {
    const items = await InventoryCountItem.findAll({
      where: { count_id: countId },
      attributes: ["expected_count", "actual_count"],
      raw: true,
    });

    let total_expected = 0;
    let total_actual = 0;
    let missing_count = 0;
    let mismatched_count = 0;

    items.forEach((item) => {
      total_expected += Number(item.expected_count || 0);
      if (item.actual_count === null || item.actual_count === undefined) {
        missing_count += 1;
        return;
      }
      total_actual += Number(item.actual_count || 0);
      if (Number(item.actual_count) !== Number(item.expected_count)) {
        mismatched_count += 1;
      }
    });

    return {
      total_expected,
      total_actual,
      total_difference: total_actual - total_expected,
      missing_count,
      mismatched_count,
    };
  }
}
