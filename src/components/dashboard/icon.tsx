export type DashboardIconName =
  | "dashboard"
  | "alert-severe"
  | "alert-info"
  | "alert-attention"
  | "alert-extreme"
  | "map"
  | "cloud-rain"
  | "megaphone"
  | "message"
  | "truck"
  | "layers"
  | "file"
  | "house"
  | "tree"
  | "fire"
  | "wind"
  | "check"
  | "download"
  | "eye"
  | "plus";

interface DashboardIconProps {
  name: DashboardIconName;
  size?: number;
}

const iconPaths: Record<DashboardIconName, React.ReactNode> = {
  dashboard: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </>
  ),
  "alert-severe": (
    <>
      <path d="m12 3 9 9-9 9-9-9z" />
      <path d="M12 8v5M12 16h.01" />
    </>
  ),
  "alert-info": (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-4M12 8h.01" />
    </>
  ),
  "alert-attention": (
    <>
      <path d="m21.7 18-8-14a2 2 0 0 0-3.4 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3Z" />
      <path d="M12 9v4M12 17h.01" />
    </>
  ),
  "alert-extreme": (
    <>
      <path d="M15.3 2h-6.6a2 2 0 0 0-1.4.6L2.6 7.3A2 2 0 0 0 2 8.7v6.6a2 2 0 0 0 .6 1.4l4.7 4.7a2 2 0 0 0 1.4.6h6.6a2 2 0 0 0 1.4-.6l4.7-4.7a2 2 0 0 0 .6-1.4V8.7a2 2 0 0 0-.6-1.4l-4.7-4.7a2 2 0 0 0-1.4-.6Z" />
      <path d="M12 8v4M12 16h.01" />
    </>
  ),
  map: (
    <>
      <path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3z" />
      <path d="M9 3v15M15 6v15" />
    </>
  ),
  "cloud-rain": (
    <>
      <path d="M20 16.2A4.5 4.5 0 0 0 18.5 7H17A6 6 0 1 0 5 13.3" />
      <path d="M8 16v2M12 15v4M16 16v2" />
    </>
  ),
  megaphone: (
    <>
      <path d="m3 11 18-5v12L3 13z" />
      <path d="M11 15v5a2 2 0 0 1-4 0v-6" />
    </>
  ),
  message: (
    <path d="M21 11.5a8.5 8.5 0 0 1-12.5 7.5L3 21l2-5.5A8.5 8.5 0 1 1 21 11.5Z" />
  ),
  truck: (
    <>
      <path d="M3 6h11v12H3zM14 10h4l3 3v5h-7z" />
      <circle cx="7.5" cy="18" r="2" />
      <circle cx="17.5" cy="18" r="2" />
    </>
  ),
  layers: (
    <>
      <path d="m12 3 9 5-9 5-9-5z" />
      <path d="m3 12 9 5 9-5M3 16l9 5 9-5" />
    </>
  ),
  file: (
    <>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6M8 13h8M8 17h8" />
    </>
  ),
  house: (
    <>
      <path d="m3 10 9-7 9 7" />
      <path d="M5 9v12h14V9M9 21v-7h6v7" />
    </>
  ),
  tree: (
    <>
      <path d="M12 22v-7" />
      <path d="m7 15 5-7 5 7zM5 11l7-9 7 9z" />
      <path d="M19 18a3 3 0 0 0 0-6" />
    </>
  ),
  fire: (
    <path d="M12 22a7 7 0 0 0 7-7c0-4-3-6-4-10-2 2-3 4-3 6-2-1-3-3-3-5-2 3-4 6-4 9a7 7 0 0 0 7 7Z" />
  ),
  wind: (
    <>
      <path d="M3 8h12a3 3 0 1 0-3-3" />
      <path d="M2 12h17a3 3 0 1 1-3 3" />
      <path d="M4 16h6a3 3 0 1 1-3 3" />
    </>
  ),
  check: <path d="m5 12 4 4L19 6" />,
  download: (
    <>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <path d="m7 10 5 5 5-5M12 15V3" />
    </>
  ),
  eye: (
    <>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  plus: (
    <>
      <path d="M12 5v14M5 12h14" />
    </>
  ),
};

export function DashboardIcon({ name, size = 20 }: DashboardIconProps) {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height={size}
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
      viewBox="0 0 24 24"
      width={size}
    >
      {iconPaths[name]}
    </svg>
  );
}
