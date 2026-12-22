/**
 * Shared component public entry. Feature code and app shells import UI
 * primitives and clinic patterns from here — never raw Radix or UI internals.
 */
export * from "./ui";
export { ClinicHoursChip, type ClinicHoursChipProps } from "./clinic/clinic-hours-chip";
export {
  ConfirmDialog,
  type ConfirmDialogProps,
} from "./clinic/confirm-dialog";
export { EmergencyCallBar, type EmergencyCallBarProps } from "./clinic/emergency-call-bar";
export { JsonLd, type JsonLdProps } from "./clinic/json-ld";
export { MarkdownBody, type MarkdownBodyProps } from "./clinic/markdown-body";
export { StatePanel, type StatePanelProps } from "./clinic/state-panel";
