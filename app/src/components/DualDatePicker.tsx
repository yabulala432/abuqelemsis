import { DatePicker, Select, Space } from "antd";
import { isLeapEthiopicYear, toEthiopic, toGregorian } from "ethiopic-js";
import moment, { Moment } from "moment";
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

const ETHIOPIAN_WEEKDAYS = [
  "እሑድ",
  "ሰኞ",
  "ማክሰኞ",
  "ረቡዕ",
  "ሐሙስ",
  "አርብ",
  "ቅዳሜ",
];

export const toEthiopianDate = (gregorianDate: Moment) => {
  const [year, month, day] = toEthiopic(
    gregorianDate.year(),
    gregorianDate.month() + 1,
    gregorianDate.date()
  );
  return { year, month, day };
};

const toGregorianDate = (
  etYear: number,
  etMonth: number,
  etDay: number
): Moment => {
  const [year, month, day] = toGregorian(etYear, etMonth, etDay);
  return moment(`${year}-${month}-${day}`, "YYYY-MM-DD");
};

const zeroPad = (num: any): string =>
  String(num).padStart(2, "0");

export const formatEtDate = (
  date: Moment,
  format: "MMMM DD/YYYY" | "MMMM YYYY" | "YYYY" | "DD MMMM YYYY"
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
  const datePanelRef = useRef<any>(null);

  const [internalDate, setInternalDate] = useState<Moment | null>(null);
  const currentDate = value !== undefined ? value : internalDate;

  const [type, setType] = useState<DisplayType>("GC");
  const [open, setOpen] = useState(false);

  const ethiopianCurrentDate = useMemo(() => currentDate ? toEthiopianDate(currentDate) : null, [currentDate]);
  const ethiopianToday = useMemo(() => toEthiopianDate(moment()), []);

  const [displayedYear, setDisplayedYear] = useState<number>(
    ethiopianCurrentDate ? ethiopianCurrentDate.year : ethiopianToday.year
  );
  const [displayedMonth, setDisplayedMonth] = useState<number>(
    ethiopianCurrentDate ? ethiopianCurrentDate.month : ethiopianToday.month
  );

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event: MouseEvent) => {
      const ethPanel = ethPanelRef.current;
      const datePanel = datePanelRef.current;

      const datePickerPanel = document.querySelector(".ant-picker-dropdown");

      if (
        datePanel &&
        datePanel.contains(event.target as Node)
      ) {
        return;
      }

      if (
        ethPanel &&
        ethPanel.contains(event.target as Node)
      ) {
        return;
      }

      if (
        datePickerPanel &&
        datePickerPanel.contains(event.target as Node)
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

  useEffect(() => {
    if (!calendar) return;
    setType(calendar === "ETHIOPIAN" ? "ETH" : "GC");
  }, [calendar]);

  useEffect(() => {
    if (ethiopianCurrentDate) {
      setDisplayedYear(ethiopianCurrentDate.year);
      setDisplayedMonth(ethiopianCurrentDate.month);
    }
  }, [ethiopianCurrentDate]);

  const format = (date: Moment | null) => {
    if (type === "ETH") {
      if (!date) return "ቀን ይምረጡ";
      return formatEtDate(date, "MMMM DD/YYYY");
    }
    if (!date) return "Select Date";
    return date.format("MMM DD/YYYY");
  };

  const handleGregorianChange = (date: Moment | null) => {
    if (onChange) {
      onChange(date);
    }

    if (value === undefined) {
      setInternalDate(date);
    }

    if (date) {
      const et = toEthiopic(date.year(), date.month() + 1, date.date());
      setDisplayedYear(et[0]);
      setDisplayedMonth(et[1]);
    }

    setOpen(false);
  };

  const getMonthDays = (year: number, month: number) => {
    if (month === 13) return isLeapEthiopicYear(year) ? 6 : 5;
    return 30;
  };

  const handleDateSelection = (
    newYear: number,
    newMonth: number,
    newDay: number,
    e: React.MouseEvent
  ) => {
    e.stopPropagation();
    const newDate = toGregorianDate(newYear, newMonth, newDay);
    handleGregorianChange(newDate);
    onSelect && onSelect(newDate);
  };

  const firstDayOfMonth = useMemo(() => toGregorianDate(displayedYear, displayedMonth, 1), [displayedYear, displayedMonth]);

  const ethiopianWeeks = useMemo(() => {
    const daysInMonth = getMonthDays(displayedYear, displayedMonth);
    const firstWeekday = firstDayOfMonth.day();

    const weeks: number[][] = [];
    let currentWeek: number[] = Array(7).fill(0);

    for (let i = 0; i < firstWeekday; i++) {
      currentWeek[i] = 0;
    }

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
  }, [displayedYear, displayedMonth, firstDayOfMonth]);

  const renderEthiopianDateCells = () => {
    return ethiopianWeeks.map((week, index) => (
      <tr key={index}>
        {week.map((d, i) => {
          const isToday =
            d !== 0 &&
            d === ethiopianToday.day &&
            displayedMonth === ethiopianToday.month &&
            displayedYear === ethiopianToday.year;
          const isSelected =
            ethiopianCurrentDate &&
            d === ethiopianCurrentDate.day &&
            displayedMonth === ethiopianCurrentDate.month &&
            displayedYear === ethiopianCurrentDate.year;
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
                  handleDateSelection(displayedYear, displayedMonth, d, e);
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

  const customizePanelNode = (panelNode: React.ReactNode) => {
    const ethPanelNode = (
      <div
        className="ant-picker-panel"
        tabIndex={-1}
        onMouseDown={e => e.stopPropagation()}
      >
        <div className="ant-picker-date-panel">
          <div className="ant-picker-header">
            <button
              tabIndex={-1}
              onClick={(e) => {
                e.stopPropagation();
                setDisplayedYear((prev) => prev - 1);
              }}
              className="ant-picker-header-super-prev-btn"
            >
              <span className="ant-picker-super-prev-icon" />
            </button>

            <button
              tabIndex={-1}
              onClick={(e) => {
                e.stopPropagation();
                if (displayedMonth === 1) {
                  setDisplayedMonth(13);
                  setDisplayedYear((prev) => prev - 1);
                } else {
                  setDisplayedMonth((prev) => prev - 1);
                }
              }}
              className="ant-picker-header-prev-btn"
            >
              <span className="ant-picker-prev-icon" />
            </button>

            <div className="ant-picker-header-view">
              {`${ETHIOPIAN_MONTHS[displayedMonth - 1]} ${displayedYear}`}
            </div>

            <button
              tabIndex={-1}
              onClick={(e) => {
                e.stopPropagation();
                if (displayedMonth === 13) {
                  setDisplayedMonth(1);
                  setDisplayedYear((prev) => prev + 1);
                } else {
                  setDisplayedMonth((prev) => prev + 1);
                }
              }}
              className="ant-picker-header-next-btn"
            >
              <span className="ant-picker-next-icon" />
            </button>

            <button
              tabIndex={-1}
              onClick={(e) => {
                e.stopPropagation();
                setDisplayedYear((prev) => prev + 1);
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

    return (
      <div style={{ display: "flex", }}>
        <div ref={ethPanelRef}>{ethPanelNode}</div>
        <div ref={datePanelRef}>{panelNode}</div>
      </div>
    );
  };

  return (
    <Space
      style={{ border: "1px solid #d9d9d9", borderRadius: 10, ...style }}
      className={className}
    >
      <Select size="small"
        bordered={false}
        value={type}
        onChange={(value: DisplayType) => {
          console.log("Type changed to:", value);
        }}
        onSelect={(value) => {
          setType(value);
        }}
        disabled={!!calendar}
        options={["GC", "ETH"].map((value) => ({ value, label: value }))}
        menuItemSelectedIcon={false}
      />

      <DatePicker size="small"
        disabled={disabled}
        allowClear={allowClear}
        picker="date"
        bordered={false}
        value={currentDate}
        onChange={(date) => {
          console.log("Date changed:", date);
          handleGregorianChange(date);
        }}
        onSelect={onSelect}
        format={format}
        panelRender={customizePanelNode}
        open={open}
        onOpenChange={(isOpen) => {
          if (isOpen)
            setOpen(isOpen);
        }}
        onPanelChange={(date) => {
          console.log("Panel changed to:", date ? date.format("YYYY-MM-DD") : null);
          if (date) {
            const et = toEthiopianDate(date);
            setDisplayedYear(et.year);
            setDisplayedMonth(et.month);
          }
        }}
      />
    </Space>
  );
};

export default DualDatePicker;
