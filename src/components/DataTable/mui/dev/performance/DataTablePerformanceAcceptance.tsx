"use client";

import {
  Profiler,
  memo,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  ProfilerOnRenderCallback,
  RefObject,
} from "react";

import {
  Button,
  Dialog,
  DialogActions,
  DialogTitle,
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  Typography,
} from "@mui/material";
import {
  styled,
  ThemeProvider,
  type Theme,
} from "@mui/material/styles";

import {
  DataTable,
} from "../../components/DataTable";
import type {
  DataTableCardConfig,
  DataTableDisplayMode,
} from "../../presentation";
import {
  dataTableClasses,
} from "../../styles";
import {
  createMuiDataTableColumnHelper,
  useMuiDataTable,
} from "../../table";
import {
  EMPTY_DATA_TABLE_PERFORMANCE_METRICS,
  recordDataTablePerformanceCommit,
} from "./performanceMetrics";
import type {
  DataTablePerformanceMetrics,
} from "./performanceMetrics";
import { DataTableDiagnosticCommit, DataTableRenderDiagnosticsContext } from "../../diagnostics/renderDiagnostics";
import { DataTableSelectAllCheckbox } from "../../columns/selection/DataTableSelectAllCheckbox";
import { DataTableSelectRowCheckbox } from "../../columns/selection/DataTableSelectRowCheckbox";
import { DataTableExpandRowButton } from "../../columns/expansion/DataTableExpandRowButton";
import { WindowedPerformanceTable } from "./WindowedPerformanceTable";
import { createRenderDiagnosticCollector, type RenderDiagnosticCollector } from "./renderDiagnosticCollector";
import type { MuiDataTableInstance } from "../../table";

const DiagnosticActions = styled(Stack, { name: "DiagnosticActions", slot: "Root" })({ flexWrap: "wrap" });
const PerformanceControls = styled(Stack, { name: "PerformanceControls", slot: "Root" })(({ theme }) => ({ alignItems: "stretch", [theme.breakpoints.up("md")]: { alignItems: "center" } }));
const PerformanceActions = styled(Stack, { name: "PerformanceActions", slot: "Root" })({ flexWrap: "wrap" });

/** Creates an RTL variant of the fixture theme without mutating the original theme. */
const withRtlDirection = (theme: Theme): Theme => ({ ...theme, direction: "rtl" });

const COMPONENT_NAME =
  "RazethDataTablePerformance";

const Root = styled(
  "main",
  {
    name:
      COMPONENT_NAME,
    slot:
      "Root",
  },
)(({ theme }) => ({
  minHeight:
    "100vh",
  padding:
    theme.spacing(2),
  backgroundColor:
    (
      theme.vars ??
      theme
    ).palette.background.default,
  color:
    (
      theme.vars ??
      theme
    ).palette.text.primary,
}));

const ControlsRoot = styled(
  Paper,
  {
    name:
      COMPONENT_NAME,
    slot:
      "Controls",
  },
)(({ theme }) => ({
  padding:
    theme.spacing(2),
  marginBlock:
    theme.spacing(2),
}));

const MetricsRoot = styled(
  Paper,
  {
    name:
      COMPONENT_NAME,
    slot:
      "Metrics",
  },
)(({ theme }) => ({
  padding:
    theme.spacing(2),
  marginBlockEnd:
    theme.spacing(2),
}));

const TableSurfaceRoot =
  styled(
    "section",
    {
      name:
        COMPONENT_NAME,
      slot:
        "TableSurface",
    },
  )({
    minWidth:
      0,
  });

const DetailRoot = styled(
  "div",
  {
    name:
      COMPONENT_NAME,
    slot:
      "Detail",
  },
)(({ theme }) => ({
  padding:
    theme.spacing(2),
}));

const CardBodyRoot = styled(
  "div",
  {
    name:
      COMPONENT_NAME,
    slot:
      "CardBody",
  },
)(({ theme }) => ({
  display:
    "grid",
  gap:
    theme.spacing(0.5),
}));

export interface DataTablePerformanceRow {
  readonly id: string;
  readonly name: string;
  readonly status: string;
  readonly values: readonly string[];
}

export interface DataTablePerformanceDomCounts {
  readonly rows: number;
  readonly cells: number;
  readonly cards: number;
}

const EMPTY_DOM_COUNTS:
  DataTablePerformanceDomCounts = {
    rows: 0,
    cells: 0,
    cards: 0,
  };

