import { dataTableClasses } from "../../styles";

const attribute = "data-print-table";
const table = `[${attribute}]`;
const utilityColumns = [
  "__dataTableSelection",
  "__dataTableExpansion",
  "__dataTableActions",
  "__dataTableRowPinning",
].map(id => `[data-column-id="${id}"]`).join(", ");

export function printDataTable(button: HTMLElement) {
  const root = button.closest(`.${dataTableClasses.root}`);
  const clearPrintScope = () => {
    root?.removeAttribute(attribute);
  };
  root?.setAttribute(attribute, "");
  window.addEventListener("afterprint", clearPrintScope, { once: true });
  try {
    window.print();
  } catch (error) {
    window.removeEventListener("afterprint", clearPrintScope);
    clearPrintScope();
    throw error;
  }
}

export const tablePrintStyles = {
  "@media print": {
    [`body:has(${table}) :not(${table}, ${table} *, :has(${table}))`]: {
      display: "none !important",
    },
    [`body:has(${table}), body :has(${table})`]: {
      display: "block !important",
      margin: "0 !important",
      padding: "0 !important",
      overflow: "visible !important",
      maxWidth: "none !important",
      background: "white !important",
    },
    [table]: {
      "&, & *": {
        color: "#18212b !important",
        background: "transparent !important",
        boxShadow: "none !important",
      },
      "& button, & input, & [role='tooltip']": { display: "none !important" },
      [`& :is(${utilityColumns}), & :is(.${dataTableClasses.pagination}, .${dataTableClasses.selectionBar}, .${dataTableClasses.refreshingIndicator})`]: {
        display: "none !important",
      },
    },
  },
} as const;
