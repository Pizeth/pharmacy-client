"use client";
import { ResourceBadge as Chip } from "@/components/Tables/ResourceBadge";
import { formatAdminDate } from "@/lib/utils/adminDate";

import {
  Box,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import { getTranslationKeyLocaleColor } from "../locales";
import type { TranslationValue } from "../schemas";
import { styled } from "@mui/material/styles";

const LocaleBadges = styled(Stack, { name: "LocaleBadges", slot: "Root" })({ flexWrap: "wrap" });
const AlignedLocaleBadges = styled(Stack, { name: "AlignedLocaleBadges", slot: "Root", shouldForwardProp: (prop) => prop !== "justifyContent" })<{ justifyContent: "center" | "flex-end" | "flex-start" }>(({ justifyContent }) => ({ flexWrap: "wrap", justifyContent: justifyContent }));

/**
 * ------------------------------------------------------------------
 * Empty-value cell representation for TranslationKey-specific cells.
 * ------------------------------------------------------------------
 */

export function TranslationKeyEmptyCell() {
  return (
    <Typography component="span" variant="body2" color="text.disabled">
      —
    </Typography>
  );
}

/**
 * ------------------------------------------------------------------
 * Category cell
 * ------------------------------------------------------------------
 */

export interface TranslationKeyCategoryCellProps {
  readonly name: string;
}

export function TranslationKeyCategoryCell({
  name,
}: TranslationKeyCategoryCellProps) {
  return <Chip label={name} size="small" variant="outlined" />;
}

/**
 * ------------------------------------------------------------------
 * Available Locale badges
 * ------------------------------------------------------------------
 */

export interface TranslationKeyLocalesCellProps {
  readonly translations: readonly TranslationValue[];
  readonly align?: "start" | "center" | "end"; // Accepts standard alignment values
}

export function TranslationKeyLocalesCell1({
  translations,
}: TranslationKeyLocalesCellProps) {
  if (translations.length === 0) {
    return <TranslationKeyEmptyCell />;
  }

  return (
    <LocaleBadges direction="row" spacing={0.5} useFlexGap>
      {translations.map((translation) => (
        <Chip key={translation.id} label={translation.locale} color={getTranslationKeyLocaleColor(translation.locale)} size="small" />
      ))}
    </LocaleBadges>
  );
}

export function TranslationKeyLocalesCell({
  translations,
  align = "start",
}: TranslationKeyLocalesCellProps) {
  // Replace 'any' with your actual table types

  if (translations.length === 0) {
    return <TranslationKeyEmptyCell />;
  }

  // Map the text-alignment to flex justification
  // Convert text alignment keyword to flex layout keyword
  const justifyContent =
    align === "center" ? "center" : align === "end" ? "flex-end" : "flex-start";

  return (
    <AlignedLocaleBadges
      direction="row"
      spacing={0.5}
      useFlexGap
      justifyContent={justifyContent} // Dynamically justify the flex items
    >
      {translations.map((translation) => {
        // Keep each locale tone stable across all presentations.
        const chipColor = getTranslationKeyLocaleColor(translation.locale);
        return (
          <Chip
            key={translation.id}
            label={translation.locale.toLocaleUpperCase()}
            size="small"
            color={chipColor}
          />
        );
      })}
    </AlignedLocaleBadges>
  );
}

/**
 * ------------------------------------------------------------------
 * Translation value preview
 * ------------------------------------------------------------------
 */

export interface TranslationKeyValuesCellProps {
  readonly translations: readonly TranslationValue[];
}

export function TranslationKeyValuesCell({
  translations,
}: TranslationKeyValuesCellProps) {
  if (translations.length === 0) {
    return <TranslationKeyEmptyCell />;
  }

  return (
    <Stack
      spacing={0.5}
      sx={{
        minWidth: 0,
      }}
    >
      {translations.map((translation) => (
        <Box
          key={translation.id}
          sx={{
            display: "flex",
            alignItems: "baseline",
            gap: 1,
            minWidth: 0,
          }}
        >
          <Typography
            component="span"
            variant="caption"
            color="text.secondary"
            sx={{
              flex: "0 0 auto",
              fontWeight: 600,
              textTransform: "uppercase",
            }}
          >
            {translation.locale}
          </Typography>

          <Tooltip title={translation.value} placement="top-start">
            <Typography
              component="span"
              variant="body2"
              noWrap
              sx={{
                minWidth: 0,
                maxWidth: 360,
              }}
            >
              {translation.value}
            </Typography>
          </Tooltip>
        </Box>
      ))}
    </Stack>
  );
}

/**
 * ------------------------------------------------------------------
 * Date/time presentation
 * ------------------------------------------------------------------
 *
 * The transport contract correctly keeps timestamps as strings.
 *
 * Conversion to Date happens here at the presentation boundary.
 */



export interface TranslationKeyDateTimeCellProps {
  readonly value: string;
}

export function TranslationKeyDateTimeCell({
  value,
}: TranslationKeyDateTimeCellProps) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return <TranslationKeyEmptyCell />;
  }

  return (
    <Tooltip title={value}>
      <Typography component="span" variant="body2" noWrap>
        {formatAdminDate(date)}
      </Typography>
    </Tooltip>
  );
}
