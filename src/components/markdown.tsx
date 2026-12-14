import { memo, useCallback, useMemo } from 'react';
import { Linking } from 'react-native';
import {
  EnrichedMarkdownText,
  type LinkPressEvent,
  type MarkdownStyle,
} from 'react-native-enriched-markdown';
import { useTheme } from '@/theme';
import { showToast } from '@/components/toast';
import type { Evidence } from '@/rag/citations';

const NO_SOURCES: readonly Evidence[] = [];
const SOURCE_PREFIX = 'knoveliq-source:';

export const Markdown = memo(function Markdown({ content, sources = NO_SOURCES, onPreview, streaming = false }: {
  content: string;
  sources?: readonly Evidence[];
  onPreview?: (entry: Evidence) => void;
  streaming?: boolean;
}) {
  const { colors } = useTheme();

  const markdown = useMemo(() => prepareMarkdown(content, sources), [content, sources]);

  const handleLink = useCallback((event: LinkPressEvent) => {
    if (event.url.startsWith(SOURCE_PREFIX)) {
      const source = sources.find((entry) => entry.id === event.url.slice(SOURCE_PREFIX.length));
      if (source) onPreview?.(source);
      return;
    }
    if (/^(https?:|mailto:)/i.test(event.url)) void Linking.openURL(event.url).catch(() => undefined);
  }, [onPreview, sources]);

  const markdownStyle = useMemo<MarkdownStyle>(() => ({
    paragraph: { fontFamily: 'Manrope_400Regular', fontSize: 16, lineHeight: 25, color: colors.text, marginTop: 0, marginBottom: 10 },
    h1: { fontFamily: 'Fraunces_500Medium', fontSize: 22, lineHeight: 29, color: colors.text, marginTop: 2, marginBottom: 8 },
    h2: { fontFamily: 'Fraunces_500Medium', fontSize: 19, lineHeight: 26, color: colors.text, marginTop: 2, marginBottom: 7 },
    h3: { fontFamily: 'Manrope_600SemiBold', fontSize: 16, lineHeight: 23, color: colors.text, marginTop: 2, marginBottom: 6 },
    h4: { fontFamily: 'Manrope_600SemiBold', fontSize: 15, lineHeight: 22, color: colors.text, marginTop: 2, marginBottom: 6 },
    h5: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 21, color: colors.text, marginTop: 2, marginBottom: 5 },
    h6: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 21, color: colors.textVariant, marginTop: 2, marginBottom: 5 },
    strong: { fontFamily: 'Manrope_600SemiBold', fontWeight: 'normal' },
    em: { fontFamily: 'Manrope_400Regular', fontStyle: 'italic' },
    link: { fontFamily: 'Manrope_400Regular', color: colors.accent, underline: true },
    linkVariants: {
      '^knoveliq-source:': {
        color: colors.sealed,
        underline: false,
        backgroundColor: colors.primaryContainer,
        fontFamily: 'JetBrainsMono_500Medium',
        pill: { borderWidth: 0, borderColor: colors.outline, borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1, lineHeight: 22 },
      },
    },
    code: { fontFamily: 'JetBrainsMono_400Regular', fontSize: 13, color: colors.accent, backgroundColor: colors.container, borderColor: colors.outline },
    codeBlock: {
      fontFamily: 'JetBrainsMono_400Regular',
      fontSize: 12,
      lineHeight: 19,
      color: colors.text,
      backgroundColor: colors.container,
      borderColor: colors.outline,
      borderWidth: 1,
      borderRadius: 14,
      padding: 12,
      marginTop: 2,
      marginBottom: 10,
      syntaxColors: {
        keyword: colors.accent,
        string: colors.sealed,
        number: colors.warning,
        comment: colors.textMuted,
        function: colors.text,
        type: colors.text,
        property: colors.textVariant,
        tag: colors.accent,
        attribute: colors.warning,
      },
    },
    blockquote: {
      fontFamily: 'Manrope_400Regular',
      fontSize: 15,
      lineHeight: 23,
      color: colors.textVariant,
      backgroundColor: colors.container,
      borderColor: colors.gold,
      borderWidth: 3,
      borderRadius: 8,
      padding: 12,
      gapWidth: 8,
      marginBottom: 10,
    },
    list: {
      fontFamily: 'Manrope_400Regular',
      fontSize: 16,
      lineHeight: 25,
      color: colors.text,
      bulletColor: colors.accent,
      markerColor: colors.textVariant,
      markerFontWeight: '500',
      markerMinWidth: 18,
      gapWidth: 8,
      itemSpacing: 6,
      marginBottom: 10,
    },
    table: {
      fontFamily: 'Manrope_400Regular',
      fontSize: 14,
      lineHeight: 20,
      color: colors.text,
      headerFontFamily: 'Manrope_600SemiBold',
      headerBackgroundColor: colors.container,
      headerTextColor: colors.text,
      rowEvenBackgroundColor: colors.containerLow,
      rowOddBackgroundColor: colors.container,
      borderColor: colors.outline,
      borderWidth: 1,
      borderRadius: 12,
      cellPaddingHorizontal: 10,
      cellPaddingVertical: 8,
      marginBottom: 10,
    },
    thematicBreak: { color: colors.outline, height: 1, marginTop: 6, marginBottom: 10 },
    taskList: {
      checkedColor: colors.gold,
      borderColor: colors.outline,
      checkmarkColor: colors.text,
      checkedTextColor: colors.textVariant,
    },
  }), [colors]);

  return <EnrichedMarkdownText
    markdown={markdown || '…'}
    markdownStyle={markdownStyle}
    containerStyle={{ width: '100%' }}
    flavor="github"
    streamingAnimation={streaming}
    streamingConfig={{ tableMode: 'progressive', codeBlockMode: 'progressive', mediaMode: 'progressive' }}
    selectable
    allowFontScaling
    enableLinkPreview={false}
    enableCodeBlockWrapToggle
    enableTaskListItemToggle={false}
    onLinkPress={handleLink}
    onCopyPress={() => showToast('Code copied')}
  />;
});

function prepareMarkdown(content: string, sources: readonly Evidence[]): string {
  const known = new Set(sources.map((source) => source.id));
  return content.split(/(```[\s\S]*?```|`[^`]*`)/g).map((segment, index) => {
    if (index % 2 === 1) return segment;
    const withoutImages = segment
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, '[Image: $1]')
      .replace(/<img\b[^>]*>/gi, '');
    if (known.size === 0) return withoutImages;
    return withoutImages.replace(/\[S(\d+)\]/g, (match, digits: string) => {
      const id = `S${digits}`;
      return known.has(id) ? `[${id}](${SOURCE_PREFIX}${id})` : match;
    });
  }).join('');
}
