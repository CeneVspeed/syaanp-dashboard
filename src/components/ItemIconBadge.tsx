import React from 'react';
import {
  BookOpen,
  Code2,
  Cpu,
  FlaskConical,
  FolderKanban,
  Gamepad2,
  Globe,
  Layers,
  Monitor,
  Palette,
  Rocket,
  Sparkles,
  Terminal,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import type { CustomSection, SectionItem } from '../types/workspace';
import { hexToRgba } from '../data/workspaceHelpers';
import { getMonogram, resolveItemIconKey } from '../data/itemIcons';

const ICON_COMPONENTS: Record<string, LucideIcon> = {
  monitor: Monitor,
  globe: Globe,
  sparkles: Sparkles,
  folder: FolderKanban,
  code: Code2,
  book: BookOpen,
  flask: FlaskConical,
  cpu: Cpu,
  rocket: Rocket,
  palette: Palette,
  terminal: Terminal,
  layers: Layers,
  gamepad: Gamepad2,
  wrench: Wrench,
};

interface BadgeProps {
  item: Pick<SectionItem, 'title' | 'icon' | 'values'>;
  section?: Pick<CustomSection, 'title' | 'singularLabel'>;
  accent: string;
  size?: number;
}

export const ItemIconBadge: React.FC<BadgeProps> = React.memo(({ item, section, accent, size = 30 }) => {
  const key = resolveItemIconKey(item, section);
  const IconComp = key !== 'monogram' ? ICON_COMPONENTS[key] : null;
  const iconSize = Math.round(size * 0.54);

  return (
    <span
      className="item-icon-badge"
      data-icon-key={key}
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        borderRadius: 8,
        flexShrink: 0,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: hexToRgba(accent, 0.14),
        border: `1px solid ${hexToRgba(accent, 0.36)}`,
        color: accent,
        boxShadow: `inset 0 1px 0 ${hexToRgba(accent, 0.22)}`,
      }}
    >
      {IconComp ? (
        <IconComp size={iconSize} strokeWidth={1.9} />
      ) : (
        <span className="font-mono" style={{ fontSize: Math.round(size * 0.36), fontWeight: 700, letterSpacing: '-0.02em' }}>
          {getMonogram(item.title)}
        </span>
      )}
    </span>
  );
});
