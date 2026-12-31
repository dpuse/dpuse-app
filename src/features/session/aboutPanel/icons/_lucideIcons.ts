// ── External Dependencies & Registrations
import { ArrowDownIcon, ArrowDownNarrowWideIcon, ArrowLeftFromLineIcon, ArrowLeftIcon } from '@lucide/vue';
import { ArrowLeftRightIcon, ArrowLeftToLineIcon, ArrowRightToLineIcon, ArrowUpIcon } from '@lucide/vue';
import { ArrowUpWideNarrowIcon, AsteriskIcon, BanIcon, BinaryIcon, BoldIcon, BookOpenIcon } from '@lucide/vue';
import { BracesIcon, CableIcon, CalendarClockIcon, CalendarDaysIcon, CalendarIcon } from '@lucide/vue';
import { ChartNoAxesColumnIcon, CheckIcon, ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon } from '@lucide/vue';
import { ChevronUpIcon, CircleAlertIcon, CircleOffIcon, CircleQuestionMarkIcon, CircleStopIcon } from '@lucide/vue';
import { CircleXIcon, ClockIcon, CoinsIcon, Columns3CogIcon, CornerDownLeftIcon, CreditCardIcon } from '@lucide/vue';
import { DatabaseIcon, DatabaseSearchIcon, DecimalsArrowRightIcon, DiffIcon, DownloadIcon } from '@lucide/vue';
import { EllipsisIcon, EqualApproximatelyIcon, EthernetPortIcon, ExpandIcon, ExternalLinkIcon } from '@lucide/vue';
import { FileIcon, FileTextIcon, FingerprintPatternIcon, FlagIcon, FolderIcon, FoldHorizontalIcon } from '@lucide/vue';
import { FunnelIcon, GalleryVerticalEndIcon, GraphStarIcon, GripVerticalIcon, HardDriveIcon } from '@lucide/vue';
import { HashIcon, InfoIcon, ItalicIcon, KeyRoundIcon, LandmarkIcon, LanguagesIcon, LayoutGridIcon } from '@lucide/vue';
import { LayoutListIcon, LinkIcon, ListTreeIcon, LoaderCircleIcon, MailIcon, Maximize2Icon } from '@lucide/vue';
import { MaximizeIcon, MinusIcon, MonitorIcon, MoonIcon, MoveRightIcon, NetworkIcon, PaletteIcon } from '@lucide/vue';
import { PencilIcon, PlusIcon, PuzzleIcon, RefreshCwIcon, RepeatIcon, RouterIcon, RulerIcon } from '@lucide/vue';
import { SaveIcon, ScanTextIcon, SearchIcon, SeparatorVerticalIcon, SettingsIcon, SheetIcon, ShrinkIcon } from '@lucide/vue';
import { SlidersHorizontalIcon, SpaceIcon, SquareDashedIcon, SquareIcon, SquarePenIcon, StarIcon } from '@lucide/vue';
import { SunIcon, TagsIcon, Tally5Icon, TextAlignStartIcon, ToggleLeftIcon, TrashIcon } from '@lucide/vue';
import { TriangleAlertIcon, TypeIcon, UnderlineIcon, UploadIcon, UserCogIcon, UserRoundKeyIcon } from '@lucide/vue';
import { XIcon, ZoomInIcon, ZoomOutIcon } from '@lucide/vue';

// ── Local Framework
import { t } from '@/state/locale';
import { TEXT } from './_lucideIcons_.json'; // TODO: Every label needs its Spanish text ('es'). Until then Spanish shows the English.

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// The Lucide icons the app uses. Listed by hand, because reading them from the app's source files would ship those files
// to users, and importing the whole of Lucide would ship every icon it has. A test fails when the list is out of date.
export const LUCIDE_ICONS = {
    ArrowDownIcon,
    ArrowDownNarrowWideIcon,
    ArrowLeftFromLineIcon,
    ArrowLeftIcon,
    ArrowLeftRightIcon,
    ArrowLeftToLineIcon,
    ArrowRightToLineIcon,
    ArrowUpIcon,
    ArrowUpWideNarrowIcon,
    AsteriskIcon,
    BanIcon,
    BinaryIcon,
    BoldIcon,
    BookOpenIcon,
    BracesIcon,
    CableIcon,
    CalendarClockIcon,
    CalendarDaysIcon,
    CalendarIcon,
    ChartNoAxesColumnIcon,
    CheckIcon,
    ChevronDownIcon,
    ChevronLeftIcon,
    ChevronRightIcon,
    ChevronUpIcon,
    CircleAlertIcon,
    CircleOffIcon,
    CircleQuestionMarkIcon,
    CircleStopIcon,
    CircleXIcon,
    ClockIcon,
    CoinsIcon,
    Columns3CogIcon,
    CornerDownLeftIcon,
    CreditCardIcon,
    DatabaseIcon,
    DatabaseSearchIcon,
    DecimalsArrowRightIcon,
    DiffIcon,
    DownloadIcon,
    EllipsisIcon,
    EqualApproximatelyIcon,
    EthernetPortIcon,
    ExpandIcon,
    ExternalLinkIcon,
    FileIcon,
    FileTextIcon,
    FingerprintPatternIcon,
    FlagIcon,
    FolderIcon,
    FoldHorizontalIcon,
    FunnelIcon,
    GalleryVerticalEndIcon,
    GraphStarIcon,
    GripVerticalIcon,
    HardDriveIcon,
    HashIcon,
    InfoIcon,
    ItalicIcon,
    KeyRoundIcon,
    LandmarkIcon,
    LanguagesIcon,
    LayoutGridIcon,
    LayoutListIcon,
    LinkIcon,
    ListTreeIcon,
    LoaderCircleIcon,
    MailIcon,
    Maximize2Icon,
    MaximizeIcon,
    MinusIcon,
    MonitorIcon,
    MoonIcon,
    MoveRightIcon,
    NetworkIcon,
    PaletteIcon,
    PencilIcon,
    PlusIcon,
    PuzzleIcon,
    RefreshCwIcon,
    RepeatIcon,
    RouterIcon,
    RulerIcon,
    SaveIcon,
    ScanTextIcon,
    SearchIcon,
    SeparatorVerticalIcon,
    SettingsIcon,
    SheetIcon,
    ShrinkIcon,
    SlidersHorizontalIcon,
    SpaceIcon,
    SquareDashedIcon,
    SquareIcon,
    SquarePenIcon,
    StarIcon,
    SunIcon,
    TagsIcon,
    Tally5Icon,
    TextAlignStartIcon,
    ToggleLeftIcon,
    TrashIcon,
    TriangleAlertIcon,
    TypeIcon,
    UnderlineIcon,
    UploadIcon,
    UserCogIcon,
    UserRoundKeyIcon,
    XIcon,
    ZoomInIcon,
    ZoomOutIcon
};

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// The name an icon has on lucide.dev, such as 'columns-3-cog' for 'Columns3CogIcon'.
export function constructLucideIconLabel(name: string): string {
    return name
        .replace(/Icon$/, '')
        .replaceAll(/(?<=[a-z\d])(?=[A-Z])|(?<=[a-z])(?=\d)/g, '-')
        .toLowerCase();
}

// What the app uses an icon for. Written by hand, so a new use of an icon is added to its label. A test fails when an
// icon has no label.
export function constructLucideIconUsage(name: string): string {
    const subject = name.charAt(0).toLowerCase() + name.slice(1).replace(/Icon$/, '');
    return t(TEXT, `${subject}.label` as keyof typeof TEXT);
}
