import sequelize from "../shared/sequelize";
import BookFactory, { Book } from "../modules/book/book.model";
import {
  normalizeEthiopicEquivalents,
  normalizeEthiopicEquivalentsNullable,
} from "../utils/ethiopic-normalize";

async function backfillBookNormalization() {
  try {
    BookFactory(sequelize);

    await sequelize.authenticate();
    await sequelize.sync();

    const batchSize = 500;
    let offset = 0;
    let updated = 0;

    while (true) {
      const books = await Book.findAll({
        attributes: ["id", "title", "author", "title_norm", "author_norm"],
        order: [["created_at", "ASC"]],
        limit: batchSize,
        offset,
      });

      if (!books.length) break;

      for (const book of books) {
        const nextTitleNorm = normalizeEthiopicEquivalents(book.title);
        const nextAuthorNorm = normalizeEthiopicEquivalentsNullable(book.author);

        const changes: Record<string, unknown> = {};
        if (book.title_norm !== nextTitleNorm) changes.title_norm = nextTitleNorm;
        if (book.author_norm !== nextAuthorNorm)
          changes.author_norm = nextAuthorNorm ?? null;

        if (Object.keys(changes).length) {
          await book.update(changes);
          updated += 1;
        }
      }

      offset += books.length;
    }

    console.log(`✅ Backfill complete. Updated rows: ${updated}`);
  } catch (error) {
    console.error("❌ Failed to backfill book normalization:", error);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

backfillBookNormalization();

