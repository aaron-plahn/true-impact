import { TextField } from "@mui/material";

interface TextInputFieldProps {
  name: string;
  label: string;
  // TODO use this
  tooltip?: string;
  isRequired: boolean;
  value: string;
  onChange: (newValue: string | undefined) => void;
}

export const TextInputField = ({
  name,
  label,
  isRequired,
  value,
  onChange,
}: TextInputFieldProps) => {
  const id = `${name}-input`;

  return (
    <TextField
      id={id}
      label={label}
      required={isRequired}
      value={value}
      onChange={(e) => {
        onChange(e.target.value);
      }}
      slotProps={{
        htmlInput: {
          "data-testid": `${name}-input`,
        },
      }}
    />
  );
};
