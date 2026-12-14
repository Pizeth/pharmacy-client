"use client";
import InputAdornment from "@mui/material/InputAdornment";
import { styled, useTheme } from "@mui/material/styles";
import { PickersTextField, type PickersTextFieldProps } from "@mui/x-date-pickers/PickersTextField";
import { DateTimePicker } from "@mui/x-date-pickers/DateTimePicker";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDateFns } from "@mui/x-date-pickers/AdapterDateFns";
import { format, parseISO } from "date-fns";
import { Controller, useFormContext } from "react-hook-form";
import { useInvalidLabelShake } from "@/components/inputs/useInvalidLabelShake";
import CalendarMonthOutlined from "@mui/icons-material/CalendarMonthOutlined";

const TrackingPickerTextField = styled(PickersTextField, {
  name: "RazethTrackingDateTimeField",
  slot: "TextField",
})({
  "& .MuiPickersOutlinedInput-root": {
    borderRadius: "var(--app-border-radius)",
  },
});

function PickerInput(props: PickersTextFieldProps) {
  const theme = useTheme();
  const size = theme.components?.RazethTextField?.defaultProps?.size;
  const labelRef = useInvalidLabelShake(Boolean(props.error));

  return (
    <TrackingPickerTextField
      {...props}
      data-form-field={props.name}
      size={size ?? props.size}
      slotProps={{
        ...props.slotProps,
        input: {
          ...props.slotProps?.input,
          startAdornment: (
            <InputAdornment position="start">
              <CalendarMonthOutlined aria-hidden="true" />
            </InputAdornment>
          ),
        },
        inputLabel: { ...props.slotProps?.inputLabel, ref: labelRef },
      }}
    />
  );
}

/** Values remain local ISO strings; the document form applies Cambodia's UTC+7 offset. */
export function TrackingDateTimeField({ name, label, required = false, disabled = false }: {
  readonly name: string; readonly label: string; readonly required?: boolean; readonly disabled?: boolean;
}) {
  const { control, clearErrors } = useFormContext();
  return <LocalizationProvider dateAdapter={AdapterDateFns}>
    <Controller name={name} control={control} render={({ field, fieldState }) => <DateTimePicker
      label={label}
      value={field.value ? parseISO(field.value) : null}
      onChange={value => {
        if (fieldState.error?.type === "submitValidation") clearErrors(name);
        field.onChange(value ? Number.isNaN(value.getTime()) ? "invalid" : format(value, "yyyy-MM-dd'T'HH:mm") : "");
      }}
      format="dd-MM-yyyy HH:mm"
      ampm={false}
      disabled={disabled}
      slots={{ textField: PickerInput }}
      slotProps={{ textField: { name, required, error: fieldState.invalid, helperText: fieldState.error?.message, fullWidth: true, onBlur: field.onBlur, inputRef: field.ref } }}
    />} />
  </LocalizationProvider>;
}
