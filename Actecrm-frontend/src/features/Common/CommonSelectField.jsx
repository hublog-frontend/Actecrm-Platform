import React from "react";
import InputLabel from "@mui/material/InputLabel";
import FormControl from "@mui/material/FormControl";
import FormHelperText from "@mui/material/FormHelperText";
import Autocomplete from "@mui/material/Autocomplete";
import TextField from "@mui/material/TextField";
import "./commonstyles.css";

export default function CommonSelectField({
  label,
  value,
  placeholder,
  onChange,
  error,
  required,
  options = [],
  fontSize,
  valueMarginTop,
  labelFontSize,
  optionsFontSize,
  width,
  height,
  style,
  labelMarginTop,
  downArrowIconTop,
  helperTextContainerStyle,
  disableClearable,
  disabled,
  errorFontSize,
  renderOption,
  groupBy,
  showLabelStatus,
  borderRightNone,
  borderLeftNone,
  onFocus,
  onBlur,
  onInputChange,
  filterOptions,
  noOptionsText,
  inputValue,
  errorLabel,
  loading = false, // ✅ Add this
}) {
  const formatOptionLabel = (option) => {
    if (!option) return "";
    if (showLabelStatus === "Name") return option?.name || "";
    if (showLabelStatus === "Email") return option?.email || "";
    if (showLabelStatus === "Mobile") return option?.mobile || "";
    if (showLabelStatus === "Trainer Id") return option?.trainer_code || "";
    if (option?.user_name) {
      return option?.view_user_id
        ? `${option.view_user_id} - ${option.user_name}`
        : option.user_name;
    }
    return option?.exp_range || option?.name || option?.label || "";
  };

  return (
    <div style={style}>
      <FormControl
        fullWidth
        className="common_selectfield"
        size="small"
        sx={{
          flex: 1,
          width: width ? width : "100%",
          "& .MuiInputLabel-root": {
            fontSize: labelFontSize || "12px",
            padding: "0px 0px",
            marginTop: labelMarginTop ? labelMarginTop : "0px",
            fontFamily: "Poppins,  sans-serif",
          },
          "& .MuiOutlinedInput-root": {
            height: height || "36px",
          },
          "& .MuiAutocomplete-input": {
            fontSize: fontSize || "12px",
            marginTop: "0px",
          },
          "& .Mui-disabled": {
            backgroundColor: "#f5f5f5", // change background
            color: "#888", // change text color
            WebkitTextFillColor: "#888", // needed for iOS/Chrome to change disabled text color
          },
        }}
      >
        <Autocomplete
          options={options}
          loading={loading}
          filterOptions={filterOptions}
          onInputChange={onInputChange}
          {...(inputValue !== undefined ? { inputValue } : {})}
          value={
            options.find(
              (opt) => String(opt.user_id ?? opt.id) === String(value),
            ) || null
          }
          getOptionLabel={formatOptionLabel}
          onChange={(event, newValue) =>
            onChange({
              target: {
                value: newValue
                  ? String(newValue.user_id ?? newValue.id ?? "")
                  : "",
                option: newValue || null,
              },
            })
          }
          loadingText={
            <span
              style={{
                fontSize: "13px",
                color: "#888",
              }}
            >
              Loading...
            </span>
          }
          disableClearable={disableClearable ?? true}
          getOptionDisabled={(option) =>
            Boolean(option.isHint) ||
            option.is_active === false ||
            option.is_active === 0
          }
          sx={{
            "& .MuiAutocomplete-clearIndicator": {
              "& .MuiSvgIcon-root": {
                fontSize: "16px",
              },
            },
          }}
          noOptionsText={
            loading ? (
              <span
                style={{
                  fontSize: "12px",
                  color: "#888",
                  fontFamily: "Poppins, sans-serif",
                }}
              >
                Loading...
              </span>
            ) : noOptionsText !== undefined ? (
              noOptionsText
            ) : (
              <span
                style={{
                  fontSize: "13px",
                  color: "#888",
                  fontFamily: "Poppins, sans-serif",
                }}
              >
                No data found
              </span>
            )
          }
          renderInput={(params) => (
            <TextField
              {...params}
              placeholder={placeholder}
              size="small"
              label={label}
              required={required}
              sx={{
                "& .MuiInputBase-input": {
                  fontSize: fontSize || "12px",
                  transform: "translateY(-0.8px)",

                  "&::placeholder": {
                    fontSize: "12px",
                    color: "gray",
                    transform: "translateY(-0.5px)",
                    opacity: 1,
                  },
                },
                "& .MuiOutlinedInput-notchedOutline": {
                  borderRight: borderRightNone ? "none" : "", // ⬅️ removes the right border
                  borderLeft: borderLeftNone ? "none" : "",
                  borderTopRightRadius: borderRightNone ? "0px" : "4px",
                  borderBottomRightRadius: borderRightNone ? "0px" : "4px",
                  borderTopLeftRadius: borderLeftNone ? "0px" : "4px",
                  borderBottomLeftRadius: borderLeftNone ? "0px" : "4px",
                },
              }}
              className="common_inputfield"
              error={error}
              onFocus={onFocus}
              onBlur={onBlur}
            />
          )}
          slotProps={{
            listbox: {
              sx: {
                "& .MuiAutocomplete-option": {
                  fontSize: optionsFontSize || "12px",
                },
                "& .MuiAutocomplete-option[aria-selected='true']": {
                  backgroundColor: "#5b69ca26",
                },
                "& .MuiAutocomplete-option[aria-selected='true']:hover": {
                  backgroundColor: "#5b69ca26",
                },
              },
            },
          }}
          disabled={disabled}
          renderOption={
            renderOption ||
            ((props, option) => {
              const { key, ...restProps } = props;
              if (option?.isAddAction) {
                return (
                  <li
                    key={key}
                    {...restProps}
                    style={{
                      borderTop: "1px dashed #e2e8f0",
                      marginTop: "4px",
                      padding: "8px 12px",
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      color: "#4f46e5",
                      fontWeight: 600,
                      fontSize: "12.5px",
                      backgroundColor: "#fafbff",
                    }}
                  >
                    <span
                      style={{
                        width: "22px",
                        height: "22px",
                        borderRadius: "6px",
                        backgroundColor: "#eef2ff",
                        color: "#4f46e5",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: "15px",
                        fontWeight: 700,
                        lineHeight: 1,
                        flexShrink: 0,
                      }}
                    >
                      +
                    </span>
                    <span>
                      {option?.label ||
                        option?.name?.replace(/^\+\s*/, "") ||
                        "Add New"}
                    </span>
                  </li>
                );
              }
              if (option?.isHint) {
                return (
                  <li
                    key={key}
                    {...restProps}
                    style={{
                      fontSize: "12px",
                      color: "#94a3b8",
                      fontStyle: "italic",
                      padding: "8px 12px",
                    }}
                  >
                    {option?.name || ""}
                  </li>
                );
              }
              if (!option?.icon) {
                return (
                  <li key={key} {...restProps}>
                    {formatOptionLabel(option)}
                  </li>
                );
              }
              return (
                <li key={key} {...restProps}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "9px",
                      padding: "2px 0",
                    }}
                  >
                    <span
                      style={
                        option.noIconBg || option.bg === "transparent"
                          ? {
                              color: option.color || "#475569",
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              flexShrink: 0,
                              width: "18px",
                            }
                          : {
                              width: "26px",
                              height: "26px",
                              borderRadius: "6px",
                              backgroundColor: option.bg || "#f1f5f9",
                              color: option.color || "#475569",
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              flexShrink: 0,
                            }
                      }
                    >
                      {option.icon}
                    </span>
                    <span
                      style={{
                        color: option.textColor || option.color || "#1e293b",
                        fontWeight: 500,
                        fontSize: "12.5px",
                      }}
                    >
                      {formatOptionLabel(option)}
                    </span>
                  </div>
                </li>
              );
            })
          }
          groupBy={groupBy}
        />

        {error && (
          <div style={helperTextContainerStyle}>
            <FormHelperText
              className="common_selectfield_errortext"
              style={{
                fontSize: errorFontSize ? errorFontSize : "10px",
              }}
            >
              {(errorLabel || label || "") +
                (errorLabel || label ? " " : "") +
                error}
            </FormHelperText>
          </div>
        )}
      </FormControl>
    </div>
  );
}
