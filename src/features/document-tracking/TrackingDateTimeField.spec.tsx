import { ThemeProvider, createTheme } from "@mui/material/styles";
import { fireEvent, render, screen } from "@testing-library/react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { TrackingDateTimeField } from "./TrackingDateTimeField";
import { showFieldIssue } from "@/components/forms/formValidationFeedback";
function Fixture() {
  const form = useForm({ defaultValues: { date: "2026-10-27T14:35" } });
  const value = useWatch({ control: form.control, name: "date" });
  return <FormProvider {...form}><TrackingDateTimeField name="date" label="Received at" /><output aria-label="Stored date">{value}</output></FormProvider>;
}
it("renders day-month-year and retains an accessible calendar picker", () => {
  render(<Fixture />);
  const field = screen.getByRole("group", { name: "Received at" });
  expect(field).toHaveTextContent(/27-10-2026\s+14:35/);
  fireEvent.click(screen.getByRole("button", { name: /Choose date/ }));
  expect(screen.getByRole("dialog")).toBeInTheDocument();
});
it("updates the local ISO form value when a date section is edited", () => {
  render(<Fixture />);
  const day = screen.getByRole("spinbutton", { name: /day/i });
  fireEvent.focus(day);
  fireEvent.keyDown(day, { key: "ArrowUp" });
  expect(screen.getByLabelText("Stored date")).toHaveTextContent("2026-10-28T14:35");
});

it("uses the shared input size configured by the application theme", () => {
  const theme = createTheme({ components: { RazethTextField: { defaultProps: { size: "small" } } } });
  render(<ThemeProvider theme={theme}><Fixture /></ThemeProvider>);
  expect(screen.getByRole("group", { name: "Received at" })).toHaveClass("MuiPickersInputBase-inputSizeSmall");
});

it("associates accessible date sections with the field’s validation feedback", () => {
  render(<Fixture />);
  const setError = jest.fn();
  showFieldIssue({ setError }, screen.getByRole("spinbutton", { name: /day/i }), [
    { path: ["date"], message: "Due time cannot be before receipt time." },
  ]);
  expect(setError).toHaveBeenCalledWith("date", {
    type: "submitValidation",
    message: "Due time cannot be before receipt time.",
  });
});
