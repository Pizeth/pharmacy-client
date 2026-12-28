"use client";

import { useState } from "react";
import type { RowData } from "@tanstack/table-core";
import { IconButton, useColorScheme } from "@mui/material";
import { DarkModeOutlined, LightModeOutlined } from "@mui/icons-material";
import { DataTable } from "@/components/DataTable";
import { ResourceTableLoading } from "./ResourceTableLoading";
import { CompactCardToggle } from "./CompactCardToggle";
import type { DataTableBulkAction, DataTableProps, DataTableRowAction, DataTableSelectionContext } from "@/components/DataTable";

function selectedRecordActions<TData extends RowData>(actions: readonly DataTableRowAction<TData>[]): DataTableBulkAction<TData>[] {
  return actions.filter(action => action.id === "edit" || action.id === "delete").map(action => {
    const selected = ({ table, selectedCount, selectedRows }: DataTableSelectionContext<TData>) =>
      selectedCount === 1 && selectedRows.length === 1 ? { table, row: selectedRows[0] } : undefined;
    return {
      id: `${action.id}-selected`,
      label: action.id === "edit" ? "Edit selected" : "Delete selected",
      color: action.color === "default" ? "inherit" : action.color ?? "inherit",
      renderIcon: context => {
        const row = context.selectedRows[0];
        return row ? action.renderIcon?.({ table: context.table, row }) : undefined;
      },
      isHidden: context => {
        const row = selected(context);
        return row ? action.isHidden?.(row) === true : false;
      },
      isDisabled: context => {
        const row = selected(context);
        return !row || action.isDisabled?.(row) === true;
      },
      onClick: context => {
        const row = selected(context);
        if (row && !action.isHidden?.(row) && !action.isDisabled?.(row)) action.onClick(row);
      },
    };
  });
}

/** Application policy only. Queries, mutations and row content stay resource-owned. */
export function ResourceDataTable<TData extends RowData>({
  resourceId, onViewRecord, toolbar, card, tableProps, persistence, selectionBar, footerRowActions, loading = false, loadingMessage, ...props
}: DataTableProps<TData> & { readonly resourceId: string; readonly onViewRecord?: (record: TData) => void; readonly loading?: boolean; readonly loadingMessage?: string; readonly footerRowActions?: readonly DataTableRowAction<TData>[] }) {
  const { mode, systemMode, setMode } = useColorScheme();
  const [compact, setCompact] = useState(card?.compactCard ?? false);
  const dark = (mode === "system" ? systemMode : mode) === "dark";
  const config = typeof toolbar === "object" ? toolbar : {};
  if (loading) return <ResourceTableLoading message={loadingMessage} />;
  return <DataTable
    defaultDisplayMode={card ? "auto" : "table"}
    autoCardBreakpoint="md"
    tableWidth="100%"
    pagination={{}}
    defaultShowColumnFilters={false}
    columnFilterDisplayMode="subheader"
    {...props}
    selectionBar={selectionBar === false ? false : {
      showCount: toolbar === false || config.showSelectionSummary === false,
      buttonVariant: "outlined",
      actions: footerRowActions && selectedRecordActions(footerRowActions),
      ...selectionBar,
    }}
    rowClickSelectedOnly={onViewRecord ? true : props.rowClickSelectedOnly}
    onRowClick={onViewRecord ? (row) => onViewRecord(row.original) : props.onRowClick}
    tableProps={{ stickyHeader: true, ...tableProps }}
    persistence={persistence ?? { storageId: resourceId }}
    card={card ? {
      ...card, compactCard: compact,
      clickSelectedOnly: onViewRecord ? true : card.clickSelectedOnly,
      onClick: onViewRecord ? ({ row }) => onViewRecord(row.original) : card.onClick,
    } : undefined}
    toolbar={toolbar === false ? false : {
      searchMode: "collapsible", defaultSearchOpen: true, searchPosition: "center",
      searchDebounceMs: 300, enableFilterToggle: true, showFilterStatus: true,
      enableColumnManager: true, enableDensity: true, enableFullscreen: true,
      enableDisplayModeToggle: !!card,
      ...config,
      endContent: <>{config.endContent}{card && <CompactCardToggle checked={compact} onChange={setCompact} />}
        <IconButton aria-label="toggle dark/light theme" onClick={() => setMode(dark ? "light" : "dark")}>{dark ? <LightModeOutlined fontSize="small" /> : <DarkModeOutlined fontSize="small" />}</IconButton>
      </>,
    }}
  />;
}