const ROW_COUNT_OPTIONS =
  [
    25,
    100,
    200,
    500,
    1000,
  ] as const;

const COLUMN_COUNT_OPTIONS =
  [
    8,
    16,
    32,
  ] as const;

const columnHelper =
  createMuiDataTableColumnHelper<DataTablePerformanceRow>();

/** Creates deterministic synthetic records for repeatable rendering and sorting measurements. */
function createRows(
  rowCount: number,
  valueColumnCount: number,
): DataTablePerformanceRow[] {
  return Array.from(
    {
      length:
        rowCount,
    },
    (
      _value,
      rowIndex,
    ) => ({
      id:
        String(
          rowIndex +
            1,
        ),
      name:
        `Record ${String(
          rowIndex + 1,
        ).padStart(
          4,
          "0",
        )}`,
      status:
        rowIndex % 3 ===
        0
          ? "Pending"
          : rowIndex % 3 ===
              1
            ? "Active"
            : "Archived",
      values:
        Array.from(
          {
            length:
              valueColumnCount,
          },
          (
            _cell,
            columnIndex,
          ) =>
            `R${rowIndex + 1} C${columnIndex + 1}`,
        ),
    }),
  );
}

/** Applies the fixture's select-sticky policy to every custom selection control. */
function togglePinnedSelection(row: {
  getIsSelected: () => boolean;
  pin: (position: false | "top") => void;
  toggleSelected: (selected?: boolean) => void;
}) {
  const selected = !row.getIsSelected();
  row.pin(selected ? "top" : false);
  row.toggleSelected(selected);
}

/** Provides a row-owned focus target outside the table DOM. */
function FixtureRowDialog() {
  const [open, setOpen] = useState(false);

  return <>
    <Button size="small" onClick={() => { setOpen(true); }}>Open row dialog</Button>
    <Dialog open={open} onClose={() => { setOpen(false); }} aria-labelledby="fixture-row-dialog-title">
      <DialogTitle id="fixture-row-dialog-title">Fixture row dialog</DialogTitle>
      <DialogActions>
        <Button onClick={() => { setOpen(false); }}>Close row dialog</Button>
      </DialogActions>
    </Dialog>
  </>;
}

/** Builds consistent columns for the baseline and interactive acceptance tracks. */
function createColumns(
  columnCount: number,
  interactive = false,
  showExpansionControl = false,
) {
  const valueColumnCount =
    Math.max(
      0,
      columnCount -
        2,
    );

  return columnHelper.columns([
    columnHelper.accessor(
      "name",
      {
        header:
          "Name",
        size:
          180,
        cell: interactive ? ({ row, getValue }) => row.id === "1"
          ? <>{getValue()} <FixtureRowDialog /></>
          : getValue() : undefined,
      },
    ),

    ...Array.from(
      {
        length:
          valueColumnCount,
      },
      (
        _value,
        index,
      ) =>
        columnHelper.accessor(
          (
            row,
          ) =>
            row.values[
              index
            ] ??
            "",
          {
            id:
              `value-${index + 1}`,
            header:
              `Value ${index + 1}`,
            size:
              140,
          },
        ),
    ),

    columnHelper.accessor(
      "status",
      {
        header: interactive ? () => <><DataTableSelectAllCheckbox /> Status</> : "Status",
        cell: interactive ? ({ row }) => <>
          <DataTableSelectRowCheckbox />
          {showExpansionControl && <DataTableExpandRowButton />}
          <Button size="small" onClick={() => { togglePinnedSelection(row); }}>Select {row.id}</Button>
        </> : undefined,
        size:
          140,
      },
    ),
  ]);
}

const cardConfig:
  DataTableCardConfig<DataTablePerformanceRow> =
  {
    enableSelection:
      true,
    enableExpansion:
      true,

    renderHeader: ({
      row,
    }) => (
      <Typography
        component="strong"
        variant="subtitle2"
      >
        {
          row.original
            .name
        }
      </Typography>
    ),

    renderBody: ({
      row,
    }) => (
      <CardBodyRoot>
        <Typography variant="body2">
          {
            row.original
              .values[0]
          }
        </Typography>

        <Typography
          variant="caption"
          color="text.secondary"
        >
          {
            row.original
              .status
          }
        </Typography>
      </CardBodyRoot>
    ),
  };

