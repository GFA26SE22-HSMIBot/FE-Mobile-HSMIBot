import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
} from 'expo-speech-recognition';

export function isSpeechRecognitionAvailable(): boolean {
  try {
    return ExpoSpeechRecognitionModule.isRecognitionAvailable?.() ?? true;
  } catch {
    return false;
  }
}

export async function requestSpeechPermission(): Promise<{
  granted: boolean;
  canAskAgain?: boolean;
}> {
  try {
    const result = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
    return {
      granted: Boolean(result?.granted),
      canAskAgain: result?.canAskAgain,
    };
  } catch {
    return { granted: false, canAskAgain: false };
  }
}

export function startSpeechRecognition(vi: boolean): void {
  ExpoSpeechRecognitionModule.start({
    lang: vi ? 'vi-VN' : 'en-US',
    interimResults: true,
    continuous: false,
    maxAlternatives: 3,
  });
}

export function stopSpeechRecognition(): void {
  try {
    ExpoSpeechRecognitionModule.stop();
  } catch {
    // Already stopped or not active.
  }
}

export { useSpeechRecognitionEvent };
