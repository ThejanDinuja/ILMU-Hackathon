import { BrowserMultiFormatReader, IScannerControls } from "@zxing/browser";

export interface CameraScanSession {
  stop: () => void;
}

function createReader(): BrowserMultiFormatReader {
  return new BrowserMultiFormatReader();
}

export async function listVideoInputDevices(): Promise<MediaDeviceInfo[]> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.enumerateDevices) {
    return [];
  }

  const devices = await navigator.mediaDevices.enumerateDevices();
  return devices.filter((device) => device.kind === "videoinput");
}

export async function startBarcodeCamera(options: {
  videoElement: HTMLVideoElement;
  deviceId?: string;
  onDetected: (barcode: string) => void;
  onError?: (error: unknown) => void;
}): Promise<CameraScanSession> {
  const { videoElement, deviceId, onDetected, onError } = options;
  const reader = createReader();

  let hasEmitted = false;
  let controls: IScannerControls | null = null;

  const callback = (
    result: { getText: () => string } | undefined,
    err: unknown
  ) => {
    if (result && !hasEmitted) {
      const text = result.getText().trim();
      if (text) {
        hasEmitted = true;
        const activeControls = controls;
        controls = null;
        activeControls?.stop();
        onDetected(text);
      }
      return;
    }

    if (err && onError) {
      // ZXing emits NotFoundException on frames without a barcode; let caller decide how to handle
      onError(err);
    }
  };

  controls = await reader.decodeFromVideoDevice(
    deviceId,
    videoElement,
    callback
  );

  return {
    stop: () => {
      const activeControls = controls;
      controls = null;
      activeControls?.stop();
    },
  };
}

export async function decodeBarcodeFromFile(file: File): Promise<string | null> {
  if (typeof window === "undefined") {
    return null;
  }

  const reader = createReader();
  const objectUrl = URL.createObjectURL(file);

  try {
    const img = new Image();
    img.decoding = "async";

    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = (event) => reject(event);
      img.src = objectUrl;
    });

    const result = await reader.decodeFromImageElement(img);
    const text = result.getText().trim();
    return text || null;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
