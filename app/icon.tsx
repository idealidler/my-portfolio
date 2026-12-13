import { ImageResponse } from "next/og";

export const size = {
  width: 64,
  height: 64,
};

export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          alignItems: "center",
          background: "#0F4C81",
          borderRadius: 12,
          color: "#FFFFFF",
          display: "flex",
          fontSize: 26,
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
