import { FormControl, InputLabel, MenuItem, Select } from "@mui/material";
import { JSX } from "react/jsx-runtime";

interface SelectOneOptionProps {
  label: string;
  value: string;
}

export interface SelectOneProps {
  name: string;
  label: string;
  // TODO use this
  tooltip?: string;
  isRequired: boolean;
  value: string;
  onChange: (newValue: string) => void;
  options: SelectOneOptionProps[];
}

export const SelectOne = ({
  name,
  label,
  onChange,
  isRequired,
  options,
  value,
}: SelectOneProps): JSX.Element => {
  const id = `${name}-input`;

  const labelId = `${id}-label`;

  return (
    <FormControl fullWidth>
      <InputLabel id={labelId}>{label}</InputLabel>
      <Select
        labelId={labelId}
        id={id}
        value={value}
        label={label}
        onChange={(e) => {
          onChange(e.target.value);
        }}
        required={isRequired}
      >
        {options.map((o, index) => (
          <MenuItem
            selected={index === 0}
            value={o.value}
            key={`${name}-${o.value}`}
          >
            {o.label}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
};
