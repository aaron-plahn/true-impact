import { Typography } from "@mui/material";
import { useEffect, useRef } from "react";
import { JSX } from "react/jsx-runtime";
import { ReportForSurveyResponse } from "../../store/survey-responses.api";

const QUARTER_CIRCLE_ANGLE = Math.PI / 2.0; // PI/2 = 2*PI/4

const percentFormatter = new Intl.NumberFormat("en-US", {
  style: "percent",
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

const fill = (
  ctx: CanvasRenderingContext2D,
  startAngle: number,
  sliceAngle: number,
  center: {
    x: number;
    y: number;
  },
  radius: number,
  fillColor: string,
) => {
  console.log({
    action: "FILL",
    startAngle,
    sliceAngle,
    fillColor,
  });

  ctx.beginPath();
  ctx.moveTo(center.x, center.y);
  ctx.arc(center.x, center.y, radius, startAngle, startAngle + sliceAngle);
  ctx.closePath();

  ctx.fillStyle = fillColor;
  ctx.fill();
};

export interface MedicineWheelSurveyReportProps {
  report: ReportForSurveyResponse;
}

export const MedicineWheelSurveyReport = ({
  report,
}: MedicineWheelSurveyReportProps): JSX.Element => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;

    if (!canvas) {
      return;
    }

    const { categories, percentagesByCategory } = report;

    console.log({ percentagesByCategory });

    const white =
      categories.includes("white") && "white" in percentagesByCategory
        ? percentagesByCategory["white"]
        : 0;

    const red =
      categories.includes("red") && "red" in percentagesByCategory
        ? percentagesByCategory["red"]
        : 0;

    const yellow =
      categories.includes("yellow") && "yellow" in percentagesByCategory
        ? percentagesByCategory["yellow"]
        : 0;

    const black =
      categories.includes("black") && "black" in percentagesByCategory
        ? percentagesByCategory["black"]
        : 0;

    const ctx = canvas.getContext("2d");

    if (!ctx) {
      return;
    }

    const centerX = canvas.width / 2;

    const centerY = canvas.height / 2;

    fill(
      ctx,
      0,
      2.0 * Math.PI,
      { x: centerX, y: centerY },
      Math.min(centerX, centerY),
      "#bfdebf",
    );

    // TODO pull fill color from a theme
    fill(
      ctx,
      0,
      red * QUARTER_CIRCLE_ANGLE,
      { x: centerX, y: centerY },
      Math.min(centerX, centerY),
      "red",
    );

    fill(
      ctx,
      QUARTER_CIRCLE_ANGLE,
      black * QUARTER_CIRCLE_ANGLE,
      { x: centerX, y: centerY },
      Math.min(centerX, centerY),
      "black",
    );

    fill(
      ctx,
      2 * QUARTER_CIRCLE_ANGLE,
      white * QUARTER_CIRCLE_ANGLE,
      { x: centerX, y: centerY },
      Math.min(centerX, centerY),
      "white",
    );

    fill(
      ctx,
      3 * QUARTER_CIRCLE_ANGLE,
      yellow * QUARTER_CIRCLE_ANGLE,
      { x: centerX, y: centerY },
      Math.min(centerX, centerY),
      "yellow",
    );
  }, [canvasRef, report]);

  const rows = Object.entries(report.valuesByCategory).map(
    ([category, value]) => {
      const percentage = report.percentagesByCategory[category] || 0;

      const max = percentage === 0 ? 0 : value / percentage;

      return {
        category,
        value,
        max,
        percentage,
      };
    },
  );

  return (
    <>
      <canvas ref={canvasRef} width={300} height={150} />
      <br />
      <div>
        <Typography variant="h3">{report.name}</Typography>
        <table>
          <thead>
            <tr>
              <th>Category</th>
              <th>Value</th>
              <th>Max</th>
              <th>Percent</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.category}>
                <td>{row.category}</td>
                <td data-testid={`report-category-${row.category}-value`}>
                  {row.value.toFixed(0)}
                </td>
                <td data-testid={`report-category-${row.category}-max`}>
                  {row.max.toFixed(0)}
                </td>
                <td data-testid={`report-category-${row.category}-percentage`}>
                  {percentFormatter.format(row.percentage)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
};
