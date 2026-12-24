import type { Metadata } from "next";
import "@fontsource-variable/rethink-sans";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mart Gjepali · Software Developer",
  description:
    "Explore Mart’s interactive studio and discover his work in Python, Java, JavaScript and 3D web graphics.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
