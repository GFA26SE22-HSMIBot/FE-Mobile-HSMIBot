import React, { useEffect, useMemo, useRef } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import WebView, { WebViewMessageEvent } from 'react-native-webview';

interface MjpegCanvasPlayerProps {
  streamUrl: string;
  accessToken: string;
  zoom: number;
  lang?: 'vi' | 'en';
  onLive: () => void;
  onReconnecting: () => void;
  onFps: (fps: number) => void;
  onError: (message: string, code?: string) => void;
}

function buildPlayerHtml(streamUrl: string, accessToken: string, lang: 'vi' | 'en' = 'vi'): string {
  const safeUrl = JSON.stringify(streamUrl);
  const safeToken = JSON.stringify(accessToken);
  const vi = lang === 'vi';
  const msgInterrupted = JSON.stringify(
    vi ? 'Tín hiệu hình ảnh bị gián đoạn. Vui lòng thử mở lại camera.' : 'Camera signal was interrupted. Please reopen the camera.'
  );
  const msgConnectFailed = JSON.stringify(
    vi ? 'Không thể kết nối camera lúc này.' : 'Unable to connect to the camera right now.'
  );
  const msgLostLive = JSON.stringify(
    vi ? 'Mất kết nối camera trực tiếp.' : 'Live camera connection was lost.'
  );
  const msgLostStream = JSON.stringify(
    vi ? 'Mất kết nối luồng camera.' : 'Camera stream connection lost.'
  );

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body {
      width: 100%;
      height: 100%;
      background: #020617;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
      user-select: none;
      -webkit-user-select: none;
    }
    canvas {
      width: 100%;
      height: 100%;
      object-fit: contain;
      display: block;
      transform-origin: center center;
    }
  </style>
</head>
<body>
  <canvas id="cv"></canvas>
  <script>
    (function () {
      var MSG_INTERRUPTED = ${msgInterrupted};
      var MSG_CONNECT_FAILED = ${msgConnectFailed};
      var MSG_LOST_LIVE = ${msgLostLive};
      var MSG_LOST_STREAM = ${msgLostStream};
      var STREAM_URL = ${safeUrl};
      var TOKEN = ${safeToken};
      var MAX_FRAME_BYTES = 4 * 1024 * 1024;
      var MAX_HEADER_BYTES = 2048;

      var canvas = document.getElementById('cv');
      var ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
      var stopped = false;
      var controller = null;
      var frames = 0;
      var painted = 0;
      var lastPaint = 0;
      var everLive = false;
      var failures = 0;
      var decoding = false;
      var pendingJpeg = null;

      function post(msg) {
        try {
          if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
            window.ReactNativeWebView.postMessage(JSON.stringify(msg));
          }
        } catch (e) {}
      }

      window.__setZoom = function (z) {
        canvas.style.transform = 'scale(' + (Number(z) || 1) + ')';
      };

      setInterval(function () {
        if (!stopped && everLive) {
          post({ type: 'fps', fps: frames });
          frames = 0;
        }
      }, 1000);

      function concat(a, b) {
        var out = new Uint8Array(a.length + b.length);
        out.set(a, 0);
        out.set(b, a.length);
        return out;
      }

      function headerEnd(buf) {
        for (var i = 0; i + 3 < buf.length; i++) {
          if (buf[i] === 13 && buf[i + 1] === 10 && buf[i + 2] === 13 && buf[i + 3] === 10) return i;
        }
        return -1;
      }

      function paintNext(jpeg) {
        if (stopped) return;
        if (jpeg.length < 64 || jpeg[0] !== 0xff || jpeg[1] !== 0xd8 || jpeg[jpeg.length - 2] !== 0xff || jpeg[jpeg.length - 1] !== 0xd9) {
          return;
        }
        if (decoding) {
          pendingJpeg = jpeg;
          return;
        }
        decoding = true;
        var blob = new Blob([jpeg], { type: 'image/jpeg' });
        if (typeof createImageBitmap === 'function') {
          createImageBitmap(blob).then(function (bmp) {
            if (!stopped) {
              if (canvas.width !== bmp.width || canvas.height !== bmp.height) {
                canvas.width = bmp.width;
                canvas.height = bmp.height;
              }
              ctx.drawImage(bmp, 0, 0);
              frames++; painted++; lastPaint = Date.now();
              if (!everLive) {
                everLive = true;
                post({ type: 'live' });
              }
            }
            bmp.close();
            decoding = false;
            if (pendingJpeg) {
              var next = pendingJpeg;
              pendingJpeg = null;
              paintNext(next);
            }
          }).catch(function () {
            decoding = false;
            if (pendingJpeg) {
              var next = pendingJpeg;
              pendingJpeg = null;
              paintNext(next);
            }
          });
        } else {
          var img = new Image();
          var url = URL.createObjectURL(blob);
          img.onload = function () {
            if (!stopped) {
              if (canvas.width !== img.naturalWidth || canvas.height !== img.naturalHeight) {
                canvas.width = img.naturalWidth;
                canvas.height = img.naturalHeight;
              }
              ctx.drawImage(img, 0, 0);
              frames++; painted++; lastPaint = Date.now();
              if (!everLive) {
                everLive = true;
                post({ type: 'live' });
              }
            }
            URL.revokeObjectURL(url);
            decoding = false;
            if (pendingJpeg) {
              var next = pendingJpeg;
              pendingJpeg = null;
              paintNext(next);
            }
          };
          img.onerror = function () {
            URL.revokeObjectURL(url);
            decoding = false;
          };
          img.src = url;
        }
      }

      async function readMjpegFrames(body) {
        var reader = body.getReader();
        var decoder = new TextDecoder();
        var buffer = new Uint8Array(0);
        var length = -1;
        try {
          for (;;) {
            var chunk = await reader.read();
            if (chunk.done || stopped) return;
            if (!chunk.value || chunk.value.length === 0) continue;
            buffer = concat(buffer, chunk.value);
            for (;;) {
              if (length < 0) {
                var end = headerEnd(buffer);
                if (end < 0) {
                  if (buffer.length > MAX_HEADER_BYTES) throw new Error(MSG_INTERRUPTED);
                  break;
                }
                var headerText = decoder.decode(buffer.subarray(0, end));
                var m = /content-length:\\s*(\\d+)/i.exec(headerText);
                length = m ? Number(m[1]) : 0;
                if (length <= 0 || length > MAX_FRAME_BYTES) throw new Error(MSG_INTERRUPTED);
                buffer = buffer.slice(end + 4);
              }
              if (buffer.length < length) break;
              var frame = buffer.slice(0, length);
              buffer = buffer.slice(length);
              length = -1;
              paintNext(frame);
            }
          }
        } finally {
          try { reader.cancel(); } catch (e) {}
        }
      }

      async function connect() {
        if (stopped) return;
        controller = new AbortController();
        var beforeFrames = painted;
        lastPaint = Date.now();
        var watchdog = setInterval(function () {
          if (Date.now() - lastPaint > 12000) controller.abort();
        }, 1000);
        var received = false;
        var lastErr = '';
        try {
          var headers = {
            'Accept': 'multipart/x-mixed-replace',
            'X-Client-Type': 'mobile'
          };
          if (TOKEN) headers['Authorization'] = 'Bearer ' + TOKEN;
          var res = await fetch(STREAM_URL, {
            method: 'GET',
            headers: headers,
            credentials: 'omit',
            signal: controller.signal
          });
          if (!res.ok || !res.body) {
            var errJson = await res.json().catch(function () { return {}; });
            lastErr = errJson.message || MSG_CONNECT_FAILED;
            if (res.status === 401 || res.status === 403 || res.status === 404) {
              post({ type: 'error', message: lastErr, code: res.status === 401 ? 'UNAUTHORIZED' : (errJson.code || '') });
              return;
            }
            throw new Error(lastErr);
          }
          await readMjpegFrames(res.body);
        } catch (err) {
          if (stopped) return;
          lastErr = MSG_LOST_LIVE;
        } finally {
          clearInterval(watchdog);
        }
        if (stopped) return;
        received = painted > beforeFrames;
        failures = received ? 0 : failures + 1;
        if (everLive) {
          everLive = false;
          post({ type: 'reconnecting' });
        }
        if (failures >= 4) {
          post({ type: 'error', message: lastErr || MSG_LOST_STREAM });
          return;
        }
        var delay = received ? 50 : Math.min(4000, 800 * failures);
        setTimeout(connect, delay);
      }

      window.addEventListener('pagehide', function () {
        stopped = true;
        if (controller) try { controller.abort(); } catch (e) {}
      });

      connect();
    })();
  </script>
