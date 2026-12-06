import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import {
  faBehance,
  faDiscord,
  faDribbble,
  faFacebook,
  faFacebookF,
  faFigma,
  faGithub,
  faInstagram,
  faLinkedin,
  faLinkedinIn,
  faTelegram,
  faTiktok,
  faTwitter,
  faWhatsapp,
  faXTwitter,
  faYoutube,
} from "@fortawesome/free-brands-svg-icons";
import {
  faCalendar as faRegularCalendar,
  faClock as faRegularClock,
  faComment as faRegularComment,
  faComments as faRegularComments,
  faCopy as faRegularCopy,
  faFileLines as faRegularFileLines,
} from "@fortawesome/free-regular-svg-icons";
import {
  faAlignCenter,
  faAlignJustify,
  faAlignLeft,
  faAlignRight,
  faArrowLeft,
  faArrowRight,
  faArrowUpRightFromSquare,
  faArrowsSpin,
  faBars,
  faBold,
  faBolt,
  faBookOpen,
  faBrain,
  faBriefcase,
  faCalendar,
  faCertificate,
  faChartLine,
  faCheck,
  faChevronLeft,
  faChevronRight,
  faCircleDot,
  faClock,
  faCode,
  faComments,
  faCompass,
  faDatabase,
  faDesktop,
  faDownload,
  faEnvelope,
  faEraser,
  faEye,
  faEyeSlash,
  faFileCode,
  faFilePdf,
  faFolderOpen,
  faGaugeHigh,
  faGears,
  faGlobe,
  faGraduationCap,
  faHeart,
  faHighlighter,
  faImage,
  faInbox,
  faItalic,
  faKey,
  faLayerGroup,
  faLightbulb,
  faLink,
  faLinkSlash,
  faListCheck,
  faListOl,
  faListUl,
  faLocationDot,
  faLock,
  faMagnifyingGlass,
  faMinus,
  faMobileScreenButton,
  faMoon,
  faPalette,
  faPaperPlane,
  faParagraph,
  faPenToSquare,
  faPeopleGroup,
  faPhone,
  faPlus,
  faQuoteLeft,
  faRightFromBracket,
  faRocket,
  faRotate,
  faRotateLeft,
  faRotateRight,
  faShareNodes,
  faShieldHalved,
  faSpinner,
  faStar,
  faStrikethrough,
  faSun,
  faTable,
  faTabletScreenButton,
  faTags,
  faTerminal,
  faTrash,
  faTriangleExclamation,
  faUnderline,
  faUpload,
  faUser,
  faUsers,
  faWandMagicSparkles,
  faWrench,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon, type FontAwesomeIconProps } from "@fortawesome/react-fontawesome";

