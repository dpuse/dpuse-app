// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// Values of the read selects that are not a format, an encoding or a value delimiter. The toolbar and the reading
// options dialog offer the same selects, so both go by the same ids.
export const AUTO_OPTION_ID = 'auto'; // The selects' value for 'read it as detected'. No format, encoding or value delimiter has this id.
export const DEFAULT_OPTION_ID = 'default'; // A select's value for the choice in use when the user chooses nothing, for a setting DPUse does not detect.
export const NONE_OPTION_ID = 'none'; // A select's value for doing without what the setting names, such as reading with no quote character.
export const OTHER_OPTION_ID = 'other'; // The value delimiter select's value for a delimiter the user types. No offered delimiter has this id.
