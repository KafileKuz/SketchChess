import type { SVGProps } from 'react'

type P = SVGProps<SVGSVGElement> & { size?: number }
const base = (size = 18): SVGProps<SVGSVGElement> => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  style: { display: 'inline-block', verticalAlign: '-0.18em', flexShrink: 0 },
})

export const CoinIcon = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><circle cx="12" cy="12" r="9" fill="#e8c35a" /><circle cx="12" cy="12" r="5.5" /><path d="M12 8.5v7M9.5 11.5h5" /></svg>
)
export const UserIcon = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><circle cx="12" cy="8" r="4" /><path d="M4.5 20a7.5 7.5 0 0 1 15 0" /></svg>
)
export const GhostIcon = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M6 20V10a6 6 0 0 1 12 0v10l-3-2.2L12 20l-3-2.2L6 20z" /><circle cx="10" cy="10" r="1" fill="currentColor" /><circle cx="14" cy="10" r="1" fill="currentColor" /></svg>
)
export const BotIcon = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><rect x="4" y="7" width="16" height="12" rx="3" /><path d="M12 3v4M9 12h.01M15 12h.01M9 16h6" /></svg>
)
export const FlameIcon = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M12 3c2 3 6 5.5 6 10a6 6 0 1 1-12 0c0-2.5 1.5-5 3-6.5.3 2 1.8 3 3 3 .5-2.5 0-4.5 0-6.5z" fill="#e07b2c" /></svg>
)
export const BulbIcon = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c1 .9 1.5 2 1.5 2.5h5c0-.5.5-1.6 1.5-2.5A6 6 0 0 0 12 3z" /></svg>
)
export const ChartIcon = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M4 19h16M7 16v-5M12 16V7M17 16v-8" /></svg>
)
export const RefreshIcon = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M3 21v-5h5" /></svg>
)
export const BookIcon = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z" /><path d="M4 19h16" /></svg>
)
export const SparkIcon = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M12 3l2 5.5L19.5 10 14 12l-2 5.5L10 12 4.5 10 10 8.5z" /></svg>
)
export const CrownIcon = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M3 18h18l-1.5-10-4.5 4-3-6-3 6-4.5-4z" fill="#e8c35a" /></svg>
)
export const TargetIcon = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="4" /><path d="M12 2v4M12 18v4M2 12h4M18 12h4" /></svg>
)
export const BoltIcon = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M13 2L4 14h7l-1 8 9-12h-7z" fill="#e8c35a" /></svg>
)
export const MeteorIcon = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><circle cx="8" cy="16" r="4.5" fill="#c8321e" /><path d="M11.5 12.5L20 4M14 15l6-6M9 10l6-6" /></svg>
)
export const TearIcon = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M4 4h6l-1.5 4 2 4-2 4L10 20H4zM14 4h6v16h-6l1.5-4-2-4 2-4z" /></svg>
)
export const InkDropIcon = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M12 3s6 6.8 6 11a6 6 0 1 1-12 0c0-4.2 6-11 6-11z" fill="#2a2420" /></svg>
)
export const MaskIcon = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M4 6c4-2 12-2 16 0v6c0 5-3.5 8.5-8 9.5C7.5 20.5 4 17 4 12z" /><path d="M8 11h2M14 11h2M9 15.5c1.5 1.2 4.5 1.2 6 0" /></svg>
)
export const PlayIcon = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><polygon points="6,4 20,12 6,20" fill="currentColor" /></svg>
)
export const CheckIcon = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M5 13l4 4L19 7" /></svg>
)
export const CloseIcon = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M6 6l12 12M18 6L6 18" /></svg>
)
export const GlobeIcon = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></svg>
)
export const CopyIcon = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>
)
export const FlagIcon = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M5 21V4m0 0h11l-2 4 2 4H5" /></svg>
)
export const ShopIcon = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M4 9h16l-1.5 11h-13zM8 9V6a4 4 0 0 1 8 0v3" /></svg>
)
export const TrophyIcon = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M8 21h8M12 17v4M6 4h12v5a6 6 0 0 1-12 0zM6 6H3v2a3 3 0 0 0 3 3M18 6h3v2a3 3 0 0 1-3 3" fill="#e8c35a" /></svg>
)

