import { Model, ModelStatic, Op, Transaction } from "sequelize";
import { MakeNullishOptional } from "sequelize/types/utils";

export class BaseService<T extends Model> {
	private model: ModelStatic<T>;

	constructor(model: ModelStatic<T>) {
		this.model = model;
	}

	async create(
		data: MakeNullishOptional<T["_creationAttributes"]> | any,
		transaction?: Transaction
	): Promise<T | null> {
		return this.model.create(data, { transaction });
	}

	async createBulk(
		data: MakeNullishOptional<T["_creationAttributes"]>[] | any,
		transaction?: Transaction
	): Promise<T[]> {
		return this.model.bulkCreate(data, { transaction });
	}

	async findAll(filters: any = {}) {
		const where = {
			...filters,
		};

		return this.model.findAll({ where });
	}

	async findAllPaginated(page: number, limit: number, filters: any = {}) {
		const offset = (page - 1) * limit;
		const where = {
			...filters,
		};

		return this.model.findAndCountAll({
			where,
			offset,
			limit,
		});
	}

	async findById(id: string | number): Promise<T | null> {
		return this.model.findByPk(id);
	}

	async update(
		id: string | number,
		data: Partial<T["_creationAttributes"]>,
		transaction?: Transaction
	): Promise<T | null> {
		const item = await this.model.findByPk(id);
		if (!item) return null;
		return item.update(data, { transaction });
	}

	async delete(id: string | number, transaction?: Transaction): Promise<T | null> {
		const item = await this.model.findByPk(id);
		if (!item) return null;
		await item.destroy({ transaction });
		return item;
	}

	protected getModel(): ModelStatic<T> {
    	return this.model;
  	}
}
