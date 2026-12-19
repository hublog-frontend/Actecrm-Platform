import * as React from "react";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { TimePicker } from "@mui/x-date-pickers";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import dayjs from "dayjs";
import { IoIosClose } from "react-icons/io";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";

export default function CommonMuiTimePicker({
  label,
  required,
  onChange,
  value,
  height,
  labelFontSize,
  labelMarginTop,
  error,
  errorFontSize,
  errorLabel,
  allowClear = false,
  disabled = false,
}) {
  // const [value, setValue] = React.useState(null);
  const [open, setOpen] = React.useState(false);

  return (
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <TimePicker
        label={label}
        value={value ? dayjs(value, "HH:mm:ss") : null} // convert JS Date to Dayjs
        onChange={(newValue) => {
          if (newValue && newValue.isValid()) {
            onChange(newValue.format("HH:mm:ss")); // return as "09:00:00"
          } else {
            onChange(null);
          }
        }}
        open={open}
        disabled={disabled}
        views={["hours", "minutes"]}
        onAccept={(newValue) => {
          if (newValue && newValue.isValid()) {
            onChange(newValue.format("HH:mm:ss"));
          }
          setOpen(false);
        }}
        ampm={true}
        onClose={() => setOpen(false)}
        onOpen={() => {
          if (disabled === true) {
            return;
          }
          setOpen(true);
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
            sx: {
              "& .MuiMultiSectionDigitalClockSection-item": {
                fontSize: "12px", // desired font size
                fontFamily: "Poppins, sans-serif", // desired font family
              },
              "& .Mui-selected": {
                backgroundColor: "#5b69ca !important",
                color: "#fff !important",
              },
              "& .Mui-selected:hover": {
                backgroundColor: "#5b69ca !important",
                color: "#fff !important",
              },
              "& .MuiButton-root": {
                color: "#5b69ca !important",
                fontSize: "13px !important",
              },
            },
          },
          textField: {
            fullWidth: true,
            size: "small",
            required: required,
            error: error,
            helperText: error ? (
              <span
                style={{
                  position: "absolute",
                  bottom: "-16px", // adjust distance below the input
                  left: "12px",
                  fontSize: errorFontSize ? errorFontSize : "10px",
                  color: "#d32f2f",
                }}
              >
                {label + error}
              </span>
            ) : null,
            onClick: () => {
              if (disabled === true) {
                return;
              }
              setOpen(true);
            },
            InputProps: {
              endAdornment: (
                <>
                  {allowClear && value && (
                    <InputAdornment position="end">
                      <IconButton
                        size="small"
                        onClick={(e) => {
                          e.stopPropagation();
                          onChange(null); // clear value
                        }}
                      >
                        <IoIosClose size={18} />
                      </IconButton>
                    </InputAdornment>
                  )}
                </>
              ),
            },
            sx: {
              "& .MuiInputBase-input::placeholder": {
                fontSize: "12px !important",
                color: "gray !important",
                opacity: "1 !important",
              },
              // label font
              "& .MuiPickersInputBase-root": {
                height: height || "36px !important",
                fontFamily: "Poppins, sans-serif !important",
              },
              "& .MuiInputLabel-root": {
                fontFamily: "Poppins, sans-serif",
                fontSize: labelFontSize || "12px",
                marginTop: labelMarginTop || "0px",
              },
              "& .MuiInputLabel-root.Mui-focused": {
                color: error ? "#d32f2f" : "#5b69ca", // custom focus color
              },
              // value font
              "& .MuiPickersSectionList-section": {
                fontFamily: "Poppins, sans-serif !important",
                fontSize: "12px",
                marginTop: "1px",
              },
              "& .MuiPickersSectionList-sectionContent": {
                fontFamily: "Poppins, sans-serif",
                fontSize: "12px",
              },
              "& .MuiSvgIcon-root": {
                fontSize: "20px",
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
            },
          },
        }}
      />
    </LocalizationProvider>
  );
}
