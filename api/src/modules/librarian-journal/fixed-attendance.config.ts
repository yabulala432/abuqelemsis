export type FixedAttendanceSlotDefinition = {
  day_of_week: number;
  start_time: string;
  end_time: string;
  sort_order: number;
};

export const FIXED_ATTENDANCE_TEMPLATE_NAME = "Librarian Serving Times";
export const FIXED_ATTENDANCE_TEMPLATE_DESCRIPTION =
  "System-managed fixed serving schedule for librarian attendance.";

const WEEKDAY_SLOTS = [
  { start_time: "10:00", end_time: "12:00" },
  { start_time: "12:00", end_time: "14:00" },
];

const WEEKEND_SLOTS = [
  { start_time: "04:00", end_time: "06:00" },
  { start_time: "06:00", end_time: "08:00" },
  { start_time: "08:00", end_time: "10:00" },
  { start_time: "10:00", end_time: "12:00" },
  { start_time: "12:00", end_time: "14:00" },
];

const buildFixedSlots = (): FixedAttendanceSlotDefinition[] => {
  const slots: FixedAttendanceSlotDefinition[] = [];
  [0, 1, 2, 3, 4, 5, 6].forEach((day) => {
    const source = day === 0 || day === 6 ? WEEKEND_SLOTS : WEEKDAY_SLOTS;
    source.forEach((slot, index) => {
      slots.push({
        day_of_week: day,
        start_time: slot.start_time,
        end_time: slot.end_time,
        sort_order: index,
      });
    });
  });
  return slots;
};

export const FIXED_ATTENDANCE_SLOTS = buildFixedSlots();
