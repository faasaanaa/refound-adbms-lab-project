import type { Metadata } from "next";
import "./globals.css";
import "./portal.css";
import { Toaster } from "sonner";

export const metadata: Metadata = {
  title: "Refound — UOL Lost & Found",
  description: "A smarter way for University of Lahore students to reconnect with lost belongings.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        {children}
        <Toaster position="top-center" theme="dark" richColors />
      </body>
    </html>
  );
}
