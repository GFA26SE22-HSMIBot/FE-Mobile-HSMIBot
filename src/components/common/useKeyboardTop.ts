import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

export function useKeyboardTop(visible: boolean) {
  // Android dialog windows may overlay the keyboard instead of resizing.
  // Cap the sheet at the visible area, without subtracting the keyboard twice.
  const [keyboardTop, setKeyboardTop] = useState<number>();
  useEffect(() => {
    if (!visible || Platform.OS !== 'android') return;
    const show = Keyboard.addListener('keyboardDidShow', e =>
      setKeyboardTop(Math.max(0, e.endCoordinates.screenY)));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardTop(undefined));
    return () => { show.remove(); hide.remove(); setKeyboardTop(undefined); };
  }, [visible]);
  return keyboardTop;
}
