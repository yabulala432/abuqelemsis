import { Request, Response } from "express";
import { Book } from "../book/book.model";
import { Content } from "../content/content.model";
import { Section } from "../section/section.model";
import { User } from "../user/user.model";

export class DashboardController {
  getStats = async (_req: Request, res: Response) => {
    const [totalBooks, totalSections, totalContents, totalCopiesRaw, totalAdmins] =
      await Promise.all([
        Book.count(),
        Section.count(),
        Content.count(),
        Book.sum("total_copies"),
        User.count(),
      ]);

    return res.json({
      totalBooks,
      totalSections,
      totalContents,
      totalCopies: totalCopiesRaw ? Number(totalCopiesRaw) : 0,
      totalAdmins,
    });
  };
}
