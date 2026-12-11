import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';

const scene = require('../../assets/brand/elias-horeb.webp');
const DURATION_MS = 8000;
const FADE_MS = 350;

export function StartupPresentation({
  reduced,
  onContinue,
  onDismiss,
}: {
  reduced: boolean;
  onContinue: () => void;
  onDismiss: () => void;
}) {
  const opacity = useRef(new Animated.Value(1)).current;
  const started = useRef(false);
  const [displayed, setDisplayed] = useState(false);
  const finish = useCallback(() => {
    if (started.current) return;
    started.current = true;
    onContinue();
    if (reduced) {
      onDismiss();
      return;
    }
    Animated.timing(opacity, { toValue: 0, duration: FADE_MS, useNativeDriver: true }).start(onDismiss);
  }, [onContinue, onDismiss, opacity, reduced]);

  useEffect(() => {
    if (displayed) {
      const playback = setTimeout(finish, reduced ? 260 : DURATION_MS);
      return () => clearTimeout(playback);
    }
    const fallback = setTimeout(finish, 4000);
    return () => clearTimeout(fallback);
  }, [displayed, finish, reduced]);

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.cover, { opacity }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Pular apresentação do Brisa"
        onAccessibilityEscape={finish}
        onPress={finish}
        style={styles.pressable}
      >
        <View accessible={false} pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Image
            source={scene}
            style={StyleSheet.absoluteFill}
            contentFit="contain"
            autoplay={!reduced}
            onDisplay={() => setDisplayed(true)}
            onError={finish}
          />
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cover: { backgroundColor: '#11151A', zIndex: 10 },
  pressable: { flex: 1 },
});
