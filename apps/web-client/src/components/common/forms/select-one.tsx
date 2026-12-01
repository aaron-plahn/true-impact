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
    <FormControl fullWidth data-testid={`${name}-input`}>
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
            /**
             * This is a huge hack. Ideally, MUI would render it's `Select` using actual `select` and `option` elements. This
             * would allow us to use web-native `wdio` selectors for our e2e tests.
             */
            data-testid={`${name}-option-with-label-${o.label}`}
          >
            {o.label}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
};
