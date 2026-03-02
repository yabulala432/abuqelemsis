import sequelize from "../shared/sequelize";
import AttendanceTemplateFactory, {
  LibrarianAttendanceTemplate,
} from "../modules/librarian-journal/attendance-template.model";
import AttendanceSlotFactory, {
  LibrarianAttendanceSlot,
} from "../modules/librarian-journal/attendance-slot.model";

const TEMPLATE_NAME = "Librarian Serving Times";

const WEEKDAY_SLOTS = [
  { start: "10:00", end: "12:00" },
  { start: "12:00", end: "14:00" },
];

const WEEKEND_SLOTS = [
  { start: "04:00", end: "06:00" },
  { start: "06:00", end: "08:00" },
  { start: "08:00", end: "10:00" },
  { start: "10:00", end: "12:00" },
  { start: "12:00", end: "14:00" },
];

const WEEKDAYS = [1, 2, 3, 4, 5];
const WEEKENDS = [0, 6];

type SlotSpec = { day: number; start: string; end: string; sort_order: number };

const buildSlots = () => {
  const slots: SlotSpec[] = [];
  WEEKDAYS.forEach((day) => {
    WEEKDAY_SLOTS.forEach((slot, index) => {
      slots.push({
        day,
        start: slot.start,
        end: slot.end,
        sort_order: index,
      });
    });
  });
  WEEKENDS.forEach((day) => {
    WEEKEND_SLOTS.forEach((slot, index) => {
      slots.push({
        day,
        start: slot.start,
        end: slot.end,
        sort_order: index,
      });
    });
  });
  return slots;
};

async function seedLibrarianAttendance() {
  try {
    AttendanceTemplateFactory(sequelize);
    AttendanceSlotFactory(sequelize);

    await sequelize.authenticate();
    await sequelize.sync();

    await sequelize.transaction(async (transaction) => {
      await LibrarianAttendanceTemplate.update(
        { is_active: false },
        { where: {}, transaction },
      );

      const existing = await LibrarianAttendanceTemplate.findOne({
        where: { name: TEMPLATE_NAME },
        transaction,
      });

      let template = existing;
      if (!template) {
        template = await LibrarianAttendanceTemplate.create(
          { name: TEMPLATE_NAME, is_active: true },
          { transaction },
        );
      } else {
        await template.update({ is_active: true }, { transaction });
      }

      await LibrarianAttendanceSlot.destroy({
        where: { template_id: template.id },
        transaction,
      });

      const slots = buildSlots();
      await LibrarianAttendanceSlot.bulkCreate(
        slots.map((slot) => ({
          template_id: template!.id,
          day_of_week: slot.day,
          start_time: slot.start,
          end_time: slot.end,
          sort_order: slot.sort_order,
        })),
        { transaction },
      );
    });

    console.log("✅ Librarian serving times seeded.");
  } catch (error) {
    console.error("❌ Failed to seed librarian serving times:", error);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

seedLibrarianAttendance();
