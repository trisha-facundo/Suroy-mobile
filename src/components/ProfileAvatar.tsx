import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { SuroyType } from '@/constants/theme';

export function ProfileAvatar({ initials, photoUrl }: { initials: string; photoUrl: string | null }) {
  return (
    <View style={styles.avatar}>
      <Text style={styles.initials}>{initials}</Text>
      {photoUrl && (
        <Image
          source={{ uri: photoUrl }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          cachePolicy="none"
          accessibilityLabel="Profile photo"
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    width: 100, height: 100, borderRadius: 50, overflow: 'hidden',
    alignItems: 'center', justifyContent: 'center', backgroundColor: '#FAE9E2',
  },
  initials: { ...SuroyType.sectionTitle, fontSize: 26, color: '#AC4322' },
});
