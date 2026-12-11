import { View } from 'react-native';

const dots = Array.from({ length: 10 }, (_, index) => {
  const angle = index * Math.PI / 5 + Math.PI / 2;
  return { x: 0.5 + Math.cos(angle) * 0.31, y: 0.36 + Math.sin(angle) * 0.29 };
});

export function RosaryIcon({ color, size }: { color: string; size: number }) {
  const dot = size * 0.12;
  return (
    <View accessible={false} accessibilityElementsHidden style={{ width: size, height: size }}>
      {dots.map(({ x, y }, index) => (
        <View key={index} style={{ position: 'absolute', left: size * x - dot / 2, top: size * y - dot / 2, width: dot, height: dot, borderRadius: dot, backgroundColor: color }} />
      ))}
      <View style={{ position: 'absolute', left: size * 0.46, top: size * 0.73, width: size * 0.08, height: size * 0.27, borderRadius: 2, backgroundColor: color }} />
      <View style={{ position: 'absolute', left: size * 0.36, top: size * 0.81, width: size * 0.28, height: size * 0.08, borderRadius: 2, backgroundColor: color }} />
    </View>
  );
}
