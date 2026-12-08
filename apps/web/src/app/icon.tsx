import { ImageResponse } from "next/og";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(135deg, #ff2e93, #8b5cf6)",
        color: "#ffd60a",
        fontSize: 340,
        fontWeight: 900,
      }}
    >
      C
    </div>,
    size,
  );
}
