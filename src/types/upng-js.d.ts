declare module "upng-js" {
  export interface UPNGImage {
    width: number;
    height: number;
    depth: number;
    ctype: number;
    frames: unknown[];
    tabs: Record<string, unknown>;
    data: Uint8Array;
  }
  const UPNG: {
    decode(buffer: ArrayBuffer | Uint8Array): UPNGImage;
    toRGBA8(img: UPNGImage): ArrayBuffer[];
    encode(
      imgs: ArrayBuffer[],
      width: number,
      height: number,
      colors?: number,
    ): ArrayBuffer;
  };
  export default UPNG;
}
