# F02c — report

## Tests proven

Each listed test was seen failing against a deliberate break, then the code was restored.

| Test | What was broken |
| --- | --- |
| `Checkbox.test.tsx › disabled keeps its value and focus and ignores taps` | `onChange` called while disabled |
| `Checkbox.test.tsx › the value follows the prop, not the tap` | the input made uncontrolled (`defaultChecked`) |
| `ToggleGroup.test.tsx › a tap on the selected option does nothing` | the `!selected` guard removed |
| `ToggleGroup.test.tsx › disabled keeps the selection and focus and ignores taps` | the `!disabled` guard removed |
