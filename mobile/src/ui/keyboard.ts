import { useEffect } from "react";
import { Keyboard, Platform } from "react-native";
import { Easing, useSharedValue, withTiming } from "react-native-reanimated";

export function useKeyboard() {
  const height = useSharedValue(0);
  useEffect(() => {
    const ios = Platform.OS === "ios";
    const move = (to: number, duration = 250) =>
      height.set(withTiming(to, { duration: duration || 250, easing: Easing.out(Easing.cubic) }));
    const show = Keyboard.addListener(ios ? "keyboardWillShow" : "keyboardDidShow", (event) =>
      move(event.endCoordinates.height, event.duration),
    );
    const hide = Keyboard.addListener(ios ? "keyboardWillHide" : "keyboardDidHide", (event) =>
      move(0, event?.duration),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, [height]);
  return height;
}
