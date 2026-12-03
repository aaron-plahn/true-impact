import { Divider } from "@mui/material";
import { Box } from "@mui/system";
import { useState } from "react";
import { JSX } from "react/jsx-runtime";
import { TISduiFormField } from "../../../shared/dynamic-form-field";
import { DynamicFormField } from "./dynamic-form-field";

export interface DynamicFormProps {
  // Name? Description? method? path?
  label: string;
  // tooltip: string;
  fields: TISduiFormField[];
  /**
   * The server binds commands to a particular view (by `aggregateCompositeIdentifier`)
   * or even to a nested property on a view (such as prepopulating the `questionLabel` on a survey management command).
   * This minimizes out-of-band knowledge required and hence the maintenance load on the client.
   */
  // Can we just wrap this into `onSubmit`?
  context: Record<string, unknown>;
  onSubmit: (formState: Record<string, unknown>) => void;

  // TODO dynamic schema-based validation rules (beyond `required` which we already support)
}

export const DynamicForm = ({
  fields,
  label,
  context,
  onSubmit,
}: DynamicFormProps): JSX.Element => {
  const [formState, setFormState] = useState<Record<string, unknown>>(context);

  return (
    <Box
      component="form"
      sx={{
        maxWidth: 400,
        width: "100%",
        display: "grid",
        gap: 2,
        mx: "auto",
        mt: 4,
        px: 2,
      }}
      onSubmit={() => {
        onSubmit(formState);
      }}
      // Should we have a test for this? It was really annoying when it was on.
      autoComplete="off"
    >
      {fields.map((field) => {
        return (
          <>
            <DynamicFormField
              {...field}
              onChange={(newValue) => {
                setFormState({
                  ...formState,
                  [field.name]: newValue,
                });
              }}
            />
            <Divider />
          </>
        );
      })}
      <button type="submit">{label}</button>
    </Box>
  );
};
