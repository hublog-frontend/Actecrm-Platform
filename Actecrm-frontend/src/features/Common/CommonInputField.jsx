import React, { useRef, useLayoutEffect } from "react";
import { TextField } from "@mui/material";
import "./commonstyles.css";
import { capitalizeWords } from "./Validation";

export default function CommonInputField({
  label,
  placeholder,
  value,
  onChange,
  error,
  required,
  height,
  fontSize,
  labelFontSize,
  labelMarginTop,
  errorFontSize,
  ref: passedRef,
  maxLength,
  type,
  onFocus,
  onBlur,
  disabled,
  onInput,
  borderLeftNone,
  rows,
  multiline = false,
  outsideLabel,
  errorLabel,
  endAdornment,
  startAdornment,
  disableAutoCapitalize = false,
}) {
  const inputRef = useRef(null);
  const cursorRef = useRef(null);

  const handleChange = (e) => {
    let rawValue = e.target.value.replace(/^\s+/, ""); // Removes leading spaces
    const isSelectionSupported = ![
      "number",
      "email",
      "date",
      "time",
      "month",
      "range",
      "color",
    ].includes(type);
    const { selectionStart, selectionEnd } = isSelectionSupported
      ? e.target
      : { selectionStart: null, selectionEnd: null };

    // Store cursor position
    if (isSelectionSupported) {
      cursorRef.current = { start: selectionStart, end: selectionEnd };
    }

    if (
      disableAutoCapitalize ||
      label === "Email" ||
      label === "Trainer Email" ||
      errorLabel === "Trainer Email"
    ) {
      if (onChange) {
        onChange({ target: { value: rawValue } });
      }
    } else {
      const newValue = capitalizeWords(rawValue);
      if (onChange) {
        onChange({ target: { value: newValue } });
      }
    }
  };

  useLayoutEffect(() => {
    if (
      inputRef.current &&
      cursorRef.current &&
      !["number", "email", "date", "time", "month", "range", "color"].includes(
        type,
      )
    ) {
      const { start, end } = cursorRef.current;
      inputRef.current.setSelectionRange(start, end);
      cursorRef.current = null;
    }
  }, [value, type]);

  return (
    <div>
      <TextField
        className="common_inputfield"
        label={label}
        value={value}
        placeholder={placeholder}
        rows={rows}
        onChange={handleChange}
        multiline={multiline}
        size="small"
        error={error ? true : false}
        autoComplete="on"
        helperText={
          error ? (
            <span
              className="common_inputfield_errortext"
              style={{
                fontSize: errorFontSize ? errorFontSize : "11px",
              }}
            >
              {errorLabel || label}
              {error}
            </span>
          ) : null
        }
        required={required}
        disabled={disabled}
        type={type}
        onFocus={onFocus}
        onBlur={onBlur}
        sx={{
          width: "100%",
          "& .MuiInputLabel-root": {
            fontSize: labelFontSize ? labelFontSize : "12px",
            marginTop: labelMarginTop ? labelMarginTop : "0px",
          },
          "& .MuiInputBase-root.MuiOutlinedInput-root": {
            borderLeft: "0px",
            borderTopLeftRadius: borderLeftNone ? "0px" : "4px",
            borderBottomLeftRadius: borderLeftNone ? "0px" : "4px",
          },
          "& fieldset": {
            borderLeft: borderLeftNone ? "0px" : "", // ✅ this controls the visible border
          },
          "& .MuiInputBase-input": {
            height: height || "36px",
            boxSizing: "border-box",
            fontSize: fontSize || "12px",

            "&::placeholder": {
              fontSize: "12px",
              color: "gray",
              opacity: 1,
            },
          },
          "& .MuiOutlinedInput-root.Mui-disabled": {
            backgroundColor: "#f5f5f5",
          },
          "& .MuiOutlinedInput-input.Mui-disabled": {
            WebkitTextFillColor: "#888",
            color: "#888",
          },
        }}
        inputRef={(node) => {
          inputRef.current = node;
          if (passedRef) {
            if (typeof passedRef === "function") passedRef(node);
            else passedRef.current = node;
          }
        }}
        slotProps={{
          htmlInput: { maxLength: maxLength },
          input: {
            maxLength: { maxLength },
            endAdornment: endAdornment,
            startAdornment: startAdornment,
          },
        }}
        onInput={onInput}
        onWheel={type === "number" ? (e) => e.target.blur() : undefined}
      />
    </div>
  );
}
