import { DatePicker, Select, Space } from "antd";
import { isLeapEthiopicYear, toEthiopic, toGregorian } from "ethiopic-js";
import dayjs, { type Dayjs } from "dayjs";
import moment, { type Moment } from "moment";
import React, { useEffect, useMemo, useRef, useState } from "react";

export const ETHIOPIAN_MONTHS = [
  "መስከረም",
  "ጥቅምት",
  "ኅዳር",
  "ታኅሣሥ",
  "ጥር",
  "የካቲት",
  "መጋቢት",
  "ሚያዝያ",
  "ግንቦት",
  "ሰኔ",
  "ሐምሌ",
  "ነሐሴ",
  "ጳጉሜ",
];

const ETHIOPIAN_WEEKDAYS = ["እሑድ", "ሰኞ", "ማክሰኞ", "ረቡዕ", "ሐሙስ", "አርብ", "ቅዳሜ"];

const GREGORIAN_WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

export const toEthiopianDate = (gregorianDate: Moment) => {
  const [year, month, day] = toEthiopic(
    gregorianDate.year(),
    gregorianDate.month() + 1,
    gregorianDate.date(),
  );
  return { year, month, day };
};

const toGregorianDate = (
  etYear: number,
  etMonth: number,
  etDay: number,
): Moment => {
  const [year, month, day] = toGregorian(etYear, etMonth, etDay);
  return moment(`${year}-${month}-${day}`, "YYYY-MM-DD");
};

const zeroPad = (num: number): string => String(num).padStart(2, "0");

const ETHIOPIC_UNITS = ["", "፩", "፪", "፫", "፬", "፭", "፮", "፯", "፰", "፱"];
const ETHIOPIC_TENS = ["", "፲", "፳", "፴", "፵", "፶", "፷", "፸", "፹", "፺"];

/** Convert a number (1-99) to Ethiopic numerals, e.g. 15 -> ፲፭. */
export const toEthiopicNumeral = (num: number): string => {
  if (num < 1 || num > 99) return String(num);
  return `${ETHIOPIC_TENS[Math.floor(num / 10)]}${ETHIOPIC_UNITS[num % 10]}`;
};

export const formatEtDate = (
  date: Moment,
  format: "MMMM DD/YYYY" | "MMMM YYYY" | "YYYY" | "DD MMMM YYYY",
): string => {
  const { day, month, year } = toEthiopianDate(date);

  switch (format) {
    case "MMMM YYYY":
      return `${ETHIOPIAN_MONTHS[month - 1]} ${year}`;
    case "MMMM DD/YYYY":
      return `${ETHIOPIAN_MONTHS[month - 1]} ${zeroPad(day)}/${year}`;
    case "YYYY":
      return `${year}`;
    case "DD MMMM YYYY":
      return `${zeroPad(day)} ${ETHIOPIAN_MONTHS[month - 1]} ${year}`;
    default:
      return `${zeroPad(day)} ${ETHIOPIAN_MONTHS[month - 1]} ${year}`;
  }
};

interface DualDatePickerProps {
  value?: Moment;
  onChange?: (date: Moment | null) => void;
  onSelect?: (date: Moment | null) => void;
  allowClear?: boolean;
  disabled?: boolean;
  calendar?: "GREGORIAN" | "ETHIOPIAN"; // If provided, forces the calendar type and disables switching
  style?: React.CSSProperties;
  className?: string;
}

type DisplayType = "GC" | "ETH";

/** antd v6 pickers are dayjs-based; convert at the boundary. */
const toDayjs = (date: Moment | null | undefined): Dayjs | null =>
  date ? dayjs(date.format("YYYY-MM-DD")) : null;

const toMoment = (date: Dayjs | null | undefined): Moment | null =>
  date ? moment(date.format("YYYY-MM-DD")) : null;

