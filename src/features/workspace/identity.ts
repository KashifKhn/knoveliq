import type { IconName } from '@/components/shell';

export const DEFAULT_WORKSPACE_NAME = 'Personal Study';
export const DEFAULT_WORKSPACE_ICON = 'book';

export const WORKSPACE_ICONS: readonly { value: string; label: string; icon: IconName }[] = [
  { value: 'gavel', label: 'Legal', icon: 'gavel' },
  { value: 'book', label: 'Study', icon: 'book-open-page-variant-outline' },
  { value: 'work', label: 'Work', icon: 'briefcase-outline' },
  { value: 'science', label: 'Research', icon: 'flask-outline' },
  { value: 'shield', label: 'Private', icon: 'shield-outline' },
];

export function workspaceIconName(value: string): IconName {
  return WORKSPACE_ICONS.find((entry) => entry.value === value)?.icon ?? 'book-open-page-variant-outline';
}
