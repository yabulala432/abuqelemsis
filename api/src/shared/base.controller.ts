import { NextFunction, Request, Response } from "express";
import { Model } from "sequelize";
import { BaseService } from "./base.service";
import { ZodError, ZodSchema, z } from "zod";
import { CustomRequest } from "../middlewares/auth.middleware";

function parseFilters(query: any): any {
	const filters: any = {};
	for (const key in query) {
		if (key === "page" || key === "limit") continue;
		let value = query[key];

		if (value === "true") value = true;
		else if (value === "false") value = false;
		else if (!isNaN(Number(value))) value = Number(value);

		filters[key] = value;
	}
	return filters;
}

export class BaseController<T extends Model> {
	service: BaseService<T>;
	createSchema?: ZodSchema<any>;
	updateSchema?: ZodSchema<any>;

	constructor(
		service: BaseService<T>,
		createSchema?: ZodSchema<any>,
		updateSchema?: ZodSchema<any>
	) {
		this.service = service;
		this.createSchema = createSchema;
		this.updateSchema = updateSchema;
	}

	create = async (req: CustomRequest, res: Response, next: NextFunction) => {
		try {
			if (this.createSchema) {
				const parsed = this.createSchema.safeParse(req.body);
				if (!parsed.success) {
					const errors = parsed.error.issues.map((issue) => ({
						path: issue.path.join("."),
						message: issue.message,
					}));

					return res.status(400).json({
						message: "Validation failed",
						errors,
					});
				}
			}

			const data = await this.service.create(req.body);
			return res.status(201).json(data);
		} catch (err: any) {
			if (err instanceof ZodError) {
				const errors = err.issues.map((issue) => ({
					path: issue.path.join("."),
					message: issue.message,
				}));
				return res.status(400).json({
					message: "Validation failed",
					errors,
				});
			}
			next(err);
		}
	};

	createBulk = async (
		req: CustomRequest,
		res: Response,
		next: NextFunction
	) => {
		try {
			if (this.createSchema) {
				const parsed = z.array(this.createSchema).safeParse(req.body);
				if (!parsed.success) {
					const errors = parsed.error.issues.map((issue) => ({
						path: issue.path.join("."),
						message: issue.message,
					}));

					return res.status(400).json({
						message: "Validation failed",
						errors,
					});
				}
			}

			const data = await this.service.createBulk(req.body);
			return res.status(201).json(data);
		} catch (err) {
			// Only handle unexpected errors here
			next(err);
		}
	};

	public findAll = async (req: CustomRequest, res: Response) => {
		try {
			const filters = parseFilters(req.query);

			const items = await this.service.findAll(filters);
			res.json(items);
		} catch (error) {
			res.status(500).json({ message: "Error fetching data", error });
		}
	};

	// GET /items/paginated?page=1&limit=10 - Return paginated result
	public findAllPaginated = async (req: CustomRequest, res: Response) => {
		try {
			const page = parseInt((req.query.page as string) || "1", 10);
			const limit = parseInt((req.query.limit as string) || "10", 10);
			const filters = parseFilters(req.query);

			const { rows, count } = await this.service.findAllPaginated(
				page,
				limit,
				filters
			);

			res.json({
				data: rows,
				pagination: {
					total: count,
					page,
					limit,
					totalPages: Math.ceil(count / limit),
				},
			});
		} catch (error) {
			res.status(500).json({ message: "Error fetching paginated data", error });
		}
	};

	findById = async (req: Request, res: Response) => {
		try {
			const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
			if (!id) {
				return res.status(400).json({ message: "Invalid ID" });
			}

			const data = await this.service.findById(id);
			if (!data) {
				return res.status(404).json({ message: "Not found" });
			}

			return res.json(data);
		} catch (err: any) {
			return res.status(500).json({ message: err.message });
		}
	};

	update = async (req: Request, res: Response) => {
		try {
			const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
			if (!id) {
				return res.status(400).json({ message: "Invalid ID" });
			}

			if (this.updateSchema) {
				const parsed = this.updateSchema.safeParse(req.body);
				if (!parsed.success) {
					return res.status(400).json({
						message: "Validation failed",
						errors: parsed.error.issues,
					});
				}
			}

			const data = await this.service.update(id, req.body);
			if (!data) {
				return res.status(404).json({ message: "Not found" });
			}

			return res.json(data);
		} catch (err: any) {
			return res.status(500).json({ message: err.message });
		}
	};

	delete = async (req: Request, res: Response) => {
		try {
			const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
			if (!id) {
				return res.status(400).json({ message: "Invalid ID" });
			}

			const data = await this.service.delete(id);
			if (!data) {
				return res.status(404).json({ message: "Not found" });
			}

			return res.json({ message: "Deleted successfully" });
		} catch (err: any) {
			return res.status(500).json({ message: err.message });
		}
	};
}