const ICON_REGISTRY: Record<string, IconDefinition> = {
  // Solid UI & Soft skill icons
  "fa-solid fa-sun": faSun,
  "fa-solid fa-moon": faMoon,
  "fa-solid fa-bars": faBars,
  "fa-solid fa-xmark": faXmark,
  "fa-solid fa-paper-plane": faPaperPlane,
  "fa-solid fa-file-pdf": faFilePdf,
  "fa-solid fa-download": faDownload,
  "fa-solid fa-arrow-up-right-from-square": faArrowUpRightFromSquare,
  "fa-solid fa-circle-dot": faCircleDot,
  "fa-solid fa-link": faLink,
  "fa-solid fa-layer-group": faLayerGroup,
  "fa-solid fa-book-open": faBookOpen,
  "fa-solid fa-wand-magic-sparkles": faWandMagicSparkles,
  "fa-solid fa-chevron-left": faChevronLeft,
  "fa-solid fa-chevron-right": faChevronRight,
  "fa-solid fa-folder-open": faFolderOpen,
  "fa-solid fa-magnifying-glass": faMagnifyingGlass,
  "fa-solid fa-arrow-left": faArrowLeft,
  "fa-solid fa-arrow-right": faArrowRight,
  "fa-solid fa-shield-halved": faShieldHalved,
  "fa-solid fa-gauge-high": faGaugeHigh,
  "fa-solid fa-user": faUser,
  "fa-solid fa-code": faCode,
  "fa-solid fa-briefcase": faBriefcase,
  "fa-solid fa-certificate": faCertificate,
  "fa-solid fa-share-nodes": faShareNodes,
  "fa-solid fa-inbox": faInbox,
  "fa-solid fa-pen-to-square": faPenToSquare,
  "fa-solid fa-trash": faTrash,
  "fa-solid fa-plus": faPlus,
  "fa-solid fa-check": faCheck,
  "fa-solid fa-eye": faEye,
  "fa-solid fa-eye-slash": faEyeSlash,
  "fa-solid fa-right-from-bracket": faRightFromBracket,
  "fa-solid fa-spinner": faSpinner,
  "fa-solid fa-triangle-exclamation": faTriangleExclamation,
  "fa-solid fa-globe": faGlobe,
  "fa-solid fa-phone": faPhone,
  "fa-solid fa-location-dot": faLocationDot,
  "fa-solid fa-graduation-cap": faGraduationCap,
  "fa-solid fa-rocket": faRocket,
  "fa-solid fa-palette": faPalette,
  "fa-solid fa-terminal": faTerminal,
  "fa-solid fa-database": faDatabase,
  "fa-solid fa-chart-line": faChartLine,
  "fa-solid fa-calendar": faCalendar,
  "fa-solid fa-tags": faTags,
  "fa-solid fa-upload": faUpload,
  "fa-solid fa-rotate": faRotate,
  "fa-solid fa-lock": faLock,
  "fa-solid fa-key": faKey,
  "fa-solid fa-heart": faHeart,
  "fa-solid fa-star": faStar,
  "fa-solid fa-brain": faBrain,
  "fa-solid fa-compass": faCompass,
  "fa-solid fa-gears": faGears,
  "fa-solid fa-wrench": faWrench,
  "fa-solid fa-envelope": faEnvelope,
  "fa-solid fa-arrows-spin": faArrowsSpin,
  // Rich text editor toolbar icons
  "fa-solid fa-bold": faBold,
  "fa-solid fa-italic": faItalic,
  "fa-solid fa-underline": faUnderline,
  "fa-solid fa-strikethrough": faStrikethrough,
  "fa-solid fa-highlighter": faHighlighter,
  "fa-solid fa-align-left": faAlignLeft,
  "fa-solid fa-align-center": faAlignCenter,
  "fa-solid fa-align-right": faAlignRight,
  "fa-solid fa-align-justify": faAlignJustify,
  "fa-solid fa-list-ul": faListUl,
  "fa-solid fa-list-ol": faListOl,
  "fa-solid fa-list-check": faListCheck,
  "fa-solid fa-quote-left": faQuoteLeft,
  "fa-solid fa-file-code": faFileCode,
  "fa-solid fa-minus": faMinus,
  "fa-solid fa-table": faTable,
  "fa-solid fa-image": faImage,
  "fa-solid fa-link-slash": faLinkSlash,
  "fa-solid fa-rotate-left": faRotateLeft,
  "fa-solid fa-rotate-right": faRotateRight,
  "fa-solid fa-paragraph": faParagraph,
  "fa-solid fa-eraser": faEraser,
  "fa-solid fa-people-group": faPeopleGroup,
  "fa-solid fa-lightbulb": faLightbulb,
  "fa-solid fa-clock": faClock,
  "fa-solid fa-comments": faComments,
  "fa-solid fa-bolt": faBolt,
  "fa-solid fa-desktop": faDesktop,
  "fa-solid fa-mobile-screen-button": faMobileScreenButton,
  "fa-solid fa-tablet-screen-button": faTabletScreenButton,
  "fa-solid fa-users": faUsers,

  // Regular icons
  "fa-regular fa-comments": faRegularComments,
  "fa-regular fa-comment": faRegularComment,
  "fa-regular fa-clock": faRegularClock,
  "fa-regular fa-calendar": faRegularCalendar,
  "fa-regular fa-file-lines": faRegularFileLines,
  "fa-regular fa-copy": faRegularCopy,

  // Brand icons
  "fa-brands fa-github": faGithub,
  "fa-brands fa-instagram": faInstagram,
  "fa-brands fa-whatsapp": faWhatsapp,
  "fa-brands fa-tiktok": faTiktok,
  "fa-brands fa-facebook-f": faFacebookF,
  "fa-brands fa-facebook": faFacebook,
  "fa-brands fa-linkedin": faLinkedin,
  "fa-brands fa-linkedin-in": faLinkedinIn,
  "fa-brands fa-x-twitter": faXTwitter,
  "fa-brands fa-twitter": faTwitter,
  "fa-brands fa-youtube": faYoutube,
  "fa-brands fa-discord": faDiscord,
  "fa-brands fa-telegram": faTelegram,
  "fa-brands fa-dribbble": faDribbble,
  "fa-brands fa-behance": faBehance,
  "fa-brands fa-figma": faFigma,
};