</body>
</html>`;
}

export const MjpegCanvasPlayer: React.FC<MjpegCanvasPlayerProps> = ({
  streamUrl,
  accessToken,
  zoom,
  lang = 'vi',
  onLive,
  onReconnecting,
  onFps,
  onError,
}) => {
  const webViewRef = useRef<WebView<Record<string, unknown>>>(null);

  const baseUrl = useMemo(() => {
    try {
      return new URL(streamUrl).origin;
    } catch {
      return undefined;
    }
  }, [streamUrl]);

  const html = useMemo(() => buildPlayerHtml(streamUrl, accessToken, lang), [streamUrl, accessToken, lang]);

  useEffect(() => {
    webViewRef.current?.injectJavaScript(`window.__setZoom && window.__setZoom(${zoom}); true;`);
  }, [zoom]);

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data);
      if (msg?.type === 'live') onLive();
      else if (msg?.type === 'reconnecting') onReconnecting();
      else if (msg?.type === 'fps' && typeof msg.fps === 'number') onFps(msg.fps);
      else if (msg?.type === 'error') {
        const fallbackErr = lang === 'en' ? 'Camera stream connection lost.' : 'Mất kết nối luồng camera.';
        onError(msg.message || fallbackErr, typeof msg.code === 'string' ? msg.code : undefined);
      }
    } catch {
      // Ignore malformed messages
    }
  };

  if (Platform.OS === 'web') {
    return <View style={styles.container} />;
  }

  return (
    <View style={styles.container} pointerEvents="none">
      <WebView
        ref={webViewRef}
        originWhitelist={['*']}
        source={{ html, baseUrl }}
        onMessage={handleMessage}
        javaScriptEnabled
        domStorageEnabled={false}
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        showsHorizontalScrollIndicator={false}
        showsVerticalScrollIndicator={false}
        androidLayerType="hardware"
        containerStyle={styles.webviewContainer}
        style={styles.webview}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#020617',
  },
  webviewContainer: {
    flex: 1,
    backgroundColor: '#020617',
  },
  webview: {
    flex: 1,
    backgroundColor: '#020617',
  },
});