export interface PerformanceTableProps {
  readonly onTable?: (table: MuiDataTableInstance<DataTablePerformanceRow>) => void;
  readonly narrowOwner: boolean;
  readonly diagnostics: RenderDiagnosticCollector | null;
  readonly rowCount: number;
  readonly pageSize?: number;
  readonly windowed?: boolean;
  readonly integratedWindow?: boolean;
  readonly integratedPersistence?: boolean;
  readonly integratedInteractive?: boolean;
  readonly matchingControls?: boolean;
  readonly windowedDetails?: boolean;
  readonly windowedRtl?: boolean;
  readonly columnCount: number;
  readonly displayMode: DataTableDisplayMode;
  readonly onProfile: ProfilerOnRenderCallback;
  readonly surfaceRef:
    RefObject<HTMLElement | null>;
}

export const PerformanceTable =
  memo(
    function PerformanceTable(
      props:
        PerformanceTableProps,
    ) {
      const {
        narrowOwner,
        diagnostics,
        rowCount,
        pageSize = rowCount,
        columnCount,
        displayMode,
        onProfile,
        surfaceRef,
      } = props;

      const rowControls = props.integratedInteractive || props.matchingControls;
      const columns =
        useMemo(
          () =>
            createColumns(
              columnCount,
              rowControls,
              props.integratedInteractive,
            ),
          [
            columnCount,
            rowControls,
            props.integratedInteractive,
          ],
        );

      const data =
        useMemo(
          () =>
            createRows(
              rowCount,
              Math.max(
                0,
                columnCount -
                  2,
              ),
            ),
          [
            columnCount,
            rowCount,
          ],
        );

      const subscribedTable =
        useMuiDataTable({
          columns,
          data,
          columnResizeDirection: props.windowedRtl ? "rtl" : undefined,

          getRowId: (
            row,
          ) =>
            row.id,

          enableSorting:
            true,
          enableGlobalFilter: true,
          enableMultiSort:
            true,
          enableRowSelection:
            true,
          enableRowPinning:
            true,
          keepPinnedRows:
            false,
          enableColumnPinning:
            true,

          getRowCanExpand:
            () =>
              true,

          initialState: {
            pagination: {
              pageIndex:
                0,
              pageSize,
            },

            columnPinning: {
              start: [
                "name",
              ],
              end: [
                "status",
              ],
            },
          },
        }, narrowOwner ? (state) => ({ globalFilter: state.globalFilter }) : undefined);

      // The renderer's instance type exposes full state. This fixture-only
      // adapter keeps that snapshot while varying the owner's subscription;
      // renderer subscriptions still read the original full TanStack store.
      const table = Object.assign({}, subscribedTable, { state: subscribedTable.store.get() });
      useLayoutEffect(() => { props.onTable?.(table); });

      /** Dispatches a fixture interaction through the selected diagnostic owner. */
      const dispatch = (update: () => void) => diagnostics
        ? diagnostics.measureDispatch(update)
        : update();

      /** Toggles the first fixture record while preserving integrated select-sticky behavior. */
      const toggleFirstSelection =
        (): void => {
          diagnostics?.begin("selection");
          const first =
            table.getRow(
              "1",
            );

          dispatch(() => {
            if (props.integratedInteractive) togglePinnedSelection(first);
            else first.toggleSelected(!first.getIsSelected());
          });
        };

      /** Toggles the first fixture record detail state for interaction measurements. */
      const toggleFirstExpansion =
        (): void => {
          diagnostics?.begin("expansion");
          const first =
            table.getRow(
              "1",
            );

          dispatch(() => first.toggleExpanded(
            !first.getIsExpanded(),
          ));
        };

      /** Advances the fixture sorting state for a repeatable visible-sort measurement. */
      const toggleSort =
        (): void => {
          diagnostics?.begin("sorting");
          dispatch(() => table.setSorting(
            (
              current,
            ) => [
              {
                id:
                  "name",
                desc:
                  current[0]
                    ?.id ===
                  "name"
                    ? !current[0]
                        .desc
                    : false,
              },
            ],
          ));
        };

      const content = (
        <>
          {diagnostics && <DataTableDiagnosticCommit layer="owner" id="owner" />}
          <DiagnosticActions
            direction="row"
            spacing={1}
            useFlexGap
          >
            <Button
              type="button"
              variant="outlined"
              onClick={
                toggleFirstSelection
              }
            >
              Toggle first-row selection
            </Button>

            <Button
              type="button"
              variant="outlined"
              onClick={
                toggleFirstExpansion
              }
            >
              Toggle first-row expansion
            </Button>

            <Button
              type="button"
              variant="outlined"
              onClick={
                toggleSort
              }
            >
              Toggle name sort
            </Button>

            <Button
              type="button"
              variant="outlined"
              onClick={() => {
                diagnostics?.begin("reset");
                table.resetSorting();
                table.resetRowSelection();
                table.resetRowPinning();
                table.resetExpanded();
                table.resetGlobalFilter();
              }}
            >
              Reset interactions
            </Button>
            <Button onClick={() => {
              diagnostics?.begin("filtering");
              dispatch(() => table.setGlobalFilter(table.state.globalFilter ? "" : "Record 0001"));
            }}>Toggle name filter</Button>
            {props.integratedInteractive && (
              <Button onClick={() => {
                const rows = table.getRowModel().rows;
                table.setRowPinning({
                  top: rows.slice(0, 2).map((row) => row.id),
                  bottom: rows.slice(2).slice(-2).map((row) => row.id),
                });
              }}>Pin sample rows</Button>
            )}
          </DiagnosticActions>

          <TableSurfaceRoot
            ref={
              surfaceRef
            }
          >
            <Profiler
              id="DataTablePerformance"
              onRender={
                onProfile
              }
            >
              {props.windowed ? <WindowedPerformanceTable table={table} detailControls={props.windowedDetails} /> : <DataTable
                table={
                  table
                }
                tableProps={props.integratedWindow !== undefined ? { stickyHeader: true } : undefined}
                rowPinning={rowControls ? { displayMode: "select-sticky" } : undefined}
                windowRows={props.integratedInteractive ? "interactive" : props.integratedWindow}
                onRowClick={props.integratedInteractive ? togglePinnedSelection : undefined}
                persistence={props.integratedPersistence ? { storageId: "profile-integrated-window" } : false}
                card={
                  cardConfig
                }
                displayMode={props.integratedWindow !== undefined ? undefined : displayMode}
                defaultDisplayMode="table"
                toolbar={props.integratedWindow !== undefined ? {} : false}
                pagination={props.integratedWindow !== undefined
                  ? { pageSizeOptions: props.integratedInteractive ? [10, 25, 26, 50, 100, 200] : undefined }
                  : false}
                selectionBar={{}}
                renderDetailPanel={props.integratedWindow !== undefined && !props.integratedInteractive ? undefined : ({
                  row,
                }) => (
                  <DetailRoot>
                    <Typography variant="body2">
                      Detail panel for{" "}
                      {
                        row
                          .original
                          .name
                      }
                    </Typography>
                  </DetailRoot>
                )}
                containerProps={{
                  style: {
                    maxHeight:
                      "65vh",
                  },
                  tabIndex:
                    0,
                  "aria-label":
                    "Performance table scroll viewport",
                }}
              />}
            </Profiler>
          </TableSurfaceRoot>
        </>
      );

      return props.windowedRtl ? (
        <ThemeProvider theme={withRtlDirection}>
          <div dir="rtl">{content}</div>
        </ThemeProvider>
      ) : content;
    },
  );