export interface AvailableFaIconOption {
  value: string;
  label: string;
  category: "brand" | "soft" | "ui";
}

export const AVAILABLE_FA_ICONS: AvailableFaIconOption[] = [
  { value: "fa-brands fa-github", label: "GitHub", category: "brand" },
  { value: "fa-brands fa-linkedin-in", label: "LinkedIn", category: "brand" },
  { value: "fa-brands fa-instagram", label: "Instagram", category: "brand" },
  { value: "fa-brands fa-whatsapp", label: "WhatsApp", category: "brand" },
  { value: "fa-brands fa-tiktok", label: "TikTok", category: "brand" },
  { value: "fa-brands fa-facebook-f", label: "Facebook", category: "brand" },
  { value: "fa-brands fa-x-twitter", label: "X / Twitter", category: "brand" },
  { value: "fa-brands fa-youtube", label: "YouTube", category: "brand" },
  { value: "fa-brands fa-dribbble", label: "Dribbble", category: "brand" },
  { value: "fa-brands fa-behance", label: "Behance", category: "brand" },
  { value: "fa-brands fa-figma", label: "Figma", category: "brand" },
  { value: "fa-solid fa-envelope", label: "Email", category: "brand" },
  { value: "fa-solid fa-globe", label: "Website", category: "brand" },
  { value: "fa-solid fa-arrows-spin", label: "Adaptif", category: "soft" },
  { value: "fa-solid fa-people-group", label: "Kolaboratif", category: "soft" },
  { value: "fa-solid fa-lightbulb", label: "Pemecah Solusi", category: "soft" },
  { value: "fa-solid fa-clock", label: "Disiplin", category: "soft" },
  { value: "fa-solid fa-comments", label: "Komunikatif", category: "soft" },
  { value: "fa-solid fa-bolt", label: "Pembelajar Cepat", category: "soft" },
  { value: "fa-solid fa-brain", label: "Analitis", category: "soft" },
  { value: "fa-solid fa-compass", label: "Visioner", category: "soft" },
  { value: "fa-solid fa-rocket", label: "Inisiatif", category: "soft" },
  { value: "fa-solid fa-heart", label: "Empati", category: "soft" },
  { value: "fa-solid fa-code", label: "Engineering", category: "ui" },
  { value: "fa-solid fa-palette", label: "Design", category: "ui" },
  { value: "fa-solid fa-terminal", label: "CLI / DevOps", category: "ui" },
  { value: "fa-solid fa-database", label: "Database", category: "ui" },
];

const SHORT_STYLE_PREFIXES: Record<string, string> = {
  fas: "fa-solid",
  far: "fa-regular",
  fab: "fa-brands",
};

export function resolveFaIcon(iconClass: string | null | undefined): IconDefinition {
  if (!iconClass) return faCircleDot;
  const tokens = iconClass.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return faCircleDot;

  let stylePrefix = "";
  let iconName = "";

  for (const token of tokens) {
    if (token in SHORT_STYLE_PREFIXES) {
      stylePrefix = SHORT_STYLE_PREFIXES[token];
    } else if (token === "fa-solid" || token === "fa-regular" || token === "fa-brands") {
      stylePrefix = token;
    } else if (token.startsWith("fa-")) {
      iconName = token;
    }
  }

  if (stylePrefix && iconName) {
    const exact = ICON_REGISTRY[`${stylePrefix} ${iconName}`];
    if (exact) return exact;
  }

  if (iconName) {
    const suffixMatch = Object.entries(ICON_REGISTRY).find(([key]) => key.endsWith(` ${iconName}`));
    if (suffixMatch) return suffixMatch[1];
  }

  return stylePrefix === "fa-brands" ? faLink : faCircleDot;
}

export interface FaIconProps extends Omit<FontAwesomeIconProps, "icon"> {
  icon: string | null | undefined;
  label?: string;
}

/** Renders a Font Awesome 6 Free SVG icon from a stored FA class string. */
export function FaIcon({ icon, label, ...rest }: FaIconProps) {
  const definition = resolveFaIcon(icon);
  return (
    <FontAwesomeIcon
      icon={definition}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      {...rest}
    />
  );
}
