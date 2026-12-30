import * as React from "react";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import "./commonstyles.css";
import dayjs from "dayjs";

export default function CommonNxtFollowupDatePicker({
  label,
  required,
  onChange,
  value,
  fontSize,
  height,
  labelFontSize,
  labelMarginTop,
  iconSize,
  leadTemperature,
  error,
  errorFontSize,
  disablePreviousDates,
  allowAllDates,
  disabled,
  maxDays: maxDaysProp = null,
}) {
  const [open, setOpen] = React.useState(false);

  return (
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <DatePicker
        label={label}
        value={value ? dayjs(value) : null} // convert JS Date to Dayjs
        onChange={(newValue) => {
          // Convert Dayjs to JS Date
          const jsDate = newValue ? newValue.toDate() : null;
          onChange(jsDate);
        }}
        open={!disabled && open} // ✅ only open if not disabled
        format="DD/MM/YYYY"
        onClose={() => setOpen(false)}
        onOpen={() => {
          if (!disabled) {
            setOpen(true);
          }
        }}
        shouldDisableDate={(date) => {
          if (allowAllDates) return false;

          const today = dayjs().startOf("day");

          let maxDays = 0;

          if (maxDaysProp !== null && maxDaysProp !== undefined) {
            maxDays = maxDaysProp;
          } else {
            switch (leadTemperature) {
              case 5:
                maxDays = 7;
                break;

              case 1:
                maxDays = 15;
                break;

              case 2:
                maxDays = 30;
                break;

              case 3:
                maxDays = 45;
                break;

              default:
                maxDays = 7;
                break;
            }
          }

          const selectedDate = date.startOf("day");

          // Disable previous dates
          if (
            selectedDate.isBefore(today) ||
            selectedDate.isSame(today, "day")
          ) {
            return true;
          }

          // Disable dates after the allowed range
          return selectedDate.isAfter(today.add(maxDays, "day"));
        }}
        slotProps={{
          day: {
            sx: {
              "&.Mui-selected": {
                backgroundColor: "#5b69ca !important", // your custom color
                color: "#fff", // text color on selected
                "&:hover": {
                  backgroundColor: "#4a58b0", // hover state
                },
              },
            },
            "&.MuiPickersDay-today": {
              backgroundColor: "#5b69ca", // optional
            },
          },
          popper: {
            disablePortal: false,
            sx: {
              zIndex: 999999999999999,
              "& .MuiYearCalendar-button": {
                fontSize: "13px !important", // desired font size
                fontFamily: "Poppins, sans-serif", // desired font family
              },
            },
          },
          actionBar: {
            actions: ["clear"], // ✅ add "clear" action
          },
          textField: {
            fullWidth: true,
            size: "small",
            required: required,
            error: error,
            disabled: disabled,
            helperText: error ? (
              <span
                style={{
                  position: "absolute",
                  bottom: "-16px", // adjust distance below the input
                  left: 12,
                  fontSize: errorFontSize ? errorFontSize : "11px",
                  color: "#d32f2f",
                }}
              >
                {label + error}
              </span>
            ) : null,
            onClick: () => setOpen(true),
            sx: {
              // label font
              "& .MuiPickersInputBase-root": {
                height: height ? height : "42px !important",
                fontFamily: "Poppins, sans-serif !important",
              },
              "& .MuiInputLabel-root": {
                fontFamily: "Poppins, sans-serif",
                fontSize: labelFontSize || "13px",
                marginTop: labelMarginTop ? labelMarginTop : "3px",
              },
              "& .MuiInputLabel-root.Mui-focused": {
                color: error ? "#d32f2f" : "#5b69ca", // custom focus color
              },
              // value font
              "& .MuiInputBase-input": {
                fontFamily: "Poppins, sans-serif !important",
                fontSize: fontSize || "13px",
                paddingTop: "10px", // Align vertically for 42px height
                paddingBottom: "10px",
              },
              "& .MuiPickersSectionList-root": {
                paddingTop: "10px",
                paddingBottom: "10px",
              },
              "& .MuiPickersSectionList-section": {
                fontFamily: "Poppins, sans-serif !important",
                fontSize: fontSize || "13px",
              },
              "& .MuiPickersSectionList-sectionContent": {
                fontFamily: "Poppins, sans-serif",
                fontSize: fontSize || "13px",
              },
              "& .MuiSvgIcon-root": {
                fontSize: iconSize || "20px",
                marginTop: "-1px",
              },
              /** ✅ Correct border overrides */
              "& .MuiOutlinedInput-notchedOutline": {
                borderColor: error ? "#ef4444" : "#cbd5e1", // default
              },
              "& .MuiPickersOutlinedInput-root .MuiPickersOutlinedInput-notchedOutline":
                {
                  borderColor: error ? "#ef4444" : "#cbd5e1",
                },
              "& .MuiPickersOutlinedInput-root:hover .MuiPickersOutlinedInput-notchedOutline":
                {
                  borderColor: error ? "#ef4444" : "#94a3b8",
                },
              "& .MuiPickersOutlinedInput-root.Mui-focused .MuiPickersOutlinedInput-notchedOutline":
                {
                  borderColor: error ? "#ef4444" : "#5b69ca !important",
                  borderWidth: 1,
                },
              "& .Mui-disabled": {
                backgroundColor: "#f5f5f5", // change background
                color: "#888", // change text color
                WebkitTextFillColor: "#888", // needed for iOS/Chrome to change disabled text color
              },
              "& .MuiFormHelperText-root": {
                color: "#d32f2f !important",
              },

              "& .MuiFormHelperText-root.Mui-error": {
                color: "#d32f2f !important",
              },
              "& .MuiFormHelperText-root.Mui-disabled": {
                color: "#d32f2f !important",
              },
            },
          },
        }}
      />
    </LocalizationProvider>
  );
}
