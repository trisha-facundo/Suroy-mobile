import { Pressable, StyleSheet, Text, View } from 'react-native';

import { SuroyPrimaryButton, SuroyType as typography } from '@/constants/theme';

type Props = { loading: boolean; error: boolean; refresh: () => void; emptyMessage?: string };

export function DestinationCatalogStatus({ loading, error, refresh, emptyMessage }: Props) {
  const message = loading ? 'Loading destinations…' : error ? 'Couldn’t load destinations.' : emptyMessage;
  if (!message) return null;

  return (
    <View style={styles.status}>
      <Text accessibilityLiveRegion="polite" style={typography.body}>{message}</Text>
      {error && !loading && (
        <Pressable accessibilityRole="button" onPress={refresh} style={SuroyPrimaryButton.container}>
          <Text style={SuroyPrimaryButton.label}>Try again</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({ status: { alignItems: 'flex-start', gap: 8 } });
