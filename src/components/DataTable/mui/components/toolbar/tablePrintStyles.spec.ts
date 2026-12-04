import { dataTableClasses } from "../../styles";
import { printDataTable } from "./tablePrintStyles";

afterEach(() => {
  window.dispatchEvent(new Event("afterprint"));
  jest.restoreAllMocks();
});

function tableWithPrintButton() {
  const root = document.createElement("div");
  root.className = dataTableClasses.root;
  const button = document.createElement("button");
  root.append(button);
  return { root, button };
}

it("keeps the table scoped until a non-blocking print dialog closes", () => {
  const { root, button } = tableWithPrintButton();
  const print = jest.spyOn(window, "print").mockImplementation(() => {
    expect(root).toHaveAttribute("data-print-table");
  });
  printDataTable(button);
  expect(print).toHaveBeenCalledTimes(1);
  expect(root).toHaveAttribute("data-print-table");
  window.dispatchEvent(new Event("afterprint"));
  expect(root).not.toHaveAttribute("data-print-table");
});

it("clears the scope if printing throws", () => {
  const { root, button } = tableWithPrintButton();
  jest.spyOn(window, "print").mockImplementation(() => {
    throw new Error("Print unavailable");
  });
  expect(() => { printDataTable(button); }).toThrow("Print unavailable");
  expect(root).not.toHaveAttribute("data-print-table");
});

it("prints from a standalone toolbar", () => {
  const print = jest.spyOn(window, "print").mockImplementation(() => undefined);
  printDataTable(document.createElement("button"));
  expect(print).toHaveBeenCalledTimes(1);
});