const DualDatePicker: React.FC<DualDatePickerProps> = ({
  onChange,
  value,
  onSelect,
  allowClear = false,
  disabled,
  calendar,
  style,
  className,
}) => {
  const ethPanelRef = useRef<HTMLDivElement>(null);
  const datePanelRef = useRef<HTMLDivElement>(null);

  const [internalDate, setInternalDate] = useState<Moment | null>(null);
  const currentDate = value !== undefined ? value : internalDate;

  const [type, setType] = useState<DisplayType>("GC");
  const [open, setOpen] = useState(false);

  const ethiopianCurrentDate = useMemo(
    () => (currentDate ? toEthiopianDate(currentDate) : null),
    [currentDate],
  );
  const ethiopianToday = useMemo(() => toEthiopianDate(moment()), []);
  const gregorianToday = useMemo(() => moment(), []);

  // ---- Panel view state (both calendars are kept in sync) ----
  const [ethYear, setEthYear] = useState<number>(
    ethiopianCurrentDate ? ethiopianCurrentDate.year : ethiopianToday.year,
  );
  const [ethMonth, setEthMonth] = useState<number>(
    ethiopianCurrentDate ? ethiopianCurrentDate.month : ethiopianToday.month,
  );
  const [gcDisplayed, setGcDisplayed] = useState<Moment>(() =>
    (currentDate ? currentDate.clone() : moment()).startOf("month"),
  );

  // Keep the internal date aligned with the controlled `value` (e.g. form
  // resets clear the field externally). Skip when the date didn't actually
  // change (getValueProps produces a fresh moment on every parent render).
  useEffect(() => {
    setInternalDate((prev) => {
      if (value && prev && prev.isSame(value, "day")) return prev;
      return value ?? null;
    });
  }, [value]);

  // Re-align the panel views to the current value whenever it changes.
  useEffect(() => {
    if (!currentDate || open) return;
    const et = toEthiopianDate(currentDate);
    setEthYear(et.year);
    setEthMonth(et.month);
    setGcDisplayed(currentDate.clone().startOf("month"));
  }, [currentDate, open]);

  useEffect(() => {
    if (!calendar) return;
    setType(calendar === "ETHIOPIAN" ? "ETH" : "GC");
  }, [calendar]);

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event: MouseEvent) => {
      const ethPanel = ethPanelRef.current;
      const datePanel = datePanelRef.current;
      const datePickerPanel = document.querySelector(".ant-picker-dropdown");

      if (
        (datePanel && datePanel.contains(event.target as Node)) ||
        (ethPanel && ethPanel.contains(event.target as Node)) ||
        (datePickerPanel && datePickerPanel.contains(event.target as Node))
      ) {
        return;
      }

      setOpen(false);
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [open]);

  // ---- Panel navigation (each change re-syncs the other calendar) ----
  // Use the midpoint of the GC month so GC navigation round-trips cleanly
  // and both panels always show overlapping months.
  const syncEthFromGC = (gcMonth: Moment) => {
    const et = toEthiopianDate(gcMonth.clone().date(15));
    setEthYear(et.year);
    setEthMonth(et.month);
  };

  const syncGCFromEth = (year: number, month: number) => {
    const firstOfEthMonth = toGregorianDate(year, month, 1);
    setGcDisplayed(firstOfEthMonth.clone().startOf("month"));
  };

  const changeEthMonth = (delta: number) => {
    let year = ethYear;
    let month = ethMonth + delta;
    if (month < 1) {
      month += 13;
      year -= 1;
    } else if (month > 13) {
      month -= 13;
      year += 1;
    }
    setEthYear(year);
    setEthMonth(month);
    syncGCFromEth(year, month);
  };

  const changeEthYear = (delta: number) => {
    const year = ethYear + delta;
    setEthYear(year);
    syncGCFromEth(year, ethMonth);
  };

  const changeGCMonth = (delta: number) => {
    const next = gcDisplayed.clone().add(delta, "month").startOf("month");
    setGcDisplayed(next);
    syncEthFromGC(next);
  };

  const changeGCYear = (delta: number) => {
    const next = gcDisplayed.clone().add(delta, "year").startOf("month");
    setGcDisplayed(next);
    syncEthFromGC(next);
  };

  // ---- Value / format ----
  const format = (date: Moment | Dayjs | null) => {
    const m = date ? moment(date.format("YYYY-MM-DD")) : null;
    if (type === "ETH") {
      if (!m) return "ቀን ይምረጡ";
      return formatEtDate(m, "MMMM DD/YYYY");
    }
    if (!m) return "Select Date";
    return m.format("MMM DD/YYYY");
  };

  // When the panel closes right after we pick a date through the custom
  // panels, antd v6 flushes its own (never-updated) internal value through
  // the inner DatePicker's `onChange` — usually `null`, but on re-picks it
  // can be the stale previous date. All real commits flow through
  // `commitDate` directly, so suppress antd-generated changes briefly.
  const suppressFlushRef = useRef(false);

  const commitDate = (date: Moment | null) => {
    if (date) {
      suppressFlushRef.current = true;
      window.setTimeout(() => {
        suppressFlushRef.current = false;
      }, 300);
    }

    if (onChange) {
      onChange(date);
    }

    // Keep the internal date in sync so the inner picker always reflects the
    // committed value (it also survives parent value resets).
    setInternalDate(date);

    if (date) {
      const et = toEthiopianDate(date);
      setEthYear(et.year);
      setEthMonth(et.month);
      setGcDisplayed(date.clone().startOf("month"));
    }

    // Defer closing so the parent value can propagate back to the inner
    // picker before antd runs its close-flush (avoids a stale null submit).
    window.setTimeout(() => setOpen(false), 0);
  };

  const handleGregorianChange = (date: Dayjs | null) => {
    if (suppressFlushRef.current) {
      return;
    }
    commitDate(toMoment(date));
  };

  const handleEthiopianSelection = (day: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const newDate = toGregorianDate(ethYear, ethMonth, day);
    commitDate(newDate);
    if (onSelect) onSelect(newDate);
  };

  const handleGregorianSelection = (day: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const newDate = gcDisplayed.clone().date(day);
    commitDate(newDate);
    if (onSelect) onSelect(newDate);
  };

  // ---- Ethiopian calendar grid ----
  const getMonthDays = (year: number, month: number) => {
    if (month === 13) return isLeapEthiopicYear(year) ? 6 : 5;
    return 30;
  };

  const firstDayOfMonth = useMemo(
    () => toGregorianDate(ethYear, ethMonth, 1),
    [ethYear, ethMonth],
  );

  const ethiopianWeeks = useMemo(() => {
    const daysInMonth = getMonthDays(ethYear, ethMonth);
    const firstWeekday = firstDayOfMonth.day();

    const weeks: number[][] = [];
    let currentWeek: number[] = Array(7).fill(0);

    for (let day = 1; day <= daysInMonth; day++) {
      const position = (firstWeekday + day - 1) % 7;
      currentWeek[position] = day;
      if (position === 6 || day === daysInMonth) {
        weeks.push([...currentWeek]);
        currentWeek = Array(7).fill(0);
      }
    }

    if (currentWeek.some((d) => d !== 0)) {
      weeks.push([...currentWeek]);
    }

    return weeks;
  }, [ethYear, ethMonth, firstDayOfMonth]);

  const renderEthiopianDateCells = () => {
    return ethiopianWeeks.map((week, index) => (
      <tr key={index}>
        {week.map((d, i) => {
          const isToday =
            d !== 0 &&
            d === ethiopianToday.day &&
            ethMonth === ethiopianToday.month &&
            ethYear === ethiopianToday.year;
          const isSelected =
            ethiopianCurrentDate &&
            d === ethiopianCurrentDate.day &&
            ethMonth === ethiopianCurrentDate.month &&
            ethYear === ethiopianCurrentDate.year;
          const isMonthDate = d > 0;

          return (
            <td
              key={i}
              className={`ant-picker-cell
                ${isMonthDate ? "ant-picker-cell-in-view" : "ant-picker-cell-disabled"}
                ${isSelected ? "ant-picker-cell-selected" : ""}
                ${isToday ? "ant-picker-cell-today" : ""}`}
              onClick={(e) => {
                if (d !== 0) {
                  handleEthiopianSelection(d, e);
                }
              }}
            >
              <div className="ant-picker-cell-inner">
                {d ? toEthiopicNumeral(d) : ""}
              </div>
            </td>
          );
        })}
      </tr>
    ));
  };

  // ---- Gregorian calendar grid ----
  const gregorianWeeks = useMemo(() => {
    // gcDisplayed is always the start of a Gregorian month
    const daysInMonth = gcDisplayed.daysInMonth();
    const firstWeekday = gcDisplayed.day();

    const weeks: number[][] = [];
    let currentWeek: number[] = Array(7).fill(0);

    for (let day = 1; day <= daysInMonth; day++) {
      const position = (firstWeekday + day - 1) % 7;
      currentWeek[position] = day;
      if (position === 6 || day === daysInMonth) {
        weeks.push([...currentWeek]);
        currentWeek = Array(7).fill(0);
      }
    }

    if (currentWeek.some((d) => d !== 0)) {
      weeks.push([...currentWeek]);
    }

    return weeks;
  }, [gcDisplayed]);

  const renderGregorianDateCells = () => {
    return gregorianWeeks.map((week, index) => (
      <tr key={index}>
        {week.map((d, i) => {
          const cellDate = d > 0 ? gcDisplayed.clone().date(d) : null;
          const isToday = cellDate ? cellDate.isSame(gregorianToday, "day") : false;
          const isSelected =
            currentDate && cellDate ? currentDate.isSame(cellDate, "day") : false;
          const isMonthDate = d > 0;

          return (
            <td
              key={i}
              className={`ant-picker-cell
                ${isMonthDate ? "ant-picker-cell-in-view" : "ant-picker-cell-disabled"}
                ${isSelected ? "ant-picker-cell-selected" : ""}
                ${isToday ? "ant-picker-cell-today" : ""}`}
              onClick={(e) => {
                if (d !== 0) {
                  handleGregorianSelection(d, e);
                }
              }}
            >
              <div className="ant-picker-cell-inner">{d || ""}</div>
            </td>
          );
        })}
      </tr>
    ));
  };

  const ethiopianPanelNode = (
    <div
      className="ant-picker-panel"
      tabIndex={-1}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <div className="ant-picker-date-panel">
        <div className="ant-picker-header">
          <button
            tabIndex={-1}
            onClick={(e) => {
              e.stopPropagation();
              changeEthYear(-1);
            }}
            className="ant-picker-header-super-prev-btn"
          >
            <span className="ant-picker-super-prev-icon" />
          </button>

          <button
            tabIndex={-1}
            onClick={(e) => {
              e.stopPropagation();
              changeEthMonth(-1);
            }}
            className="ant-picker-header-prev-btn"
          >
            <span className="ant-picker-prev-icon" />
          </button>

          <div className="ant-picker-header-view">
            {`${ETHIOPIAN_MONTHS[ethMonth - 1]} ${ethYear}`}
          </div>

          <button
            tabIndex={-1}
            onClick={(e) => {
              e.stopPropagation();
              changeEthMonth(1);
            }}
            className="ant-picker-header-next-btn"
          >
            <span className="ant-picker-next-icon" />
          </button>

          <button
            tabIndex={-1}
            onClick={(e) => {
              e.stopPropagation();
              changeEthYear(1);
            }}
            className="ant-picker-header-super-next-btn"
          >
            <span className="ant-picker-super-next-icon" />
          </button>
        </div>

        <div className="ant-picker-body">
          <table className="ant-picker-content">
            <thead>
              <tr>
                {ETHIOPIAN_WEEKDAYS.map((weekday) => (
                  <th key={weekday} className="ant-picker-cell">
                    {weekday.slice(0, 2)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>{renderEthiopianDateCells()}</tbody>
          </table>
        </div>
      </div>
    </div>
  );

  const gregorianPanelNode = (
    <div
      className="ant-picker-panel"
      tabIndex={-1}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <div className="ant-picker-date-panel">
        <div className="ant-picker-header">
          <button
            tabIndex={-1}
            onClick={(e) => {
              e.stopPropagation();
              changeGCYear(-1);
            }}
            className="ant-picker-header-super-prev-btn"
          >
            <span className="ant-picker-super-prev-icon" />
          </button>

          <button
            tabIndex={-1}
            onClick={(e) => {
              e.stopPropagation();
              changeGCMonth(-1);
            }}
            className="ant-picker-header-prev-btn"
          >
            <span className="ant-picker-prev-icon" />
          </button>

          <div className="ant-picker-header-view">
            {gcDisplayed.format("MMMM YYYY")}
          </div>

          <button
            tabIndex={-1}
            onClick={(e) => {
              e.stopPropagation();
              changeGCMonth(1);
            }}
            className="ant-picker-header-next-btn"
          >
            <span className="ant-picker-next-icon" />
          </button>

          <button
            tabIndex={-1}
            onClick={(e) => {
              e.stopPropagation();
              changeGCYear(1);
            }}
            className="ant-picker-header-super-next-btn"
          >
            <span className="ant-picker-super-next-icon" />
          </button>
        </div>

        <div className="ant-picker-body">
          <table className="ant-picker-content">
            <thead>
              <tr>
                {GREGORIAN_WEEKDAYS.map((weekday) => (
                  <th key={weekday} className="ant-picker-cell">
                    {weekday}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>{renderGregorianDateCells()}</tbody>
          </table>
        </div>
      </div>
    </div>
  );

  return (
    <Space
      style={{ border: "1px solid #d9d9d9", borderRadius: 10, ...style }}
      className={className}
    >
      <Select
        size="small"
        variant="borderless"
        value={type}
        onChange={(value: DisplayType) => {
          setType(value);
        }}
        disabled={!!calendar}
        options={["GC", "ETH"].map((value) => ({ value, label: value }))}
        menuItemSelectedIcon={false}
      />

      <DatePicker
        size="small"
        disabled={disabled}
        allowClear={allowClear}
        picker="date"
        variant="borderless"
        value={toDayjs(currentDate)}
        format={format}
        placeholder={type === "ETH" ? "ቀን ይምረጡ" : "Select Date"}
        open={open}
        onOpenChange={setOpen}
        onChange={(date) => {
          handleGregorianChange(date);
        }}
        panelRender={() => (
          <div style={{ display: "flex" }}>
            <div ref={ethPanelRef}>{ethiopianPanelNode}</div>
            <div ref={datePanelRef}>{gregorianPanelNode}</div>
          </div>
        )}
      />
    </Space>
  );
};

export default DualDatePicker;