/** Formats measured durations consistently in the fixture report. */
function formatDuration(
  duration: number,
): string {
  return `${duration.toFixed(
    2,
  )} ms`;
}

/**
 * Synthetic development-only performance baseline surface.
 *
 * This fixture intentionally measures the current non-virtualized renderer
 * before any virtualization dependency or production behavior is introduced.
 */
export function DataTablePerformanceAcceptance() {
  const collector = useMemo(() => createRenderDiagnosticCollector(), []);
  const [diagnosticsEnabled, setDiagnosticsEnabled] = useState(false);
  const [narrowOwner, setNarrowOwner] = useState(false);
  const [narrowRowSelection, setNarrowRowSelection] = useState(false);
  const diagnosticObserver = useMemo(() => ({
    ...collector.observer,
    narrowRowSelection,
  }), [collector, narrowRowSelection]);
  const [diagnosticSnapshot, setDiagnosticSnapshot] = useState(collector.snapshot);
  const [
    rowCount,
    setRowCount,
  ] =
    useState<number>(
      200,
    );

  const [
    columnCount,
    setColumnCount,
  ] =
    useState<number>(
      16,
    );

  const [
    displayMode,
    setDisplayMode,
  ] =
    useState<DataTableDisplayMode>(
      "table",
    );

  const [
    fixtureVersion,
    setFixtureVersion,
  ] =
    useState(0);

  const [
    metrics,
    setMetrics,
  ] =
    useState<DataTablePerformanceMetrics>(
      EMPTY_DATA_TABLE_PERFORMANCE_METRICS,
    );

  const [
    domCounts,
    setDomCounts,
  ] =
    useState<DataTablePerformanceDomCounts>(
      EMPTY_DOM_COUNTS,
    );

  const surfaceRef =
    useRef<HTMLElement>(
      null,
    );

  const readDomCounts =
    useCallback(
      (): void => {
        const root =
          surfaceRef.current;

        if (!root) {
          return;
        }

        setDomCounts({
          rows:
            root.querySelectorAll(
              "tbody tr",
            ).length,
          cells:
            root.querySelectorAll(
              "tbody td",
            ).length,
          cards:
            root.querySelectorAll(
              `.${dataTableClasses.cardItem}`,
            ).length,
        });
      },
      [],
    );

  const handleProfile =
    useCallback<ProfilerOnRenderCallback>(
      (
        _id,
        phase,
        actualDuration,
        baseDuration,
      ) => {
        if (diagnosticsEnabled) {
          collector.recordReactCommit(actualDuration);
          setDiagnosticSnapshot(collector.snapshot());
        }
        setMetrics(
          (
            previous,
          ) =>
            recordDataTablePerformanceCommit(
              previous,
              phase,
              actualDuration,
              baseDuration,
            ),
        );

        if (
          typeof window !==
          "undefined"
        ) {
          window.requestAnimationFrame(
            readDomCounts,
          );
        }
      },
      [
        readDomCounts,
        collector,
        diagnosticsEnabled,
      ],
    );

  /** Clears collected measurements before another fixture run. */
  const resetMeasurements =
    (): void => {
      collector.begin("mount");
      setMetrics(
        EMPTY_DATA_TABLE_PERFORMANCE_METRICS,
      );

      setDomCounts(
        EMPTY_DOM_COUNTS,
      );

      /**
       * Remount the fixture so the next profiler sample includes a clean mount.
       */
      setFixtureVersion(
        (
          previous,
        ) =>
          previous +
          1,
      );
    };

  return (
    <Root>
      <Typography
        component="h1"
        variant="h4"
      >
        DataTable performance baseline
      </Typography>

      <Typography
        variant="body2"
        color="text.secondary"
      >
        Development-only, non-virtualized baseline. Compare measurements only
        in the same browser, build mode, viewport and hardware. These numbers
        are evidence, not CI pass/fail thresholds.
      </Typography>

      <ControlsRoot variant="outlined">
        <PerformanceControls
          direction={{
            xs:
              "column",
            md:
              "row",
          }}
          spacing={2}
        >
          <FormControl
            size="small"
            fullWidth
          >
            <InputLabel id="performance-row-count-label">
              Rows
            </InputLabel>

            <Select
              labelId="performance-row-count-label"
              label="Rows"
              value={
                rowCount
              }
              onChange={(
                event,
              ) => {
                setRowCount(
                  Number(
                    event
                      .target
                      .value,
                  ),
                );
              }}
            >
              {ROW_COUNT_OPTIONS.map(
                (
                  option,
                ) => (
                  <MenuItem
                    key={
                      option
                    }
                    value={
                      option
                    }
                  >
                    {
                      option
                    }
                  </MenuItem>
                ),
              )}
            </Select>
          </FormControl>

          <FormControl
            size="small"
            fullWidth
          >
            <InputLabel id="performance-column-count-label">
              Columns
            </InputLabel>

            <Select
              labelId="performance-column-count-label"
              label="Columns"
              value={
                columnCount
              }
              onChange={(
                event,
              ) => {
                setColumnCount(
                  Number(
                    event
                      .target
                      .value,
                  ),
                );
              }}
            >
              {COLUMN_COUNT_OPTIONS.map(
                (
                  option,
                ) => (
                  <MenuItem
                    key={
                      option
                    }
                    value={
                      option
                    }
                  >
                    {
                      option
                    }
                  </MenuItem>
                ),
              )}
            </Select>
          </FormControl>

          <FormControl
            size="small"
            fullWidth
          >
            <InputLabel id="performance-display-mode-label">
              Presentation
            </InputLabel>

            <Select
              labelId="performance-display-mode-label"
              label="Presentation"
              value={
                displayMode
              }
              onChange={(
                event,
              ) => {
                setDisplayMode(
                  event
                    .target
                    .value as DataTableDisplayMode,
                );
              }}
            >
              <MenuItem value="table">
                Table
              </MenuItem>

              <MenuItem value="card">
                Card
              </MenuItem>
            </Select>
          </FormControl>

          <Button
            type="button"
            variant="contained"
            onClick={
              resetMeasurements
            }
          >
            Reset measurement
          </Button>
        </PerformanceControls>
      </ControlsRoot>

      <MetricsRoot variant="outlined">
        <PerformanceActions
          direction={{
            xs:
              "column",
            md:
              "row",
          }}
          spacing={3}
          useFlexGap
        >
          <Typography variant="body2">
            Commits:{" "}
            {
              metrics.commitCount
            }
          </Typography>

          <Typography variant="body2">
            Last:{" "}
            {
              formatDuration(
                metrics.lastActualDurationMs,
              )
            }
          </Typography>

          <Typography variant="body2">
            Average:{" "}
            {
              formatDuration(
                metrics.averageActualDurationMs,
              )
            }
          </Typography>

          <Typography variant="body2">
            Max:{" "}
            {
              formatDuration(
                metrics.maxActualDurationMs,
              )
            }
          </Typography>

          <Typography variant="body2">
            Base:{" "}
            {
              formatDuration(
                metrics.lastBaseDurationMs,
              )
            }
          </Typography>

          <Typography variant="body2">
            DOM rows:{" "}
            {
              domCounts.rows
            }
          </Typography>

          <Typography variant="body2">
            DOM cells:{" "}
            {
              domCounts.cells
            }
          </Typography>

          <Typography variant="body2">
            Card row nodes:{" "}
            {
              domCounts.cards
            }
          </Typography>
        </PerformanceActions>
      </MetricsRoot>

      <Button onClick={() => {
        setDiagnosticsEnabled((enabled) => !enabled);
        setNarrowOwner(false);
        setNarrowRowSelection(false);
      }}>
        {diagnosticsEnabled ? "Disable rerender diagnostics" : "Enable rerender diagnostics"}
      </Button>
      <Button disabled={!diagnosticsEnabled} onClick={() => setNarrowOwner((narrow) => !narrow)}>
        {narrowOwner ? "Use default owner subscription" : "Use narrow owner subscription"}
      </Button>
      <Button disabled={!diagnosticsEnabled} onClick={() => setNarrowRowSelection((narrow) => !narrow)}>
        {narrowRowSelection ? "Use default row selection subscription" : "Use row-specific selection probe"}
      </Button>
      {diagnosticsEnabled && <MetricsRoot variant="outlined">
        <Typography variant="body2">Committed subscribed output: table rows/cells or card rows; mount effects may replay in Strict Mode. Cards have no table-cell commits. Model reads include cached retrieval and pinning-display work; durations overlap React Profiler time.</Typography>
        <Typography variant="body2">
          {diagnosticSnapshot.operation}: {diagnosticSnapshot.uniqueRows} rows / {diagnosticSnapshot.uniqueCells} cells committed;
          React {diagnosticSnapshot.reactActualMs} ms; model read {diagnosticSnapshot.modelReadMs} ms;
          dispatch {diagnosticSnapshot.stateDispatchMs} ms.
        </Typography>
        <details>
          <summary>Per-row committed outputs</summary>
          <Typography variant="body2">Diagnostics: {JSON.stringify(diagnosticSnapshot, null, 2)}</Typography>
        </details>
      </MetricsRoot>}
      <DataTableRenderDiagnosticsContext.Provider value={diagnosticsEnabled ? diagnosticObserver : null}>
      <PerformanceTable
        narrowOwner={narrowOwner}
        diagnostics={diagnosticsEnabled ? collector : null}
        key={
          `${fixtureVersion}:${rowCount}:${columnCount}:${displayMode}:${narrowOwner}:${narrowRowSelection}`
        }
        rowCount={
          rowCount
        }
        columnCount={
          columnCount
        }
        displayMode={
          displayMode
        }
        onProfile={
          handleProfile
        }
        surfaceRef={
          surfaceRef
        }
      />
      </DataTableRenderDiagnosticsContext.Provider>
    </Root>
  );
}
