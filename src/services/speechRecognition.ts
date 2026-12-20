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
    androidAudioFocus: true,
    volumeChangeEventOptions: { enabled: true, intervalMillis: 250 },
    androidIntentOptions: {
      EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS: 2500,
      EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS: 2000,
      EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS: 1500,
    },
  });
}

export function stopSpeechRecognition(): void {
  try {
    ExpoSpeechRecognitionModule.stop();
  } catch {
    // Already stopped or not active.
  }
}

export function abortSpeechRecognition(): void {
  try {
    ExpoSpeechRecognitionModule.abort();
  } catch {
    // Already stopped or not active.
  }
}

export { useSpeechRecognitionEvent };
