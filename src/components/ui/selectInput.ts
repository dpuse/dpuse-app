// How a list of select options is put into groups, shared by every component that lists them: 'SelectInput' and
// 'OptionList'.

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

export interface SelectOptionGroup<TOption> {
    id: string;
    label: string | undefined;
    options: TOption[];
}

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Options next to each other with the same group label form one group. An option without one stands alone.
export function groupSelectOptions<TOption extends { groupLabel?: string; id: string }>(options: TOption[]): SelectOptionGroup<TOption>[] {
    const groups: SelectOptionGroup<TOption>[] = [];
    for (const option of options) {
        const lastGroup = groups.at(-1);
        if (option.groupLabel != null && lastGroup?.label === option.groupLabel) lastGroup.options.push(option);
        else groups.push({ id: `${String(groups.length)}-${option.id}`, label: option.groupLabel, options: [option] });
    }
    return groups;
}
