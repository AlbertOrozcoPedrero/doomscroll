/** On the web, Skia draws with CanvasKit (WebAssembly, public/canvaskit.wasm): load it before the app starts. */
import { LoadSkiaWeb } from '@shopify/react-native-skia/lib/module/web';

export const loadSkia = (): Promise<void> => LoadSkiaWeb({ locateFile: (file: string) => `/${file}` });
