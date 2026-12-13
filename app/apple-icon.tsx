import { ImageResponse } from "next/og";

export const size = {
  width: 180,
  height: 180,
};

export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          alignItems: "center",
          background: "#0F4C81",
          borderRadius: 36,
          color: "#FFFFFF",
          display: "flex",
          fontSize: 72,
          fontWeight: 700,
          height: "100%",
          justifyContent: "center",
          letterSpacing: "-0.03em",
          width: "100%",
        }}
      >
        AJ
      </div>
    ),
    size,
  );
}
