import { Request, Response } from "express";
import { Book } from "../book/book.model";
import { Category } from "../category/category.model";
import { Subject } from "../subject/subject.model";
import { User } from "../user/user.model";

export class DashboardController {
  getStats = async (_req: Request, res: Response) => {
    const [totalBooks, totalCategories, totalSubjects, totalAdmins] =
      await Promise.all([
        Book.count(),
        Category.count(),
        Subject.count(),
        User.count(),
      ]);

    return res.json({
      totalBooks,
      totalCategories,
      totalSubjects,
      totalAdmins,
    });
  };
}
