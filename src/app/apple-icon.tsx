import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          border: "6px solid #5146e5",
          borderRadius: 38,
          background: "#f7f9fc",
          color: "#5146e5",
          fontSize: 106,
          fontWeight: 800,
        }}
      >
        H
      </div>
    ),
    size,
  );
}