export const ScissorsIcon = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><circle cx="6" cy="6" r="3" /><circle cx="6" cy="18" r="3" /><path d="M20 4L8.12 15.88M14.47 14.48L20 20M8.12 8.12L12 12" /></svg>
)
export const PenIcon = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M12 19l7-7 3 3-7 7-3-3z" /><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" /><path d="M2 2l7.586 7.586" /></svg>
)
export const StampIcon = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M5 20h14M6 16h12v-2a2 2 0 0 0-2-2h-2l1-5a3 3 0 1 0-6 0l1 5H8a2 2 0 0 0-2 2z" /></svg>
)
export const HomeIcon = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1z" /></svg>
)
export const UsersIcon = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 19.5a6.5 6.5 0 0 1 13 0" /><circle cx="17" cy="9" r="2.6" /><path d="M16.5 14a5.2 5.2 0 0 1 5 5.5" /></svg>
)
export const RadioIcon = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><circle cx="12" cy="12" r="2.2" fill="currentColor" /><path d="M16.2 7.8a6 6 0 0 1 0 8.4M7.8 16.2a6 6 0 0 1 0-8.4M19 5a10 10 0 0 1 0 14M5 19A10 10 0 0 1 5 5" /></svg>
)
export const SlidersIcon = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><line x1="4" y1="6" x2="20" y2="6" /><line x1="4" y1="12" x2="20" y2="12" /><line x1="4" y1="18" x2="20" y2="18" /><circle cx="9" cy="6" r="2" fill="var(--surface, #fff)" /><circle cx="15" cy="12" r="2" fill="var(--surface, #fff)" /><circle cx="10" cy="18" r="2" fill="var(--surface, #fff)" /></svg>
)
export const VolumeIcon = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><path d="M15.5 8.5a5 5 0 0 1 0 7M18.8 5.2a9.5 9.5 0 0 1 0 13.6" /></svg>
)
export const MuteIcon = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><line x1="22" y1="9" x2="16" y2="15" /><line x1="16" y1="9" x2="22" y2="15" /></svg>
)
export const FocusIcon = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M4 9V5a1 1 0 0 1 1-1h4M20 9V5a1 1 0 0 0-1-1h-4M4 15v4a1 1 0 0 0 1 1h4M20 15v4a1 1 0 0 1-1 1h-4" /></svg>
)
export const ShuffleIcon = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><polyline points="16 3 21 3 21 8" /><line x1="4" y1="20" x2="21" y2="3" /><polyline points="21 16 21 21 16 21" /><line x1="15" y1="15" x2="21" y2="21" /><line x1="4" y1="4" x2="9" y2="9" /></svg>
)
export const FlipIcon = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M7 4v16M7 4l-3 3M7 4l3 3M17 20V4M17 20l-3-3M17 20l3-3" /></svg>
)
export const UndoIcon = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M9 14L4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-3" /></svg>
)

export function ItemIcon({ id, size = 28 }: { id: string; size?: number }) {
  if (id === 'paper_rip' || id === 'cap_paper_rip' || id === 'origami_crush') return <TearIcon size={size} />
  if (id === 'ink_splat' || id === 'cap_ink_blot' || id === 'black_hole_ink') return <InkDropIcon size={size} />
  if (id === 'meteor_mate' || id === 'burn_edge') return <MeteorIcon size={size} />
  if (id === 'sniper_mate' || id === 'compass_arc') return <TargetIcon size={size} />
  if (id === 'lightning_mate' || id === 'speed_lines') return <BoltIcon size={size} />
  if (id === 'crown_shatter' || id === 'gold_leaf') return <CrownIcon size={size} />
  if (id === 'cap_scissors' || id === 'guillotine_paper') return <ScissorsIcon size={size} />
  if (id === 'cap_stamp_out' || id === 'wax_seal') return <StampIcon size={size} />
  if (id === 'meme_pack') return <MaskIcon size={size} />
  if (id.startsWith('cap_')) return <SparkIcon size={size} />
  return <PenIcon size={size} />
}

export const CoachAvatar = ({ size = 56 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none" stroke="#2a2420" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
    <circle cx="32" cy="32" r="29" fill="#efe5cf" />
    {/* Shoulders / collar */}
    <path d="M13 55c3-9 11-13 19-13s16 4 19 13" fill="#b8452f" />
    <path d="M26 43l6 7 6-7" fill="#fbf6ea" />
    {/* Head */}
    <circle cx="32" cy="27" r="12.5" fill="#fbf6ea" />
    {/* Sketchy hair */}
    <path d="M20 25c0-8 6-13 13-13 6 0 11 4 11 11-3-3-7-4-12-4s-8 2-12 6z" fill="#2a2420" />
    {/* Glasses */}
    <rect x="22.5" y="23.5" width="7.5" height="5.5" rx="1.8" fill="#fff" />
    <rect x="34" y="23.5" width="7.5" height="5.5" rx="1.8" fill="#fff" />
    <line x1="30" y1="26" x2="34" y2="26" />
    <circle cx="26.2" cy="26.2" r="1" fill="#2a2420" />
    <circle cx="37.7" cy="26.2" r="1" fill="#2a2420" />
    {/* Goatee & smile */}
    <path d="M28 33.5c2.2 1.8 5.8 1.8 8 0" />
    <path d="M29 37c2 1.5 4 1.5 6 0" strokeWidth="1.6" />
  </svg>
)
